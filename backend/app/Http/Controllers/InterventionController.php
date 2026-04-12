<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Intervention;
use App\Services\Billing\BudgetConsumptionService;
use Illuminate\Http\Request;

class InterventionController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user  = $request->user();
        $query = Intervention::with(['utilisateur', 'incident.lot']);

        // Prestataire sees only interventions on incidents assigned to them
        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user, 'incident.lot.immeuble');
        } elseif ($user->hasRole('prestataire')) {
            $query->whereHas('incident', fn($q) => $q->where('prestataire_id', $user->id));
        } elseif (!$user->hasAnyRole(['admin', 'syndic'])) {
            // Other non-privileged roles see only their own interventions
            $query->where('id_utilisateur', $user->id);
        }

        return response()->json(['success' => true, 'data' => $query->paginate(20)], 200);
    }

    public function store(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic', 'prestataire'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate([
            'date_intervention' => 'required|date',
            'statut'            => 'required|string|in:planifiée,en_cours,terminée,brouillon,soumise,validée,rejetée',
            'cout'              => 'nullable|numeric|min:0',
            'description'       => 'nullable|string',
            'notes'             => 'nullable|string',
            'status_suggestion' => 'nullable|string|in:en_cours,terminee,terminée',
            'id_incident'       => 'required|exists:incidents,id_incident',
        ]);

        if ($user->hasRole('syndic')) {
            $incidentQuery = $this->scopeByImmeubleRelation(
                \App\Models\Incident::query(),
                $user,
                'lot.immeuble'
            );

            if (!$incidentQuery->where('id_incident', $validated['id_incident'])->exists()) {
                return $this->syndicForbiddenResponse();
            }
        }

        // Prestataire can only add interventions to incidents assigned to them
        if ($user->hasRole('prestataire')) {
            $incident = \App\Models\Incident::find($validated['id_incident']);
            if (!$incident || (int) $incident->prestataire_id !== $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'Vous ne pouvez intervenir que sur les incidents qui vous sont affectés.',
                ], 403);
            }
        }

        $validated['id_utilisateur'] = $user->id;

        $intervention = Intervention::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Intervention ajoutée avec succès',
            'data'    => $intervention->load(['utilisateur', 'incident']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $user         = $request->user();
        $interventionQuery = Intervention::with(['utilisateur', 'incident.lot.immeuble']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($interventionQuery, $user, 'incident.lot.immeuble');
        }

        $intervention = $interventionQuery->findOrFail($id);

        $canView = $user->hasAnyRole(['admin', 'syndic'])
            || $intervention->id_utilisateur === $user->id
            || (int) optional($intervention->incident)->prestataire_id === $user->id;

        if (!$canView) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json(['success' => true, 'data' => $intervention], 200);
    }

    public function update(Request $request, string $id, BudgetConsumptionService $budgetConsumption)
    {
        $user         = $request->user();
        $interventionQuery = Intervention::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($interventionQuery, $user, 'incident.lot.immeuble');
        }

        $intervention = $interventionQuery->findOrFail($id);

        $canEdit = $user->hasAnyRole(['admin', 'syndic'])
            || ($user->hasRole('prestataire') && (int) optional($intervention->incident)->prestataire_id === $user->id);

        if (!$canEdit) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate([
            'date_intervention' => 'required|date',
            'statut'            => 'required|string|in:planifiée,en_cours,terminée,brouillon,soumise,validée,rejetée',
            'cout'              => 'nullable|numeric|min:0',
            'description'       => 'nullable|string',
            'notes'             => 'nullable|string',
            'status_suggestion' => 'nullable|string|in:en_cours,terminee,terminée',
        ]);

        $oldStatut = $intervention->statut;
        $intervention->update($validated);

        // When an admin/syndic directly sets statut to 'validée' via this endpoint,
        // auto-create the depense using BudgetConsumptionService (same logic as validateIntervention).
        // This handles edits from the standalone intervention list.
        if ($user->hasAnyRole(['admin', 'syndic'])
            && isset($validated['statut'])
            && $validated['statut'] === 'validée'
            && $oldStatut !== 'validée'
        ) {
            $fresh = $intervention->fresh(['incident.lot.immeuble', 'incident.prestataire']);
            $incident = $fresh?->incident;

            if ($incident && (float) ($fresh->cout ?? 0) > 0) {
                $immeubleId = $incident->lot?->id_immeuble;
                $budget = $immeubleId ? $budgetConsumption->resolveActiveBudget((int) $immeubleId) : null;

                if ($budget) {
                    try {
                        $budgetConsumption->createFromValidatedIntervention(
                            $incident,
                            $fresh,
                            $user,
                            $budget,
                            null
                        );
                    } catch (\Throwable) {
                        // Non-fatal: depense creation failed (e.g. budget mismatch).
                        // Intervention is already saved; log and continue.
                        \Illuminate\Support\Facades\Log::warning(
                            "InterventionController: depense creation skipped for intervention #{$fresh->id_intervention}."
                        );
                    }
                }
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Intervention modifiée avec succès',
            'data'    => $intervention->load(['utilisateur', 'incident']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $user         = $request->user();
        $interventionQuery = Intervention::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($interventionQuery, $user, 'incident.lot.immeuble');
        }

        $intervention = $interventionQuery->findOrFail($id);

        if (!$user->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $intervention->delete();

        return response()->json(['success' => true, 'message' => 'Intervention supprimée avec succès'], 200);
    }
}
