<?php

namespace Tests\Feature;

use App\Models\Charge;
use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\NotificationPreference;
use App\Models\Paiement;
use App\Models\Role;
use App\Models\User;
use App\Services\Billing\AutomaticPaymentService;
use App\Notifications\PreferenceEmailNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentDeclarationTest extends TestCase
{
    use RefreshDatabase;

    public function test_accountant_can_declare_payment_with_french_cheque_alias(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-payments@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'payer-payments@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Paiements',
            'adresse' => 'Rue Paiements',
            'nombre_etages' => 5,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge mensuelle',
            'montant' => 250,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        Sanctum::actingAs($comptable);

        $this->postJson('/api/paiements', [
            'montant' => 250,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => 'chèque',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
            'reference' => 'CHQ-001',
        ])->assertCreated()
            ->assertJsonPath('data.mode_paiement', 'cheque')
            ->assertJsonPath('data.payment_status', 'pending_manual_validation');
    }

    public function test_payment_declaration_returns_field_errors_for_invalid_payload(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-errors@gmail.com');

        Sanctum::actingAs($comptable);

        $this->postJson('/api/paiements', [
            'montant' => 0,
            'mode_paiement' => 'espece-invalide',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['montant', 'mode_paiement', 'id_charge']);
    }

    public function test_payment_creation_emails_user_linked_to_charge_when_finance_preference_enabled(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-finance-create@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'owner-finance-create@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $owner->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Finance',
            'adresse' => 'Rue Finance',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'F1',
            'type' => 'Appartement',
            'surface' => 72,
            'quote_part' => 10,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge lot',
            'montant' => 300,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'lot_id' => $lot->id_lot,
            'status' => 'published',
        ]);

        Sanctum::actingAs($comptable);

        $this->postJson('/api/paiements', [
            'montant' => 300,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => 'virement',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $owner->id,
        ])->assertCreated();

        Notification::assertSentTo($owner, PreferenceEmailNotification::class);
        Notification::assertNotSentTo($comptable, PreferenceEmailNotification::class);
    }

    public function test_payment_creation_does_not_email_charge_user_when_finance_preference_disabled(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-finance-muted@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'payer-finance-muted@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $payer->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Finance Muette',
            'adresse' => 'Rue Finance Muette',
            'nombre_etages' => 3,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge sans email',
            'montant' => 150,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        Sanctum::actingAs($comptable);

        $this->postJson('/api/paiements', [
            'montant' => 150,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => 'cash',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
        ])->assertCreated();

        Notification::assertNotSentTo($payer, PreferenceEmailNotification::class);
    }

    public function test_payment_validation_emails_charge_user_when_finance_preference_enabled(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-finance-validate@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'payer-finance-validate@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $payer->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Validation',
            'adresse' => 'Rue Validation',
            'nombre_etages' => 6,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge validation',
            'montant' => 400,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        Sanctum::actingAs($comptable);

        $response = $this->postJson('/api/paiements', [
            'montant' => 400,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => 'virement',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
        ])->assertCreated();

        Notification::assertNotSentTo($payer, PreferenceEmailNotification::class);

        $payer->notificationPreference()->update(['late_payments_email' => true]);

        $this->postJson('/api/paiements/' . $response->json('data.id_paiement') . '/confirm')
            ->assertOk();

        Notification::assertSentTo($payer, PreferenceEmailNotification::class);
    }

    public function test_payment_rejection_emails_charge_user_when_finance_preference_enabled(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-finance-reject@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'payer-finance-reject@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $payer->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Rejet',
            'adresse' => 'Rue Rejet',
            'nombre_etages' => 4,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge rejet',
            'montant' => 210,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        Sanctum::actingAs($comptable);

        $response = $this->postJson('/api/paiements', [
            'montant' => 210,
            'date_paiement' => now()->toDateString(),
            'mode_paiement' => 'cheque',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
        ])->assertCreated();

        Notification::assertNotSentTo($payer, PreferenceEmailNotification::class);

        $payer->notificationPreference()->update(['late_payments_email' => true]);

        $this->postJson('/api/paiements/' . $response->json('data.id_paiement') . '/reject', [
            'notes' => 'Cheque non conforme',
        ])->assertOk()
            ->assertJsonPath('data.payment_status', 'rejected');

        Notification::assertSentTo($payer, PreferenceEmailNotification::class);
    }

    public function test_payment_update_sends_result_email_only_when_status_changes_to_result(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-finance-update@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'payer-finance-update@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $payer->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Update',
            'adresse' => 'Rue Update',
            'nombre_etages' => 4,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge update',
            'montant' => 190,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        $paiement = Paiement::create([
            'montant' => 190,
            'date_paiement' => now()->toDateString(),
            'statut' => 'en_attente',
            'mode_paiement' => 'virement',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
            'payment_status' => 'pending_manual_validation',
        ]);

        Sanctum::actingAs($comptable);

        $this->putJson('/api/paiements/' . $paiement->id_paiement, [
            'payment_status' => 'succeeded',
        ])->assertOk()
            ->assertJsonPath('data.payment_status', 'succeeded');

        Notification::assertSentToTimes($payer, PreferenceEmailNotification::class, 1);

        $this->putJson('/api/paiements/' . $paiement->id_paiement, [
            'payment_status' => 'succeeded',
        ])->assertOk();

        Notification::assertSentToTimes($payer, PreferenceEmailNotification::class, 1);
    }

    public function test_charge_creation_creates_automatic_payment_when_lot_user_enabled_it(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-auto-create@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'owner-auto-create@gmail.com', [
            'auto_payment_enabled' => true,
        ]);

        NotificationPreference::create([
            'id_utilisateur' => $owner->id,
            ...NotificationPreference::defaults(),
            'late_payments_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Auto',
            'adresse' => 'Rue Auto',
            'nombre_etages' => 5,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'A1',
            'type' => 'Appartement',
            'surface' => 80,
            'quote_part' => 12,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($comptable);

        $response = $this->postJson('/api/charges', [
            'libelle' => 'Charge auto',
            'montant' => 275,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'lot_id' => $lot->id_lot,
            'status' => 'published',
        ])->assertCreated();

        $this->assertDatabaseHas('paiements', [
            'id_charge' => $response->json('data.id_charge'),
            'id_utilisateur' => $owner->id,
            'mode_paiement' => AutomaticPaymentService::METHOD,
            'payment_status' => 'pending_manual_validation',
            'statut' => 'en_attente',
        ]);

        Notification::assertSentTo($owner, PreferenceEmailNotification::class);
    }

    public function test_charge_creation_skips_automatic_payment_when_disabled(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-auto-disabled@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'owner-auto-disabled@gmail.com', [
            'auto_payment_enabled' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Auto Disabled',
            'adresse' => 'Rue Auto Disabled',
            'nombre_etages' => 3,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'AD1',
            'type' => 'Appartement',
            'surface' => 70,
            'quote_part' => 9,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($comptable);

        $response = $this->postJson('/api/charges', [
            'libelle' => 'Charge sans auto',
            'montant' => 180,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'lot_id' => $lot->id_lot,
            'status' => 'published',
        ])->assertCreated();

        $this->assertDatabaseMissing('paiements', [
            'id_charge' => $response->json('data.id_charge'),
            'mode_paiement' => AutomaticPaymentService::METHOD,
        ]);
    }

    public function test_automatic_payment_is_idempotent_and_can_be_validated_by_comptable(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'comptable-auto-validate@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'owner-auto-validate@gmail.com', [
            'auto_payment_enabled' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Auto Validation',
            'adresse' => 'Rue Auto Validation',
            'nombre_etages' => 6,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'AV1',
            'type' => 'Appartement',
            'surface' => 90,
            'quote_part' => 13,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge auto validation',
            'montant' => 320,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'lot_id' => $lot->id_lot,
            'user_id' => $owner->id,
            'status' => 'published',
        ]);

        $service = app(AutomaticPaymentService::class);
        $service->createForCharge($charge, $comptable);
        $service->createForCharge($charge, $comptable);

        $this->assertSame(1, Paiement::where('id_charge', $charge->id_charge)
            ->where('mode_paiement', AutomaticPaymentService::METHOD)
            ->count());

        Sanctum::actingAs($comptable);

        $paiement = Paiement::where('id_charge', $charge->id_charge)
            ->where('mode_paiement', AutomaticPaymentService::METHOD)
            ->firstOrFail();

        $this->postJson('/api/paiements/' . $paiement->id_paiement . '/confirm')
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'succeeded')
            ->assertJsonPath('data.validated_by_user_id', $comptable->id);
    }

    private function userWithRole(string $roleName, string $email, array $attributes = []): User
    {
        $role = Role::firstOrCreate(['nom_role' => $roleName]);

        return User::factory()->create([
            'email' => $email,
            'id_role' => $role->id_role,
            'email_verification_status' => 'verified',
            'verification_status' => 'verified',
            'password' => Hash::make('Password123'),
        ] + $attributes);
    }
}
