<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Extends the paiements table with:
 *  - payment_status: English enum for gateway/Stripe compatibility
 *    (separate from the existing French 'statut' kept for backward compat)
 *  - paid_at: exact timestamp of confirmed payment (null until succeeded)
 *  - reference: human-readable payment reference
 *  - stripe_payment_intent_id / stripe_session_id: ready for Stripe test mode
 *  - receipt_document_id: FK to documents for generated PDF receipts
 *
 * All new columns are nullable or have safe defaults.
 * Existing 'payé' rows are backfilled to payment_status='succeeded'.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            // Gateway/transaction status — Stripe-compatible English enum
            $table->enum('payment_status', ['pending', 'succeeded', 'failed', 'refunded'])
                  ->default('pending')
                  ->after('statut');

            // Exact timestamp when payment succeeded
            $table->timestamp('paid_at')->nullable()->after('payment_status');

            // Human-readable reference (e.g. "PAY-2026-0042")
            $table->string('reference', 100)->nullable()->after('mode_paiement');

            // Stripe gateway fields — null until Stripe integration is activated
            $table->string('stripe_payment_intent_id')->nullable()->after('reference');
            $table->string('stripe_session_id')->nullable()->after('stripe_payment_intent_id');

            // Receipt document — populated after PDF generation post-payment
            $table->unsignedBigInteger('receipt_document_id')->nullable()->after('stripe_session_id');
            $table->foreign('receipt_document_id')
                  ->references('id_document')
                  ->on('documents')
                  ->nullOnDelete();
        });

        // Backfill: existing payments marked 'payé' → payment_status = 'succeeded'
        DB::table('paiements')
            ->where('statut', 'payé')
            ->update([
                'payment_status' => 'succeeded',
                'paid_at'        => DB::raw('date_paiement'),
            ]);
    }

    public function down(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            $table->dropForeign(['receipt_document_id']);
            $table->dropColumn([
                'payment_status', 'paid_at', 'reference',
                'stripe_payment_intent_id', 'stripe_session_id',
                'receipt_document_id',
            ]);
        });
    }
};
