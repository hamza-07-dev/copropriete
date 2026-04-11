<?php

namespace App\Console\Commands;

use App\Services\Billing\ChargeGenerationService;
use Illuminate\Console\Command;

class GenerateChargesCommand extends Command
{
    protected $signature = 'charges:generate {period? : Period label in Y-m format}';
    protected $description = 'Generate recurring charges from active charge templates';

    public function handle(ChargeGenerationService $generationService): int
    {
        $result = $generationService->generateForPeriod($this->argument('period'));

        $this->info("Generation terminee pour {$result['period']}");
        $this->line("Charges creees : {$result['created']}");
        $this->line("Doublons ignores : {$result['skipped']}");

        return self::SUCCESS;
    }
}
