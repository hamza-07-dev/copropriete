<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Document extends Model
{
    protected $primaryKey = 'id_document';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'titre',
        'type',
        'fichier',
        'description',
        'date_upload',
        'id_immeuble',
        'uploaded_by',
    ];

    public function immeuble()
    {
        return $this->belongsTo(Immeuble::class, 'id_immeuble', 'id_immeuble');
    }

    public function uploadedByUser()
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /** Payments whose PDF receipt is this document. */
    public function paymentReceipts()
    {
        return $this->hasMany(Paiement::class, 'receipt_document_id', 'id_document');
    }
}
