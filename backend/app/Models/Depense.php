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
        'statut',
        'date_paiement',
        'receipt_path',
        'id_immeuble',
        'budget_id',
        'budget_item_id',
        'incident_id',
        'intervention_id',
        'prestataire_id',
        'created_by_user_id',
    ];

    protected $casts = [
        'date_expense'  => 'date',
        'date_paiement' => 'date',
        'montant'       => 'float',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function budget()
    {
        return $this->belongsTo(Budget::class);
    }

    public function budgetItem()
    {
        return $this->belongsTo(BudgetItem::class);
    }

    public function incident()
    {
        return $this->belongsTo(Incident::class, 'incident_id', 'id_incident');
    }

    public function intervention()
    {
        return $this->belongsTo(Intervention::class, 'intervention_id', 'id_intervention');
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
