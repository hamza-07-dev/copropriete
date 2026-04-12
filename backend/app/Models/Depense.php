<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Depense extends Model
{
    protected $primaryKey = 'id_depense';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'libelle',
        'description',
        'montant',
        'categorie',
        'date_expense',
        'id_immeuble',
        'incident_id',
        'prestataire_id',
        'created_by_user_id',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function incident()
    {
        return $this->belongsTo(Incident::class, 'incident_id', 'id_incident');
    }

    public function prestataire()
    {
        return $this->belongsTo(User::class, 'prestataire_id');
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
