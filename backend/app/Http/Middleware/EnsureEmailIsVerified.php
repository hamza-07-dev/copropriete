<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureEmailIsVerified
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

        if ($user->hasVerifiedEmailAddress()) {
            return $next($request);
        }

        return response()->json([
            'success' => false,
            'message' => "Votre adresse email n'est pas encore vérifiée.",
            'requires_email_verification' => true,
            'email' => $user->email,
        ], 403);
    }
}
