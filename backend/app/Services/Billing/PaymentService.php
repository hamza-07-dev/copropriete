<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use App\Services\CommunicationRecipientService;
use App\Services\EmailNotificationService;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    private const ACCOUNTANT_VALIDATED_METHODS = ['cash', 'virement', 'cheque', AutomaticPaymentService::METHOD];
    private const RESULT_EMAIL_STATUSES = ['succeeded', 'failed', 'rejected'];

    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly ChargeStatusService $chargeStatusService,
        private readonly PaymentReceiptService $paymentReceiptService,
        private readonly EmailNotificationService $emailNotificationService,
        private readonly CommunicationRecipientService $communicationRecipientService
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
        $this->notifyPaymentResultIfChanged($paiement, null);
        $this->emailChargeLinkedUser($paiement->fresh(['charge.user', 'charge.lot']), 'created');

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'createdBy', 'validatedBy']);
    }

    public function createManualDeclaration(array $payload, User $actor): Paiement
    {
        $payload['payment_status'] = 'pending_manual_validation';
        $payload['statut'] = 'en_attente';

        return $this->create($payload, $actor);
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

        $previousStatus = $paiement->payment_status;
        $data = $this->normalizePayload($payload, $payer, $charge, $paiement, $actor);
        $paiement->update($data);

        $this->finalizeAfterSave($paiement->fresh());
        $this->notifyPaymentResultIfChanged($paiement, $previousStatus);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'createdBy', 'validatedBy']);
    }

    public function confirmManual(Paiement $paiement, User $actor): Paiement
    {
        $this->assertCanValidateManualPayment($actor);

        if (!in_array($paiement->mode_paiement, self::ACCOUNTANT_VALIDATED_METHODS, true)) {
            throw ValidationException::withMessages([
                'mode_paiement' => 'Seuls les paiements manuels ou automatiques peuvent etre valides par le comptable.',
            ]);
        }

        if ($paiement->payment_status === 'succeeded') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'validatedBy']);
        }

        if ($paiement->payment_status !== 'pending_manual_validation') {
            throw ValidationException::withMessages([
                'payment_status' => 'Ce paiement ne peut pas etre valide dans son etat actuel.',
            ]);
        }

        $previousStatus = $paiement->payment_status;

        $paiement->forceFill([
            'payment_status' => 'succeeded',
            'statut' => 'payé',
            'validated_by_user_id' => $actor->id,
            'validated_at' => now(),
            'paid_at' => now(),
        ])->save();

        $this->finalizeAfterSave($paiement);
        $this->notifyPaymentResultIfChanged($paiement, $previousStatus);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'validatedBy']);
    }

    public function rejectManual(Paiement $paiement, User $actor, ?string $note = null): Paiement
    {
        $this->assertCanValidateManualPayment($actor);

        if (!in_array($paiement->mode_paiement, self::ACCOUNTANT_VALIDATED_METHODS, true)) {
            throw ValidationException::withMessages([
                'mode_paiement' => 'Seuls les paiements manuels ou automatiques peuvent etre rejetes par le comptable.',
            ]);
        }

        if ($paiement->payment_status === 'succeeded') {
            throw ValidationException::withMessages([
                'payment_status' => 'Un paiement valide ne peut pas etre rejete.',
            ]);
        }

        if ($paiement->payment_status === 'rejected') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'validatedBy']);
        }

        $previousStatus = $paiement->payment_status;

        $paiement->forceFill([
            'payment_status' => 'rejected',
            'statut' => 'impayé',
            'validated_by_user_id' => $actor->id,
            'validated_at' => now(),
            'notes' => $note ?: $paiement->notes,
        ])->save();

        $this->finalizeAfterSave($paiement);
        $this->notifyPaymentResultIfChanged($paiement, $previousStatus);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument', 'validatedBy']);
    }

    public function markPayPalPending(Paiement $paiement, ?string $orderId = null): Paiement
    {
        $paiement->forceFill([
            'payment_status' => 'pending_online',
            'statut' => 'en_attente',
            'mode_paiement' => 'paypal',
            'paypal_order_id' => $orderId ?: $paiement->paypal_order_id,
        ])->save();

        $this->finalizeAfterSave($paiement);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function markPayPalSuccess(Paiement $paiement, ?string $captureId = null): Paiement
    {
        if ($paiement->payment_status === 'succeeded') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
        }

        if ($paiement->payment_status === 'failed') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
        }

        $previousStatus = $paiement->payment_status;

        $paiement->forceFill([
            'payment_status' => 'succeeded',
            'statut' => 'payé',
            'paid_at' => now(),
            'mode_paiement' => 'paypal',
            'paypal_capture_id' => $captureId ?: $paiement->paypal_capture_id,
        ])->save();

        $this->finalizeAfterSave($paiement);
        $this->notifyPaymentResultIfChanged($paiement, $previousStatus);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function markPayPalFailed(Paiement $paiement): Paiement
    {
        if ($paiement->payment_status === 'succeeded') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
        }

        if ($paiement->payment_status === 'failed') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
        }

        $previousStatus = $paiement->payment_status;

        $paiement->forceFill([
            'payment_status' => 'failed',
            'statut' => 'impayé',
        ])->save();

        $this->finalizeAfterSave($paiement);
        $this->notifyPaymentResultIfChanged($paiement, $previousStatus);

        return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
    }

    public function assertCanCreatePayment(User $actor, User $payer, Charge $charge): void
    {
        if ($actor->hasAnyRole(['admin', 'comptable'])) {
            if (!$this->billingAccessService->canUserAccessCharge($payer, $charge)) {
                throw ValidationException::withMessages([
                    'id_utilisateur' => 'Ce payeur ne correspond pas a cette charge.',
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

        $paymentStatus = $paymentStatus ?: ($existing?->payment_status ?: 'pending_manual_validation');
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
            'validated_at' => $paymentStatus === 'succeeded'
                ? ($payload['validated_at'] ?? $existing?->validated_at ?? Carbon::now())
                : ($payload['validated_at'] ?? $existing?->validated_at),
            'payment_status' => $paymentStatus,
            'paid_at' => $paymentStatus === 'succeeded'
                ? ($payload['paid_at'] ?? $existing?->paid_at ?? Carbon::now())
                : ($payload['paid_at'] ?? $existing?->paid_at),
            'reference' => $payload['reference'] ?? $existing?->reference,
            'notes' => $payload['notes'] ?? $existing?->notes,
            'paypal_order_id' => $payload['paypal_order_id'] ?? $existing?->paypal_order_id,
            'paypal_capture_id' => $payload['paypal_capture_id'] ?? $existing?->paypal_capture_id,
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

    private function emailChargeLinkedUser(Paiement $paiement, string $event): void
    {
        $paiement->loadMissing(['charge.user', 'charge.lot']);

        if (!$paiement->charge) {
            return;
        }

        $this->emailNotificationService->sendPaymentEventToChargeUser(
            $paiement,
            $event,
            $this->communicationRecipientService->chargeLinkedUser($paiement->charge)
        );
    }

    private function notifyPaymentResultIfChanged(Paiement $paiement, ?string $previousStatus): void
    {
        $paiement = $paiement->fresh([
            'utilisateur.role',
            'utilisateur.notificationPreference',
            'charge.user.role',
            'charge.user.notificationPreference',
            'charge.lot.proprietaire',
            'charge.lot.locations.locataire.user',
            'charge.immeuble',
            'charge.lot',
            'receiptDocument',
        ]) ?? $paiement;

        $status = $paiement->payment_status;

        if (!in_array($status, self::RESULT_EMAIL_STATUSES, true)) {
            return;
        }

        if ($previousStatus === $status) {
            return;
        }

        $event = $status === 'succeeded' ? 'succeeded' : $status;
        $recipient = $this->paymentResultRecipient($paiement);

        $this->emailNotificationService->sendPaymentEventToChargeUser(
            $paiement,
            $event,
            $recipient
        );
    }

    private function paymentResultRecipient(Paiement $paiement): ?User
    {
        $paiement->loadMissing([
            'utilisateur.role',
            'utilisateur.notificationPreference',
            'charge.user.role',
            'charge.user.notificationPreference',
            'charge.lot.proprietaire',
            'charge.lot.locations.locataire.user',
        ]);

        if ($paiement->utilisateur) {
            return $paiement->utilisateur->loadMissing(['role', 'notificationPreference']);
        }

        if (!$paiement->charge) {
            return null;
        }

        return $this->communicationRecipientService->chargeLinkedUser($paiement->charge);
    }

    private function paymentStatusFromStatut(string $statut): string
    {
        return match ($statut) {
            'payé' => 'succeeded',
            'impayé' => 'failed',
            'en_attente' => 'pending_manual_validation',
            default => 'pending_manual_validation',
        };
    }

    private function statutFromPaymentStatus(string $status): string
    {
        return match ($status) {
            'succeeded' => 'payé',
            'failed', 'rejected', 'refunded' => 'impayé',
            default => 'en_attente',
        };
    }

    private function assertCanValidateManualPayment(User $actor): void
    {
        if (!$actor->hasAnyRole(['admin', 'comptable'])) {
            throw ValidationException::withMessages([
                'authorization' => 'Seul le comptable ou un administrateur peut valider ce paiement.',
            ]);
        }
    }
}
