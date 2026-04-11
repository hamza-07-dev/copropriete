<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Locataire extends Model
{
    protected $primaryKey = 'id_locataire';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'nom',
        'prenom',
        'email',
        'telephone',
        'adresse',
        'id_user',
        'date_entree',
        'date_sortie',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'id_user');
    }

    public function locations()
    {
        return $this->hasMany(Location::class, 'id_locataire');
    }

    public function lots()
    {
        return $this->belongsToMany(
            Lot::class,
            'locations',
            'id_locataire',
            'id_lot'
        )->withPivot('date_entree', 'date_sortie')->withTimestamps();
    }
}
