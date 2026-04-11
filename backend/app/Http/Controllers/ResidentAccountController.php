<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Locataire;
use App\Models\Location;
use App\Models\Lot;
use App\Models\Proprietaire;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ResidentAccountController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $manager = $request->user();

        $users = User::with([
            'role',
            'lots.immeuble',
            'proprietaireProfile',
            'locataireProfile.locations.lot.immeuble',
        ])
            ->whereHas('role', function ($query) {
                $query->whereIn('nom_role', ['locataire', 'proprietaire']);
            })
            ->orderBy('name')
            ->get()
            ->filter(fn (User $user) => $this->canViewResident($user, $manager))
            ->values()
            ->map(fn (User $user) => $this->serializeResident($user));

        return response()->json([
            'success' => true,
            'data' => $users,
        ], 200);
    }

    public function assign(Request $request, User $user)
    {
        $user->loadMissing('role');

        if (!$user->hasAnyRole(['locataire', 'proprietaire'])) {
            return response()->json([
                'success' => false,
                'message' => 'Ce compte ne peut pas etre gere comme resident.',
            ], 422);
        }

        $validated = $request->validate([
            'id_lot' => 'required|exists:lots,id_lot',
            'date_entree' => 'nullable|date',
        ]);

        $lot = $this->scopeByImmeubleRelation(Lot::with('immeuble'), $request->user())
            ->findOrFail($validated['id_lot']);

        if ($user->hasRole('proprietaire')) {
            $this->assignOwner($user, $lot, $request->user());
        } else {
            $this->assignTenant($user, $lot, $request->user(), $validated['date_entree'] ?? null);
        }

        $fresh = User::with([
            'role',
            'lots.immeuble',
            'proprietaireProfile',
            'locataireProfile.locations.lot.immeuble',
        ])->findOrFail($user->id);

        return response()->json([
            'success' => true,
            'message' => 'Affectation mise a jour avec succes.',
            'data' => $this->serializeResident($fresh),
        ], 200);
    }

    public function unlink(Request $request, User $user)
    {
        $user->loadMissing('role');

        if (!$user->hasAnyRole(['locataire', 'proprietaire'])) {
            return response()->json([
                'success' => false,
                'message' => 'Ce compte ne peut pas etre gere comme resident.',
            ], 422);
        }

        DB::transaction(function () use ($request, $user) {
            if ($user->hasRole('proprietaire')) {
                $query = Lot::where('id_proprietaire', $user->id);

                if ($request->user()->hasRole('syndic')) {
                    $query->whereHas('immeuble', function ($immeubleQuery) use ($request) {
                        $immeubleQuery->where('id_syndic', $request->user()->id);
                    });
                }

                $query->update(['id_proprietaire' => null]);
                return;
            }

            $locataire = $user->locataireProfile;

            if (!$locataire) {
                return;
            }

            $query = Location::where('id_locataire', $locataire->id_locataire)
                ->where(function ($locationQuery) {
                    $locationQuery
                        ->whereNull('date_sortie')
                        ->orWhereDate('date_sortie', '>=', Carbon::today()->toDateString());
                });

            if ($request->user()->hasRole('syndic')) {
                $query->whereHas('lot.immeuble', function ($immeubleQuery) use ($request) {
                    $immeubleQuery->where('id_syndic', $request->user()->id);
                });
            }

            $query->delete();
        });

        $fresh = User::with([
            'role',
            'lots.immeuble',
            'proprietaireProfile',
            'locataireProfile.locations.lot.immeuble',
        ])->findOrFail($user->id);

        return response()->json([
            'success' => true,
            'message' => 'Affectation retiree avec succes.',
            'data' => $this->serializeResident($fresh),
        ], 200);
    }

    private function assignOwner(User $user, Lot $lot, User $manager): void
    {
        if ($lot->id_proprietaire && (int) $lot->id_proprietaire !== (int) $user->id) {
            throw ValidationException::withMessages([
                'id_lot' => 'Ce lot est deja affecte a un autre proprietaire.',
            ]);
        }

        DB::transaction(function () use ($user, $lot, $manager) {
            Proprietaire::updateOrCreate(
                ['id_user' => $user->id],
                $this->profilePayload($user)
            );

            $ownedLots = Lot::where('id_proprietaire', $user->id);

            if ($manager->hasRole('syndic')) {
                $ownedLots->whereHas('immeuble', function ($query) use ($manager) {
                    $query->where('id_syndic', $manager->id);
                });
            }

            $ownedLots->update(['id_proprietaire' => null]);
            $lot->update(['id_proprietaire' => $user->id]);
        });
    }

    private function assignTenant(User $user, Lot $lot, User $manager, ?string $dateEntree): void
    {
        $activeLocation = Location::where('id_lot', $lot->id_lot)
            ->where(function ($query) {
                $query
                    ->whereNull('date_sortie')
                    ->orWhereDate('date_sortie', '>=', Carbon::today()->toDateString());
            })
            ->first();

        if ($activeLocation && $activeLocation->locataire?->id_user !== $user->id) {
            throw ValidationException::withMessages([
                'id_lot' => 'Ce lot est deja affecte a un autre locataire.',
            ]);
        }

        DB::transaction(function () use ($user, $lot, $manager, $dateEntree) {
            $locataire = Locataire::updateOrCreate(
                ['id_user' => $user->id],
                array_merge($this->profilePayload($user), [
                    'date_entree' => $dateEntree ?: Carbon::today()->toDateString(),
                    'date_sortie' => null,
                ])
            );

            $query = Location::where('id_locataire', $locataire->id_locataire)
                ->where(function ($locationQuery) {
                    $locationQuery
                        ->whereNull('date_sortie')
                        ->orWhereDate('date_sortie', '>=', Carbon::today()->toDateString());
                });

            if ($manager->hasRole('syndic')) {
                $query->whereHas('lot.immeuble', function ($immeubleQuery) use ($manager) {
                    $immeubleQuery->where('id_syndic', $manager->id);
                });
            }

            $query->delete();

            Location::create([
                'id_lot' => $lot->id_lot,
                'id_locataire' => $locataire->id_locataire,
                'date_entree' => $dateEntree ?: Carbon::today()->toDateString(),
                'date_sortie' => null,
            ]);
        });
    }

    private function canViewResident(User $resident, User $manager): bool
    {
        if ($manager->hasRole('admin')) {
            return true;
        }

        $role = $resident->role?->nom_role;

        if ($role === 'proprietaire') {
            if ($resident->lots->isEmpty()) {
                return true;
            }

            return $resident->lots->contains(function ($lot) use ($manager) {
                return (int) optional($lot->immeuble)->id_syndic === (int) $manager->id;
            });
        }

        $activeLocation = $this->activeLocationForResident($resident);

        if (!$activeLocation) {
            return true;
        }

        return (int) optional(optional($activeLocation->lot)->immeuble)->id_syndic === (int) $manager->id;
    }

    private function activeLocationForResident(User $resident): ?Location
    {
        $locations = optional($resident->locataireProfile)->locations;

        if (!$locations) {
            return null;
        }

        return $locations
            ->sortByDesc('date_entree')
            ->first(function ($location) {
                return !$location->date_sortie
                    || Carbon::parse($location->date_sortie)->greaterThanOrEqualTo(Carbon::today());
            });
    }

    private function serializeResident(User $user): array
    {
        $role = $user->role?->nom_role;
        $ownerLot = $role === 'proprietaire'
            ? $user->lots->sortBy('numero_lot')->first()
            : null;
        $activeLocation = $role === 'locataire'
            ? $this->activeLocationForResident($user)
            : null;
        $lot = $ownerLot ?: optional($activeLocation)->lot;
        $profile = $role === 'proprietaire' ? $user->proprietaireProfile : $user->locataireProfile;
        $immeuble = optional($lot)->immeuble;

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $role,
            'telephone' => $profile?->telephone,
            'profile_id' => $profile?->{$role === 'proprietaire' ? 'id_proprietaire' : 'id_locataire'},
            'lot_id' => $lot?->id_lot,
            'lot_label' => $lot?->numero_lot,
            'immeuble_id' => $immeuble?->id_immeuble,
            'immeuble_label' => $immeuble?->nom,
            'status' => $lot ? 'active' : 'pending',
            'created_at' => $user->created_at,
            'date_entree' => $activeLocation?->date_entree,
        ];
    }

    private function profilePayload(User $user): array
    {
        $parts = preg_split('/\s+/', trim((string) $user->name)) ?: [];
        $prenom = $parts[0] ?? $user->name;
        $nom = count($parts) > 1 ? trim(implode(' ', array_slice($parts, 1))) : $prenom;

        return [
            'prenom' => $prenom,
            'nom' => $nom,
            'email' => $user->email,
            'telephone' => 'Non renseigne',
            'adresse' => null,
        ];
    }
}
