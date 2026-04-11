<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationPreference extends Model
{
    protected $fillable = [
        'id_utilisateur',
        'urgent_incidents',
        'late_payments',
        'new_messages',
        'shared_documents',
        'system_updates',
        'security_email',
        'annonces_email',
        'urgent_incidents_email',
        'late_payments_email',
        'new_messages_email',
        'shared_documents_email',
        'system_updates_email',
    ];

    protected $casts = [
        'urgent_incidents' => 'boolean',
        'late_payments' => 'boolean',
        'new_messages' => 'boolean',
        'shared_documents' => 'boolean',
        'system_updates' => 'boolean',
        'security_email' => 'boolean',
        'annonces_email' => 'boolean',
        'urgent_incidents_email' => 'boolean',
        'late_payments_email' => 'boolean',
        'new_messages_email' => 'boolean',
        'shared_documents_email' => 'boolean',
        'system_updates_email' => 'boolean',
    ];

    public static function defaults(): array
    {
        return [
            'urgent_incidents' => true,
            'late_payments' => true,
            'new_messages' => true,
            'shared_documents' => false,
            'system_updates' => false,
            'security_email' => true,
            'annonces_email' => true,
            'urgent_incidents_email' => true,
            'late_payments_email' => true,
            'new_messages_email' => true,
            'shared_documents_email' => false,
            'system_updates_email' => false,
        ];
    }

    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }
}
