<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class NewSystemNotification extends Notification
{
    public function __construct(
        private readonly string $title,
        private readonly string $messageText,
        private readonly string $type,
        private readonly string $frontendUrl,
        private readonly ?string $relatedUrl = null
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $subject = match ($this->type) {
            'paiement' => 'Paiement à vérifier',
            'incident' => 'Incident mis à jour',
            'document' => 'Nouveau document disponible',
            'message' => 'Nouveau message',
            default => 'Nouvelle notification',
        };

        $url = $this->relatedUrl
            ? $this->absoluteUrl($this->relatedUrl)
            : rtrim($this->frontendUrl, '/') . '/notifications';

        return (new MailMessage)
            ->subject($subject)
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line($this->title)
            ->line($this->messageText)
            ->action('Ouvrir la notification', $url);
    }

    private function absoluteUrl(string $url): string
    {
        if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
            return $url;
        }

        return rtrim($this->frontendUrl, '/') . '/' . ltrim($url, '/');
    }
}
