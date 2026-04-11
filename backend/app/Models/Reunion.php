<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reunion extends Model
{
    protected $primaryKey = 'id_reunion';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'titre',
        'date_meeting',
        'lieu',
        'heure_reunion',
        'statut',
        'ordre_du_jour',
        'id_administrateur',
        'id_immeuble',
    ];

    public function administrateur()
    {
        return $this->belongsTo(User::class, 'id_administrateur');
    }

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function votes()
    {
        return $this->hasMany(Vote::class, 'id_reunion', 'id_reunion');
    }
}
