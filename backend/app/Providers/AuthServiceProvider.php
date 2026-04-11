<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Models\Document;
use App\Models\Immeuble;
use App\Models\Incident;
use App\Models\Location;
use App\Models\Lot;
use App\Models\Message;
use App\Models\Notification;
use App\Models\Paiement;
use App\Models\User;
use App\Models\Vote;
use App\Policies\DocumentPolicy;
use App\Policies\ImmeublePolicy;
use App\Policies\IncidentPolicy;
use App\Policies\LocationPolicy;
use App\Policies\LotPolicy;
use App\Policies\MessagePolicy;
use App\Policies\NotificationPolicy;
use App\Policies\PaiementPolicy;
use App\Policies\UserPolicy;
use App\Policies\VotePolicy;
use Illuminate\Support\Facades\Gate;

class AuthServiceProvider extends ServiceProvider
{
    protected $policies = [
        User::class         => UserPolicy::class,
        Message::class      => MessagePolicy::class,
        Incident::class     => IncidentPolicy::class,
        Location::class     => LocationPolicy::class,
        Document::class     => DocumentPolicy::class,
        Immeuble::class     => ImmeublePolicy::class,
        Lot::class          => LotPolicy::class,
        Notification::class => NotificationPolicy::class,
        Paiement::class     => PaiementPolicy::class,
        Vote::class         => VotePolicy::class,
    ];

    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $this->registerPolicies();
    }

    private function registerPolicies(): void
    {
        foreach ($this->policies as $model => $policy) {
            Gate::policy($model, $policy);
        }
    }
}
