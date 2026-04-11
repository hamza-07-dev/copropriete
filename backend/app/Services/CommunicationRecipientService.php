<?php

namespace App\Services;

use App\Models\Annonce;
use App\Models\User;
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
