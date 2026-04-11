<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordChangedNotification extends Notification
{
    public function __construct(
        private readonly string $changedAt
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Votre mot de passe a été modifié')
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line('Votre mot de passe a été modifié avec succès.')
            ->line('Date et heure : ' . $this->changedAt)
            ->line("Si vous n'êtes pas à l'origine de cette action, contactez immédiatement votre administrateur ou le support.");
    }
}
