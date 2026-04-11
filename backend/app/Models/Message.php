<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    protected $primaryKey = 'id_message';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'contenu',
        'date_message',
        'lu',
        'id_utilisateur_sender',
        'id_utilisateur_receiver',
    ];

    protected $casts = [
        'lu' => 'boolean',
    ];

    public function sender()
    {
        return $this->belongsTo(User::class, 'id_utilisateur_sender');
    }

    public function receiver()
    {
        return $this->belongsTo(User::class, 'id_utilisateur_receiver');
    }
}
