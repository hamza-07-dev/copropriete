<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Locataire;
use App\Models\Lot;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class BillingAccessService
{
    public function isFinanceOperator(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'comptable']);
    }

    public function isFinanceSupervisor(User $user): bool
    {
        return $user->hasRole('syndic');
    }

    public function activeLocataireProfile(User $user): ?Locataire
    {
        if (!$user->hasRole('locataire')) {
            return null;
        }

        return $user->locataireProfile
            ?: Locataire::where('id_user', $user->id)->first()
            ?: Locataire::where('email', $user->email)->first();
    }

    public function residentLotIds(User $user): Collection
    {
        if ($user->hasRole('proprietaire')) {
            return $user->lots()->pluck('id_lot')->filter()->unique()->values();
        }

        if ($user->hasRole('locataire')) {
            $locataire = $this->activeLocataireProfile($user);

            return $locataire
                ? $locataire->lots()->pluck('lots.id_lot')->filter()->unique()->values()
                : collect();
        }

        return collect();
    }

    public function residentImmeubleIds(User $user): Collection
    {
        if ($user->hasRole('proprietaire')) {
            return $user->lots()->pluck('id_immeuble')->filter()->unique()->values();
        }

        if ($user->hasRole('locataire')) {
            $locataire = $this->activeLocataireProfile($user);

            return $locataire
                ? $locataire->lots()->pluck('lots.id_immeuble')->filter()->unique()->values()
                : collect();
        }

        return collect();
    }

    public function canUserAccessCharge(User $user, Charge $charge): bool
    {
        if ($user->hasAnyRole(['admin', 'comptable'])) {
            return true;
        }

        if ($user->hasRole('syndic')) {
            return $charge->immeuble && (int) $charge->immeuble->id_syndic === (int) $user->id;
        }

        $lotIds = $this->residentLotIds($user)->all();
        $immeubleIds = $this->residentImmeubleIds($user)->all();

        if ((int) $charge->user_id === (int) $user->id) {
            return true;
        }

        if ($charge->user_id !== null) {
            return false;
        }

        if (empty($immeubleIds) || !in_array($charge->id_immeuble, $immeubleIds, true)) {
            return false;
        }

        if ($user->hasRole('locataire')) {
            if ($charge->lot_id === null || !in_array($charge->lot_id, $lotIds, true)) {
                return false;
            }

            $payerType = $charge->template?->payer_type;
            return in_array($payerType, ['locataire', 'mixed'], true);
        }

        if ($user->hasRole('proprietaire')) {
            if ($charge->lot_id !== null && !in_array($charge->lot_id, $lotIds, true)) {
                return false;
            }

            $payerType = $charge->template?->payer_type;
            return !$payerType || in_array($payerType, ['proprietaire', 'mixed'], true);
        }

        return false;
    }

    public function resolvePayerForLot(Lot $lot, string $payerType): ?User
    {
        if ($payerType === 'proprietaire') {
            return $lot->proprietaire;
        }

        if ($payerType === 'locataire') {
            $location = $lot->locations()
                ->with('locataire.user')
                ->where(function ($query) {
                    $query
                        ->whereNull('date_sortie')
                        ->orWhereDate('date_sortie', '>=', Carbon::today()->toDateString());
                })
                ->latest('date_entree')
                ->first();

            if (!$location) {
                return null;
            }

            return $location->locataire?->user
                ?: ($location->locataire?->email
                    ? User::where('email', $location->locataire->email)->first()
                    : null);
        }

        return null;
    }

    public function resolveDefaultPayerForLot(Lot $lot): ?User
    {
        return $this->resolveActiveLocataireUserForLot($lot) ?: $lot->proprietaire;
    }

    public function resolveActiveLocataireUserForLot(Lot $lot): ?User
    {
        $location = $lot->locations()
            ->with('locataire.user')
            ->whereDate('date_entree', '<=', Carbon::today()->toDateString())
            ->where(function ($query) {
                $query
                    ->whereNull('date_sortie')
                    ->orWhereDate('date_sortie', '>=', Carbon::today()->toDateString());
            })
            ->latest('date_entree')
            ->first();

        if (!$location) {
            return null;
        }

        return $location->locataire?->user
            ?: ($location->locataire?->email
                ? User::where('email', $location->locataire->email)->first()
                : null);
    }
}
