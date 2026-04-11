<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class NewAnnonceNotification extends Notification
{
    public function __construct(
        private readonly array $annonce,
        private readonly string $frontendUrl
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $subject = $this->annonce['type'] === 'meeting'
            ? 'Nouvelle réunion programmée'
            : 'Nouvelle annonce de la résidence';

        $message = (new MailMessage)
            ->subject($subject)
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line($this->annonce['titre'])
            ->line($this->annonce['contenu']);

        if (!empty($this->annonce['immeuble'])) {
            $message->line('Résidence : ' . $this->annonce['immeuble']);
        }

        if (!empty($this->annonce['event_at'])) {
            $message->line('Date et heure : ' . $this->annonce['event_at']);
        }

        if (!empty($this->annonce['location'])) {
            $message->line('Lieu : ' . $this->annonce['location']);
        }

        return $message->action('Ouvrir les annonces', rtrim($this->frontendUrl, '/') . '/annonces');
    }
}
