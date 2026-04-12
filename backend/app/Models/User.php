<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'password',
        'id_role',
        'email_verified_at',
        'email_verification_status',
        'verification_status',
        'verification_submitted_at',
        'verification_reviewed_at',
        'verification_reviewed_by',
        'verification_rejection_reason',
        'profile_photo_path',
        'cin_recto_path',
        'cin_verso_path',
        'auto_payment_enabled',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at'          => 'datetime',
            'password'                   => 'hashed',
            'verification_submitted_at'  => 'datetime',
            'verification_reviewed_at'   => 'datetime',
            'auto_payment_enabled'       => 'boolean',
        ];
    }

    // ── Role checks ───────────────────────────────────────────────────────────

    public function hasRole(string $role): bool
    {
        return $this->role && $this->normalizeRoleName($this->role->nom_role) === $this->normalizeRoleName($role);
    }

    public function hasAnyRole(array $roles): bool
    {
        if (!$this->role) {
            return false;
        }

        $currentRole = $this->normalizeRoleName($this->role->nom_role);
        $allowedRoles = array_map(fn ($role) => $this->normalizeRoleName($role), $roles);

        return in_array($currentRole, $allowedRoles, true);
    }

    private function normalizeRoleName(?string $role): ?string
    {
        $role = $role ? strtolower(trim($role)) : null;

        return match ($role) {
            'copropriétaire', 'coproprietaire', 'propriétaire' => 'proprietaire',
            default => $role,
        };
    }

    // ── Verification helpers ──────────────────────────────────────────────────

    /** Roles that are automatically trusted and never need verification. */
    public static function trustedRoles(): array
    {
        return ['admin', 'syndic', 'comptable'];
    }

    /** Whether this user's role requires the verification workflow. */
    public function needsVerification(): bool
    {
        $this->loadMissing('role');
        return !in_array($this->role?->nom_role, self::trustedRoles());
    }

    public function isVerified(): bool
    {
        if (!$this->needsVerification()) {
            return true;
        }
        return $this->verification_status === 'verified';
    }

    public function hasVerifiedEmailAddress(): bool
    {
        return $this->email_verified_at !== null || $this->email_verification_status === 'verified';
    }

    public function markEmailAsVerified(): void
    {
        $this->forceFill([
            'email_verified_at' => $this->email_verified_at ?? now(),
            'email_verification_status' => 'verified',
        ])->save();
    }

    public function emailVerificationCodes()
    {
        return $this->hasMany(EmailVerificationCode::class);
    }

    public function role()
    {
        return $this->belongsTo(Role::class, 'id_role', 'id_role');
    }

    public function lots()
    {
        return $this->hasMany(Lot::class, 'id_proprietaire');
    }

    public function immeublesSyndic()
    {
        return $this->hasMany(Immeuble::class, 'id_syndic');
    }

    public function incidents()
    {
        return $this->hasMany(Incident::class, 'id_utilisateur');
    }

    public function messagesEnvoyes()
    {
        return $this->hasMany(Message::class, 'id_utilisateur_sender');
    }

    public function messagesRecus()
    {
        return $this->hasMany(Message::class, 'id_utilisateur_receiver');
    }

    public function interventions()
    {
        return $this->hasMany(Intervention::class, 'id_utilisateur');
    }

    public function notifications()
    {
        return $this->hasMany(Notification::class, 'id_utilisateur');
    }

    public function proprietaireProfile()
    {
        return $this->hasOne(Proprietaire::class, 'id_user');
    }

    public function locataireProfile()
    {
        return $this->hasOne(Locataire::class, 'id_user');
    }

    public function notificationPreference()
    {
        return $this->hasOne(NotificationPreference::class, 'id_utilisateur');
    }

    public function paiements()
    {
        return $this->hasMany(Paiement::class, 'id_utilisateur');
    }

    public function annonces()
    {
        return $this->hasMany(Annonce::class, 'id_utilisateur');
    }

    public function verifiedBy()
    {
        return $this->belongsTo(User::class, 'verification_reviewed_by');
    }
}
