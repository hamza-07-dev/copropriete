<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Charge;
use App\Services\Billing\AutomaticPaymentService;
use App\Services\Billing\BillingAccessService;
use App\Services\Billing\ChargeStatusService;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ChargeController extends Controller
{
    use ScopesSyndicAccess;

    // ── Read ──────────────────────────────────────────────────────────────────

    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Charge::with(['immeuble', 'lot', 'template', 'budget', 'user.role', 'createdBy']);

        $this->scopeChargesForUser($query, $user);

        // ── Optional filters ──────────────────────────────────────────────────
        if ($request->filled('status')) {
            $query->where('status', $this->normalizeChargeStatus($request->get('status')));
        }
        if ($request->filled('statut')) {
            $query->where('status', $this->normalizeChargeStatus($request->get('statut')));
        }
        if ($request->filled('charge_kind')) {
            $query->where('charge_kind', $request->get('charge_kind'));
        }
        if ($request->filled('category')) {
            $query->where('category', $request->get('category'));
        }
        if ($request->filled('immeuble_id')) {
            $query->where('id_immeuble', $request->integer('immeuble_id'));
        }
        if ($request->filled('lot_id')) {
            $query->where('lot_id', $request->integer('lot_id'));
        }
        if ($request->filled('period_label')) {
            $query->where('period_label', $request->get('period_label'));
        }
        if ($request->filled('source_type')) {
            $query->where('source_type', $request->get('source_type'));
        }

        $charges = $query
            ->orderByDesc('date_charge')
            ->paginate((int) $request->get('per_page', 20));

        return response()->json(['success' => true, 'data' => $charges], 200);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Charge::with(['immeuble', 'lot', 'template', 'budget', 'incident', 'user.role', 'createdBy', 'paiements.utilisateur']);

        $this->scopeChargesForUser($query, $user);

        $charge = $query->findOrFail($id);

        return response()->json(['success' => true, 'data' => $charge], 200);
    }

    // ── Write ─────────────────────────────────────────────────────────────────

    public function store(
        Request $request,
        CommunicationRecipientService $recipients,
        EmailNotificationService $emailNotifications,
        AutomaticPaymentService $automaticPayments
    )
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate([
            // Legacy required fields
            'libelle'      => 'required|string|max:255',
            'montant'      => 'required|numeric|min:0',
            'date_charge'  => 'required|date',
            'id_immeuble'  => 'required|exists:immeubles,id_immeuble',
            // Legacy optional
            'description'  => 'nullable|string',
            'type_charge'  => 'nullable|string|max:100',
            'periode'      => 'nullable|string|max:100',
            // New optional fields
            'template_id'  => 'nullable|exists:charge_templates,id',
            'lot_id'       => 'nullable|exists:lots,id_lot',
            'budget_id'    => 'nullable|exists:budgets,id',
            'user_id'      => 'nullable|exists:users,id',
            'incident_id'  => 'nullable|exists:incidents,id_incident',
            'period_label' => 'nullable|string|max:20',
            'due_date'     => 'nullable|date',
            'charge_kind'  => 'nullable|in:fixed,variable,exceptional,courant,travaux',
            'charge_type'  => 'nullable|in:courante,exceptionnelle',
            'category'     => 'nullable|in:water,electricity,parking,internet,syndic,maintenance,repair,other',
            'source_type'  => 'nullable|in:auto,manual',
            'status'       => 'nullable|in:draft,published,partially_paid,paid,overdue,cancelled,en_attente,payee,en_retard,brouillon,annulee',
            'statut'       => 'nullable|in:en_attente,payee,en_retard,brouillon,annulee',
            'notes'        => 'nullable|string',
        ]);

        $validated['description'] = $validated['description'] ?? '';
        $this->normalizeChargeStatusPayload($validated);
        $this->resolvePayerForLotCharge($validated);
        $validated['created_by_user_id'] = $user->id;
        $charge = Charge::create($validated);
        app(ChargeStatusService::class)->sync($charge, ($charge->status ?? null) === 'draft');
        $charge = $charge->fresh(['immeuble', 'lot', 'template', 'budget', 'user.role']);

        if (($charge->status ?? null) !== 'draft') {
            $automaticPayments->createForCharge($charge, $user);

            $emailNotifications->sendChargeCreated(
                $charge,
                $recipients->chargeRecipients($charge)
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Charge ajoutée avec succès',
            'data'    => $charge,
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Charge::query();
        $charge = $query->findOrFail($id);

        $validated = $request->validate([
            'libelle'      => 'sometimes|string|max:255',
            'montant'      => 'sometimes|numeric|min:0',
            'date_charge'  => 'sometimes|date',
            'id_immeuble'  => 'sometimes|exists:immeubles,id_immeuble',
            'description'  => 'nullable|string',
            'type_charge'  => 'nullable|string|max:100',
            'periode'      => 'nullable|string|max:100',
            'template_id'  => 'nullable|exists:charge_templates,id',
            'lot_id'       => 'nullable|exists:lots,id_lot',
            'budget_id'    => 'nullable|exists:budgets,id',
            'user_id'      => 'nullable|exists:users,id',
            'incident_id'  => 'nullable|exists:incidents,id_incident',
            'period_label' => 'nullable|string|max:20',
            'due_date'     => 'nullable|date',
            'charge_kind'  => 'nullable|in:fixed,variable,exceptional,courant,travaux',
            'charge_type'  => 'nullable|in:courante,exceptionnelle',
            'category'     => 'nullable|in:water,electricity,parking,internet,syndic,maintenance,repair,other',
            'source_type'  => 'nullable|in:auto,manual',
            'status'       => 'nullable|in:draft,published,partially_paid,paid,overdue,cancelled,en_attente,payee,en_retard,brouillon,annulee',
            'statut'       => 'nullable|in:en_attente,payee,en_retard,brouillon,annulee',
            'notes'        => 'nullable|string',
        ]);

        if (array_key_exists('description', $validated)) {
            $validated['description'] = $validated['description'] ?? '';
        }

        $this->normalizeChargeStatusPayload($validated);
        $this->resolvePayerForLotCharge($validated, $charge);
        $charge->update($validated);
        app(ChargeStatusService::class)->sync($charge->fresh(), ($charge->fresh()->status ?? null) === 'draft');

        return response()->json([
            'success' => true,
            'message' => 'Charge modifiée avec succès',
            'data'    => $charge->load(['immeuble', 'lot', 'template', 'budget', 'user.role']),
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $charge = Charge::query()->findOrFail($id);

        if ($charge->paiements()->where('payment_status', 'succeeded')->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Impossible de supprimer une charge ayant des paiements confirmés. Annulez-la plutôt (status=cancelled).',
            ], 422);
        }

        $charge->delete();

        return response()->json(['success' => true, 'message' => 'Charge supprimée avec succès'], 200);
    }

    // ── Private scoping ───────────────────────────────────────────────────────

    private function scopeChargesForUser($query, $user): void
    {
        if ($user->hasAnyRole(['admin', 'comptable'])) {
            return; // Full access
        }

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user);
            return;
        }

        if ($user->hasRole('proprietaire')) {
            // See charges for their lots (lot-specific) OR their buildings (building-wide, lot_id=null)
            $access = app(BillingAccessService::class);
            $immeubleIds = $access->residentImmeubleIds($user);
            $lotIds = $access->residentLotIds($user);

            if ($immeubleIds->isEmpty()) {
                $query->whereRaw('1 = 0');
                return;
            }

            $query->where(function ($q) use ($immeubleIds, $lotIds, $user) {
                $q->where('user_id', $user->id)
                  ->orWhere(function ($inner) use ($immeubleIds, $lotIds) {
                      $inner->whereIn('id_immeuble', $immeubleIds->all())
                          ->where(function ($q2) use ($lotIds) {
                              $q2->whereNull('lot_id')
                                 ->orWhereIn('lot_id', $lotIds->isEmpty() ? [0] : $lotIds->all());
                          })
                          ->where(function ($q3) {
                              $q3->whereNull('template_id')
                                 ->orWhereHas('template', function ($tq) {
                                     $tq->whereIn('payer_type', ['proprietaire', 'mixed']);
                                 });
                          });
                  });
            });
            return;
        }

        if ($user->hasRole('locataire')) {
            $query->where('user_id', $user->id);
            return;
        }

        $query->whereRaw('1 = 0');
    }

    private function resolvePayerForLotCharge(array &$validated, ?Charge $existing = null): void
    {
        $lotId = array_key_exists('lot_id', $validated)
            ? $validated['lot_id']
            : $existing?->lot_id;

        if (!$lotId) {
            if (array_key_exists('lot_id', $validated) && $validated['lot_id'] === null) {
                $validated['user_id'] = null;
            }

            return;
        }

        $lot = \App\Models\Lot::with(['proprietaire', 'locations.locataire.user'])
            ->findOrFail($lotId);

        if (
            array_key_exists('id_immeuble', $validated) &&
            (int) $validated['id_immeuble'] !== (int) $lot->id_immeuble
        ) {
            throw ValidationException::withMessages([
                'lot_id' => 'Le lot sélectionné ne correspond pas à cet immeuble.',
            ]);
        }

        $validated['id_immeuble'] = $lot->id_immeuble;
        $validated['user_id'] = app(BillingAccessService::class)
            ->resolveDefaultPayerForLot($lot)?->id;
    }

    private function normalizeChargeStatusPayload(array &$validated): void
    {
        if (array_key_exists('statut', $validated) && !array_key_exists('status', $validated)) {
            $validated['status'] = $validated['statut'];
        }

        unset($validated['statut']);

        if (array_key_exists('status', $validated)) {
            $validated['status'] = $this->normalizeChargeStatus($validated['status']);
        }
    }

    private function normalizeChargeStatus(string $status): string
    {
        return match ($status) {
            'en_attente' => 'published',
            'payee', 'payé', 'payée' => 'paid',
            'en_retard' => 'overdue',
            'brouillon' => 'draft',
            'annulee', 'annulée' => 'cancelled',
            default => $status,
        };
    }
}
