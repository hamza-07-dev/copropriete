<?php

namespace Tests\Feature;

use App\Models\Immeuble;
use App\Models\Incident;
use App\Models\Lot;
use App\Models\NotificationPreference;
use App\Models\Role;
use App\Models\User;
use App\Notifications\NewSystemNotification;
use App\Notifications\PreferenceEmailNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class IncidentAssignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_assigns_incident_to_prestataire_and_prestataire_only_sees_assigned_incidents(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-assignment@gmail.com');
        $resident = $this->userWithRole('locataire', 'resident-assignment@gmail.com');
        $prestataire = $this->userWithRole('prestataire', 'worker-assignment@gmail.com');
        $otherPrestataire = $this->userWithRole('prestataire', 'other-worker-assignment@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $prestataire->id,
            ...NotificationPreference::defaults(),
            'urgent_incidents_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Assignation',
            'adresse' => 'Rue Assignation',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'A1',
            'type' => 'Appartement',
            'surface' => 70,
            'quote_part' => 10,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        $incident = Incident::create([
            'titre' => 'Fuite garage',
            'description' => 'Fuite dans le garage.',
            'categorie' => 'Plomberie',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'statut' => 'signalé',
            'id_utilisateur' => $resident->id,
            'id_lot' => $lot->id_lot,
        ]);

        Sanctum::actingAs($admin);

        $this->putJson('/api/incidents/' . $incident->id_incident . '/affecter', [
            'prestataire_id' => $prestataire->id,
            'note' => 'Intervention plomberie à planifier.',
        ])->assertOk()
            ->assertJsonPath('data.prestataire_id', $prestataire->id)
            ->assertJsonPath('data.statut', 'en_cours');

        $this->assertDatabaseHas('incidents', [
            'id_incident' => $incident->id_incident,
            'prestataire_id' => $prestataire->id,
            'statut' => 'en_cours',
        ]);

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Incident affecté',
            'id_utilisateur' => $prestataire->id,
        ]);

        Notification::assertSentTo($prestataire, PreferenceEmailNotification::class);
        Notification::assertNotSentTo($otherPrestataire, PreferenceEmailNotification::class);

        Sanctum::actingAs($prestataire);

        $this->getJson('/api/incidents')
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.id_incident', $incident->id_incident);

        Sanctum::actingAs($otherPrestataire);

        $this->getJson('/api/incidents')
            ->assertOk()
            ->assertJsonCount(0, 'data.data');
    }

    public function test_assignment_requires_a_user_with_prestataire_role(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-invalid-assignment@gmail.com');
        $resident = $this->userWithRole('locataire', 'resident-invalid-assignment@gmail.com');
        $notPrestataire = $this->userWithRole('copropriétaire', 'owner-invalid-assignment@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Role Check',
            'adresse' => 'Rue Role Check',
            'nombre_etages' => 3,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'R1',
            'type' => 'Appartement',
            'surface' => 60,
            'quote_part' => 8,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        $incident = Incident::create([
            'titre' => 'Porte bloquée',
            'description' => 'La porte du local est bloquée.',
            'categorie' => 'Maintenance',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'statut' => 'signalé',
            'id_utilisateur' => $resident->id,
            'id_lot' => $lot->id_lot,
        ]);

        Sanctum::actingAs($admin);

        $this->putJson('/api/incidents/' . $incident->id_incident . '/affecter', [
            'prestataire_id' => $notPrestataire->id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['prestataire_id']);

        $this->assertNull($incident->fresh()->prestataire_id);
        Notification::assertNothingSent();
    }

    public function test_prestataire_submits_treatment_for_admin_review(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-treatment@gmail.com');
        $resident = $this->userWithRole('locataire', 'resident-treatment@gmail.com');
        $prestataire = $this->userWithRole('prestataire', 'worker-treatment@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $admin->id,
            ...NotificationPreference::defaults(),
            'urgent_incidents_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Traitement',
            'adresse' => 'Rue Traitement',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'T1',
            'type' => 'Appartement',
            'surface' => 75,
            'quote_part' => 11,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        $incident = Incident::create([
            'titre' => 'Réparation ascenseur',
            'description' => 'Ascenseur bloqué.',
            'categorie' => 'Ascenseur',
            'priorite' => 'haute',
            'date_signalement' => now()->toDateString(),
            'statut' => 'en_cours',
            'id_utilisateur' => $resident->id,
            'id_lot' => $lot->id_lot,
            'prestataire_id' => $prestataire->id,
        ]);

        Sanctum::actingAs($prestataire);

        $submission = $this->postJson('/api/incidents/' . $incident->id_incident . '/interventions', [
            'date_intervention' => '2026-04-12',
            'description' => 'Remplacement du contacteur et tests de sécurité.',
            'notes' => 'Prévoir une vérification mensuelle.',
            'cout' => 850,
            'statut' => 'soumise',
            'status_suggestion' => 'terminee',
        ])->assertCreated()
            ->assertJsonPath('data.incident.statut', 'en_attente_validation_admin');

        $this->assertDatabaseHas('interventions', [
            'id_incident' => $incident->id_incident,
            'id_utilisateur' => $prestataire->id,
            'statut' => 'soumise',
            'status_suggestion' => 'terminee',
            'cout' => 850,
        ]);

        $this->assertSame('en_attente_validation_admin', $incident->fresh()->statut);

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Intervention soumise pour validation',
            'id_utilisateur' => $admin->id,
        ]);

        Notification::assertSentTo($admin, NewSystemNotification::class);

        Sanctum::actingAs($admin);

        $interventionId = $submission->json('data.intervention.id_intervention');

        $this->putJson('/api/incidents/' . $incident->id_incident . '/interventions/' . $interventionId . '/validate', [
            'note_resolution' => 'Intervention contrôlée et validée.',
        ])->assertOk()
            ->assertJsonPath('data.incident.statut', 'résolu')
            ->assertJsonPath('data.depense.prestataire_id', $prestataire->id)
            ->assertJsonPath('data.depense.incident_id', $incident->id_incident)
            ->assertJsonPath('data.depense.intervention_id', $interventionId);

        $this->assertDatabaseHas('interventions', [
            'id_incident' => $incident->id_incident,
            'id_utilisateur' => $prestataire->id,
            'statut' => 'validée',
        ]);

        $this->assertDatabaseHas('depenses', [
            'incident_id' => $incident->id_incident,
            'intervention_id' => $interventionId,
            'prestataire_id' => $prestataire->id,
            'montant' => 850,
        ]);

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Intervention validée',
            'id_utilisateur' => $prestataire->id,
        ]);

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Incident résolu',
            'id_utilisateur' => $resident->id,
        ]);
    }

    public function test_admin_can_reject_submitted_treatment_without_creating_depense(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-reject-treatment@gmail.com');
        $resident = $this->userWithRole('locataire', 'resident-reject-treatment@gmail.com');
        $prestataire = $this->userWithRole('prestataire', 'worker-reject-treatment@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Rejet Traitement',
            'adresse' => 'Rue Rejet Traitement',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'RT1',
            'type' => 'Appartement',
            'surface' => 75,
            'quote_part' => 11,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        $incident = Incident::create([
            'titre' => 'Réparation porte',
            'description' => 'Porte de garage bloquée.',
            'categorie' => 'Maintenance',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'statut' => 'en_cours',
            'id_utilisateur' => $resident->id,
            'id_lot' => $lot->id_lot,
            'prestataire_id' => $prestataire->id,
        ]);

        Sanctum::actingAs($prestataire);

        $submission = $this->postJson('/api/incidents/' . $incident->id_incident . '/interventions', [
            'date_intervention' => '2026-04-12',
            'description' => 'Graissage effectué.',
            'notes' => 'La porte force encore.',
            'cout' => 300,
            'statut' => 'soumise',
            'status_suggestion' => 'terminee',
        ])->assertCreated();

        $interventionId = $submission->json('data.intervention.id_intervention');

        Sanctum::actingAs($admin);

        $this->putJson('/api/incidents/' . $incident->id_incident . '/interventions/' . $interventionId . '/reject', [
            'reason' => 'Merci de reprendre le réglage avant validation.',
        ])->assertOk()
            ->assertJsonPath('data.statut', 'correction_demandee');

        $this->assertDatabaseHas('interventions', [
            'id_intervention' => $interventionId,
            'statut' => 'rejetée',
        ]);

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Correction demandée',
            'id_utilisateur' => $prestataire->id,
        ]);

        $this->assertDatabaseMissing('depenses', [
            'intervention_id' => $interventionId,
        ]);
    }

    public function test_resident_incident_declaration_notifies_admin(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-new-incident-notification@gmail.com');
        $resident = $this->userWithRole('locataire', 'resident-new-incident-notification@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Notification Incident',
            'adresse' => 'Rue Notification Incident',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'NI1',
            'type' => 'Appartement',
            'surface' => 75,
            'quote_part' => 11,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        Sanctum::actingAs($resident);

        $this->postJson('/api/incidents', [
            'titre' => 'Panne éclairage',
            'description' => 'Le couloir est sans éclairage.',
            'categorie' => 'Électricité',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'id_lot' => $lot->id_lot,
        ])->assertCreated();

        $this->assertDatabaseHas('notifications', [
            'titre' => 'Nouvel incident déclaré',
            'id_utilisateur' => $admin->id,
        ]);

        Notification::assertSentTo($admin, NewSystemNotification::class);
    }

    private function userWithRole(string $roleName, string $email): User
    {
        $role = Role::firstOrCreate(['nom_role' => $roleName]);

        return User::factory()->create([
            'email' => $email,
            'id_role' => $role->id_role,
            'email_verification_status' => 'verified',
            'verification_status' => 'verified',
            'password' => Hash::make('Password123'),
        ]);
    }
}
