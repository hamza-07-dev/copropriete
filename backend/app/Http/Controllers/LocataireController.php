<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Locataire;
use Illuminate\Http\Request;

class LocataireController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $locataires = Locataire::with('lots');

        if ($request->user()->hasRole('syndic')) {
            $locataires->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $locataires = $locataires->paginate(20);

        return response()->json(['success' => true, 'data' => $locataires], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nom'       => 'required|string|max:255',
            'prenom'    => 'required|string|max:255',
            'email'     => 'required|email|unique:locataires,email',
            'telephone' => 'required|string|max:20',
            'adresse'   => 'nullable|string|max:255',
        ]);

        $locataire = Locataire::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Locataire ajouté avec succès',
            'data'    => $locataire,
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $locataire = Locataire::with(['lots.immeuble']);

        if ($request->user()->hasRole('syndic')) {
            $locataire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $locataire = $locataire->findOrFail($id);

        return response()->json(['success' => true, 'data' => $locataire], 200);
    }

    public function update(Request $request, string $id)
    {
        $locataire = Locataire::query();

        if ($request->user()->hasRole('syndic')) {
            $locataire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $locataire = $locataire->findOrFail($id);

        $validated = $request->validate([
            'nom'       => 'required|string|max:255',
            'prenom'    => 'required|string|max:255',
            'email'     => 'required|email|unique:locataires,email,' . $id . ',id_locataire',
            'telephone' => 'required|string|max:20',
            'adresse'   => 'nullable|string|max:255',
        ]);

        $locataire->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Locataire modifié avec succès',
            'data'    => $locataire,
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $locataire = Locataire::query();

        if ($request->user()->hasRole('syndic')) {
            $locataire->whereHas('lots.immeuble', function ($q) use ($request) {
                $q->where('id_syndic', $request->user()->id);
            });
        }

        $locataire = $locataire->findOrFail($id);
        $locataire->delete();

        return response()->json(['success' => true, 'message' => 'Locataire supprimé avec succès'], 200);
    }
}
