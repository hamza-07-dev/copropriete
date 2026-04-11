<?php

namespace App\Policies;

use App\Models\Notification;
use App\Models\User;

class NotificationPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Notification $notification): bool
    {
        return $notification->id_utilisateur === $user->id
            || $user->hasRole('admin');
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'syndic']);
    }

    public function update(User $user, Notification $notification): bool
    {
        return $notification->id_utilisateur === $user->id
            || $user->hasAnyRole(['admin', 'syndic']);
    }

    public function delete(User $user, Notification $notification): bool
    {
        return $notification->id_utilisateur === $user->id
            || $user->hasRole('admin');
    }

    public function restore(User $user, Notification $notification): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Notification $notification): bool
    {
        return $user->hasRole('admin');
    }
}
