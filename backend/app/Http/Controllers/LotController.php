<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Immeuble;
use App\Models\Lot;
use Illuminate\Http\Request;

class LotController extends Controller
{
    use ScopesSyndicAccess;

    public function index(Request $request)
    {
        $lots = $this->scopeByImmeubleRelation(
            Lot::with(['immeuble', 'proprietaire', 'locataires']),
            $request->user()
        )->paginate(20);

        return response()->json(['success' => true, 'data' => $lots], 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'numero_lot'      => 'required|string|max:255',
            'type'            => 'required|string|max:255',
            'surface'         => 'required|numeric|min:0',
            'quote_part'      => 'required|numeric|min:0',
            'id_immeuble'     => 'required|exists:immeubles,id_immeuble',
            'id_proprietaire' => 'nullable|exists:users,id',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $lot = Lot::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Lot ajouté avec succès',
            'data'    => $lot->load(['immeuble', 'proprietaire']),
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $lot = $this->scopeByImmeubleRelation(
            Lot::with(['immeuble', 'proprietaire', 'locataires', 'incidents']),
            $request->user()
        )->findOrFail($id);

        return response()->json(['success' => true, 'data' => $lot], 200);
    }

    public function update(Request $request, string $id)
    {
        $lot = $this->scopeByImmeubleRelation(
            Lot::query(),
            $request->user()
        )->findOrFail($id);

        $validated = $request->validate([
            'numero_lot'      => 'required|string|max:255',
            'type'            => 'required|string|max:255',
            'surface'         => 'required|numeric|min:0',
            'quote_part'      => 'required|numeric|min:0',
            'id_immeuble'     => 'required|exists:immeubles,id_immeuble',
            'id_proprietaire' => 'nullable|exists:users,id',
        ]);

        if (!$this->syndicCanAccessImmeuble($request->user(), $validated['id_immeuble'])) {
            return $this->syndicForbiddenResponse();
        }

        $lot->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Lot modifié avec succès',
            'data'    => $lot->load(['immeuble', 'proprietaire']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if ($request->user()->hasRole('syndic')) {
            return response()->json([
                'success' => false,
                'message' => 'Suppression non autorisée pour ce rôle.',
            ], 403);
        }

        $lot = $this->scopeByImmeubleRelation(
            Lot::query(),
            $request->user()
        )->findOrFail($id);
        $lot->delete();

        return response()->json(['success' => true, 'message' => 'Lot supprimé avec succès'], 200);
    }

    public function affecter(Request $request, string $lot)
    {
        $lot = $this->scopeByImmeubleRelation(
            Lot::query(),
            $request->user()
        )->findOrFail($lot);

        if (!is_null($lot->id_proprietaire)) {
            return response()->json([
                'success' => false,
                'message' => 'Ce lot est déjà affecté à un propriétaire.',
            ], 422);
        }

        $validated = $request->validate([
            'id_proprietaire' => 'required|exists:users,id',
        ]);

        $lot->update(['id_proprietaire' => $validated['id_proprietaire']]);

        return response()->json([
            'success' => true,
            'message' => 'Lot affecté avec succès',
            'data'    => $lot->load(['immeuble', 'proprietaire']),
        ], 200);
    }

    public function liberer(Request $request, string $lot)
    {
        $lot = $this->scopeByImmeubleRelation(
            Lot::query(),
            $request->user()
        )->findOrFail($lot);

        if (is_null($lot->id_proprietaire)) {
            return response()->json([
                'success' => false,
                'message' => 'Ce lot n\'est pas affecté à un propriétaire.',
            ], 422);
        }

        $lot->update(['id_proprietaire' => null]);

        return response()->json([
            'success' => true,
            'message' => 'Lot libéré avec succès',
            'data'    => $lot->load('immeuble'),
        ], 200);
    }

    public function getByImmeuble(Request $request, string $immeuble)
    {
        $immeuble = $this->scopeImmeublesForManager(
            Immeuble::query(),
            $request->user()
        )->findOrFail($immeuble);

        $lots = Lot::with(['proprietaire', 'locataires'])
            ->where('id_immeuble', $immeuble->id_immeuble)
            ->paginate(20);

        return response()->json(['success' => true, 'data' => $lots], 200);
    }
}
