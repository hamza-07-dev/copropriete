<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * ChargeTemplate — reusable billing definition for a building.
 *
 * Fields:
 *   charge_kind     fixed | variable | exceptional
 *   category        water | electricity | parking | internet | syndic | maintenance | repair | other
 *   recurrence      monthly | quarterly | yearly | none
 *   allocation_mode equal | tantiemes | by_lot | custom
 *   payer_type      locataire | proprietaire | mixed
 */
class ChargeTemplate extends Model
{
    protected $fillable = [
        'immeuble_id',
        'title',
        'description',
        'base_amount',
        'due_day',
        'charge_kind',
        'category',
        'recurrence',
        'allocation_mode',
        'payer_type',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'base_amount' => 'decimal:2',
    ];

    // ── Relationships ─────────────────────────────────────────────────────────

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'immeuble_id', 'id_immeuble');
    }

    /** All charge instances generated from this template. */
    public function charges()
    {
        return $this->hasMany(Charge::class, 'template_id');
    }

    // ── Scopes ────────────────────────────────────────────────────────────────

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}
