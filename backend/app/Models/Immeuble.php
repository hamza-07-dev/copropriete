<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Immeuble extends Model
{
    protected $primaryKey = 'id_immeuble';

    protected $fillable = [
        'nom',
        'adresse',
        'nombre_etages',
        'equipements_communs',
        'id_syndic',
    ];

    public function syndic()
    {
        return $this->belongsTo(User::class, 'id_syndic');
    }

    public function lots()
    {
        return $this->hasMany(Lot::class, 'id_immeuble');
    }

    public function charges()
    {
        return $this->hasMany(Charge::class, 'id_immeuble');
    }

    public function budgets()
    {
        return $this->hasMany(Budget::class, 'immeuble_id', 'id_immeuble');
    }

    public function depenses()
    {
        return $this->hasMany(Depense::class, 'id_immeuble');
    }

    public function documents()
    {
        return $this->hasMany(Document::class, 'id_immeuble');
    }

    public function annonces()
    {
        return $this->hasMany(Annonce::class, 'id_immeuble');
    }

    public function paiements()
    {
        return $this->hasManyThrough(
            Paiement::class,
            Charge::class,
            'id_immeuble',
            'id_charge',
            'id_immeuble',
            'id_charge'
        );
    }

    public function chargeTemplates()
    {
        return $this->hasMany(ChargeTemplate::class, 'immeuble_id', 'id_immeuble');
    }
}
