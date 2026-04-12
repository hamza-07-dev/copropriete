<?php

namespace Tests\Feature;

use App\Models\Budget;
use App\Models\BudgetItem;
use App\Models\Charge;
use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\Paiement;
use App\Models\Role;
use App\Models\User;
use App\Services\Billing\AutomaticPaymentService;
use App\Services\Billing\ChargeStatusService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BudgetWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_accountant_can_create_and_activate_budget_to_generate_lot_charges(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'budget-comptable@gmail.com');
        $ownerA = $this->userWithRole('copropriétaire', 'budget-owner-a@gmail.com');
        $ownerB = $this->userWithRole('copropriétaire', 'budget-owner-b@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Budget',
            'adresse' => 'Rue Budget',
            'nombre_etages' => 4,
        ]);

        Lot::create([
            'numero_lot' => 'B1',
            'type' => 'Appartement',
            'surface' => 80,
            'quote_part' => 40,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $ownerA->id,
        ]);

        Lot::create([
            'numero_lot' => 'B2',
            'type' => 'Appartement',
            'surface' => 100,
            'quote_part' => 60,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $ownerB->id,
        ]);

        Sanctum::actingAs($comptable);

        $budgetResponse = $this->postJson('/api/budgets', [
            'immeuble_id' => $immeuble->id_immeuble,
            'annee' => 2026,
            'type' => 'courant',
            'montant_total' => 1000,
            'date_debut' => '2026-01-01',
            'date_fin' => '2026-04-30',
            'number_of_calls' => 2,
            'frequency' => 'monthly',
            'description' => 'Budget annuel de fonctionnement',
            'items' => [
                [
                    'libelle' => 'Gardien',
                    'montant_prevu' => 400,
                    'categorie' => 'gardien',
                    'description' => 'Service gardiennage',
                ],
                [
                    'libelle' => 'Maintenance',
                    'montant_prevu' => 600,
                    'categorie' => 'maintenance',
                ],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.year', 2026)
            ->assertJsonPath('data.annee', 2026)
            ->assertJsonPath('data.description', 'Budget annuel de fonctionnement')
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.statut', 'draft');

        $this->postJson('/api/budgets/' . $budgetResponse->json('data.id') . '/activate')
            ->assertOk()
            ->assertJsonPath('data.statut', 'active');

        $budget = Budget::findOrFail($budgetResponse->json('data.id'));

        $gardienItem = BudgetItem::where('budget_id', $budget->id)->where('libelle', 'Gardien')->firstOrFail();
        $maintenanceItem = BudgetItem::where('budget_id', $budget->id)->where('libelle', 'Maintenance')->firstOrFail();

        $this->assertSame(8, Charge::where('budget_id', $budget->id)->count());
        $this->assertDatabaseHas('charges', [
            'budget_id' => $budget->id,
            'budget_item_id' => $gardienItem->id,
            'user_id' => $ownerA->id,
            'charge_kind' => 'courant',
            'charge_type' => 'courante',
            'period_label' => '2026-01',
            'montant' => 80,
        ]);
        $this->assertDatabaseHas('charges', [
            'budget_id' => $budget->id,
            'budget_item_id' => $maintenanceItem->id,
            'user_id' => $ownerB->id,
            'charge_kind' => 'courant',
            'charge_type' => 'courante',
            'period_label' => '2026-01',
            'montant' => 180,
        ]);
    }

    public function test_resident_cannot_access_internal_budgets(): void
    {
        $resident = $this->userWithRole('copropriétaire', 'budget-hidden-resident@gmail.com');

        Sanctum::actingAs($resident);

        $this->getJson('/api/budgets')->assertForbidden();
    }

    public function test_budget_generated_charge_reuses_auto_payment_logic(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'budget-auto-comptable@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'budget-auto-owner@gmail.com', [
            'auto_payment_enabled' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Budget Auto',
            'adresse' => 'Rue Budget Auto',
            'nombre_etages' => 3,
        ]);

        Lot::create([
            'numero_lot' => 'AUTO1',
            'type' => 'Appartement',
            'surface' => 90,
            'quote_part' => 100,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($comptable);

        $budgetId = $this->postJson('/api/budgets', [
            'immeuble_id' => $immeuble->id_immeuble,
            'type' => 'travaux',
            'montant_total' => 750,
            'date_debut' => '2026-02-01',
            'date_fin' => '2026-02-28',
            'number_of_calls' => 1,
            'frequency' => 'monthly',
        ])->assertCreated()
            ->json('data.id');

        $this->postJson('/api/budgets/' . $budgetId . '/activate')
            ->assertOk();

        $charge = Charge::where('budget_id', $budgetId)->firstOrFail();

        $this->assertSame('exceptionnelle', $charge->charge_type);

        $this->assertDatabaseHas('paiements', [
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $owner->id,
            'mode_paiement' => AutomaticPaymentService::METHOD,
            'payment_status' => 'pending_manual_validation',
        ]);
    }

    public function test_validated_payment_marks_budget_generated_charge_as_paid(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'budget-payment-comptable@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'budget-payment-owner@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Budget Payment',
            'adresse' => 'Rue Budget Payment',
            'nombre_etages' => 3,
        ]);

        Lot::create([
            'numero_lot' => 'PAY1',
            'type' => 'Appartement',
            'surface' => 75,
            'quote_part' => 100,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($comptable);

        $budgetId = $this->postJson('/api/budgets', [
            'immeuble_id' => $immeuble->id_immeuble,
            'type' => 'courant',
            'montant_total' => 300,
            'date_debut' => '2027-04-01',
            'date_fin' => '2027-04-30',
            'frequency' => 'yearly',
        ])->assertCreated()
            ->json('data.id');

        $this->postJson('/api/budgets/' . $budgetId . '/activate')->assertOk();
        $charge = Charge::where('budget_id', $budgetId)->firstOrFail();

        $paiementId = $this->postJson('/api/paiements', [
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $owner->id,
            'montant' => $charge->montant,
            'mode_paiement' => 'virement',
            'date_paiement' => '2027-04-05',
            'reference' => 'VIR-BUDGET-001',
        ])->assertCreated()
            ->assertJsonPath('data.payment_status', 'pending_manual_validation')
            ->assertJsonPath('data.statut_metier', 'en_attente')
            ->json('data.id_paiement');

        $this->assertSame('published', $charge->fresh()->status);
        $this->assertSame('en_attente', $charge->fresh()->statut);

        $this->postJson('/api/paiements/' . $paiementId . '/confirm')
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'succeeded')
            ->assertJsonPath('data.statut_metier', 'valide');

        $this->assertSame('paid', $charge->fresh()->status);
        $this->assertSame('payee', $charge->fresh()->statut);
    }

    public function test_unpaid_budget_generated_charge_becomes_overdue_after_due_date(): void
    {
        Notification::fake();

        $owner = $this->userWithRole('copropriétaire', 'budget-overdue-owner@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Budget Overdue',
            'adresse' => 'Rue Budget Overdue',
            'nombre_etages' => 2,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge budget en retard',
            'montant' => 150,
            'date_charge' => now()->subDays(10)->toDateString(),
            'description' => 'Charge issue du budget annuel 2026.',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $owner->id,
            'due_date' => now()->subDay()->toDateString(),
            'status' => 'published',
            'charge_type' => 'courante',
            'source_type' => 'auto',
        ]);

        app(ChargeStatusService::class)->sync($charge);

        $this->assertSame('overdue', $charge->fresh()->status);
        $this->assertSame('en_retard', $charge->fresh()->statut);
    }

    public function test_expense_can_be_linked_to_annual_budget_and_decreases_available_budget(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'budget-expense-comptable@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Depenses Budget',
            'adresse' => 'Rue Depenses Budget',
            'nombre_etages' => 5,
        ]);

        $budget = Budget::create([
            'immeuble_id' => $immeuble->id_immeuble,
            'year' => 2026,
            'type' => 'courant',
            'montant_total' => 1200,
            'date_debut' => '2026-01-01',
            'date_fin' => '2026-12-31',
            'statut' => 'active',
            'description' => 'Budget annuel',
        ]);

        Sanctum::actingAs($comptable);

        $this->postJson('/api/depenses', [
            'titre' => 'Gardien',
            'libelle' => 'Gardien',
            'montant' => 250,
            'categorie' => 'gardien',
            'date_depense' => '2026-03-10',
            'immeuble_id' => $immeuble->id_immeuble,
            'budget_id' => $budget->id,
            'description' => '',
        ])->assertCreated()
            ->assertJsonPath('data.budget_id', $budget->id);

        $this->assertDatabaseHas('depenses', [
            'budget_id' => $budget->id,
            'id_immeuble' => $immeuble->id_immeuble,
            'libelle' => 'Gardien',
            'montant' => 250,
        ]);

        $response = $this->getJson('/api/budgets?year=2026')
            ->assertOk();

        $listedBudget = collect($response->json('data.data'))->firstWhere('id', $budget->id);

        $this->assertSame(250.0, (float) $listedBudget['depenses_total']);
    }

    public function test_expense_budget_must_belong_to_same_building(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'budget-expense-invalid@gmail.com');

        $immeubleA = Immeuble::create([
            'nom' => 'Residence A',
            'adresse' => 'Rue A',
            'nombre_etages' => 3,
        ]);

        $immeubleB = Immeuble::create([
            'nom' => 'Residence B',
            'adresse' => 'Rue B',
            'nombre_etages' => 4,
        ]);

        $budget = Budget::create([
            'immeuble_id' => $immeubleB->id_immeuble,
            'year' => 2026,
            'type' => 'courant',
            'montant_total' => 900,
            'date_debut' => '2026-01-01',
            'date_fin' => '2026-12-31',
            'statut' => 'active',
        ]);

        Sanctum::actingAs($comptable);

        $this->postJson('/api/depenses', [
            'titre' => 'Maintenance',
            'libelle' => 'Maintenance',
            'montant' => 100,
            'categorie' => 'maintenance',
            'date_depense' => '2026-03-10',
            'immeuble_id' => $immeubleA->id_immeuble,
            'budget_id' => $budget->id,
            'description' => '',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['budget_id']);
    }

    public function test_finance_balances_use_charges_and_succeeded_payments(): void
    {
        Notification::fake();

        $comptable = $this->userWithRole('comptable', 'balance-comptable@gmail.com');
        $payer = $this->userWithRole('copropriétaire', 'balance-payer@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Balance',
            'adresse' => 'Rue Balance',
            'nombre_etages' => 2,
        ]);

        $charge = Charge::create([
            'libelle' => 'Charge balance',
            'montant' => 500,
            'date_charge' => now()->toDateString(),
            'description' => '',
            'id_immeuble' => $immeuble->id_immeuble,
            'user_id' => $payer->id,
            'status' => 'published',
        ]);

        Paiement::create([
            'montant' => 300,
            'date_paiement' => now()->toDateString(),
            'statut' => 'payé',
            'mode_paiement' => 'virement',
            'id_charge' => $charge->id_charge,
            'id_utilisateur' => $payer->id,
            'payment_status' => 'succeeded',
        ]);

        Sanctum::actingAs($comptable);

        $response = $this->getJson('/api/finance/balances')
            ->assertOk();

        $line = collect($response->json('data'))->firstWhere('user_id', $payer->id);

        $this->assertSame(500.0, (float) $line['total_charges']);
        $this->assertSame(300.0, (float) $line['total_paiements']);
        $this->assertSame(-200.0, (float) $line['solde']);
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
