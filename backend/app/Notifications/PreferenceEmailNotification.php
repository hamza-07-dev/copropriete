<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PreferenceEmailNotification extends Notification
{
    public function __construct(
        private readonly string $subject,
        private readonly string $intro,
        private readonly array $lines,
        private readonly string $actionText,
        private readonly string $actionUrl
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject($this->subject)
            ->greeting('Bonjour ' . ($notifiable->name ?? ''))
            ->line($this->intro);

        foreach ($this->lines as $line) {
            if ($line !== null && $line !== '') {
                $message->line($line);
            }
        }

        return $message->action($this->actionText, $this->actionUrl);
    }
}
