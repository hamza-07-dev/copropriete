<?php

use App\Services\Billing\BudgetChargeGenerationService;
use App\Services\Billing\ChargeGenerationService;
use App\Services\Billing\ChargeStatusService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('charges:generate {period?}', function (?string $period = null, ChargeGenerationService $generationService) {
    $result = $generationService->generateForPeriod($period);

    $this->info("Generation terminee pour {$result['period']}");
    $this->line("Charges creees : {$result['created']}");
    $this->line("Doublons ignores : {$result['skipped']}");
})->purpose('Generate recurring charges from active charge templates');

Artisan::command('charges:sync-overdue', function (ChargeStatusService $chargeStatusService) {
    $count = $chargeStatusService->syncOverdue();

    $this->info("Synchronisation terminee. Charges mises a jour : {$count}");
})->purpose('Sync charge statuses based on due dates and payments');

Artisan::command('budget:generate-due-charges', function (BudgetChargeGenerationService $service) {
    $this->info('Scanning active budgets for due charge periods...');
    $result = $service->generateAllDueBudgetCharges();

    $this->line("  Budgets analyses   : {$result['budgets_processed']}");
    $this->line("  Charges creees     : {$result['created']}");

    if ($result['errors'] > 0) {
        $this->warn("  Erreurs            : {$result['errors']} (voir logs Laravel)");
    }
})->purpose('Generate budget charges for periods whose due date has arrived');

// ---------------------------------------------------------------------------
// Scheduled tasks — processed by `php artisan schedule:run` (runs every minute via cron)
// ---------------------------------------------------------------------------

// Every day at 00:05: create any budget charges now due
Schedule::command('budget:generate-due-charges')->dailyAt('00:05');

// Every day at 00:10: mark overdue charges
Schedule::command('charges:sync-overdue')->dailyAt('00:10');
