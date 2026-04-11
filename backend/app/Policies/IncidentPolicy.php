<?php

namespace App\Policies;

use App\Models\Incident;
use App\Models\User;

class IncidentPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Incident $incident): bool
    {
        return $user->hasAnyRole(['admin', 'syndic', 'prestataire'])
            || $incident->id_utilisateur === $user->id;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Incident $incident): bool
    {
        return $user->hasAnyRole(['admin', 'syndic'])
            || $incident->id_utilisateur === $user->id;
    }

    public function delete(User $user, Incident $incident): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function restore(User $user, Incident $incident): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Incident $incident): bool
    {
        return $user->hasRole('admin');
    }
}
