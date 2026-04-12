<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use App\Services\Billing\ChargeStatusService;

class Charge extends Model
{
    protected $primaryKey = 'id_charge';

    protected $appends = [
        'assigned_to_name',
        'assigned_to_role',
        'statut',
    ];

    protected $fillable = [
        // ── Legacy fields (kept for backward compatibility) ───────────────────
        'libelle',
        'montant',
        'date_charge',
        'description',
        'type_charge',   // deprecated — use charge_kind + category instead
        'periode',       // deprecated — use period_label instead
        'id_immeuble',

        // ── New fields ────────────────────────────────────────────────────────
        'template_id',   // nullable — which template generated this charge
        'budget_id',     // nullable — budget/appel de fonds origin
        'budget_item_id', // nullable — budget breakdown line origin
        'lot_id',        // nullable — lot-specific charge (null = building-wide)
        'user_id',       // nullable — targeted payer (null = determined at payment time)
        'created_by_user_id',
        'incident_id',   // nullable — charge linked to an incident/repair
        'period_label',  // e.g. "2026-04"
        'due_date',
        'charge_kind',   // fixed | variable | exceptional
        'charge_type',   // courante | exceptionnelle
        'category',      // water | electricity | parking | internet | syndic | maintenance | repair | other
        'source_type',   // auto | manual
        'status',        // draft | published | partially_paid | paid | overdue | cancelled
        'notes',
    ];

    // ── Relationships ─────────────────────────────────────────────────────────

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function template()
    {
        return $this->belongsTo(ChargeTemplate::class, 'template_id');
    }

    public function budget()
    {
        return $this->belongsTo(Budget::class);
    }

    public function budgetItem()
    {
        return $this->belongsTo(BudgetItem::class);
    }

    public function lot()
    {
        return $this->belongsTo(Lot::class, 'lot_id', 'id_lot');
    }

    /** The specific user targeted as payer (if known at charge creation). */
    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    /** The incident that originated this charge (e.g. emergency repair). */
    public function incident()
    {
        return $this->belongsTo(Incident::class, 'incident_id', 'id_incident');
    }

    public function paiements()
    {
        return $this->hasMany(Paiement::class, 'id_charge', 'id_charge');
    }

    public function getAssignedToNameAttribute(): ?string
    {
        return $this->user?->name;
    }

    public function getAssignedToRoleAttribute(): ?string
    {
        $role = $this->user?->role?->nom_role;

        return match ($role) {
            'copropriétaire', 'coproprietaire', 'propriétaire' => 'proprietaire',
            default => $role,
        };
    }

    public function getStatutAttribute(): string
    {
        return match ($this->status) {
            'paid' => 'payee',
            'overdue' => 'en_retard',
            'cancelled' => 'annulee',
            'draft' => 'brouillon',
            default => 'en_attente',
        };
    }

    public function setStatutAttribute(?string $value): void
    {
        if (!$value) {
            return;
        }

        $this->attributes['status'] = match ($value) {
            'payee', 'payé', 'payée' => 'paid',
            'en_retard' => 'overdue',
            'annulee', 'annulée' => 'cancelled',
            'brouillon' => 'draft',
            default => 'published',
        };
    }

    // ── Computed helpers ──────────────────────────────────────────────────────

    /** Total confirmed payments for this charge. */
    public function amountPaid(): float
    {
        return (float) $this->paiements()
            ->where('payment_status', 'succeeded')
            ->sum('montant');
    }

    /** Whether this charge is fully covered by succeeded payments. */
    public function isFullyPaid(): bool
    {
        return $this->amountPaid() >= (float) $this->montant;
    }

    /**
     * Recompute and persist the charge status based on payments.
     * Call this after any payment create/update.
     */
    public function syncStatus(): void
    {
        app(ChargeStatusService::class)->sync($this);
    }
}
