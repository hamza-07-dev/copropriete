<?php

namespace App\Services;

use App\Models\Annonce;
use App\Models\NotificationPreference;
use App\Models\User;
use App\Notifications\LoginAlertNotification;
use App\Notifications\NewAnnonceNotification;
use App\Notifications\NewSystemNotification;
use App\Notifications\PasswordChangedNotification;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;
use Throwable;

class EmailNotificationService
{
    public function sendPasswordChanged(User $user): void
    {
        if (!$this->emailEnabled($user, 'security_email')) {
            $this->logPreferenceSkip($user, PasswordChangedNotification::class, 'security_email');

            return;
        }

        $this->sendToUser($user, new PasswordChangedNotification($this->formattedNow()));
    }

    public function sendLoginAlert(User $user, ?string $ipAddress, ?string $userAgent): void
    {
        if (!$this->emailEnabled($user, 'security_email')) {
            $this->logPreferenceSkip($user, LoginAlertNotification::class, 'security_email');

            return;
        }

        $this->sendToUser($user, new LoginAlertNotification(
            (string) config('app.name', 'CoproGest'),
            $this->formattedNow(),
            $ipAddress,
            $userAgent ? mb_substr($userAgent, 0, 180) : null
        ));
    }

    public function sendAnnonce(Annonce $annonce, iterable $recipients): void
    {
        $annonce->loadMissing('immeuble');

        $eventAt = null;
        if ($annonce->date_event) {
            $date = $annonce->date_event->format('d/m/Y');
            $time = $annonce->time_event ? $annonce->time_event->format('H:i') : null;
            $eventAt = trim($date . ($time ? ' à ' . $time : ''));
        }

        $notification = new NewAnnonceNotification([
            'titre' => $annonce->titre,
            'contenu' => $annonce->contenu,
            'type' => $annonce->type,
            'immeuble' => $annonce->immeuble?->nom,
            'event_at' => $eventAt,
            'location' => $annonce->location,
        ], (string) config('app.frontend_url', 'http://localhost:3000'));

        $this->sendToUsers($recipients, $notification, 'annonces_email');
    }

    public function sendSystemNotification(iterable $recipients, string $title, string $message, string $type = 'systeme', ?string $relatedUrl = null): void
    {
        $notification = new NewSystemNotification(
            $title,
            $message,
            $type,
            (string) config('app.frontend_url', 'http://localhost:3000'),
            $relatedUrl
        );

        $this->sendToUsers($recipients, $notification, $this->preferenceKeyForType($type));
    }

    public function emailEnabled(User $user, string $preferenceKey): bool
    {
        try {
            $preferences = $user->notificationPreference
                ?: NotificationPreference::firstOrCreate(
                    ['id_utilisateur' => $user->id],
                    NotificationPreference::defaults()
                );

            return (bool) ($preferences->{$preferenceKey} ?? true);
        } catch (Throwable $exception) {
            Log::warning('Email notification preference lookup failed; defaulting to enabled.', [
                'user_id' => $user->id,
                'preference' => $preferenceKey,
                'error' => $exception->getMessage(),
            ]);

            return true;
        }
    }

    private function sendToUsers(iterable $users, Notification $notification, string $preferenceKey): void
    {
        foreach ($users as $user) {
            if (!$user instanceof User) {
                continue;
            }

            if (!$this->emailEnabled($user, $preferenceKey)) {
                $this->logPreferenceSkip($user, $notification::class, $preferenceKey);

                continue;
            }

            $this->sendToUser($user, $notification);
        }
    }

    private function sendToUser(User $user, Notification $notification): void
    {
        if (!$user->email) {
            Log::info('Email notification skipped because user has no email address.', [
                'user_id' => $user->id,
                'notification' => $notification::class,
            ]);

            return;
        }

        try {
            $user->notify($notification);
            Log::info('Email notification dispatched.', [
                'user_id' => $user->id,
                'email' => $user->email,
                'notification' => $notification::class,
            ]);
        } catch (Throwable $exception) {
            Log::warning('Email notification dispatch failed.', [
                'user_id' => $user->id,
                'email' => $user->email,
                'notification' => $notification::class,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    private function preferenceKeyForType(string $type): string
    {
        return match ($type) {
            'incident' => 'urgent_incidents_email',
            'paiement', 'payment' => 'late_payments_email',
            'message' => 'new_messages_email',
            'document' => 'shared_documents_email',
            'annonce' => 'annonces_email',
            default => 'system_updates_email',
        };
    }

    private function logPreferenceSkip(User $user, string $notificationClass, string $preferenceKey): void
    {
        Log::info('Email notification skipped by user preference.', [
            'user_id' => $user->id,
            'email' => $user->email,
            'notification' => $notificationClass,
            'preference' => $preferenceKey,
        ]);
    }

    private function formattedNow(): string
    {
        return Carbon::now()->timezone(config('app.timezone'))->format('d/m/Y H:i');
    }
}
