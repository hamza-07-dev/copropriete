<?php

namespace App\Services\Billing;

use App\Models\Document;
use App\Models\Paiement;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;

class PaymentReceiptService
{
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

        $pdf = Pdf::loadView('receipts.payment_receipt', [
            'reference'  => $reference,
            'paiement'   => $paiement,
            'charge'     => $charge,
            'utilisateur' => $paiement->utilisateur,
            'immeuble'   => $charge->immeuble,
            'lot'        => $charge->lot,
            'paidAt'     => Carbon::parse($paiement->paid_at ?: $paiement->date_paiement),
        ]);

        $filename = 'documents/receipts/' . strtolower($reference) . '.pdf';
        Storage::disk('public')->put($filename, $pdf->output());

        $document = Document::create([
            'titre'       => 'Reçu ' . $reference,
            'type'        => 'paiement_recu',
            'fichier'     => $filename,
            'description' => 'Reçu généré automatiquement pour le paiement ' . $reference,
            'date_upload' => now()->toDateString(),
            'id_immeuble' => $charge->id_immeuble,
            'uploaded_by' => $paiement->id_utilisateur,
        ]);

        $paiement->forceFill(['receipt_document_id' => $document->id_document])->save();

        return $document;
    }
}
