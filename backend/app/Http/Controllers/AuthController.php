<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use App\Notifications\EmailVerificationCodeNotification;
use App\Services\EmailNotificationService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Rules\Password as PasswordRule;

class AuthController extends Controller
{
    private const EMAIL_OTP_TTL_MINUTES = 15;
    private const GMAIL_ONLY_MESSAGE = 'Seules les adresses Gmail (@gmail.com) sont autorisées.';
    private const ADMIN_ASSIGNED_ROLE_MESSAGE = "Ce rôle est attribué par l'administrateur.";
    private const SELF_REGISTER_ROLE_MAP = [
        'proprietaire' => 'copropriétaire',
        'propriétaire' => 'copropriétaire',
        'coproprietaire' => 'copropriétaire',
        'copropriétaire' => 'copropriétaire',
        'locataire' => 'locataire',
        'prestataire' => 'prestataire',
    ];
    private const ADMIN_ASSIGNED_ROLES = [
        'admin',
        'syndic',
        'comptable',
    ];

    /**
     * Shape a User model into the flat object the React frontend expects.
     * Role is flattened to a plain string so frontend checks like
     * `user.role === 'admin'` and `roles.includes(user.role)` work correctly.
     */
    private function userPayload(User $user): array
    {
        $user->loadMissing('role');

        $photoUrl = null;
        if ($user->profile_photo_path) {
            $photoUrl = Storage::disk('public')->url($user->profile_photo_path);
        }

        return [
            'id'                          => $user->id,
            'name'                        => $user->name,
            'email'                       => $user->email,
            'role'                        => $this->roleSlug($user->role?->nom_role),
            'email_verified_at'           => $user->email_verified_at,
            'email_verification_status'   => $user->email_verification_status ?? 'pending',
            'verification_status'         => $user->verification_status ?? 'guest',
            'verification_rejection_reason' => $user->verification_rejection_reason,
            'profile_photo_url'           => $photoUrl,
            'auto_payment_enabled'        => (bool) $user->auto_payment_enabled,
        ];
    }

    private function normalizeEmailInput(Request $request): void
    {
        if ($request->has('email')) {
            $request->merge([
                'email' => strtolower(trim((string) $request->input('email'))),
            ]);
        }
    }

    private function normalizeRoleInput(Request $request): void
    {
        if ($request->has('role')) {
            $request->merge([
                'role' => Str::of((string) $request->input('role'))->trim()->lower()->toString(),
            ]);
        }
    }

    private function resolveSelfRegisterRole(string $role): string
    {
        if (array_key_exists($role, self::SELF_REGISTER_ROLE_MAP)) {
            return self::SELF_REGISTER_ROLE_MAP[$role];
        }

        if (in_array($role, self::ADMIN_ASSIGNED_ROLES, true)) {
            throw ValidationException::withMessages([
                'role' => self::ADMIN_ASSIGNED_ROLE_MESSAGE,
            ]);
        }

        throw ValidationException::withMessages([
            'role' => 'Rôle invalide.',
        ]);
    }

    private function roleSlug(?string $role): ?string
    {
        return match ($role) {
            'copropriétaire' => 'proprietaire',
            default => $role,
        };
    }

    private function gmailEmailRules(string $uniqueRule): array
    {
        return [
            'required',
            'email',
            'regex:/^[^@\s]+@gmail\.com$/',
            $uniqueRule,
        ];
    }

    private function gmailEmailMessages(): array
    {
        return [
            'email.regex' => self::GMAIL_ONLY_MESSAGE,
        ];
    }

    private function createAndSendEmailVerificationCode(User $user): void
    {
        $expiresAt = now()->addMinutes(self::EMAIL_OTP_TTL_MINUTES);
        $code = (string) random_int(100000, 999999);

        DB::transaction(function () use ($user, $code, $expiresAt): void {
            $user->emailVerificationCodes()
                ->whereNull('used_at')
                ->update(['used_at' => now()]);

            $user->emailVerificationCodes()->create([
                'code' => $code,
                'expires_at' => $expiresAt,
            ]);
        });

        $user->notify(new EmailVerificationCodeNotification(
            (string) config('app.name', 'CoproGest'),
            $code,
            $expiresAt
        ));
    }

    public function register(Request $request)
    {
        $this->normalizeEmailInput($request);
        $this->normalizeRoleInput($request);

        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => $this->gmailEmailRules('unique:users,email'),
            'password' => ['required', PasswordRule::min(8)->letters()->numbers()],
            'role'     => 'required|string',
        ], $this->gmailEmailMessages());

        $roleName = $this->resolveSelfRegisterRole($validated['role']);
        $role = Role::where('nom_role', $roleName)->firstOrFail();

        // Self-registering roles always start as 'guest' pending verification
        $user = User::create([
            'name'                => $validated['name'],
            'email'               => $validated['email'],
            'password'            => Hash::make($validated['password']),
            'id_role'             => $role->id_role,
            'email_verified_at'   => null,
            'email_verification_status' => 'pending',
            'verification_status' => 'guest',
        ]);

        $this->createAndSendEmailVerificationCode($user);

        return response()->json([
            'success' => true,
            'message' => 'Un code de vérification a été envoyé à votre adresse email.',
            'email' => $user->email,
            'requires_email_verification' => true,
            'expires_in_minutes' => self::EMAIL_OTP_TTL_MINUTES,
        ], 201);
    }

    public function verifyEmailCode(Request $request)
    {
        $this->normalizeEmailInput($request);

        $validated = $request->validate([
            'email' => 'required|email',
            'code' => ['required', 'digits:6'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (!$user) {
            return response()->json([
                'message' => 'Code de vérification invalide.',
            ], 422);
        }

        if ($user->hasVerifiedEmailAddress()) {
            if ($user->email_verified_at === null || $user->email_verification_status !== 'verified') {
                $user->markEmailAsVerified();
            }

            return response()->json([
                'message' => 'Votre adresse email est déjà vérifiée.',
                'already_verified' => true,
            ], 200);
        }

        $latestCode = $user->emailVerificationCodes()
            ->whereNull('used_at')
            ->latest()
            ->first();

        if (
            !$latestCode ||
            $latestCode->code !== $validated['code'] ||
            !$latestCode->isUsable()
        ) {
            return response()->json([
                'message' => 'Code de vérification invalide ou expiré.',
            ], 422);
        }

        DB::transaction(function () use ($user, $latestCode): void {
            $latestCode->update(['used_at' => now()]);

            $user->markEmailAsVerified();
        });

        $user = $user->fresh('role');

        return response()->json([
            'message' => 'Adresse email vérifiée avec succès. Vous pouvez maintenant vous connecter.',
            'email_verified' => true,
            'user' => $this->userPayload($user),
        ], 200);
    }

    public function resendEmailCode(Request $request)
    {
        $this->normalizeEmailInput($request);

        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (!$user) {
            return response()->json([
                'message' => 'Si cette adresse existe, un nouveau code a été envoyé.',
            ], 200);
        }

        if ($user->hasVerifiedEmailAddress()) {
            return response()->json([
                'message' => 'Cette adresse email est déjà vérifiée.',
                'already_verified' => true,
            ], 200);
        }

        $recentCode = $user->emailVerificationCodes()
            ->whereNull('used_at')
            ->where('created_at', '>=', now()->subMinute())
            ->latest()
            ->first();

        if ($recentCode) {
            return response()->json([
                'message' => 'Veuillez patienter avant de demander un nouveau code.',
            ], 429);
        }

        $this->createAndSendEmailVerificationCode($user);

        return response()->json([
            'message' => 'Un nouveau code de vérification a été envoyé.',
            'expires_in_minutes' => self::EMAIL_OTP_TTL_MINUTES,
        ], 200);
    }

    public function login(Request $request, EmailNotificationService $emailNotifications)
    {
        $this->normalizeEmailInput($request);

        $validated = $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Email ou mot de passe incorrect',
            ], 401);
        }

        if (!$user->hasVerifiedEmailAddress()) {
            return response()->json([
                'message' => 'Veuillez vérifier votre adresse email avant de vous connecter.',
                'email_verification_required' => true,
                'can_resend_email_verification' => true,
                'email' => $user->email,
            ], 403);
        }

        if ($user->email_verified_at === null || $user->email_verification_status !== 'verified') {
            $user->markEmailAsVerified();
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        $emailNotifications->sendLoginAlert(
            $user,
            $request->ip(),
            $request->userAgent()
        );

        return response()->json([
            'token' => $token,
            'user'  => $this->userPayload($user),
        ], 200);
    }

    public function profile(Request $request)
    {
        return response()->json([
            'user' => $this->userPayload($request->user()),
        ], 200);
    }

    public function updateProfile(Request $request, EmailNotificationService $emailNotifications)
    {
        $user = $request->user();

        $this->normalizeEmailInput($request);

        $validated = $request->validate([
            'name'                  => 'sometimes|string|max:255',
            'email'                 => [
                'sometimes',
                ...$this->gmailEmailRules('unique:users,email,' . $user->id),
            ],
            'password'              => ['sometimes', 'nullable', 'confirmed', PasswordRule::min(8)->letters()->numbers()],
            'password_confirmation' => 'sometimes|nullable|string',
            'auto_payment_enabled'  => 'sometimes|boolean',
        ], $this->gmailEmailMessages());

        $passwordChanged = !empty($validated['password']);

        if ($passwordChanged) {
            $validated['password'] = Hash::make($validated['password']);
        }

        $user->update($validated);

        if ($passwordChanged) {
            $emailNotifications->sendPasswordChanged($user->fresh('role'));
        }

        return response()->json([
            'user' => $this->userPayload($user),
            'message' => $passwordChanged
                ? 'Profil mis à jour avec succès. Un email de confirmation vous a été envoyé.'
                : 'Profil mis à jour avec succès.',
        ], 200);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Déconnexion réussie',
        ], 200);
    }

    public function forgotPassword(Request $request)
    {
        $this->normalizeEmailInput($request);

        $request->validate(['email' => 'required|email']);

        Password::sendResetLink($request->only('email'));

        return response()->json([
            'success' => true,
            'message' => 'Si cette adresse existe, un lien a été envoyé.',
        ]);
    }

    public function resetPassword(Request $request, EmailNotificationService $emailNotifications)
    {
        $this->normalizeEmailInput($request);

        $request->validate([
            'token'                 => 'required',
            'email'                 => 'required|email',
            'password'              => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) use ($emailNotifications) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                event(new PasswordReset($user));

                $emailNotifications->sendPasswordChanged($user);
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json([
                'success' => true,
                'message' => 'Mot de passe réinitialisé avec succès. Un email de confirmation vous a été envoyé.',
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Le lien de réinitialisation est invalide ou expiré.',
        ], 400);
    }
}
