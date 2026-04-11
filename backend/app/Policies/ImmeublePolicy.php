<?php

namespace App\Policies;

use App\Models\Immeuble;
use App\Models\User;

class ImmeublePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Immeuble $immeuble): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function update(User $user, Immeuble $immeuble): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function delete(User $user, Immeuble $immeuble): bool
    {
        return $user->hasRole('admin');
    }

    public function restore(User $user, Immeuble $immeuble): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Immeuble $immeuble): bool
    {
        return $user->hasRole('admin');
    }
}
