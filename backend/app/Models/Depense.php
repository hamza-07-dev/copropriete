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
        'date_expense',
        'id_immeuble',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }
}
