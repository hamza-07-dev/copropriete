<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;

class DocumentPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Document $document): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic', 'comptable']);
    }

    public function update(User $user, Document $document): bool
    {
        return $user->hasAnyRole(['admin', 'syndic', 'comptable']);
    }

    public function delete(User $user, Document $document): bool
    {
        return $user->hasAnyRole(['admin', 'comptable']);
    }

    public function restore(User $user, Document $document): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Document $document): bool
    {
        return $user->hasRole('admin');
    }
}
