<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use App\Services\CommunicationRecipientService;

class AutomaticPaymentService
{
    public const METHOD = 'prelevement_auto';

    public function __construct(
        private readonly PaymentService $paymentService,
        private readonly CommunicationRecipientService $recipientService
    ) {
    }

    public function createForCharge(Charge $charge, User $actor): ?Paiement
    {
        $charge = $charge->fresh([
            'user.role',
            'user.notificationPreference',
            'lot.proprietaire',
            'lot.locations.locataire.user',
        ]) ?? $charge;

        $payer = $this->recipientService->chargeLinkedUser($charge);

        if (!$payer || !$payer->auto_payment_enabled) {
            return null;
        }

        if ($this->automaticPaymentExists($charge)) {
            return null;
        }

        return $this->paymentService->createManualDeclaration([
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
            'montant' => $charge->montant,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => self::METHOD,
            'reference' => $this->referenceForCharge($charge),
            'notes' => 'Paiement automatique généré par le système. Validation comptable requise.',
        ], $actor);
    }

    private function automaticPaymentExists(Charge $charge): bool
    {
        return Paiement::query()
            ->where('id_charge', $charge->id_charge)
            ->where('mode_paiement', self::METHOD)
            ->exists();
    }

    private function referenceForCharge(Charge $charge): string
    {
        return sprintf('AUTO-%s-%04d', now()->format('Y'), $charge->id_charge);
    }
}
