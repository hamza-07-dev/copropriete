<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;

class EmailVerificationCodeNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly string $appName,
        private readonly string $code,
        private readonly Carbon $expiresAt
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $expiresAt = $this->expiresAt
            ->copy()
            ->timezone(config('app.timezone'))
            ->format('d/m/Y H:i');

        return (new MailMessage)
            ->subject('Code de vérification - ' . $this->appName)
            ->greeting('Bonjour,')
            ->line('Voici votre code de vérification pour finaliser votre inscription sur ' . $this->appName . '.')
            ->line('Code de vérification : ' . $this->code)
            ->line('Ce code expire le ' . $expiresAt . '.')
            ->line('Si vous n’êtes pas à l’origine de cette inscription, vous pouvez ignorer cet email.');
    }
}
