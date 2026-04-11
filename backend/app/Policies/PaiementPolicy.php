<?php

namespace App\Policies;

use App\Models\Paiement;
use App\Models\User;

class PaiementPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Paiement $paiement): bool
    {
        if ($user->hasAnyRole(['admin', 'comptable']) || $paiement->id_utilisateur === $user->id) {
            return true;
        }

        if ($user->hasRole('syndic')) {
            $paiement->loadMissing('charge.immeuble');

            return $paiement->charge?->immeuble
                && (int) $paiement->charge->immeuble->id_syndic === (int) $user->id;
        }

        return false;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'comptable']);
    }

    public function update(User $user, Paiement $paiement): bool
    {
        return $user->hasAnyRole(['admin', 'comptable']);
    }

    public function delete(User $user, Paiement $paiement): bool
    {
        return $user->hasAnyRole(['admin', 'comptable']);
    }

    public function restore(User $user, Paiement $paiement): bool
    {
        return $user->hasRole('admin');
    }

    public function forceDelete(User $user, Paiement $paiement): bool
    {
        return $user->hasRole('admin');
    }
}
