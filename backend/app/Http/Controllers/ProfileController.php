<?php

namespace App\Http\Controllers;

use App\Models\Lot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProfileController extends Controller
{
    /**
     * Full profile details including housing assignment.
     * Called by the Profile page on mount; kept separate from /profile so
     * the auth-state endpoint stays lean.
     */
    public function details(Request $request)
    {
        $user = $request->user();
        $user->loadMissing('role');

        $role = $user->role?->nom_role;
        $housing = null;

        if (in_array($role, ['proprietaire', 'copropriétaire'])) {
            // Lots are linked directly to the user account via lots.id_proprietaire = users.id
            $lots = $user->lots()->with('immeuble')->get();
            $housing = [
                'type' => 'proprietaire',
                'lots' => $lots->map(fn(Lot $lot) => $this->lotPayload($lot))->values(),
            ];
        } elseif ($role === 'locataire') {
            $locataire = $user->locataireProfile;
            $lots = $locataire
                ? $locataire->lots()->with('immeuble')->get()
                : collect();
            $housing = [
                'type' => 'locataire',
                'lots' => $lots->map(fn(Lot $lot) => $this->lotPayload($lot))->values(),
            ];
        }
        // For admin / syndic / comptable / prestataire: housing stays null

        return response()->json([
            'success' => true,
            'data'    => ['housing' => $housing],
        ]);
    }

    /**
     * Upload or replace the authenticated user's profile photo.
     * Stored on the public disk → accessible via /storage/profile_photos/...
     */
    public function uploadPhoto(Request $request)
    {
        $request->validate([
            'photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:4096',
        ]);

        $user = $request->user();

        // Delete previous photo if present
        if ($user->profile_photo_path) {
            Storage::disk('public')->delete($user->profile_photo_path);
        }

        $path = $request->file('photo')->store('profile_photos', 'public');

        $user->update(['profile_photo_path' => $path]);

        return response()->json([
            'success'           => true,
            'profile_photo_url' => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * Submit CIN recto + verso for verification.
     * Documents are stored on the local (private) disk.
     * Switches status from guest/rejected → pending_review.
     */
    public function submitVerification(Request $request)
    {
        $request->validate([
            'cin_recto' => 'required|file|mimes:jpg,jpeg,png,pdf|max:8192',
            'cin_verso' => 'required|file|mimes:jpg,jpeg,png,pdf|max:8192',
        ]);

        $user = $request->user();

        if (!$user->needsVerification()) {
            return response()->json([
                'success' => false,
                'message' => 'Votre compte ne nécessite pas de vérification.',
            ], 422);
        }

        if ($user->verification_status === 'pending_review') {
            return response()->json([
                'success' => false,
                'message' => 'Vos documents sont déjà en cours de vérification.',
            ], 422);
        }

        // Delete old CIN files if re-submitting after rejection
        $folder = "verification/user_{$user->id}";
        if ($user->cin_recto_path) {
            Storage::disk('local')->delete($user->cin_recto_path);
        }
        if ($user->cin_verso_path) {
            Storage::disk('local')->delete($user->cin_verso_path);
        }

        $rectoPath = $request->file('cin_recto')->store("{$folder}", 'local');
        $versoPath = $request->file('cin_verso')->store("{$folder}", 'local');

        $user->update([
            'verification_status'           => 'pending_review',
            'verification_submitted_at'     => now(),
            'verification_reviewed_at'      => null,
            'verification_reviewed_by'      => null,
            'verification_rejection_reason' => null,
            'cin_recto_path'                => $rectoPath,
            'cin_verso_path'                => $versoPath,
        ]);

        return response()->json([
            'success'             => true,
            'message'             => 'Documents soumis avec succès. Votre compte est en cours de vérification.',
            'verification_status' => 'pending_review',
        ]);
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private function lotPayload(Lot $lot): array
    {
        return [
            'id_lot'     => $lot->id_lot,
            'numero_lot' => $lot->numero_lot,
            'type'       => $lot->type,
            'surface'    => $lot->surface,
            'quote_part' => $lot->quote_part,
            'immeuble'   => $lot->immeuble ? [
                'id_immeuble'   => $lot->immeuble->id_immeuble,
                'nom'           => $lot->immeuble->nom,
                'adresse'       => $lot->immeuble->adresse,
                'nombre_etages' => $lot->immeuble->nombre_etages,
            ] : null,
        ];
    }
}
