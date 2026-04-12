<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Depense;
use App\Models\Incident;
use Illuminate\Http\Request;

class DepenseController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $depenses = $this->scopeByImmeubleRelation(
            Depense::with(['immeuble', 'incident.prestataire', 'prestataire', 'createdBy']),
            $request->user()
        )
            ->when($request->filled('incident_id'), fn ($query) => $query->where('incident_id', $request->integer('incident_id')))
            ->orderByDesc('date_expense')
            ->orderByDesc('created_at')
            ->paginate((int) $request->get('per_page', 20));

        return response()->json(['success' => true, 'data' => $depenses], 200);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        if (!empty($validated['incident_id'])) {
            $incident = Incident::with('lot')->findOrFail($validated['incident_id']);

            if ((int) $incident->lot?->id_immeuble !== (int) $validated['id_immeuble']) {
                return response()->json([
                    'success' => false,
                    'message' => 'La dépense doit être liée au même immeuble que l incident.',
                ], 422);
            }
        }

        $validated['created_by_user_id'] = $request->user()->id;

        $depense = Depense::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Dépense ajoutée avec succès',
            'data'    => $depense->load(['immeuble', 'incident', 'prestataire', 'createdBy']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $depense = $this->scopeByImmeubleRelation(
            Depense::with(['immeuble', 'incident.prestataire', 'prestataire', 'createdBy']),
            $request->user()
        )->findOrFail($id);

        return response()->json(['success' => true, 'data' => $depense], 200);
    }

    public function update(Request $request, string $id)
    {
        $depense = $this->scopeByImmeubleRelation(
            Depense::query(),
            $request->user()
        )->findOrFail($id);

        $validated = $this->validatePayload($request);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        if (!empty($validated['incident_id'])) {
            $incident = Incident::with('lot')->findOrFail($validated['incident_id']);

            if ((int) $incident->lot?->id_immeuble !== (int) $validated['id_immeuble']) {
                return response()->json([
                    'success' => false,
                    'message' => 'La dépense doit être liée au même immeuble que l incident.',
                ], 422);
            }
        }

        $depense->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Dépense modifiée avec succès',
            'data'    => $depense->load(['immeuble', 'incident', 'prestataire', 'createdBy']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $depense = $this->scopeByImmeubleRelation(
            Depense::query(),
            $request->user()
        )->findOrFail($id);
        $depense->delete();

        return response()->json(['success' => true, 'message' => 'Dépense supprimée avec succès'], 200);
    }

    private function validatePayload(Request $request): array
    {
        $payload = $request->all();

        if (!isset($payload['libelle']) && isset($payload['titre'])) {
            $payload['libelle'] = $payload['titre'];
        }

        if (!isset($payload['date_expense']) && isset($payload['date_depense'])) {
            $payload['date_expense'] = $payload['date_depense'];
        }

        if (!isset($payload['id_immeuble']) && isset($payload['immeuble_id'])) {
            $payload['id_immeuble'] = $payload['immeuble_id'];
        }

        $request->replace($payload);

        $validated = $request->validate([
            'libelle'            => 'required|string|max:255',
            'description'        => 'nullable|string',
            'montant'            => 'required|numeric|min:0',
            'categorie'          => 'nullable|string|max:100',
            'date_expense'       => 'required|date',
            'id_immeuble'        => 'required|exists:immeubles,id_immeuble',
            'incident_id'        => 'nullable|exists:incidents,id_incident',
            'prestataire_id'     => 'nullable|exists:users,id',
            'created_by_user_id' => 'nullable|exists:users,id',
        ]);

        $validated['description'] = trim((string) ($validated['description'] ?? ''));

        return $validated;
    }
}
