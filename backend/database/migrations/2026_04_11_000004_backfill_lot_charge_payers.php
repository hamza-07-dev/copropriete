<?php

use App\Models\Charge;
use App\Models\Lot;
use App\Services\Billing\BillingAccessService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            !Schema::hasTable('charges') ||
            !Schema::hasColumn('charges', 'lot_id') ||
            !Schema::hasColumn('charges', 'user_id')
        ) {
            return;
        }

        $billingAccess = app(BillingAccessService::class);

        Charge::query()
            ->whereNotNull('lot_id')
            ->whereNull('user_id')
            ->chunkById(100, function ($charges) use ($billingAccess) {
                foreach ($charges as $charge) {
                    $lot = Lot::with(['proprietaire', 'locations.locataire.user'])
                        ->find($charge->lot_id);

                    if (!$lot) {
                        continue;
                    }

                    $payer = $billingAccess->resolveDefaultPayerForLot($lot);

                    if (!$payer) {
                        continue;
                    }

                    $charge->forceFill(['user_id' => $payer->id])->save();
                }
            }, 'id_charge');
    }

    public function down(): void
    {
        // Intentionally left blank: previous payer state cannot be inferred safely.
    }
};
