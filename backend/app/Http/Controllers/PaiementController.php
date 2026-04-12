<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Paiement;
use App\Models\User;
use App\Services\Billing\PayPalPaymentService;
use App\Services\Billing\PaymentService;
use Illuminate\Http\Request;

class PaiementController extends Controller
{
    use ScopesSyndicAccess;

    public function __construct(
        private readonly PaymentService $paymentService,
        private readonly PayPalPaymentService $payPalPaymentService
    ) {
    }

    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Paiement::with(['utilisateur.role', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'createdBy', 'validatedBy']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user, 'charge.immeuble');
        } elseif (!$user->hasAnyRole(['admin', 'comptable'])) {
            $query->where('id_utilisateur', $user->id);
        }

        if ($request->filled('payment_status')) {
            $query->where('payment_status', $request->get('payment_status'));
        }
        if ($request->filled('id_charge')) {
            $query->where('id_charge', $request->integer('id_charge'));
        }
        if ($request->filled('mode_paiement')) {
            $query->where('mode_paiement', $request->get('mode_paiement'));
        }

        $paiements = $query
            ->orderByDesc('paid_at')
            ->orderByDesc('created_at')
            ->paginate((int) $request->get('per_page', 20));

        return response()->json(['success' => true, 'data' => $paiements], 200);
    }

    public function financePayers(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $users = User::with('role')
            ->whereHas('role', function ($query) {
                $query->whereIn('nom_role', ['copropriétaire', 'coproprietaire', 'proprietaire', 'propriétaire', 'locataire']);
            })
            ->orderBy('name')
            ->get()
            ->map(fn (User $payer) => [
                'id' => $payer->id,
                'name' => $payer->name,
                'email' => $payer->email,
                'role' => $payer->role?->nom_role === 'copropriétaire' ? 'proprietaire' : $payer->role?->nom_role,
            ]);

        return response()->json(['success' => true, 'data' => $users], 200);
    }

    public function show(Request $request, string $id)
    {
        $user = $request->user();

        if ($user->hasRole('prestataire')) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $query = Paiement::with(['utilisateur.role', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'createdBy', 'validatedBy']);

        if ($user->hasRole('syndic')) {
            $this->scopeByImmeubleRelation($query, $user, 'charge.immeuble');
        }

        $paiement = $query->findOrFail($id);

        if (
            !$user->hasAnyRole(['admin', 'syndic', 'comptable']) &&
            (int) $paiement->id_utilisateur !== (int) $user->id
        ) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        return response()->json(['success' => true, 'data' => $paiement], 200);
    }

    public function store(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['proprietaire', 'locataire', 'admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $this->normalizePaymentPayload($request);

        $validated = $request->validate([
            'montant' => 'required|numeric|min:0.01',
            'date_paiement' => 'nullable|date',
            'mode_paiement' => 'required|string|in:cash,virement,cheque',
            'id_charge' => 'required|exists:charges,id_charge',
            'id_utilisateur' => 'nullable|exists:users,id',
            'reference' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:2000',
        ], $this->validationMessages());

        if ($user->hasAnyRole(['admin', 'comptable']) && empty($validated['id_utilisateur'])) {
            return response()->json([
                'success' => false,
                'message' => 'Le payeur est obligatoire pour un enregistrement comptable.',
            ], 422);
        }

        $paiement = $this->paymentService->createManualDeclaration($validated, $user);

        return response()->json([
            'success' => true,
            'message' => 'Paiement déclaré. Validation comptable requise.',
            'data' => $paiement,
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $paiement = Paiement::query()->findOrFail($id);

        $this->normalizePaymentPayload($request);

        $validated = $request->validate([
            'montant' => 'sometimes|numeric|min:0.01',
            'date_paiement' => 'sometimes|date',
            'statut' => 'nullable|string|in:payé,impayé,en_attente',
            'mode_paiement' => 'sometimes|string|in:cash,virement,cheque,paypal,prelevement_auto',
            'id_charge' => 'sometimes|exists:charges,id_charge',
            'id_utilisateur' => 'sometimes|exists:users,id',
            'payment_status' => 'sometimes|in:pending_manual_validation,pending_online,succeeded,failed,rejected,refunded',
            'reference' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:2000',
            'paypal_order_id' => 'nullable|string|max:255',
            'paypal_capture_id' => 'nullable|string|max:255',
        ], $this->validationMessages());

        $updated = $this->paymentService->update($paiement, $validated, $user);

        return response()->json([
            'success' => true,
            'message' => 'Paiement mis à jour avec succès',
            'data' => $updated,
        ], 200);
    }

    public function destroy(Request $request, string $id)
    {
        if (!$request->user()->hasAnyRole(['admin', 'comptable'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $paiement = Paiement::query()->findOrFail($id);

        if ($paiement->payment_status === 'succeeded') {
            return response()->json([
                'success' => false,
                'message' => 'Impossible de supprimer un paiement confirmé. Émettez un remboursement plutôt.',
            ], 422);
        }

        $charge = $paiement->charge;
        $paiement->delete();

        if ($charge) {
            $charge->syncStatus();
        }

        return response()->json(['success' => true, 'message' => 'Paiement supprimé avec succès'], 200);
    }

    public function confirmManual(Request $request, string $id)
    {
        $paiement = Paiement::query()->findOrFail($id);
        $confirmed = $this->paymentService->confirmManual($paiement, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Paiement validé avec succès',
            'data' => $confirmed,
        ], 200);
    }

    public function rejectManual(Request $request, string $id)
    {
        $validated = $request->validate([
            'notes' => 'nullable|string|max:2000',
        ]);

        $paiement = Paiement::query()->findOrFail($id);
        $rejected = $this->paymentService->rejectManual($paiement, $request->user(), $validated['notes'] ?? null);

        return response()->json([
            'success' => true,
            'message' => 'Paiement rejeté',
            'data' => $rejected,
        ], 200);
    }

    public function paypalConfig()
    {
        return response()->json([
            'success' => true,
            'data' => $this->payPalPaymentService->publicConfig(),
        ], 200);
    }

    public function createPayPalOrder(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'id_charge' => 'required|exists:charges,id_charge',
        ]);

        $result = $this->payPalPaymentService->createOrder((int) $validated['id_charge'], $user);

        return response()->json([
            'success' => true,
            'message' => 'Ordre PayPal créé avec succès',
            'data' => $result,
        ], 201);
    }

    public function capturePayPalOrder(Request $request)
    {
        $validated = $request->validate([
            'order_id' => 'required|string',
        ]);

        $paiement = $this->payPalPaymentService->captureOrder($validated['order_id'], $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Paiement PayPal confirmé',
            'data' => $paiement,
        ], 200);
    }

    public function paypalWebhook(Request $request)
    {
        $this->payPalPaymentService->handleWebhook(
            $request->getContent(),
            [
                'paypal-auth-algo' => $request->header('PAYPAL-AUTH-ALGO'),
                'paypal-cert-url' => $request->header('PAYPAL-CERT-URL'),
                'paypal-transmission-id' => $request->header('PAYPAL-TRANSMISSION-ID'),
                'paypal-transmission-sig' => $request->header('PAYPAL-TRANSMISSION-SIG'),
                'paypal-transmission-time' => $request->header('PAYPAL-TRANSMISSION-TIME'),
            ]
        );

        return response()->json(['received' => true], 200);
    }

    private function normalizePaymentPayload(Request $request): void
    {
        $payload = $request->all();

        if (isset($payload['mode_paiement'])) {
            $payload['mode_paiement'] = match ($payload['mode_paiement']) {
                'espèces', 'especes', 'cash' => 'cash',
                'chèque', 'cheque' => 'cheque',
                'prélèvement automatique', 'prelevement automatique', 'prelevement_auto', 'auto' => 'prelevement_auto',
                default => $payload['mode_paiement'],
            };
        }

        foreach (['reference', 'notes', 'date_paiement'] as $field) {
            if (array_key_exists($field, $payload) && $payload[$field] === '') {
                $payload[$field] = null;
            }
        }

        $request->replace($payload);
    }

    private function validationMessages(): array
    {
        return [
            'montant.required' => 'Le montant est obligatoire.',
            'montant.numeric' => 'Le montant doit être un nombre valide.',
            'montant.min' => 'Le montant doit être supérieur à 0.',
            'date_paiement.date' => 'La date de déclaration est invalide.',
            'mode_paiement.required' => 'Le mode de paiement est obligatoire.',
            'mode_paiement.in' => 'Le mode de paiement doit être espèces, virement ou chèque.',
            'id_charge.required' => 'La charge est obligatoire.',
            'id_charge.exists' => 'La charge sélectionnée est introuvable.',
            'id_utilisateur.exists' => 'Le payeur sélectionné est introuvable.',
            'reference.max' => 'La référence ne doit pas dépasser 100 caractères.',
            'notes.max' => 'La note ne doit pas dépasser 2000 caractères.',
        ];
    }
}
