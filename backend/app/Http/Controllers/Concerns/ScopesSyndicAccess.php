<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Immeuble;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

trait ScopesSyndicAccess
{
    protected function scopeImmeublesForManager(Builder $query, User $user): Builder
    {
        if ($user->hasRole('syndic')) {
            $query->where('id_syndic', $user->id);
        }

        return $query;
    }

    protected function scopeByImmeubleRelation(Builder $query, User $user, string $relation = 'immeuble'): Builder
    {
        if ($user->hasRole('syndic')) {
            $query->whereHas($relation, function (Builder $immeubleQuery) use ($user) {
                $immeubleQuery->where('id_syndic', $user->id);
            });
        }

        return $query;
    }

    protected function syndicCanAccessImmeuble(User $user, int|string $immeubleId): bool
    {
        if (!$user->hasRole('syndic')) {
            return true;
        }

        return Immeuble::where('id_immeuble', $immeubleId)
            ->where('id_syndic', $user->id)
            ->exists();
    }

    protected function syndicForbiddenResponse()
    {
        return response()->json([
            'success' => false,
            'message' => 'Accès refusé à cet immeuble.',
        ], 403);
    }
}
