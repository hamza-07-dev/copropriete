<?php

namespace App\Console\Commands;

use App\Services\Billing\ChargeStatusService;
use Illuminate\Console\Command;

class SyncOverdueChargesCommand extends Command
{
    protected $signature = 'charges:sync-overdue';
    protected $description = 'Sync charge statuses to overdue/paid/partial based on due dates and payments';

    public function handle(ChargeStatusService $chargeStatusService): int
    {
        $count = $chargeStatusService->syncOverdue();

        $this->info("Synchronisation terminee. Charges mises a jour : {$count}");

        return self::SUCCESS;
    }
}
