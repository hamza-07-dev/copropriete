<?php

namespace App\Services\Billing;

use App\Models\Charge;
use Carbon\Carbon;

class ChargeStatusService
{
    public function computeStatus(Charge $charge, bool $preserveDraft = false): string
    {
        if ($charge->status === 'cancelled') {
            return 'cancelled';
        }

        if ($preserveDraft && $charge->status === 'draft') {
            return 'draft';
        }

        $paid = (float) $charge->paiements()
            ->where('payment_status', 'succeeded')
            ->sum('montant');

        $amount = (float) $charge->montant;

        if ($paid >= $amount && $amount > 0) {
            return 'paid';
        }

        if ($paid > 0) {
            return 'partially_paid';
        }

        if ($charge->due_date && Carbon::parse($charge->due_date)->isPast()) {
            return 'overdue';
        }

        return 'published';
    }

    public function sync(Charge $charge, bool $preserveDraft = false): Charge
    {
        $status = $this->computeStatus($charge, $preserveDraft);

        if ($charge->status !== $status) {
            $charge->forceFill(['status' => $status])->save();
        }

        return $charge->refresh();
    }

    public function syncOverdue(): int
    {
        $count = 0;

        Charge::query()
            ->whereNotIn('status', ['cancelled', 'paid'])
            ->whereNotNull('due_date')
            ->chunkById(100, function ($charges) use (&$count) {
                foreach ($charges as $charge) {
                    $current = $charge->status;
                    $this->sync($charge);

                    if ($charge->fresh()->status !== $current) {
                        $count++;
                    }
                }
            }, 'id_charge');

        return $count;
    }
}
