<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Depense;
use Illuminate\Http\Request;

class DepenseController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $depenses = $this->scopeByImmeubleRelation(
            Depense::with('immeuble'),
            $request->user()
        )->paginate(20);

        return response()->json(['success' => true, 'data' => $depenses], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'libelle'      => 'required|string|max:255',
            'description'  => 'nullable|string',
            'montant'      => 'required|numeric|min:0',
            'date_expense' => 'required|date',
            'id_immeuble'  => 'required|exists:immeubles,id_immeuble',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $depense = Depense::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Dépense ajoutée avec succès',
            'data'    => $depense->load('immeuble'),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $depense = $this->scopeByImmeubleRelation(
            Depense::with('immeuble'),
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

        $validated = $request->validate([
            'libelle'      => 'required|string|max:255',
            'description'  => 'nullable|string',
            'montant'      => 'required|numeric|min:0',
            'date_expense' => 'required|date',
            'id_immeuble'  => 'required|exists:immeubles,id_immeuble',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $depense->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Dépense modifiée avec succès',
            'data'    => $depense->load('immeuble'),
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
}
