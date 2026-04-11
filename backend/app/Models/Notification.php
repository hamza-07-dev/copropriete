<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    protected $primaryKey = 'id_notification';
    public $incrementing  = true;
    protected $keyType    = 'int';

    // Tells route model binding to resolve by id_notification, not id
    public function getRouteKeyName(): string
    {
        return 'id_notification';
    }

    protected $fillable = [
        'titre',
        'message',
        'lu',
        'read_at',
        'date_notification',
        'id_utilisateur',
    ];

    protected $casts = [
        'lu'      => 'boolean',
        'read_at' => 'datetime',
    ];

    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }
}
