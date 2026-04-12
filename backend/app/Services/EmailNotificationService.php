<?php

namespace App\Services;

use App\Models\Annonce;
use App\Models\Charge;
use App\Models\Document;
use App\Models\Incident;
use App\Models\Message;
use App\Models\NotificationPreference;
use App\Models\Paiement;
use App\Models\User;
use App\Notifications\LoginAlertNotification;
use App\Notifications\NewAnnonceNotification;
use App\Notifications\NewSystemNotification;
use App\Notifications\PasswordChangedNotification;
use App\Notifications\PreferenceEmailNotification;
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
        ], $this->frontendUrl());

        $this->sendToUsers($recipients, $notification, 'annonces_email');
    }

    public function sendNewMessage(Message $message): void
    {
        $message->loadMissing(['sender', 'receiver']);

        if (!$message->receiver || (int) $message->receiver->id === (int) $message->sender?->id) {
            return;
        }

        $notification = new PreferenceEmailNotification(
            'Nouveau message sur CoproGest',
            'Vous avez reçu un nouveau message.',
            [
                'Expéditeur : ' . ($message->sender?->name ?: 'Utilisateur'),
                mb_substr($message->contenu, 0, 220),
            ],
            'Ouvrir les messages',
            $this->url('/messages')
        );

        $this->sendToUsers([$message->receiver], $notification, 'new_messages_email');
    }

    public function sendUrgentIncident(Incident $incident, iterable $recipients): void
    {
        if ($incident->priorite !== 'urgente') {
            return;
        }

        $incident->loadMissing(['utilisateur', 'lot.immeuble']);

        $notification = new PreferenceEmailNotification(
            'Incident urgent déclaré',
            'Un incident urgent a été déclaré dans la copropriété.',
            [
                'Titre : ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
                'Catégorie : ' . $incident->categorie,
                'Immeuble : ' . ($incident->lot?->immeuble?->nom ?: '-'),
                'Déclarant : ' . ($incident->utilisateur?->name ?: '-'),
            ],
            'Ouvrir les incidents',
            $this->url('/incidents/' . $incident->id_incident)
        );

        $this->sendToUsers($recipients, $notification, 'urgent_incidents_email');
    }

    public function sendIncidentCreatedToResident(Incident $incident, ?User $resident): void
    {
        if (!$resident || (int) $resident->id === (int) $incident->id_utilisateur) {
            return;
        }

        $incident->loadMissing(['utilisateur', 'lot.immeuble']);

        $notification = new PreferenceEmailNotification(
            'Nouvel incident déclaré pour votre lot',
            'Un incident a été enregistré pour un lot qui vous est rattaché.',
            [
                'Titre : ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
                'Catégorie : ' . $incident->categorie,
                'Priorité : ' . ($incident->priorite ?: 'normale'),
                'Lot : ' . ($incident->lot?->numero_lot ?: '-'),
                'Immeuble : ' . ($incident->lot?->immeuble?->nom ?: '-'),
                'Déclaré par : ' . ($incident->utilisateur?->name ?: '-'),
            ],
            'Ouvrir les incidents',
            $this->url('/incidents/' . $incident->id_incident)
        );

        $this->sendToUsers([$resident], $notification, 'urgent_incidents_email');
    }

    public function sendIncidentAssignedToPrestataire(Incident $incident, ?User $prestataire): void
    {
        if (!$prestataire) {
            return;
        }

        $incident->loadMissing(['utilisateur', 'lot.immeuble']);

        $notification = new PreferenceEmailNotification(
            'Nouvel incident affecté',
            'Un incident vous a été affecté dans COPROGEST.',
            [
                'Référence : Incident #' . $incident->id_incident,
                'Titre : ' . ($incident->titre ?: 'Incident #' . $incident->id_incident),
                'Catégorie : ' . ($incident->categorie ?: '-'),
                'Priorité : ' . ($incident->priorite ?: 'normale'),
                'Immeuble : ' . ($incident->lot?->immeuble?->nom ?: '-'),
                'Lot : ' . ($incident->lot?->numero_lot ?: '-'),
                'Déclaré par : ' . ($incident->utilisateur?->name ?: '-'),
            ],
            'Ouvrir l incident',
            $this->url('/incidents/' . $incident->id_incident)
        );

        $this->sendToUsers([$prestataire], $notification, 'urgent_incidents_email');
    }

    public function sendSharedDocument(Document $document, iterable $recipients): void
    {
        $document->loadMissing(['immeuble', 'uploadedByUser']);

        $notification = new PreferenceEmailNotification(
            'Nouveau document partagé',
            'Un nouveau document est disponible dans votre espace CoproGest.',
            [
                'Document : ' . $document->titre,
                'Type : ' . $document->type,
                'Immeuble : ' . ($document->immeuble?->nom ?: '-'),
                'Ajouté par : ' . ($document->uploadedByUser?->name ?: '-'),
            ],
            'Ouvrir les documents',
            $this->url('/documents')
        );

        $this->sendToUsers($recipients, $notification, 'shared_documents_email');
    }

    public function sendChargeCreated(Charge $charge, iterable $recipients): void
    {
        $charge->loadMissing(['immeuble', 'lot']);

        $notification = new PreferenceEmailNotification(
            'Nouvelle charge à régler',
            'Une nouvelle charge financière a été publiée.',
            [
                'Charge : ' . ($charge->libelle ?: 'Charge #' . $charge->id_charge),
                'Montant : ' . number_format((float) $charge->montant, 2, ',', ' ') . ' DH',
                'Immeuble : ' . ($charge->immeuble?->nom ?: '-'),
                'Échéance : ' . ($charge->due_date ?: '-'),
            ],
            'Ouvrir les paiements',
            $this->url('/paiements')
        );

        $this->sendToUsers($recipients, $notification, 'late_payments_email');
    }

    public function sendPaymentStatus(Paiement $paiement, string $event): void
    {
        $paiement->loadMissing(['utilisateur', 'charge.immeuble', 'receiptDocument']);

        if (!$paiement->utilisateur) {
            return;
        }

        $subject = match ($event) {
            'succeeded' => 'Paiement confirmé',
            'rejected' => 'Paiement rejeté',
            'failed' => 'Paiement échoué',
            default => 'Mise à jour de paiement',
        };

        $intro = match ($event) {
            'succeeded' => 'Votre paiement a été confirmé.',
            'rejected' => 'Votre déclaration de paiement a été rejetée.',
            'failed' => 'Votre paiement n’a pas pu être confirmé.',
            default => 'Votre paiement a été mis à jour.',
        };

        $notification = new PreferenceEmailNotification(
            $subject,
            $intro,
            [
                'Référence : ' . ($paiement->reference ?: 'PAY-' . $paiement->id_paiement),
                'Charge : ' . ($paiement->charge?->libelle ?: '-'),
                'Montant : ' . number_format((float) $paiement->montant, 2, ',', ' ') . ' DH',
                'Mode : ' . ($paiement->mode_paiement ?: '-'),
            ],
            'Ouvrir les paiements',
            $this->url('/paiements')
        );

        $this->sendToUsers([$paiement->utilisateur], $notification, 'late_payments_email');
    }

    public function sendPaymentEventToChargeUser(Paiement $paiement, string $event, ?User $recipient): void
    {
        if (!$recipient) {
            return;
        }

        $paiement->loadMissing(['charge.immeuble', 'charge.lot', 'receiptDocument']);

        $subject = match ($event) {
            'created' => 'Déclaration de paiement enregistrée',
            'succeeded' => 'Paiement confirmé',
            'rejected' => 'Paiement rejeté',
            'failed' => 'Paiement échoué',
            default => 'Mise à jour de paiement',
        };

        $intro = match ($event) {
            'created' => 'Une déclaration de paiement a été enregistrée pour votre charge.',
            'succeeded' => 'Votre paiement a été confirmé.',
            'rejected' => 'Votre déclaration de paiement a été rejetée.',
            'failed' => 'Votre paiement n’a pas pu être confirmé.',
            default => 'Votre paiement a été mis à jour.',
        };

        $notification = new PreferenceEmailNotification(
            $subject,
            $intro,
            [
                'Référence : ' . ($paiement->reference ?: 'PAY-' . $paiement->id_paiement),
                'Charge : ' . ($paiement->charge?->libelle ?: '-'),
                'Lot : ' . ($paiement->charge?->lot?->numero_lot ?: '-'),
                'Montant : ' . number_format((float) $paiement->montant, 2, ',', ' ') . ' DH',
                'Mode : ' . ($paiement->mode_paiement ?: '-'),
                'Statut : ' . ($paiement->payment_status ?: '-'),
                in_array($event, ['failed', 'rejected'], true) && $paiement->notes
                    ? 'Motif / note : ' . $paiement->notes
                    : null,
                in_array($event, ['failed', 'rejected'], true)
                    ? 'Veuillez contacter le comptable ou déclarer un nouveau paiement si nécessaire.'
                    : null,
            ],
            'Ouvrir les paiements',
            $this->url('/paiements')
        );

        $this->sendToUsers([$recipient], $notification, 'late_payments_email');
    }

    public function sendSystemNotification(iterable $recipients, string $title, string $message, string $type = 'systeme', ?string $relatedUrl = null): void
    {
        $notification = new NewSystemNotification(
            $title,
            $message,
            $type,
            $this->frontendUrl(),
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
        $sentUserIds = [];

        foreach ($users as $user) {
            if (!$user instanceof User) {
                continue;
            }

            if (in_array((int) $user->id, $sentUserIds, true)) {
                continue;
            }

            $sentUserIds[] = (int) $user->id;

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

    private function frontendUrl(): string
    {
        return (string) config('services.frontend_url', 'http://localhost:3000');
    }

    private function url(string $path): string
    {
        return rtrim($this->frontendUrl(), '/') . '/' . ltrim($path, '/');
    }
}
