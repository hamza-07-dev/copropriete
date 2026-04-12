<?php

namespace App\Mail;

use App\Models\Depense;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Queue\SerializesModels;

class DepensePaymentMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Depense $depense,
        public readonly User $prestataire,
        public readonly User $paidBy,
        private readonly string $pdfContent
    ) {
    }

    public function envelope(): Envelope
    {
        $ref = 'DEP-' . str_pad($this->depense->id_depense, 5, '0', STR_PAD_LEFT);

        return new Envelope(
            subject: 'Reçu de paiement — ' . $ref . ' — CoproGest',
        );
    }

    public function content(): Content
    {
        $incident = $this->depense->incident;
        $immeuble = $this->depense->budgetItem?->budget?->immeuble
            ?? $this->depense->incident?->lot?->immeuble;

        return new Content(
            view: 'emails.depense_payment',
            with: [
                'depense'      => $this->depense,
                'prestataire'  => $this->prestataire,
                'paidBy'       => $this->paidBy,
                'incident'     => $incident,
                'immeuble'     => $immeuble,
                'ref'          => 'DEP-' . str_pad($this->depense->id_depense, 5, '0', STR_PAD_LEFT),
            ],
        );
    }

    public function attachments(): array
    {
        $filename = 'recu-paiement-DEP-' . str_pad($this->depense->id_depense, 5, '0', STR_PAD_LEFT) . '.pdf';

        return [
            Attachment::fromData(fn () => $this->pdfContent, $filename)
                ->withMime('application/pdf'),
        ];
    }
}
