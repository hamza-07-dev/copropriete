<?php

namespace App\Services\Billing;

use App\Models\Budget;
use App\Models\BudgetItem;
use App\Models\Depense;
use App\Models\Incident;
use App\Models\Intervention;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class BudgetConsumptionService
{
    public function createFromValidatedIntervention(
        Incident $incident,
        Intervention $intervention,
        User $actor,
        Budget $budget,
        ?BudgetItem $budgetItem = null
    ): Depense {
        $budgetItem = $budgetItem ?: $this->resolveBudgetItem($budget, $incident);

        if ((int) $budgetItem->budget_id !== (int) $budget->id) {
            throw ValidationException::withMessages([
                'budget_item_id' => 'Le poste budgétaire doit appartenir au budget sélectionné.',
            ]);
        }

        $depense = Depense::firstOrCreate(
            ['intervention_id' => $intervention->id_intervention],
            [
                'libelle' => 'Intervention - ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
                'description' => trim(implode("\n\n", array_filter([
                    $intervention->description,
                    $intervention->notes ? 'Notes : ' . $intervention->notes : null,
                ]))),
                'montant' => $intervention->cout,
                'categorie' => $budgetItem->categorie ?: ($incident->categorie ?: 'intervention'),
                'date_expense' => $intervention->date_intervention ?: now()->toDateString(),
                'id_immeuble' => $incident->lot?->id_immeuble,
                'budget_id' => $budget->id,
                'budget_item_id' => $budgetItem->id,
                'incident_id' => $incident->id_incident,
                'prestataire_id' => $incident->prestataire_id,
                'created_by_user_id' => $actor->id,
            ]
        );

        $this->syncConsumedAmount($budgetItem);

        return $depense;
    }

    public function syncConsumedAmount(BudgetItem $budgetItem): BudgetItem
    {
        $total = (float) $budgetItem->depenses()->sum('montant');

        $budgetItem->forceFill([
            'montant_consomme' => $total,
        ])->save();

        return $budgetItem->refresh();
    }

    public function resolveActiveBudget(int $immeubleId): ?Budget
    {
        return Budget::query()
            ->where('immeuble_id', $immeubleId)
            ->whereIn('statut', ['active', 'actif'])
            ->where(function ($q) {
                $q->whereNull('year')->orWhere('year', (int) now()->format('Y'));
            })
            ->orderByDesc('year')
            ->orderByDesc('created_at')
            ->first();
    }

    public function resolveBudgetItem(Budget $budget, Incident $incident): BudgetItem
    {
        $category = strtolower((string) ($incident->categorie ?: ''));

        $match = $budget->items()
            ->when($category !== '', fn ($query) => $query->where('categorie', $category))
            ->first();

        if ($match) {
            return $match;
        }

        $fallback = $budget->items()
            ->whereIn('categorie', ['incidents', 'intervention', 'maintenance', 'repair'])
            ->first();

        if ($fallback) {
            return $fallback;
        }

        return $budget->items()->firstOrCreate(
            ['libelle' => 'Interventions incidents'],
            [
                'montant_prevu' => 0,
                'montant_consomme' => 0,
                'categorie' => 'incidents',
                'description' => 'Poste créé automatiquement pour les dépenses issues des interventions validées.',
            ]
        );
    }
}
