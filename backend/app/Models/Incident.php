<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Incident extends Model
{
    protected $primaryKey = 'id_incident';
    public $incrementing  = true;
    protected $keyType    = 'int';

    protected $fillable = [
        'titre',
        'description',
        'categorie',
        'priorite',
        'date_signalement',
        'statut',
        'note',
        'note_resolution',
        'id_utilisateur',
        'id_lot',
        'prestataire_id',
    ];

    // User who declared the incident
    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }

    // Prestataire assigned to handle the incident
    public function prestataire()
    {
        return $this->belongsTo(User::class, 'prestataire_id');
    }

    public function lot()
    {
        return $this->belongsTo(Lot::class, 'id_lot', 'id_lot');
    }

    public function interventions()
    {
        return $this->hasMany(Intervention::class, 'id_incident', 'id_incident');
    }

    public function depenses()
    {
        return $this->hasMany(Depense::class, 'incident_id', 'id_incident');
    }
}
