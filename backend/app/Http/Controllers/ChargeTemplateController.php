<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\ChargeTemplate;
use Illuminate\Http\Request;

class ChargeTemplateController extends Controller
{
    use ScopesSyndicAccess;

    // ── Read ──────────────────────────────────────────────────────────────────

    public function index(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = ChargeTemplate::with('immeuble');

        // Syndic sees only their buildings
        $this->scopeByImmeubleRelation($query, $user);

        // Optional filters
        if ($request->filled('immeuble_id')) {
            $query->where('immeuble_id', $request->integer('immeuble_id'));
        }
        if ($request->has('is_active')) {
            $query->where('is_active', filter_var($request->get('is_active'), FILTER_VALIDATE_BOOLEAN));
        }
        if ($request->filled('charge_kind')) {
            $query->where('charge_kind', $request->get('charge_kind'));
        }
        if ($request->filled('category')) {
            $query->where('category', $request->get('category'));
        }

        $templates = $query->orderBy('title')->get();

        return response()->json(['success' => true, 'data' => $templates], 200);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'syndic', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = ChargeTemplate::with(['immeuble', 'charges' => fn($q) => $q->latest()->limit(10)]);

        $this->scopeByImmeubleRelation($query, $user);

        $template = $query->findOrFail($id);

        return response()->json(['success' => true, 'data' => $template], 200);
    }

    // ── Write ─────────────────────────────────────────────────────────────────

    public function store(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate([
            'immeuble_id'     => 'required|exists:immeubles,id_immeuble',
            'title'           => 'required|string|max:255',
            'description'     => 'nullable|string',
            'base_amount'     => 'required|numeric|min:0',
            'due_day'         => 'nullable|integer|min:1|max:28',
            'charge_kind'     => 'required|in:fixed,variable,exceptional',
            'category'        => 'required|in:water,electricity,parking,internet,syndic,maintenance,repair,other',
            'recurrence'      => 'required|in:monthly,quarterly,yearly,none',
            'allocation_mode' => 'required|in:equal,tantiemes,by_lot,custom',
            'payer_type'      => 'required|in:proprietaire,locataire,mixed',
            'is_active'       => 'boolean',
        ]);

        $template = ChargeTemplate::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Modèle de charge créé avec succès',
            'data'    => $template->load('immeuble'),
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = ChargeTemplate::query();
        $template = $query->findOrFail($id);

        $validated = $request->validate([
            'immeuble_id'     => 'sometimes|exists:immeubles,id_immeuble',
            'title'           => 'sometimes|string|max:255',
            'description'     => 'nullable|string',
            'base_amount'     => 'sometimes|numeric|min:0',
            'due_day'         => 'nullable|integer|min:1|max:28',
            'charge_kind'     => 'sometimes|in:fixed,variable,exceptional',
            'category'        => 'sometimes|in:water,electricity,parking,internet,syndic,maintenance,repair,other',
            'recurrence'      => 'sometimes|in:monthly,quarterly,yearly,none',
            'allocation_mode' => 'sometimes|in:equal,tantiemes,by_lot,custom',
            'payer_type'      => 'sometimes|in:locataire,proprietaire,mixed',
            'is_active'       => 'sometimes|boolean',
        ]);

        $template->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Modèle de charge mis à jour avec succès',
            'data'    => $template->load('immeuble'),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = ChargeTemplate::query();
        $template = $query->findOrFail($id);

        // Soft-block: refuse deletion if charge instances exist — deactivate instead
        if ($template->charges()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Ce modèle a des charges liées. Désactivez-le (is_active=false) plutôt que de le supprimer.',
            ], 422);
        }

        $template->delete();

        return response()->json(['success' => true, 'message' => 'Modèle de charge supprimé avec succès'], 200);
    }
}
