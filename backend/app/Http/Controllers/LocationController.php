<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Location;
use Illuminate\Http\Request;

class LocationController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $locations = $this->scopeByImmeubleRelation(
            Location::with(['locataire', 'lot.immeuble']),
            $request->user(),
            'lot.immeuble'
        )->paginate(20);

        return response()->json(['success' => true, 'data' => $locations], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'id_lot'       => 'required|exists:lots,id_lot',
            'id_locataire' => 'required|exists:locataires,id_locataire',
            'date_entree'  => 'required|date',
            'date_sortie'  => 'nullable|date|after_or_equal:date_entree',
        ]);

        $lotQuery = $this->scopeByImmeubleRelation(
            \App\Models\Lot::query(),
            $request->user()
        );

        if (!$lotQuery->where('id_lot', $validated['id_lot'])->exists()) {
            return $this->syndicForbiddenResponse();
        }

        $location = Location::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Location ajoutée avec succès',
            'data'    => $location->load(['locataire', 'lot']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $location = $this->scopeByImmeubleRelation(
            Location::with(['locataire', 'lot.immeuble']),
            $request->user(),
            'lot.immeuble'
        )->findOrFail($id);

        return response()->json(['success' => true, 'data' => $location], 200);
    }

    public function update(Request $request, string $id)
    {
        $location = $this->scopeByImmeubleRelation(
            Location::query(),
            $request->user(),
            'lot.immeuble'
        )->findOrFail($id);

        $validated = $request->validate([
            'id_lot'       => 'required|exists:lots,id_lot',
            'id_locataire' => 'required|exists:locataires,id_locataire',
            'date_entree'  => 'required|date',
            'date_sortie'  => 'nullable|date|after_or_equal:date_entree',
        ]);

        $lotQuery = $this->scopeByImmeubleRelation(
            \App\Models\Lot::query(),
            $request->user()
        );

        if (!$lotQuery->where('id_lot', $validated['id_lot'])->exists()) {
            return $this->syndicForbiddenResponse();
        }

        $location->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Location modifiée avec succès',
            'data'    => $location->load(['locataire', 'lot']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $location = $this->scopeByImmeubleRelation(
            Location::query(),
            $request->user(),
            'lot.immeuble'
        )->findOrFail($id);
        $location->delete();

        return response()->json(['success' => true, 'message' => 'Location supprimée avec succès'], 200);
    }
}
