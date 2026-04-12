<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BudgetItem extends Model
{
    protected $fillable = [
        'budget_id',
        'libelle',
        'montant_prevu',
        'montant_consomme',
        'categorie',
        'description',
    ];

    protected $casts = [
        'montant_prevu' => 'decimal:2',
        'montant_consomme' => 'decimal:2',
    ];

    public function budget()
    {
        return $this->belongsTo(Budget::class);
    }

    public function charges()
    {
        return $this->hasMany(Charge::class);
    }

    public function depenses()
    {
        return $this->hasMany(Depense::class);
    }
}
