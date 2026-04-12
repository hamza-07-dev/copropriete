<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationPreference extends Model
{
    protected $appends = [
        'emails_messages',
        'emails_incidents_urgents',
        'emails_financiers',
        'emails_documents',
        'emails_annonces',
        'emails_systeme',
        'emails_securite',
    ];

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

    public function getEmailsMessagesAttribute(): bool
    {
        return (bool) $this->new_messages_email;
    }

    public function getEmailsIncidentsUrgentsAttribute(): bool
    {
        return (bool) $this->urgent_incidents_email;
    }

    public function getEmailsFinanciersAttribute(): bool
    {
        return (bool) $this->late_payments_email;
    }

    public function getEmailsDocumentsAttribute(): bool
    {
        return (bool) $this->shared_documents_email;
    }

    public function getEmailsAnnoncesAttribute(): bool
    {
        return (bool) $this->annonces_email;
    }

    public function getEmailsSystemeAttribute(): bool
    {
        return (bool) $this->system_updates_email;
    }

    public function getEmailsSecuriteAttribute(): bool
    {
        return (bool) $this->security_email;
    }
}
