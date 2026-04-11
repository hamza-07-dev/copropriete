<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Location extends Model
{
    protected $fillable = [
        'id_lot',
        'id_locataire',
        'date_entree',
        'date_sortie',
    ];

    public function lot()
    {
        return $this->belongsTo(Lot::class, 'id_lot', 'id_lot');
    }

    public function locataire()
    {
        return $this->belongsTo(Locataire::class, 'id_locataire', 'id_locataire');
    }
}
