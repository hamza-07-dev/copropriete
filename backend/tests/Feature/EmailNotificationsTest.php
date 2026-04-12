<?php

namespace Tests\Feature;

use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\NotificationPreference;
use App\Models\Role;
use App\Models\User;
use App\Notifications\LoginAlertNotification;
use App\Notifications\EmailVerificationCodeNotification;
use App\Notifications\NewAnnonceNotification;
use App\Notifications\NewSystemNotification;
use App\Notifications\PasswordChangedNotification;
use App\Notifications\PreferenceEmailNotification;
use Illuminate\Auth\Notifications\ResetPassword as ResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EmailNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_password_sends_reset_link_email(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'resident@gmail.com',
        ]);

        $this->postJson('/api/forgot-password', [
            'email' => 'resident@gmail.com',
        ])->assertOk();

        Notification::assertSentTo($user, ResetPasswordNotification::class);
    }

    public function test_successful_password_reset_sends_password_changed_email(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'resident@gmail.com',
            'password' => Hash::make('Password123'),
        ]);

        $token = Password::createToken($user);

        $this->postJson('/api/reset-password', [
            'email' => 'resident@gmail.com',
            'token' => $token,
            'password' => 'NewPassword123',
            'password_confirmation' => 'NewPassword123',
        ])->assertOk();

        Notification::assertSentTo($user, PasswordChangedNotification::class);
    }

    public function test_login_sends_alert_email_only_after_successful_login(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'resident@gmail.com',
            'password' => Hash::make('Password123'),
        ]);

        $this->postJson('/api/login', [
            'email' => 'resident@gmail.com',
            'password' => 'wrong-password',
        ])->assertUnauthorized();

        Notification::assertNothingSent();

        $this->postJson('/api/login', [
            'email' => 'resident@gmail.com',
            'password' => 'Password123',
        ])->assertOk();

        Notification::assertSentTo($user, LoginAlertNotification::class);
    }

    public function test_unverified_user_cannot_login_but_is_not_redirected_to_code_flow(): void
    {
        Notification::fake();

        User::factory()->create([
            'email' => 'pending-login@gmail.com',
            'password' => Hash::make('Password123'),
            'email_verified_at' => null,
            'email_verification_status' => 'pending',
        ]);

        $this->postJson('/api/login', [
            'email' => 'pending-login@gmail.com',
            'password' => 'Password123',
        ])->assertForbidden()
            ->assertJsonPath('message', 'Veuillez vérifier votre adresse email avant de vous connecter.')
            ->assertJsonPath('email_verification_required', true)
            ->assertJsonMissing(['requires_email_verification' => true])
            ->assertJsonMissingPath('token');

        Notification::assertNothingSent();
    }

    public function test_registration_verification_marks_email_verified_without_logging_user_in(): void
    {
        Notification::fake();

        Role::firstOrCreate(['nom_role' => 'locataire']);

        $this->postJson('/api/register', [
            'name' => 'New Resident',
            'email' => 'new-resident@gmail.com',
            'password' => 'Password123',
            'role' => 'locataire',
        ])->assertCreated()
            ->assertJsonPath('requires_email_verification', true);

        $user = User::where('email', 'new-resident@gmail.com')->firstOrFail();
        $code = $user->emailVerificationCodes()->latest()->firstOrFail();

        Notification::assertSentTo($user, EmailVerificationCodeNotification::class);

        $this->postJson('/api/auth/verify-email-code', [
            'email' => 'new-resident@gmail.com',
            'code' => $code->code,
        ])->assertOk()
            ->assertJsonPath('email_verified', true)
            ->assertJsonMissingPath('token');

        $this->assertTrue($user->fresh()->hasVerifiedEmailAddress());
    }

    public function test_profile_password_update_sends_password_changed_email(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'resident@gmail.com',
            'password' => Hash::make('Password123'),
        ]);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'password' => 'NewPassword123',
            'password_confirmation' => 'NewPassword123',
        ])->assertOk();

        Notification::assertSentTo($user, PasswordChangedNotification::class);
    }

    public function test_annonce_creation_sends_email_to_building_residents_only(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin@gmail.com');
        $resident = $this->userWithRole('copropriétaire', 'owner@gmail.com');
        $otherResident = $this->userWithRole('copropriétaire', 'other-owner@gmail.com');

        $immeuble = Immeuble::create([
            'nom' => 'Residence Atlas',
            'adresse' => 'Rue 1',
            'nombre_etages' => 5,
        ]);

        $otherImmeuble = Immeuble::create([
            'nom' => 'Residence Ocean',
            'adresse' => 'Rue 2',
            'nombre_etages' => 4,
        ]);

        Lot::create([
            'numero_lot' => 'A1',
            'type' => 'Appartement',
            'surface' => 75,
            'quote_part' => 10,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        Lot::create([
            'numero_lot' => 'B1',
            'type' => 'Appartement',
            'surface' => 80,
            'quote_part' => 12,
            'id_immeuble' => $otherImmeuble->id_immeuble,
            'id_proprietaire' => $otherResident->id,
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/annonces', [
            'titre' => 'Coupure eau',
            'contenu' => 'Intervention technique demain matin.',
            'type' => 'alert',
            'id_immeuble' => $immeuble->id_immeuble,
            'date_event' => now()->addDay()->toDateString(),
            'time_event' => '09:30',
            'location' => 'Local technique',
        ])->assertCreated();

        Notification::assertSentTo($resident, NewAnnonceNotification::class);
        Notification::assertNotSentTo($otherResident, NewAnnonceNotification::class);
    }

    public function test_notification_creation_sends_email_to_targeted_users_only(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin@gmail.com');
        $target = $this->userWithRole('locataire', 'target@gmail.com');
        $otherUser = $this->userWithRole('locataire', 'other@gmail.com');

        Sanctum::actingAs($admin);

        $this->postJson('/api/notifications', [
            'titre' => 'Nouveau message',
            'message' => 'Un message important est disponible.',
            'type' => 'message',
            'audience_type' => 'users',
            'user_ids' => [$target->id],
            'related_url' => '/messages',
        ])->assertCreated();

        Notification::assertSentTo($target, NewSystemNotification::class);
        Notification::assertNotSentTo($otherUser, NewSystemNotification::class);
    }

    public function test_new_message_email_respects_receiver_preference(): void
    {
        Notification::fake();

        $sender = $this->userWithRole('admin', 'sender@gmail.com');
        $receiver = $this->userWithRole('locataire', 'receiver@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $receiver->id,
            ...NotificationPreference::defaults(),
            'new_messages_email' => false,
        ]);

        Sanctum::actingAs($sender);

        $this->postJson('/api/messages', [
            'contenu' => 'Bonjour, merci de consulter votre espace.',
            'id_utilisateur_receiver' => $receiver->id,
        ])->assertCreated();

        Notification::assertNotSentTo($receiver, PreferenceEmailNotification::class);

        $receiver->notificationPreference()->update(['new_messages_email' => true]);

        $this->postJson('/api/messages', [
            'contenu' => 'Deuxieme message.',
            'id_utilisateur_receiver' => $receiver->id,
        ])->assertCreated();

        Notification::assertSentTo($receiver, PreferenceEmailNotification::class);
    }

    public function test_urgent_incident_email_respects_admin_preference(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-urgent@gmail.com');
        $otherAdmin = $this->userWithRole('admin', 'admin-muted@gmail.com');
        $resident = $this->userWithRole('copropriétaire', 'incident-owner@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $otherAdmin->id,
            ...NotificationPreference::defaults(),
            'urgent_incidents_email' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Urgence',
            'adresse' => 'Rue Urgence',
            'nombre_etages' => 3,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'U1',
            'type' => 'Appartement',
            'surface' => 65,
            'quote_part' => 8,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $resident->id,
        ]);

        Sanctum::actingAs($resident);

        $this->postJson('/api/incidents', [
            'titre' => 'Fuite importante',
            'description' => 'Fuite importante dans les parties communes.',
            'categorie' => 'plomberie',
            'priorite' => 'urgente',
            'date_signalement' => now()->toDateString(),
            'id_lot' => $lot->id_lot,
        ])->assertCreated();

        Notification::assertSentTo($admin, PreferenceEmailNotification::class);
        Notification::assertNotSentTo($otherAdmin, PreferenceEmailNotification::class);
    }

    public function test_admin_created_incident_notifies_lot_owner_when_preference_enabled(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-incident@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'lot-owner@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $owner->id,
            ...NotificationPreference::defaults(),
            'urgent_incidents_email' => true,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Proprietaire',
            'adresse' => 'Rue Proprietaire',
            'nombre_etages' => 4,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'P1',
            'type' => 'Appartement',
            'surface' => 70,
            'quote_part' => 9,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/incidents', [
            'titre' => 'Incident administratif',
            'description' => 'Incident créé par l administrateur pour le lot.',
            'categorie' => 'maintenance',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'id_lot' => $lot->id_lot,
        ])->assertCreated();

        Notification::assertSentTo($owner, PreferenceEmailNotification::class);
        Notification::assertNotSentTo($admin, PreferenceEmailNotification::class);
    }

    public function test_admin_created_incident_does_not_email_lot_owner_when_preference_disabled(): void
    {
        Notification::fake();

        $admin = $this->userWithRole('admin', 'admin-no-email@gmail.com');
        $owner = $this->userWithRole('copropriétaire', 'owner-muted@gmail.com');

        NotificationPreference::create([
            'id_utilisateur' => $owner->id,
            ...NotificationPreference::defaults(),
            'urgent_incidents_email' => false,
        ]);

        $immeuble = Immeuble::create([
            'nom' => 'Residence Muette',
            'adresse' => 'Rue Muette',
            'nombre_etages' => 2,
        ]);

        $lot = Lot::create([
            'numero_lot' => 'M1',
            'type' => 'Appartement',
            'surface' => 55,
            'quote_part' => 7,
            'id_immeuble' => $immeuble->id_immeuble,
            'id_proprietaire' => $owner->id,
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/incidents', [
            'titre' => 'Incident sans email',
            'description' => 'Incident créé avec préférence email désactivée.',
            'categorie' => 'maintenance',
            'priorite' => 'normale',
            'date_signalement' => now()->toDateString(),
            'id_lot' => $lot->id_lot,
        ])->assertCreated();

        Notification::assertNotSentTo($owner, PreferenceEmailNotification::class);
    }

    private function userWithRole(string $roleName, string $email): User
    {
        $role = Role::firstOrCreate(['nom_role' => $roleName]);

        return User::factory()->create([
            'email' => $email,
            'id_role' => $role->id_role,
            'verification_status' => 'verified',
            'password' => Hash::make('Password123'),
        ]);
    }
}
