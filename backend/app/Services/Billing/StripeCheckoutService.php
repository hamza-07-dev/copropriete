<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class StripeCheckoutService
{
    public function __construct(
        private readonly PaymentService $paymentService
    ) {
    }

    public function createCheckoutSession(Charge $charge, User $user, string $successUrl, string $cancelUrl): array
    {
        $secret = config('services.stripe.secret');

        if (!$secret) {
            throw ValidationException::withMessages([
                'stripe' => 'La cle Stripe n est pas configuree.',
            ]);
        }

        $paiement = $this->paymentService->create([
            'montant' => $charge->montant,
            'date_paiement' => now()->toDateString(),
            'statut' => 'en_attente',
            'mode_paiement' => 'stripe',
            'id_charge' => $charge->id_charge,
            'payment_status' => 'pending',
        ], $user);

        $response = Http::withToken($secret)
            ->asForm()
            ->post('https://api.stripe.com/v1/checkout/sessions', [
                'mode' => 'payment',
                'success_url' => $successUrl,
                'cancel_url' => $cancelUrl,
                'client_reference_id' => (string) $paiement->id_paiement,
                'metadata[payment_id]' => (string) $paiement->id_paiement,
                'metadata[charge_id]' => (string) $charge->id_charge,
                'line_items[0][quantity]' => 1,
                'line_items[0][price_data][currency]' => config('services.stripe.currency', 'eur'),
                'line_items[0][price_data][unit_amount]' => (int) round(((float) $charge->montant) * 100),
                'line_items[0][price_data][product_data][name]' => $charge->libelle ?: 'Charge',
            ]);

        if ($response->failed()) {
            $this->paymentService->markStripeFailed($paiement);

            throw ValidationException::withMessages([
                'stripe' => data_get($response->json(), 'error.message', 'Impossible de creer la session Stripe.'),
            ]);
        }

        $session = $response->json();

        $paiement->update([
            'stripe_session_id' => $session['id'] ?? null,
            'reference' => $paiement->reference,
        ]);

        return [
            'payment' => $paiement->fresh(['charge', 'utilisateur']),
            'checkout_session_id' => $session['id'] ?? null,
            'checkout_url' => $session['url'] ?? null,
        ];
    }

    public function confirmCheckoutSession(string $sessionId): Paiement
    {
        $secret = config('services.stripe.secret');

        if (!$secret) {
            throw ValidationException::withMessages([
                'stripe' => 'La cle Stripe n est pas configuree.',
            ]);
        }

        $response = Http::withToken($secret)
            ->get("https://api.stripe.com/v1/checkout/sessions/{$sessionId}");

        if ($response->failed()) {
            throw ValidationException::withMessages([
                'stripe' => data_get($response->json(), 'error.message', 'Impossible de verifier la session Stripe.'),
            ]);
        }

        $session = $response->json();
        $paiement = Paiement::where('stripe_session_id', $sessionId)->firstOrFail();

        if (($session['payment_status'] ?? null) === 'paid' || ($session['status'] ?? null) === 'complete') {
            return $this->paymentService->markStripeSuccess($paiement, $session['payment_intent'] ?? null);
        }

        return $this->paymentService->markStripeFailed($paiement);
    }

    public function handleWebhook(string $payload, ?string $signature): void
    {
        $secret = config('services.stripe.webhook_secret');
        $event = json_decode($payload, true);

        if (!is_array($event)) {
            return;
        }

        if ($secret && !$this->isValidSignature($payload, $signature, $secret)) {
            abort(400, 'Invalid Stripe signature');
        }

        $type = $event['type'] ?? null;
        $object = $event['data']['object'] ?? [];

        if ($type === 'checkout.session.completed' && !empty($object['id'])) {
            $this->confirmCheckoutSession($object['id']);
            return;
        }

        if ($type === 'checkout.session.expired' && !empty($object['id'])) {
            $paiement = Paiement::where('stripe_session_id', $object['id'])->first();
            if ($paiement) {
                $this->paymentService->markStripeFailed($paiement);
            }
        }
    }

    private function isValidSignature(string $payload, ?string $signatureHeader, string $secret): bool
    {
        if (!$signatureHeader) {
            return false;
        }

        $parts = [];
        foreach (explode(',', $signatureHeader) as $entry) {
            [$key, $value] = array_pad(explode('=', $entry, 2), 2, null);
            if ($key && $value) {
                $parts[$key] = $value;
            }
        }

        if (empty($parts['t']) || empty($parts['v1'])) {
            return false;
        }

        $signedPayload = $parts['t'] . '.' . $payload;
        $expected = hash_hmac('sha256', $signedPayload, $secret);

        return hash_equals($expected, $parts['v1']);
    }
}
