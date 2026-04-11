<?php

namespace App\Policies;

use App\Models\Lot;
use App\Models\User;

class LotPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Lot $lot): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function update(User $user, Lot $lot): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function delete(User $user, Lot $lot): bool
    {
        return $user->hasRole('admin');
    }

    public function restore(User $user, Lot $lot): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Lot $lot): bool
    {
        return $user->hasRole('admin');
    }
}
