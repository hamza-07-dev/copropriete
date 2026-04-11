<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class LoginAlertNotification extends Notification
{
    public function __construct(
        private readonly string $appName,
        private readonly string $loggedInAt,
        private readonly ?string $ipAddress,
        private readonly ?string $userAgent
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject('Nouvelle connexion à votre compte')
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line("Une nouvelle connexion à votre compte {$this->appName} a été détectée.")
            ->line('Date et heure : ' . $this->loggedInAt);

        if ($this->ipAddress) {
            $message->line('Adresse IP : ' . $this->ipAddress);
        }

        if ($this->userAgent) {
            $message->line('Navigateur / appareil : ' . $this->userAgent);
        }

        return $message->line("Si ce n'était pas vous, changez votre mot de passe et contactez votre administrateur.");
    }
}
