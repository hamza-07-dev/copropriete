<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly ChargeStatusService $chargeStatusService,
        private readonly PaymentReceiptService $paymentReceiptService
    ) {
    }

    public function create(array $payload, User $actor): Paiement
    {
        $charge = Charge::with(['immeuble', 'lot', 'template'])->findOrFail($payload['id_charge']);
        $payer = isset($payload['id_utilisateur'])
            ? User::findOrFail($payload['id_utilisateur'])
            : $actor;

        $this->assertCanCreatePayment($actor, $payer, $charge);

        $data = $this->normalizePayload($payload, $payer, $charge, null, $actor);
        $paiement = Paiement::create($data);

        $this->finalizeAfterSave($paiement);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function update(Paiement $paiement, array $payload, User $actor): Paiement
    {
        if (!$actor->hasAnyRole(['admin', 'comptable'])) {
            throw ValidationException::withMessages([
                'authorization' => 'Action non autorisee.',
            ]);
        }

        $charge = isset($payload['id_charge'])
            ? Charge::with(['immeuble', 'lot', 'template'])->findOrFail($payload['id_charge'])
            : $paiement->charge()->with(['immeuble', 'lot', 'template'])->firstOrFail();

        $payer = isset($payload['id_utilisateur'])
            ? User::findOrFail($payload['id_utilisateur'])
            : $paiement->utilisateur;

        $data = $this->normalizePayload($payload, $payer, $charge, $paiement, $actor);
        $paiement->update($data);

        $this->finalizeAfterSave($paiement->fresh());

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function markStripeSuccess(Paiement $paiement, ?string $paymentIntentId = null): Paiement
    {
        $paiement->forceFill([
            'payment_status' => 'succeeded',
            'statut' => 'payé',
            'paid_at' => now(),
            'stripe_payment_intent_id' => $paymentIntentId ?: $paiement->stripe_payment_intent_id,
        ])->save();

        $this->finalizeAfterSave($paiement);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function markStripeFailed(Paiement $paiement): Paiement
    {
        $paiement->forceFill([
            'payment_status' => 'failed',
            'statut' => 'impayé',
        ])->save();

        $this->finalizeAfterSave($paiement);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    private function assertCanCreatePayment(User $actor, User $payer, Charge $charge): void
    {
        if ($actor->hasAnyRole(['admin', 'comptable'])) {
            if (!$this->billingAccessService->canUserAccessCharge($payer, $charge)) {
                throw ValidationException::withMessages([
                    'id_utilisateur' => 'Ce payeur ne correspond pas à cette charge.',
                ]);
            }

            return;
        }

        if (!$actor->hasAnyRole(['locataire', 'proprietaire'])) {
            throw ValidationException::withMessages([
                'authorization' => 'Acces refuse.',
            ]);
        }

        if ((int) $actor->id !== (int) $payer->id) {
            throw ValidationException::withMessages([
                'id_utilisateur' => 'Vous ne pouvez payer que pour votre propre compte.',
            ]);
        }

        if (!$this->billingAccessService->canUserAccessCharge($actor, $charge)) {
            throw ValidationException::withMessages([
                'id_charge' => 'Cette charge ne vous concerne pas.',
            ]);
        }
    }

    private function normalizePayload(array $payload, User $payer, Charge $charge, ?Paiement $existing = null, ?User $actor = null): array
    {
        $paymentStatus = $payload['payment_status'] ?? null;
        $statut = $payload['statut'] ?? null;

        if (!$paymentStatus && $statut) {
            $paymentStatus = $this->paymentStatusFromStatut($statut);
        }

        if (!$statut && $paymentStatus) {
            $statut = $this->statutFromPaymentStatus($paymentStatus);
        }

        $paymentStatus = $paymentStatus ?: ($existing?->payment_status ?: 'pending');
        $statut = $statut ?: ($existing?->statut ?: 'en_attente');

        return [
            'montant' => $payload['montant'] ?? $existing?->montant ?? $charge->montant,
            'date_paiement' => $payload['date_paiement'] ?? $existing?->date_paiement ?? now()->toDateString(),
            'statut' => $statut,
            'mode_paiement' => $payload['mode_paiement'] ?? $existing?->mode_paiement ?? 'virement',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
            'created_by_user_id' => $existing?->created_by_user_id ?? $actor?->id,
            'validated_by_user_id' => $paymentStatus === 'succeeded'
                ? ($payload['validated_by_user_id'] ?? $existing?->validated_by_user_id ?? $actor?->id)
                : ($payload['validated_by_user_id'] ?? $existing?->validated_by_user_id),
            'payment_status' => $paymentStatus,
            'paid_at' => $paymentStatus === 'succeeded'
                ? ($payload['paid_at'] ?? $existing?->paid_at ?? Carbon::now())
                : ($payload['paid_at'] ?? $existing?->paid_at),
            'reference' => $payload['reference'] ?? $existing?->reference,
            'stripe_payment_intent_id' => $payload['stripe_payment_intent_id'] ?? $existing?->stripe_payment_intent_id,
            'stripe_session_id' => $payload['stripe_session_id'] ?? $existing?->stripe_session_id,
        ];
    }

    private function finalizeAfterSave(Paiement $paiement): void
    {
        if (!$paiement->reference) {
            $paiement->forceFill([
                'reference' => sprintf('PAY-%s-%04d', now()->format('Y'), $paiement->id_paiement),
            ])->save();
        }

        $paiement->loadMissing(['charge', 'utilisateur']);

        if ($paiement->charge) {
            $this->chargeStatusService->sync($paiement->charge);
        }

        if ($paiement->payment_status === 'succeeded') {
            $this->paymentReceiptService->ensureReceipt($paiement->fresh(['charge.immeuble', 'charge.lot', 'utilisateur', 'receiptDocument']));
        }
    }

    private function paymentStatusFromStatut(string $statut): string
    {
        return match ($statut) {
            'payé' => 'succeeded',
            'impayé' => 'failed',
            'en_attente' => 'pending',
            default => 'pending',
        };
    }

    private function statutFromPaymentStatus(string $status): string
    {
        return match ($status) {
            'succeeded' => 'payé',
            'failed', 'refunded' => 'impayé',
            default => 'en_attente',
        };
    }
}
