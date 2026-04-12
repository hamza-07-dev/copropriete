<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Budget extends Model
{
    protected $fillable = [
        'immeuble_id',
        'annee',
        'year',
        'type',
        'montant_total',
        'description',
        'date_debut',
        'date_fin',
        'statut',
        'number_of_calls',
        'frequency',
        'activated_at',
        'created_by_user_id',
    ];

    protected $casts = [
        'montant_total' => 'decimal:2',
        'date_debut' => 'date',
        'date_fin' => 'date',
        'activated_at' => 'datetime',
        'year' => 'integer',
        'annee' => 'integer',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'immeuble_id', 'id_immeuble');
    }

    public function charges()
    {
        return $this->hasMany(Charge::class);
    }

    public function items()
    {
        return $this->hasMany(BudgetItem::class);
    }

    public function depenses()
    {
        return $this->hasMany(Depense::class);
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
