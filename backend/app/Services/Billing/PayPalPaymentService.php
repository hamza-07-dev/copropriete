<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\Paiement;
use App\Models\User;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class PayPalPaymentService
{
    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly PaymentService $paymentService
    ) {
    }

    public function publicConfig(): array
    {
        $clientId = trim((string) config('services.paypal.client_id'));
        $clientSecret = trim((string) config('services.paypal.client_secret'));
        $webhookId = trim((string) config('services.paypal.webhook_id'));
        $missing = [];

        if (!$this->looksConfigured($clientId)) {
            $missing[] = 'PAYPAL_CLIENT_ID';
        }

        if (!$this->looksConfigured($clientSecret)) {
            $missing[] = 'PAYPAL_CLIENT_SECRET';
        }

        if (!$this->looksConfigured($webhookId)) {
            $missing[] = 'PAYPAL_WEBHOOK_ID';
        }

        $checkoutAvailable = $this->looksConfigured($clientId) && $this->looksConfigured($clientSecret);

        return [
            'available' => $checkoutAvailable,
            'client_id' => $this->looksConfigured($clientId) ? $clientId : null,
            'currency' => config('services.paypal.currency', 'USD'),
            'mode' => config('services.paypal.mode', 'sandbox'),
            'missing' => $missing,
            'message' => $checkoutAvailable
                ? null
                : 'Configuration PayPal incomplete: ' . implode(', ', $missing) . '.',
        ];
    }

    private function looksConfigured(?string $value): bool
    {
        if (!$value) {
            return false;
        }

        $normalized = strtolower(trim($value));

        return !str_starts_with($normalized, 'your_')
            && !str_contains($normalized, 'example')
            && !str_contains($normalized, 'placeholder');
    }

    public function createOrder(int $chargeId, User $user): array
    {
        $charge = Charge::with(['immeuble', 'lot', 'template'])->findOrFail($chargeId);

        if (!$user->hasAnyRole(['locataire', 'proprietaire'])) {
            throw ValidationException::withMessages([
                'authorization' => 'Acces refuse.',
            ]);
        }

        if (!$this->billingAccessService->canUserAccessCharge($user, $charge)) {
            throw ValidationException::withMessages([
                'id_charge' => 'Cette charge ne vous concerne pas.',
            ]);
        }

        $amount = $this->remainingAmount($charge);

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'id_charge' => 'Cette charge est deja payee.',
            ]);
        }

        return DB::transaction(function () use ($charge, $user, $amount) {
            $paiement = Paiement::query()
                ->where('id_charge', $charge->id_charge)
                ->where('id_utilisateur', $user->id)
                ->where('mode_paiement', 'paypal')
                ->where('payment_status', 'pending_online')
                ->latest('id_paiement')
                ->lockForUpdate()
                ->first();

            if (!$paiement) {
                $paiement = Paiement::create([
                    'id_charge' => $charge->id_charge,
                    'id_utilisateur' => $user->id,
                    'created_by_user_id' => $user->id,
                    'montant' => $amount,
                    'date_paiement' => now()->toDateString(),
                    'statut' => 'en_attente',
                    'mode_paiement' => 'paypal',
                    'payment_status' => 'pending_online',
                    'reference' => null,
                ]);
            } else {
                $paiement->forceFill([
                    'montant' => $amount,
                    'statut' => 'en_attente',
                ])->save();
            }

            if ($paiement->paypal_order_id) {
                return [
                    'order_id' => $paiement->paypal_order_id,
                    'payment' => $paiement->fresh(['charge.immeuble', 'charge.lot', 'utilisateur']),
                ];
            }

            if (!$paiement->reference) {
                $paiement->forceFill([
                    'reference' => sprintf('PAY-%s-%04d', now()->format('Y'), $paiement->id_paiement),
                ])->save();
            }

            $order = $this->paypal()->post('/v2/checkout/orders', [
                'intent' => 'CAPTURE',
                'purchase_units' => [[
                    'reference_id' => (string) $paiement->id_paiement,
                    'custom_id' => (string) $paiement->id_paiement,
                    'invoice_id' => $paiement->reference,
                    'description' => $charge->libelle ?: 'Charge copropriete',
                    'amount' => [
                        'currency_code' => config('services.paypal.currency', 'USD'),
                        'value' => number_format($amount, 2, '.', ''),
                    ],
                ]],
                'application_context' => [
                    'brand_name' => config('app.name', 'Copropriete'),
                    'user_action' => 'PAY_NOW',
                    'return_url' => rtrim((string) config('services.frontend_url'), '/') . '/paiements',
                    'cancel_url' => rtrim((string) config('services.frontend_url'), '/') . '/paiements',
                ],
            ])->throw()->json();

            $paiement = $this->paymentService->markPayPalPending($paiement, $order['id'] ?? null);

            return [
                'order_id' => $paiement->paypal_order_id,
                'payment' => $paiement,
            ];
        });
    }

    public function captureOrder(string $orderId, User $user): Paiement
    {
        $paiement = Paiement::with(['charge.immeuble', 'charge.lot', 'utilisateur'])
            ->where('paypal_order_id', $orderId)
            ->firstOrFail();

        if (!$this->billingAccessService->canUserAccessCharge($user, $paiement->charge)) {
            throw ValidationException::withMessages([
                'authorization' => 'Acces refuse.',
            ]);
        }

        if ($paiement->payment_status === 'succeeded') {
            return $paiement->fresh(['utilisateur', 'charge.immeuble', 'charge.lot', 'receiptDocument']);
        }

        $capture = $this->paypal()->post("/v2/checkout/orders/{$orderId}/capture")->throw()->json();
        $captureData = $this->firstCapture($capture);
        $status = strtoupper((string) ($captureData['status'] ?? $capture['status'] ?? ''));
        $captureId = $captureData['id'] ?? null;

        return match ($status) {
            'COMPLETED' => $this->paymentService->markPayPalSuccess($paiement, $captureId),
            'DENIED', 'DECLINED', 'FAILED' => $this->paymentService->markPayPalFailed($paiement),
            default => $this->paymentService->markPayPalPending($paiement, $orderId),
        };
    }

    public function handleWebhook(string $payload, array $headers): void
    {
        $event = json_decode($payload, true);

        if (!is_array($event)) {
            throw new RuntimeException('Invalid PayPal webhook payload.');
        }

        if (!$this->verifyWebhook($event, $headers)) {
            throw new RuntimeException('Invalid PayPal webhook signature.');
        }

        $eventType = $event['event_type'] ?? null;
        $resource = $event['resource'] ?? [];

        match ($eventType) {
            'PAYMENT.CAPTURE.COMPLETED' => $this->syncCaptureEvent($resource, 'succeeded'),
            'PAYMENT.CAPTURE.DENIED' => $this->syncCaptureEvent($resource, 'failed'),
            'PAYMENT.CAPTURE.PENDING' => $this->syncCaptureEvent($resource, 'pending_online'),
            'CHECKOUT.ORDER.APPROVED' => $this->syncOrderEvent($resource),
            default => null,
        };
    }

    private function syncCaptureEvent(array $resource, string $status): void
    {
        $captureId = $resource['id'] ?? null;
        $orderId = $resource['supplementary_data']['related_ids']['order_id'] ?? null;
        $paymentId = $resource['custom_id'] ?? null;

        $query = Paiement::query();

        if ($paymentId) {
            $query->where('id_paiement', $paymentId);
        } elseif ($orderId) {
            $query->where('paypal_order_id', $orderId);
        } elseif ($captureId) {
            $query->where('paypal_capture_id', $captureId);
        } else {
            return;
        }

        $paiement = $query->first();

        if (!$paiement) {
            return;
        }

        if ($captureId && !$paiement->paypal_capture_id) {
            $paiement->forceFill(['paypal_capture_id' => $captureId])->save();
        }

        if ($status === 'succeeded') {
            $this->paymentService->markPayPalSuccess($paiement, $captureId);
            return;
        }

        if ($status === 'failed') {
            $this->paymentService->markPayPalFailed($paiement);
            return;
        }

        $this->paymentService->markPayPalPending($paiement, $orderId);
    }

    private function syncOrderEvent(array $resource): void
    {
        $orderId = $resource['id'] ?? null;

        if (!$orderId) {
            return;
        }

        $paiement = Paiement::where('paypal_order_id', $orderId)->first();

        if ($paiement && $paiement->payment_status !== 'succeeded') {
            $this->paymentService->markPayPalPending($paiement, $orderId);
        }
    }

    private function verifyWebhook(array $event, array $headers): bool
    {
        $webhookId = config('services.paypal.webhook_id');

        if (!$webhookId) {
            return false;
        }

        $response = $this->paypal()->post('/v1/notifications/verify-webhook-signature', [
            'auth_algo' => $headers['paypal-auth-algo'] ?? null,
            'cert_url' => $headers['paypal-cert-url'] ?? null,
            'transmission_id' => $headers['paypal-transmission-id'] ?? null,
            'transmission_sig' => $headers['paypal-transmission-sig'] ?? null,
            'transmission_time' => $headers['paypal-transmission-time'] ?? null,
            'webhook_id' => $webhookId,
            'webhook_event' => $event,
        ])->throw()->json();

        return ($response['verification_status'] ?? null) === 'SUCCESS';
    }

    private function paypal(): PendingRequest
    {
        return Http::baseUrl($this->baseUrl())
            ->acceptJson()
            ->withToken($this->accessToken());
    }

    private function accessToken(): string
    {
        $clientId = config('services.paypal.client_id');
        $clientSecret = config('services.paypal.client_secret');

        if (!$clientId || !$clientSecret) {
            throw new RuntimeException('PayPal credentials are not configured.');
        }

        $response = Http::baseUrl($this->baseUrl())
            ->asForm()
            ->withBasicAuth($clientId, $clientSecret)
            ->post('/v1/oauth2/token', [
                'grant_type' => 'client_credentials',
            ])
            ->throw()
            ->json();

        return $response['access_token'] ?? throw new RuntimeException('PayPal access token missing.');
    }

    private function baseUrl(): string
    {
        return config('services.paypal.mode') === 'live'
            ? 'https://api-m.paypal.com'
            : 'https://api-m.sandbox.paypal.com';
    }

    private function remainingAmount(Charge $charge): float
    {
        $paid = (float) $charge->paiements()
            ->where('payment_status', 'succeeded')
            ->sum('montant');

        return round(max(0, (float) $charge->montant - $paid), 2);
    }

    private function firstCapture(array $capture): ?array
    {
        return $capture['purchase_units'][0]['payments']['captures'][0] ?? null;
    }
}
