<?php

use App\Services\Billing\ChargeGenerationService;
use App\Services\Billing\ChargeStatusService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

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
