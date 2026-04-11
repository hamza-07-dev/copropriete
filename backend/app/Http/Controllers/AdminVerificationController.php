<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AdminVerificationController extends Controller
{
    /**
     * List users filtered by verification status.
     * Default: pending_review. Pass ?status=all to see everyone.
     */
    public function index(Request $request)
    {
        $status = $request->get('status', 'pending_review');
        $search = $request->get('search', '');

        $query = User::with('role')
            ->whereHas('role', fn($q) => $q->whereNotIn('nom_role', User::trustedRoles()));

        if ($status !== 'all') {
            $query->where('verification_status', $status);
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('verification_submitted_at', 'desc')
                       ->paginate((int) $request->get('per_page', 20));

        $users->getCollection()->transform(fn (User $u) => $this->verificationPayload($u));

        return response()->json(['success' => true, 'data' => $users]);
    }

    /**
     * Show one user's full verification details (including CIN preview URLs).
     */
    public function show(User $user)
    {
        $user->loadMissing('role');

        return response()->json([
            'success' => true,
            'data'    => $this->verificationPayload($user, includeSignedUrls: true),
        ]);
    }

    /**
     * Approve a user's verification.
     */
    public function approve(User $user, Request $request)
    {
        if ($user->verification_status !== 'pending_review') {
            return response()->json([
                'success' => false,
                'message' => 'Ce compte n\'est pas en attente de vérification.',
            ], 422);
        }

        $user->update([
            'verification_status'      => 'verified',
            'verification_reviewed_at' => now(),
            'verification_reviewed_by' => $request->user()->id,
            'verification_rejection_reason' => null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Compte vérifié avec succès.',
            'data'    => $this->verificationPayload($user->fresh()->load('role')),
        ]);
    }

    /**
     * Reject a user's verification with a mandatory reason.
     */
    public function reject(User $user, Request $request)
    {
        $request->validate([
            'reason' => 'required|string|min:10|max:1000',
        ]);

        if ($user->verification_status !== 'pending_review') {
            return response()->json([
                'success' => false,
                'message' => 'Ce compte n\'est pas en attente de vérification.',
            ], 422);
        }

        $user->update([
            'verification_status'           => 'rejected',
            'verification_reviewed_at'      => now(),
            'verification_reviewed_by'      => $request->user()->id,
            'verification_rejection_reason' => $request->reason,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Vérification refusée.',
            'data'    => $this->verificationPayload($user->fresh()->load('role')),
        ]);
    }

    /**
     * Stream a private CIN image to the admin.
     * type = 'recto' | 'verso'
     */
    public function serveCin(User $user, string $type)
    {
        $path = match ($type) {
            'recto' => $user->cin_recto_path,
            'verso' => $user->cin_verso_path,
            default => null,
        };

        if (!$path || !Storage::disk('local')->exists($path)) {
            return response()->json(['success' => false, 'message' => 'Document introuvable.'], 404);
        }

        $mime    = Storage::disk('local')->mimeType($path);
        $content = Storage::disk('local')->get($path);

        return response($content, 200)->header('Content-Type', $mime);
    }

    // ── Internal helper ───────────────────────────────────────────────────────

    private function verificationPayload(User $user, bool $includeSignedUrls = false): array
    {
        $payload = [
            'id'                            => $user->id,
            'name'                          => $user->name,
            'email'                         => $user->email,
            'role'                          => $user->role?->nom_role,
            'verification_status'           => $user->verification_status,
            'verification_submitted_at'     => $user->verification_submitted_at,
            'verification_reviewed_at'      => $user->verification_reviewed_at,
            'verification_rejection_reason' => $user->verification_rejection_reason,
            'has_cin_recto'                 => (bool) $user->cin_recto_path,
            'has_cin_verso'                 => (bool) $user->cin_verso_path,
            'created_at'                    => $user->created_at,
        ];

        if ($includeSignedUrls) {
            // Admin-only URL to stream the CIN image through the API
            $payload['cin_recto_url'] = $user->cin_recto_path
                ? url("/api/admin/verifications/{$user->id}/cin/recto")
                : null;
            $payload['cin_verso_url'] = $user->cin_verso_path
                ? url("/api/admin/verifications/{$user->id}/cin/verso")
                : null;
        }

        return $payload;
    }
}
