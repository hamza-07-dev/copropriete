<?php

namespace App\Console\Commands;

use App\Services\Billing\BudgetChargeGenerationService;
use Illuminate\Console\Command;

class GenerateDueBudgetChargesCommand extends Command
{
    protected $signature   = 'budget:generate-due-charges
                              {--dry-run : Show which periods would be generated without writing anything}';

    protected $description = 'Generate budget charges for periods whose due date has arrived (run daily)';

    public function handle(BudgetChargeGenerationService $service): int
    {
        if ($this->option('dry-run')) {
            $this->warn('[dry-run] No charges will be written.');
        }

        $this->info('Scanning active budgets for due charge periods…');

        $result = $service->generateAllDueBudgetCharges();

        $this->line("  Budgets analysés : {$result['budgets_processed']}");
        $this->line("  Charges créées   : {$result['created']}");

        if ($result['errors'] > 0) {
            $this->warn("  Erreurs          : {$result['errors']} (voir les logs Laravel)");
        } else {
            $this->info('  Aucune erreur.');
        }

        return self::SUCCESS;
    }
}
