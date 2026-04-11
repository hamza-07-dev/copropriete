<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Immeuble;
use Illuminate\Http\Request;

class ImmeubleController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $immeubles = $this->scopeImmeublesForManager(
            Immeuble::with('syndic'),
            $request->user()
        )->paginate(20);

        return response()->json(['success' => true, 'data' => $immeubles], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nom'                  => 'required|string|max:255',
            'adresse'              => 'required|string|max:255',
            'nombre_etages'        => 'required|integer|min:1',
            'equipements_communs'  => 'nullable|string',
            'id_syndic'            => 'nullable|exists:users,id',
        ]);

        if ($request->user()->hasRole('syndic')) {
            $validated['id_syndic'] = $request->user()->id;
        }

        $immeuble = Immeuble::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Immeuble ajouté avec succès',
            'data'    => $immeuble->load('syndic'),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $immeuble = $this->scopeImmeublesForManager(
            Immeuble::with(['syndic', 'lots', 'charges', 'depenses', 'documents']),
            $request->user()
        )->findOrFail($id);

        return response()->json(['success' => true, 'data' => $immeuble], 200);
    }

    public function update(Request $request, string $id)
    {
        $immeuble = $this->scopeImmeublesForManager(
            Immeuble::query(),
            $request->user()
        )->findOrFail($id);

        $validated = $request->validate([
            'nom'                  => 'required|string|max:255',
            'adresse'              => 'required|string|max:255',
            'nombre_etages'        => 'required|integer|min:1',
            'equipements_communs'  => 'nullable|string',
            'id_syndic'            => 'nullable|exists:users,id',
        ]);

        if ($request->user()->hasRole('syndic')) {
            $validated['id_syndic'] = $request->user()->id;
        }

        $immeuble->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Immeuble modifié avec succès',
            'data'    => $immeuble->load('syndic'),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $immeuble = $this->scopeImmeublesForManager(
            Immeuble::query(),
            $request->user()
        )->findOrFail($id);
        $immeuble->delete();

        return response()->json(['success' => true, 'message' => 'Immeuble supprimé avec succès'], 200);
    }
}
