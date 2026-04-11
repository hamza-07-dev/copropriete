<?php

namespace App\Services\Billing;

use App\Models\Document;
use App\Models\Paiement;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;

class PaymentReceiptService
{
    public function __construct(
        private readonly SimplePdfGenerator $pdfGenerator
    ) {
    }

    public function ensureReceipt(Paiement $paiement): ?Document
    {
        $paiement->loadMissing(['charge.immeuble', 'charge.lot', 'utilisateur', 'receiptDocument']);

        if ($paiement->payment_status !== 'succeeded') {
            return null;
        }

        if ($paiement->receiptDocument) {
            return $paiement->receiptDocument;
        }

        $charge = $paiement->charge;

        if (!$charge) {
            return null;
        }

        $reference = $paiement->reference ?: sprintf('PAY-%s-%04d', now()->format('Y'), $paiement->id_paiement);
        $lines = [
            'Recu de paiement',
            '',
            'Reference: ' . $reference,
            'Charge: ' . ($charge->libelle ?: 'Charge'),
            'Montant: ' . number_format((float) $paiement->montant, 2, ',', ' ') . ' DH',
            'Payeur: ' . ($paiement->utilisateur?->name ?: 'Utilisateur'),
            'Immeuble: ' . ($charge->immeuble?->nom ?: '-'),
            'Lot: ' . ($charge->lot?->numero_lot ?: 'General'),
            'Date: ' . Carbon::parse($paiement->paid_at ?: $paiement->date_paiement)->format('Y-m-d H:i'),
            'Mode: ' . ($paiement->mode_paiement ?: '-'),
            'Statut: paye',
        ];

        $pdf = $this->pdfGenerator->renderLines($lines);
        $filename = 'documents/receipts/' . strtolower($reference) . '.pdf';
        Storage::disk('public')->put($filename, $pdf);

        $document = Document::create([
            'titre' => 'Recu ' . $reference,
            'type' => 'paiement_recu',
            'fichier' => $filename,
            'description' => 'Recu genere automatiquement pour le paiement ' . $reference,
            'date_upload' => now()->toDateString(),
            'id_immeuble' => $charge->id_immeuble,
            'uploaded_by' => $paiement->id_utilisateur,
        ]);

        $paiement->forceFill(['receipt_document_id' => $document->id_document])->save();

        return $document;
    }
}
