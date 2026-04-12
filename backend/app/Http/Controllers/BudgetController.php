<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Budget;
use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use App\Services\Billing\BudgetChargeGenerationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BudgetController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Budget::with(['immeuble', 'createdBy', 'items'])
            ->withCount('charges')
            ->withSum('charges as charges_total', 'montant')
            ->withSum('items as items_total', 'montant_prevu')
            ->withSum('items as items_consomme', 'montant_consomme')
            ->withSum('depenses as depenses_total', 'montant');

        if ($request->filled('immeuble_id')) {
            $query->where('immeuble_id', $request->integer('immeuble_id'));
        }

        if ($request->filled('type')) {
            $query->where('type', $request->get('type'));
        }

        if ($request->filled('statut')) {
            $query->where('statut', $this->normalizeBudgetStatus($request->get('statut')));
        }

        if ($request->filled('year')) {
            $query->where('year', $request->integer('year'));
        }

        if ($request->filled('annee')) {
            $query->where('annee', $request->integer('annee'));
        }

        $budgets = $query
            ->orderByDesc('created_at')
            ->paginate((int) $request->get('per_page', 20));

        return response()->json(['success' => true, 'data' => $budgets], 200);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Budget::with(['immeuble', 'createdBy', 'items', 'charges.lot', 'charges.user', 'charges.budgetItem', 'depenses.incident', 'depenses.prestataire']);

        $budget = $query->findOrFail($id);

        return response()->json(['success' => true, 'data' => $budget], 200);
    }

    public function store(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate($this->rules());
        $items = $validated['items'] ?? [];
        unset($validated['items']);

        $this->validateItemsBalance((float) $validated['montant_total'], $items);

        $validated['created_by_user_id'] = $user->id;
        $validated['statut'] = $this->normalizeBudgetStatus($validated['statut'] ?? 'draft');
        $validated['type'] = $validated['type'] ?? 'annuel';
        $validated['annee'] = $validated['annee']
            ?? $validated['year']
            ?? (isset($validated['date_debut']) ? (int) date('Y', strtotime($validated['date_debut'])) : (int) now()->format('Y'));
        $validated['year'] = $validated['year'] ?? $validated['annee'];
        $validated['date_debut'] = $validated['date_debut'] ?? $validated['annee'] . '-01-01';
        $validated['date_fin'] = $validated['date_fin'] ?? $validated['annee'] . '-12-31';
        $validated['frequency'] = $this->normalizeBudgetFrequency($validated['frequency'] ?? 'yearly');
        $validated['number_of_calls'] = $validated['number_of_calls'] ?? $this->callsForFrequency($validated['frequency']);

        $budget = DB::transaction(function () use ($validated, $items) {
            $budget = Budget::create($validated);
            $this->syncItems($budget, $items);

            return $budget;
        });

        return response()->json([
            'success' => true,
            'message' => 'Budget créé avec succès.',
            'data' => $budget->load(['immeuble', 'createdBy', 'items']),
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $budget = Budget::findOrFail($id);

        if (in_array($budget->statut, ['closed', 'cloture'], true)) {
            return response()->json(['success' => false, 'message' => 'Un budget clôturé ne peut pas être modifié.'], 422);
        }

        $validated = $request->validate($this->rules('sometimes'));
        $items = $validated['items'] ?? null;
        unset($validated['items']);

        // When both montant_total and items are being updated, enforce balance.
        if (is_array($items) && isset($validated['montant_total'])) {
            $this->validateItemsBalance((float) $validated['montant_total'], $items);
        } elseif (is_array($items)) {
            // Items updated without changing montant_total — validate against stored total.
            $this->validateItemsBalance((float) $budget->montant_total, $items);
        }

        if (isset($validated['annee']) && !isset($validated['year'])) {
            $validated['year'] = $validated['annee'];
        } elseif (isset($validated['year']) && !isset($validated['annee'])) {
            $validated['annee'] = $validated['year'];
        }

        if (isset($validated['statut'])) {
            $validated['statut'] = $this->normalizeBudgetStatus($validated['statut']);
        }

        if (isset($validated['frequency'])) {
            $validated['frequency'] = $this->normalizeBudgetFrequency($validated['frequency']);
            $validated['number_of_calls'] = $validated['number_of_calls'] ?? $this->callsForFrequency($validated['frequency']);
        }

        DB::transaction(function () use ($budget, $validated, $items) {
            $budget->update($validated);

            if (is_array($items)) {
                $this->syncItems($budget, $items, true);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Budget mis à jour avec succès.',
            'data' => $budget->fresh(['immeuble', 'createdBy', 'items']),
        ], 200);
    }

    public function activate(Request $request, string $id, BudgetChargeGenerationService $generationService)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $budget = Budget::findOrFail($id);

        $validated = $request->validate([
            'number_of_calls' => 'nullable|integer|min:1|max:24',
            'frequency' => 'nullable|in:monthly,quarterly,yearly,mensuel,trimestriel,annuel',
            'start_date' => 'nullable|date',
        ]);

        $budget = $generationService->activate($budget, $user, $validated);

        return response()->json([
            'success' => true,
            'message' => 'Budget activé et appels de fonds générés.',
            'data' => $budget,
        ], 200);
    }

    public function close(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $budget = Budget::findOrFail($id);
        $budget->forceFill(['statut' => 'closed'])->save();

        return response()->json([
            'success' => true,
            'message' => 'Budget clôturé.',
            'data' => $budget->fresh(['immeuble', 'createdBy']),
        ], 200);
    }

    public function balances(Request $request)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $users = User::query()
            ->with('role')
            ->whereHas('role', function (Builder $query) {
                $query->whereIn('nom_role', ['copropriétaire', 'coproprietaire', 'proprietaire', 'propriétaire', 'locataire']);
            })
            ->when(!$user->hasAnyRole(['admin', 'comptable', 'syndic']), fn ($query) => $query->where('id', $user->id))
            ->orderBy('name')
            ->get()
            ->map(function (User $payer) {
                $totalCharges = (float) Charge::where('user_id', $payer->id)->sum('montant');
                $totalPaiements = (float) Paiement::where('id_utilisateur', $payer->id)
                    ->where('payment_status', 'succeeded')
                    ->sum('montant');

                return [
                    'user_id' => $payer->id,
                    'name' => $payer->name,
                    'email' => $payer->email,
                    'role' => $payer->role?->nom_role,
                    'total_charges' => $totalCharges,
                    'total_paiements' => $totalPaiements,
                    'solde' => $totalPaiements - $totalCharges,
                ];
            });

        return response()->json(['success' => true, 'data' => $users], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        Budget::findOrFail($id)->delete();

        return response()->json(['success' => true, 'message' => 'Budget supprimé.'], 200);
    }

    private function rules(string $mode = 'required'): array
    {
        return [
            'immeuble_id' => "{$mode}|exists:immeubles,id_immeuble",
            'year' => "nullable|integer|min:2000|max:2100",
            'annee' => "nullable|integer|min:2000|max:2100",
            'type' => "nullable|in:annuel,travaux,exceptionnel,courant",
            'montant_total' => "{$mode}|numeric|min:0.01",
            'description' => 'nullable|string',
            'date_debut' => 'nullable|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'statut' => 'nullable|in:draft,actif,cloture,active,closed',
            'number_of_calls' => 'nullable|integer|min:1|max:24',
            'frequency' => 'nullable|in:monthly,quarterly,yearly,mensuel,trimestriel,annuel',
            'items' => 'nullable|array',
            'items.*.id' => 'nullable|integer|exists:budget_items,id',
            'items.*.libelle' => 'required_with:items|string|max:255',
            'items.*.montant_prevu' => 'required_with:items|numeric|min:0.01',
            'items.*.montant_consomme' => 'nullable|numeric|min:0',
            'items.*.categorie' => 'nullable|string|max:100',
            'items.*.description' => 'nullable|string',
        ];
    }

    private function scopeBudgetsForUser(Builder $query, User $user): void
    {
        if ($user->hasAnyRole(['admin', 'comptable'])) {
            return;
        }

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user);
            return;
        }

        $query->whereHas('charges', fn (Builder $chargeQuery) => $chargeQuery->where('user_id', $user->id));
    }

    private function syncItems(Budget $budget, array $items, bool $replace = false): void
    {
        if ($replace) {
            $budget->items()->delete();
        }

        foreach ($items as $item) {
            $budget->items()->create([
                'libelle' => $item['libelle'],
                'montant_prevu' => $item['montant_prevu'],
                'montant_consomme' => $item['montant_consomme'] ?? 0,
                'categorie' => $item['categorie'] ?? null,
                'description' => $item['description'] ?? null,
            ]);
        }
    }

    /**
     * Throw a ValidationException if the sum of item amounts does not match the budget total.
     * Uses a 0.01 tolerance to handle floating-point rounding.
     */
    private function validateItemsBalance(float $budgetTotal, array $items): void
    {
        if (empty($items)) {
            return;
        }

        $itemsTotal = collect($items)->sum(fn (array $item) => (float) ($item['montant_prevu'] ?? 0));

        if (abs($itemsTotal - $budgetTotal) >= 0.01) {
            $fmt = fn (float $v) => number_format($v, 2, ',', ' ');

            throw ValidationException::withMessages([
                'items' => sprintf(
                    'Le total des postes budgétaires (%s DH) doit être égal au montant total du budget (%s DH). %s',
                    $fmt($itemsTotal),
                    $fmt($budgetTotal),
                    $itemsTotal < $budgetTotal
                        ? sprintf('Reste à répartir : %s DH.', $fmt($budgetTotal - $itemsTotal))
                        : sprintf('Dépassement : %s DH.', $fmt($itemsTotal - $budgetTotal))
                ),
            ]);
        }
    }

    private function normalizeBudgetStatus(string $status): string
    {
        return match ($status) {
            'actif' => 'active',
            'cloture' => 'closed',
            default => $status,
        };
    }

    private function normalizeBudgetFrequency(string $frequency): string
    {
        return match ($frequency) {
            'annuel' => 'yearly',
            'mensuel' => 'monthly',
            'trimestriel' => 'quarterly',
            default => $frequency,
        };
    }

    private function callsForFrequency(string $frequency): int
    {
        return match ($frequency) {
            'monthly' => 12,
            'quarterly' => 4,
            default => 1,
        };
    }
}
