<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Lot extends Model
{
    protected $primaryKey = 'id_lot';

    protected $fillable = [
        'numero_lot',
        'type',
        'surface',
        'quote_part',
        'id_immeuble',
        'id_proprietaire',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function proprietaire()
    {
        return $this->belongsTo(User::class, 'id_proprietaire');
    }

    public function incidents()
    {
        return $this->hasMany(Incident::class, 'id_lot', 'id_lot');
    }

    public function locations()
    {
        return $this->hasMany(Location::class, 'id_lot', 'id_lot');
    }

    public function locataires()
    {
        return $this->belongsToMany(
            Locataire::class,
            'locations',
            'id_lot',
            'id_locataire'
        )->withPivot('date_entree', 'date_sortie')->withTimestamps();
    }

    /** Charges targeted at this specific lot. */
    public function charges()
    {
        return $this->hasMany(Charge::class, 'lot_id', 'id_lot');
    }
}
