<?php

namespace App\Policies;

use App\Models\Location;
use App\Models\User;

class LocationPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function view(User $user, Location $location): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function update(User $user, Location $location): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function delete(User $user, Location $location): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function restore(User $user, Location $location): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Location $location): bool
    {
        return $user->hasRole('admin');
    }
}
