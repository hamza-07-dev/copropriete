<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ScopesSyndicAccess;
use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use App\Services\Billing\BillingAccessService;
use App\Services\Billing\PaymentService;
use App\Services\Billing\StripeCheckoutService;
use Illuminate\Http\Request;

class PaiementController extends Controller
{
    use ScopesSyndicAccess;

    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly PaymentService $paymentService,
        private readonly StripeCheckoutService $stripeCheckoutService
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

        $validated = $request->validate([
            'montant' => 'required|numeric|min:0.01',
            'date_paiement' => 'required|date',
            'statut' => 'nullable|string|in:payé,impayé,en_attente',
            'mode_paiement' => 'required|string|in:cash,virement,cheque,stripe',
            'id_charge' => 'required|exists:charges,id_charge',
            'id_utilisateur' => 'nullable|exists:users,id',
            'payment_status' => 'nullable|in:pending,succeeded,failed,refunded',
            'reference' => 'nullable|string|max:100',
        ]);

        $paiement = $this->paymentService->create($validated, $user);

        return response()->json([
            'success' => true,
            'message' => 'Paiement enregistré avec succès',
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

        $validated = $request->validate([
            'montant' => 'sometimes|numeric|min:0.01',
            'date_paiement' => 'sometimes|date',
            'statut' => 'nullable|string|in:payé,impayé,en_attente',
            'mode_paiement' => 'sometimes|string|in:cash,virement,cheque,stripe',
            'id_charge' => 'sometimes|exists:charges,id_charge',
            'id_utilisateur' => 'sometimes|exists:users,id',
            'payment_status' => 'sometimes|in:pending,succeeded,failed,refunded',
            'reference' => 'nullable|string|max:100',
            'stripe_payment_intent_id' => 'nullable|string|max:255',
        ]);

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

    public function stripeCheckout(Request $request)
    {
        $user = $request->user();

        if (!$user->hasAnyRole(['locataire', 'proprietaire'])) {
            return response()->json(['success' => false, 'message' => 'Accès refusé'], 403);
        }

        $validated = $request->validate([
            'id_charge' => 'required|exists:charges,id_charge',
            'success_url' => 'required|url',
            'cancel_url' => 'required|url',
        ]);

        $charge = Charge::with(['immeuble', 'lot', 'template'])->findOrFail($validated['id_charge']);

        if (!$this->billingAccessService->canUserAccessCharge($user, $charge)) {
            return response()->json(['success' => false, 'message' => 'Cette charge ne vous concerne pas.'], 403);
        }

        $result = $this->stripeCheckoutService->createCheckoutSession(
            $charge,
            $user,
            $validated['success_url'],
            $validated['cancel_url']
        );

        return response()->json([
            'success' => true,
            'message' => 'Session Stripe créée avec succès',
            'data' => $result,
        ], 201);
    }

    public function confirmStripeCheckout(Request $request)
    {
        $validated = $request->validate([
            'session_id' => 'required|string',
        ]);

        $paiement = $this->stripeCheckoutService->confirmCheckoutSession($validated['session_id']);

        return response()->json([
            'success' => true,
            'message' => 'Paiement Stripe confirmé',
            'data' => $paiement,
        ], 200);
    }

    public function stripeWebhook(Request $request)
    {
        $this->stripeCheckoutService->handleWebhook(
            $request->getContent(),
            $request->header('Stripe-Signature')
        );

        return response()->json(['received' => true], 200);
    }
}
