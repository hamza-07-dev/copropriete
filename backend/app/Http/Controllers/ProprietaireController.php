<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Proprietaire;
use Illuminate\Http\Request;

class ProprietaireController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $proprietaires = Proprietaire::with(['lots.immeuble', 'user']);

        if ($request->user()->hasRole('syndic')) {
            $proprietaires->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $proprietaires = $proprietaires->paginate(20);

        return response()->json(['success' => true, 'data' => $proprietaires], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nom'       => 'required|string|max:255',
            'prenom'    => 'required|string|max:255',
            'email'     => 'required|email|unique:proprietaires,email',
            'telephone' => 'required|string|max:20',
            'adresse'   => 'nullable|string|max:255',
            'id_user'   => 'nullable|exists:users,id|unique:proprietaires,id_user',
        ]);

        $proprietaire = Proprietaire::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Propriétaire ajouté avec succès',
            'data'    => $proprietaire->load('user'),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $proprietaire = Proprietaire::with(['lots.immeuble', 'user']);

        if ($request->user()->hasRole('syndic')) {
            $proprietaire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $proprietaire = $proprietaire->findOrFail($id);

        return response()->json(['success' => true, 'data' => $proprietaire], 200);
    }

    public function update(Request $request, string $id)
    {
        $proprietaire = Proprietaire::query();

        if ($request->user()->hasRole('syndic')) {
            $proprietaire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $proprietaire = $proprietaire->findOrFail($id);

        $validated = $request->validate([
            'nom'       => 'required|string|max:255',
            'prenom'    => 'required|string|max:255',
            'email'     => 'required|email|unique:proprietaires,email,' . $id . ',id_proprietaire',
            'telephone' => 'required|string|max:20',
            'adresse'   => 'nullable|string|max:255',
            'id_user'   => 'nullable|exists:users,id|unique:proprietaires,id_user,' . $id . ',id_proprietaire',
        ]);

        $proprietaire->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Propriétaire modifié avec succès',
            'data'    => $proprietaire->load('user'),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $proprietaire = Proprietaire::query();

        if ($request->user()->hasRole('syndic')) {
            $proprietaire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $proprietaire = $proprietaire->findOrFail($id);
        $proprietaire->delete();

        return response()->json(['success' => true, 'message' => 'Propriétaire supprimé avec succès'], 200);
    }
}
