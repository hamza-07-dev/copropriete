<?php

namespace App\Services\Billing;

use App\Models\Budget;
use App\Models\BudgetItem;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\User;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BudgetChargeGenerationService
{
    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly ChargeStatusService $chargeStatusService,
        private readonly AutomaticPaymentService $automaticPaymentService,
        private readonly CommunicationRecipientService $recipientService,
        private readonly EmailNotificationService $emailNotificationService
    ) {
    }

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    /**
     * Activate a budget and generate only charges that are already due (due_date ≤ today).
     * Future calls will be created by the daily scheduler as their date arrives.
     */
    public function activate(Budget $budget, User $actor, array $options = []): Budget
    {
        if (in_array($budget->statut, ['closed', 'cloture'], true)) {
            throw ValidationException::withMessages([
                'statut' => 'Un budget clôturé ne peut pas être activé.',
            ]);
        }

        $frequency     = $this->normalizeFrequency($options['frequency'] ?? $budget->frequency ?? 'yearly');
        $numberOfCalls = max(1, (int) ($options['number_of_calls'] ?? $budget->number_of_calls ?: $this->callsForFrequency($frequency)));
        $startDate     = CarbonImmutable::parse($options['start_date'] ?? $budget->date_debut);

        return DB::transaction(function () use ($budget, $actor, $numberOfCalls, $frequency, $startDate) {
            $budget->forceFill([
                'statut'         => 'active',
                'number_of_calls' => $numberOfCalls,
                'frequency'      => $frequency,
                'activated_at'   => $budget->activated_at ?: now(),
            ])->save();

            $budget->refresh()->load('items');

            $lots = $this->loadLots($budget);
            $this->generateDueCallsForBudget($budget, $lots, $actor, $numberOfCalls, $frequency, $startDate, now());

            return $budget->fresh(['immeuble', 'charges.lot', 'createdBy']);
        });
    }

    /**
     * Called by the daily Artisan command.
     * Scans every active budget and generates charges for any period that is now
     * due but has not been created yet.
     *
     * @return array{budgets_processed: int, created: int, errors: int}
     */
    public function generateAllDueBudgetCharges(): array
    {
        $budgets = Budget::with('items')
            ->where('statut', 'active')
            ->get();

        $totalCreated  = 0;
        $totalErrors   = 0;
        $systemActor   = User::whereHas('role', fn ($q) => $q->where('nom_role', 'admin'))
            ->orderBy('id')
            ->first();

        foreach ($budgets as $budget) {
            try {
                $frequency     = $this->normalizeFrequency($budget->frequency ?? 'yearly');
                $numberOfCalls = max(1, (int) ($budget->number_of_calls ?: $this->callsForFrequency($frequency)));
                $startDate     = CarbonImmutable::parse($budget->date_debut ?? $budget->activated_at ?? now());
                $lots          = $this->loadLots($budget, throwIfEmpty: false);

                if ($lots->isEmpty()) {
                    continue;
                }

                $created = DB::transaction(function () use ($budget, $lots, $systemActor, $numberOfCalls, $frequency, $startDate) {
                    return $this->generateDueCallsForBudget(
                        $budget,
                        $lots,
                        $systemActor,
                        $numberOfCalls,
                        $frequency,
                        $startDate,
                        now()
                    );
                });

                $totalCreated += $created;
            } catch (\Throwable $e) {
                $totalErrors++;
                \Illuminate\Support\Facades\Log::error(
                    "BudgetChargeGenerationService: error processing budget #{$budget->id}: " . $e->getMessage()
                );
            }
        }

        return [
            'budgets_processed' => $budgets->count(),
            'created'           => $totalCreated,
            'errors'            => $totalErrors,
        ];
    }

    // -------------------------------------------------------------------------
    // Core generation — shared by activate() and the scheduler
    // -------------------------------------------------------------------------

    /**
     * Generate charges for all call periods whose due_date ≤ $asOf that have not
     * yet been created. Returns the number of charge rows inserted.
     */
    private function generateDueCallsForBudget(
        Budget $budget,
        Collection $lots,
        ?User $actor,
        int $numberOfCalls,
        string $frequency,
        CarbonImmutable $startDate,
        \DateTimeInterface $asOf
    ): int {
        $asOf          = CarbonImmutable::instance($asOf);
        $lotWeights    = $this->lotWeights($lots);
        $budgetSources = $budget->items->isNotEmpty() ? $budget->items : collect([null]);
        $created       = 0;

        for ($callIndex = 0; $callIndex < $numberOfCalls; $callIndex++) {
            $dueDate = $this->dueDateForCall($startDate, $callIndex, $frequency);

            // Stop as soon as we reach a period that is still in the future
            if ($dueDate->isAfter($asOf)) {
                break;
            }

            $period = $dueDate->format('Y-m');

            foreach ($budgetSources as $budgetItem) {
                $created += $this->generateChargesForCall(
                    $budget,
                    $lots,
                    $lotWeights,
                    $budgetItem,
                    $numberOfCalls,
                    $dueDate,
                    $period,
                    $actor
                );
            }
        }

        return $created;
    }

    /**
     * Generate charges for a single call period + budget item across all lots.
     * Skips lots that already have a charge for this period (idempotent).
     *
     * @return int number of charges actually created
     */
    private function generateChargesForCall(
        Budget $budget,
        Collection $lots,
        array $lotWeights,
        ?BudgetItem $budgetItem,
        int $numberOfCalls,
        CarbonImmutable $dueDate,
        string $period,
        ?User $actor
    ): int {
        $sourceAmount  = $budgetItem instanceof BudgetItem
            ? (float) $budgetItem->montant_prevu
            : (float) $budget->montant_total;

        $amountPerCall    = round($sourceAmount / $numberOfCalls, 2);
        $remainingForCall = $amountPerCall;
        $lastLotId        = $lots->last()?->id_lot;
        $created          = 0;

        foreach ($lots as $lot) {
            if ($this->chargeExists($budget, $budgetItem, $lot, $period)) {
                continue;
            }

            $amount = $lot->id_lot === $lastLotId
                ? $remainingForCall
                : round($amountPerCall * $lotWeights[$lot->id_lot], 2);

            $remainingForCall = round($remainingForCall - $amount, 2);

            if ($amount <= 0) {
                continue;
            }

            $payer      = $this->billingAccessService->resolveDefaultPayerForLot($lot);
            $chargeKind = match ($budget->type) {
                'travaux', 'exceptionnel' => 'travaux',
                default                  => 'courant',
            };

            $charge = Charge::create([
                'budget_id'          => $budget->id,
                'budget_item_id'     => $budgetItem?->id,
                'libelle'            => $this->chargeLabel($budget, $budgetItem, $period, $lot),
                'montant'            => $amount,
                'date_charge'        => now()->toDateString(),
                'description'        => $this->chargeDescription($budget, $budgetItem, $period),
                'id_immeuble'        => $budget->immeuble_id,
                'lot_id'             => $lot->id_lot,
                'user_id'            => $payer?->id,
                'period_label'       => $period,
                'due_date'           => $dueDate->toDateString(),
                'charge_kind'        => $chargeKind,
                'charge_type'        => in_array($budget->type, ['travaux', 'exceptionnel'], true) ? 'exceptionnelle' : 'courante',
                'category'           => $this->chargeCategory($budget, $budgetItem),
                'source_type'        => 'auto',
                'status'             => 'published',
                'type_charge'        => $budget->type,
                'periode'            => $period,
                'created_by_user_id' => $actor?->id,
            ]);

            $this->chargeStatusService->sync($charge);
            $charge = $charge->fresh(['immeuble', 'lot', 'budget', 'budgetItem', 'user.role']);

            $this->automaticPaymentService->createForCharge($charge, $actor);
            $this->emailNotificationService->sendChargeCreated(
                $charge,
                $this->recipientService->chargeRecipients($charge)
            );

            $created++;
        }

        return $created;
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function loadLots(Budget $budget, bool $throwIfEmpty = true): Collection
    {
        $lots = Lot::with(['proprietaire', 'locations.locataire.user'])
            ->where('id_immeuble', $budget->immeuble_id)
            ->orderBy('numero_lot')
            ->get();

        if ($throwIfEmpty && $lots->isEmpty()) {
            throw ValidationException::withMessages([
                'immeuble_id' => "Aucun lot n'est rattaché à cet immeuble.",
            ]);
        }

        return $lots;
    }

    private function lotWeights(Collection $lots): array
    {
        $totalQuotePart = (float) $lots->sum(fn (Lot $lot) => (float) ($lot->quote_part ?: 0));

        if ($totalQuotePart <= 0) {
            $weight = 1 / max(1, $lots->count());
            return $lots->mapWithKeys(fn (Lot $lot) => [$lot->id_lot => $weight])->all();
        }

        return $lots
            ->mapWithKeys(fn (Lot $lot) => [$lot->id_lot => ((float) $lot->quote_part) / $totalQuotePart])
            ->all();
    }

    private function dueDateForCall(CarbonImmutable $startDate, int $callIndex, string $frequency): CarbonImmutable
    {
        return match ($frequency) {
            'quarterly' => $startDate->addMonths($callIndex * 3),
            'yearly'    => $startDate->addYears($callIndex),
            default     => $startDate->addMonths($callIndex),
        };
    }

    private function chargeExists(Budget $budget, ?BudgetItem $budgetItem, Lot $lot, string $period): bool
    {
        $query = Charge::query()
            ->where('budget_id', $budget->id)
            ->where('lot_id', $lot->id_lot)
            ->where('period_label', $period);

        $budgetItem
            ? $query->where('budget_item_id', $budgetItem->id)
            : $query->whereNull('budget_item_id');

        return $query->exists();
    }

    private function normalizeFrequency(string $frequency): string
    {
        return match ($frequency) {
            'annuel', 'annual' => 'yearly',
            'mensuel'          => 'monthly',
            'trimestriel'      => 'quarterly',
            default            => $frequency,
        };
    }

    private function callsForFrequency(string $frequency): int
    {
        return match ($frequency) {
            'monthly'   => 12,
            'quarterly' => 4,
            default     => 1,
        };
    }

    private function chargeLabel(Budget $budget, ?BudgetItem $budgetItem, string $period, Lot $lot): string
    {
        $source = $budgetItem?->libelle ?: 'Budget';
        $year   = $budget->annee ?? $budget->year ?? CarbonImmutable::parse($budget->date_debut)->year;

        return sprintf('Charge %s - issue du budget %s %s (%s) - Lot %s', $source, $budget->type, $year, $period, $lot->numero_lot);
    }

    private function chargeDescription(Budget $budget, ?BudgetItem $budgetItem, string $period): string
    {
        $year   = $budget->annee ?? $budget->year ?? CarbonImmutable::parse($budget->date_debut)->year;
        $source = $budgetItem?->libelle ?: 'montant global';

        return sprintf(
            'Charge générée automatiquement depuis le poste "%s" du budget %s %s pour la période %s.',
            $source, $budget->type, $year, $period
        );
    }

    private function chargeCategory(Budget $budget, ?BudgetItem $budgetItem): string
    {
        $category = strtolower((string) ($budgetItem?->categorie ?: ''));
        $allowed  = ['water', 'electricity', 'parking', 'internet', 'syndic', 'maintenance', 'repair', 'other'];

        if (in_array($category, $allowed, true)) {
            return $category;
        }

        return in_array($budget->type, ['travaux', 'exceptionnel'], true) ? 'repair' : 'syndic';
    }
}
