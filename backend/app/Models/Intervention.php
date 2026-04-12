<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Intervention extends Model
{
    protected $primaryKey = 'id_intervention';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'date_intervention',
        'statut',
        'cout',
        'description',
        'notes',
        'status_suggestion',
        'id_utilisateur',
        'id_incident',
    ];

    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }

    public function incident()
    {
        return $this->belongsTo(Incident::class, 'id_incident', 'id_incident');
    }
}
