<?php

namespace Tests\Feature;

use App\Models\Immeuble;
use App\Models\Lot;
use App\Models\Role;
use App\Models\User;
use App\Notifications\LoginAlertNotification;
use App\Notifications\NewAnnonceNotification;
use App\Notifications\NewSystemNotification;
use App\Notifications\PasswordChangedNotification;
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

    private function userWithRole(string $roleName, string $email): User
    {
        $role = Role::firstOrCreate(['nom_role' => $roleName]);

        return User::factory()->create([
            'email' => $email,
            'id_role' => $role->id_role,
            'password' => Hash::make('Password123'),
        ]);
    }
}
