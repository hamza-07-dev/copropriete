<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Incident;
use App\Models\Intervention;
use Illuminate\Http\Request;

class IncidentController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $user  = $request->user();
        $query = Incident::with(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions']);

        if ($user->hasRole('admin')) {
            // no scope — full visibility
        } elseif ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user, 'lot.immeuble');
        } elseif ($user->hasRole('prestataire')) {
            $query->where('prestataire_id', $user->id);
        } else {
            $query->where('id_utilisateur', $user->id);
        }

        return response()->json(['success' => true, 'data' => $query->paginate(20)], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'titre'            => 'nullable|string|max:255',
            'description'      => 'required|string',
            'categorie'        => 'required|string|max:100',
            'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
            'date_signalement' => 'required|date',
            'id_lot'           => 'required|exists:lots,id_lot',
        ]);

        if ($request->user()->hasRole('syndic')) {
            $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $request->user());

            if (!$lotQuery->where('id_lot', $validated['id_lot'])->exists()) {
                return $this->syndicForbiddenResponse();
            }
        }

        $validated['id_utilisateur'] = $request->user()->id;
        $validated['statut']         = 'signalé';

        $incident = Incident::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Incident déclaré avec succès',
            'data'    => $incident->load(['utilisateur', 'lot']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::with([
            'utilisateur',
            'prestataire',
            'lot.immeuble',
            'interventions.utilisateur',
            'depenses.immeuble',
            'depenses.prestataire',
        ]);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canView = $user->hasAnyRole(['admin', 'syndic'])
            || $incident->id_utilisateur === $user->id
            || (int) $incident->prestataire_id === $user->id;

        if (!$canView) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json(['success' => true, 'data' => $incident], 200);
    }

    public function update(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        if ($user->hasAnyRole(['admin', 'syndic'])) {
            $request->validate([
                'titre'            => 'nullable|string|max:255',
                'description'      => 'required|string',
                'categorie'        => 'required|string|max:100',
                'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
                'date_signalement' => 'required|date',
                'statut'           => 'required|string|in:signalé,en_cours,résolu',
                'id_lot'           => 'required|exists:lots,id_lot',
            ]);

            if ($user->hasRole('syndic')) {
                $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $user);

                if (!$lotQuery->where('id_lot', $request->input('id_lot'))->exists()) {
                    return $this->syndicForbiddenResponse();
                }
            }

            $incident->update($request->only([
                'titre', 'description', 'categorie', 'priorite', 'date_signalement', 'statut', 'id_lot',
            ]));

        } elseif ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id) {
            $request->validate([
                'statut' => 'required|string|in:en_cours,résolu',
                'note'   => 'nullable|string',
            ]);

            $incident->update($request->only(['statut', 'note']));

        } elseif ($incident->id_utilisateur === $user->id && $incident->statut === 'signalé') {
            $request->validate([
                'titre'            => 'nullable|string|max:255',
                'description'      => 'required|string',
                'categorie'        => 'required|string|max:100',
                'priorite'         => 'nullable|string|in:urgente,haute,normale,basse',
                'date_signalement' => 'required|date',
                'id_lot'           => 'required|exists:lots,id_lot',
            ]);

            if ($user->hasRole('syndic')) {
                $lotQuery = $this->scopeByImmeubleRelation(\App\Models\Lot::query(), $user);

                if (!$lotQuery->where('id_lot', $request->input('id_lot'))->exists()) {
                    return $this->syndicForbiddenResponse();
                }
            }

            $incident->update($request->only([
                'titre', 'description', 'categorie', 'priorite', 'date_signalement', 'id_lot',
            ]));

        } else {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json([
            'success' => true,
            'message' => 'Incident modifié avec succès',
            'data'    => $incident->fresh()->load(['utilisateur', 'prestataire', 'lot.immeuble', 'depenses']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if (!$request->user()->hasRole('admin')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::query();

        if ($request->user()->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $request->user(), 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);
        $incident->delete();

        return response()->json(['success' => true, 'message' => 'Incident supprimé avec succès'], 200);
    }

    // PUT /incidents/{incident}/affecter
    public function affecter(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'syndic'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $incidentQuery = Incident::query();

        if ($request->user()->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $request->user(), 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Impossible d\'affecter un incident déjà résolu.',
            ], 422);
        }

        $validated = $request->validate([
            'prestataire_id' => 'required|exists:users,id',
            'note'           => 'nullable|string',
        ]);

        $incident->update([
            'prestataire_id' => $validated['prestataire_id'],
            'note'           => $validated['note'] ?? null,
            'statut'         => 'en_cours',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Incident affecté au prestataire et mis en cours',
            'data'    => $incident->load(['utilisateur', 'prestataire', 'lot.immeuble', 'depenses']),
        ], 200);
    }

    // PUT /incidents/{incident}/resoudre
    public function resoudre(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canResolve = $user->hasAnyRole(['admin', 'syndic'])
            || ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id);

        if (!$canResolve) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Cet incident est déjà résolu.',
            ], 422);
        }

        if ($incident->statut === 'signalé') {
            return response()->json([
                'success' => false,
                'message' => 'Un incident signalé doit d\'abord être affecté avant d\'être résolu.',
            ], 422);
        }

        $validated = $request->validate([
            'note_resolution' => 'required|string',
        ]);

        $incident->update([
            'statut'          => 'résolu',
            'note_resolution' => $validated['note_resolution'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Incident marqué comme résolu',
            'data'    => $incident->load(['utilisateur', 'prestataire', 'lot.immeuble', 'interventions', 'depenses']),
        ], 200);
    }

    // POST /incidents/{incident}/interventions
    public function addIntervention(Request $request, string $id)
    {
        $user     = $request->user();
        $incidentQuery = Incident::query();

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($incidentQuery, $user, 'lot.immeuble');
        }

        $incident = $incidentQuery->findOrFail($id);

        $canIntervene = $user->hasAnyRole(['admin', 'syndic'])
            || ($user->hasRole('prestataire') && (int) $incident->prestataire_id === $user->id);

        if (!$canIntervene) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        if ($incident->statut === 'résolu') {
            return response()->json([
                'success' => false,
                'message' => 'Impossible d\'ajouter une intervention à un incident déjà résolu.',
            ], 422);
        }

        $validated = $request->validate([
            'description'       => 'required|string',
            'date_intervention' => 'required|date',
            'statut'            => 'required|string|in:planifiée,en_cours,terminée',
            'cout'              => 'nullable|numeric|min:0',
        ]);

        $validated['id_utilisateur'] = auth()->id();
        $validated['id_incident']    = $incident->id_incident;

        $intervention = Intervention::create($validated);

        // Auto-advance incident to en_cours on first intervention
        if ($incident->statut === 'signalé') {
            $incident->update(['statut' => 'en_cours']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Intervention ajoutée avec succès',
            'data'    => [
                'intervention' => $intervention->load('utilisateur'),
                'incident'     => $incident->fresh()->load([
                    'utilisateur',
                    'prestataire',
                    'lot',
                    'depenses',
                    'interventions.utilisateur',
                ]),
            ],
        ], 201);
    }
}
