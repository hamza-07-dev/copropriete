<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Block sensitive mutations for users whose account is not yet verified.
 * Trusted roles (admin, syndic, comptable) are always allowed through.
 * Apply this middleware only to routes that should be gated behind verification.
 */
class EnsureVerifiedAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Non authentifié.',
            ], 401);
        }

        if ($user->isVerified()) {
            return $next($request);
        }

        return response()->json([
            'success'             => false,
            'message'             => 'Votre compte doit être vérifié pour effectuer cette action.',
            'verification_status' => $user->verification_status,
        ], 403);
    }
}
