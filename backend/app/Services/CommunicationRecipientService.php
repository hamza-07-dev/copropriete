<?php

namespace App\Services;

use App\Models\Annonce;
use App\Models\Charge;
use App\Models\Document;
use App\Models\Incident;
use App\Models\User;
use App\Services\Billing\BillingAccessService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class CommunicationRecipientService
{
    public function annonceRecipients(Annonce $annonce): Collection
    {
        if (!$annonce->id_immeuble) {
            return collect();
        }

        return $this->buildingResidentQuery([(int) $annonce->id_immeuble])->get();
    }

    public function documentRecipients(Document $document): Collection
    {
        if (!$document->id_immeuble) {
            return collect();
        }

        return $this->buildingResidentQuery([(int) $document->id_immeuble])
            ->where('users.id', '!=', (int) ($document->uploaded_by ?? 0))
            ->get();
    }

    public function urgentIncidentRecipients(Incident $incident): Collection
    {
        $incident->loadMissing('lot.immeuble', 'prestataire');

        $query = User::query()
            ->with(['role', 'notificationPreference'])
            ->whereNotNull('email')
            ->whereHas('role', function (Builder $roleQuery) {
                $roleQuery->whereIn('nom_role', ['admin', 'syndic']);
            });

        $immeuble = $incident->lot?->immeuble;

        return $query
            ->where(function (Builder $userQuery) use ($immeuble) {
                $userQuery->whereHas('role', fn (Builder $roleQuery) => $roleQuery->where('nom_role', 'admin'));

                if ($immeuble?->id_syndic) {
                    $userQuery->orWhere('id', $immeuble->id_syndic);
                }
            })
            ->get()
            ->when($incident->prestataire, function (Collection $users) use ($incident) {
                return $users->push($incident->prestataire)->unique('id')->values();
            });
    }

    public function incidentAdminReviewRecipients(Incident $incident): Collection
    {
        $incident->loadMissing('lot.immeuble');

        $immeuble = $incident->lot?->immeuble;

        return User::query()
            ->with(['role', 'notificationPreference'])
            ->whereNotNull('email')
            ->whereHas('role', fn (Builder $roleQuery) => $roleQuery->whereIn('nom_role', ['admin', 'syndic']))
            ->where(function (Builder $userQuery) use ($immeuble) {
                $userQuery->whereHas('role', fn (Builder $roleQuery) => $roleQuery->where('nom_role', 'admin'));

                if ($immeuble?->id_syndic) {
                    $userQuery->orWhere('id', $immeuble->id_syndic);
                }
            })
            ->get()
            ->unique('id')
            ->values();
    }

    /**
     * Returns admin + syndic (scoped to building) + all comptable users.
     * Used when a prestataire submits a treatment that requires financial validation.
     */
    public function incidentValidationRecipients(Incident $incident): Collection
    {
        $reviewers = $this->incidentAdminReviewRecipients($incident);

        $comptables = User::query()
            ->with(['role', 'notificationPreference'])
            ->whereNotNull('email')
            ->whereHas('role', fn (Builder $roleQuery) => $roleQuery->where('nom_role', 'comptable'))
            ->get();

        return $reviewers->concat($comptables)->unique('id')->values();
    }

    public function incidentResidentRecipient(Incident $incident): ?User
    {
        $incident->loadMissing('lot.proprietaire', 'lot.locations.locataire.user');

        if (!$incident->lot) {
            return null;
        }

        $recipient = app(BillingAccessService::class)->resolveDefaultPayerForLot($incident->lot);

        return $recipient?->loadMissing(['role', 'notificationPreference']);
    }

    public function chargeRecipients(Charge $charge): Collection
    {
        $charge->loadMissing(['immeuble', 'lot', 'template', 'user.role']);

        if ($charge->user) {
            return collect([$charge->user->loadMissing(['role', 'notificationPreference'])]);
        }

        if (!$charge->id_immeuble) {
            return collect();
        }

        $access = app(BillingAccessService::class);

        return $this->buildingResidentQuery([(int) $charge->id_immeuble])
            ->get()
            ->filter(fn (User $user) => $access->canUserAccessCharge($user, $charge))
            ->unique('id')
            ->values();
    }

    public function chargeLinkedUser(Charge $charge): ?User
    {
        $charge->loadMissing(['user.role', 'user.notificationPreference', 'lot.proprietaire', 'lot.locations.locataire.user']);

        if ($charge->user) {
            return $charge->user->loadMissing(['role', 'notificationPreference']);
        }

        if (!$charge->lot) {
            return null;
        }

        $recipient = app(BillingAccessService::class)->resolveDefaultPayerForLot($charge->lot);

        return $recipient?->loadMissing(['role', 'notificationPreference']);
    }

    public function notificationRecipients(User $actor, array $validated): Collection
    {
        $audienceType = $validated['audience_type']
            ?? (($validated['audience'] ?? null) === 'all' ? 'all' : 'users');

        $query = $this->baseScopedQuery($actor, $validated['immeuble_ids'] ?? []);

        if ($audienceType === 'roles') {
            $roles = $this->normalizeRoles($validated['roles'] ?? []);
            $query->whereHas('role', fn (Builder $roleQuery) => $roleQuery->whereIn('nom_role', $roles));
        } elseif ($audienceType === 'users') {
            $userIds = $validated['user_ids'] ?? [];

            if (!$userIds && !empty($validated['id_utilisateur'])) {
                $userIds = [(int) $validated['id_utilisateur']];
            }

            $query->whereIn('id', $userIds);
        }

        return $query->get();
    }

    public function buildingResidentQuery(array $immeubleIds): Builder
    {
        return User::query()
            ->with(['role', 'notificationPreference'])
            ->whereHas('role', function (Builder $roleQuery) {
                $roleQuery->whereIn('nom_role', ['copropriétaire', 'locataire']);
            })
            ->where(function (Builder $query) use ($immeubleIds) {
                $query->whereHas('lots', function (Builder $lotQuery) use ($immeubleIds) {
                    $lotQuery->whereIn('id_immeuble', $immeubleIds);
                })->orWhereHas('locataireProfile.locations.lot', function (Builder $lotQuery) use ($immeubleIds) {
                    $lotQuery->whereIn('id_immeuble', $immeubleIds);
                });
            })
            ->whereNotNull('email')
            ->distinct();
    }

    private function baseScopedQuery(User $actor, array $requestedImmeubleIds = []): Builder
    {
        $query = User::query()
            ->with(['role', 'notificationPreference'])
            ->whereNotNull('email');

        if ($actor->hasRole('syndic')) {
            $assignedImmeubleIds = $actor->immeublesSyndic()->pluck('id_immeuble')->all();
            $immeubleIds = $requestedImmeubleIds
                ? array_values(array_intersect($assignedImmeubleIds, array_map('intval', $requestedImmeubleIds)))
                : $assignedImmeubleIds;

            if (!$immeubleIds) {
                return $query->whereRaw('1 = 0');
            }

            return $this->buildingResidentQuery($immeubleIds);
        }

        if ($requestedImmeubleIds) {
            return $this->buildingResidentQuery(array_map('intval', $requestedImmeubleIds));
        }

        return $query;
    }

    private function normalizeRoles(array $roles): array
    {
        return array_map(function ($role) {
            return match ($role) {
                'proprietaire', 'propriétaire', 'coproprietaire' => 'copropriétaire',
                default => $role,
            };
        }, $roles);
    }
}
