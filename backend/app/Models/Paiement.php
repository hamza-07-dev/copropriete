<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Paiement extends Model
{
    protected $primaryKey = 'id_paiement';

    protected $fillable = [
        // ── Legacy fields (kept for backward compatibility) ───────────────────
        'montant',
        'date_paiement',
        'statut',        // French UI status: payé | impayé | en_attente
        'mode_paiement', // cash | virement | cheque | stripe
        'id_charge',
        'id_utilisateur',
        'created_by_user_id',
        'validated_by_user_id',

        // ── New fields ────────────────────────────────────────────────────────
        'payment_status',              // pending | succeeded | failed | refunded
        'paid_at',                     // exact datetime of confirmed payment
        'reference',                   // human-readable reference e.g. "PAY-2026-0042"
        'stripe_payment_intent_id',    // Stripe PaymentIntent ID (null until Stripe enabled)
        'stripe_session_id',           // Stripe Checkout Session ID
        'receipt_document_id',         // FK to documents — populated after PDF generation
    ];

    protected $casts = [
        'paid_at' => 'datetime',
    ];

    // ── Relationships ─────────────────────────────────────────────────────────

    public function charge()
    {
        return $this->belongsTo(Charge::class, 'id_charge', 'id_charge');
    }

    public function utilisateur()
    {
        return $this->belongsTo(User::class, 'id_utilisateur');
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function validatedBy()
    {
        return $this->belongsTo(User::class, 'validated_by_user_id');
    }

    /** The PDF receipt stored as a Document after payment confirmation. */
    public function receiptDocument()
    {
        return $this->belongsTo(Document::class, 'receipt_document_id', 'id_document');
    }
}
