<?php

namespace App\Policies;

use App\Models\Message;
use App\Models\User;

class MessagePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Message $message): bool
    {
        return $message->id_utilisateur_sender === $user->id
            || $message->id_utilisateur_receiver === $user->id
            || $user->hasRole('admin');
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Message $message): bool
    {
        return $message->id_utilisateur_sender === $user->id;
    }

    public function delete(User $user, Message $message): bool
    {
        return $message->id_utilisateur_sender === $user->id
            || $user->hasRole('admin');
    }

    public function restore(User $user, Message $message): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Message $message): bool
    {
        return $user->hasRole('admin');
    }
}
