<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Extends the charges table with:
 *  - Template linkage (nullable — charges can be ad-hoc)
 *  - Lot-level targeting (nullable — some charges are building-wide)
 *  - Targeted payer (nullable — determined at billing time)
 *  - Incident origin (nullable — exceptional charges from repairs)
 *  - Clean period label, due date, charge classification
 *  - Lifecycle status and source tracking
 *
 * All new columns are nullable or have safe defaults so existing rows are unaffected.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('charges', function (Blueprint $table) {
            // ── Template linkage ──────────────────────────────────────────────
            $table->unsignedBigInteger('template_id')->nullable()->after('id_charge');
            $table->foreign('template_id')
                  ->references('id')
                  ->on('charge_templates')
                  ->nullOnDelete();

            // ── Lot-level targeting ───────────────────────────────────────────
            $table->unsignedBigInteger('lot_id')->nullable()->after('id_immeuble');
            $table->foreign('lot_id')
                  ->references('id_lot')
                  ->on('lots')
                  ->nullOnDelete();

            // ── Targeted payer ────────────────────────────────────────────────
            $table->unsignedBigInteger('user_id')->nullable()->after('lot_id');
            $table->foreign('user_id')
                  ->references('id')
                  ->on('users')
                  ->nullOnDelete();

            // ── Incident / repair origin ──────────────────────────────────────
            $table->unsignedBigInteger('incident_id')->nullable()->after('user_id');
            $table->foreign('incident_id')
                  ->references('id_incident')
                  ->on('incidents')
                  ->nullOnDelete();

            // ── Billing period (machine-readable: "2026-04") ──────────────────
            $table->string('period_label', 20)->nullable()->after('periode');

            // ── Payment due date ──────────────────────────────────────────────
            $table->date('due_date')->nullable()->after('date_charge');

            // ── Charge classification (mirrors template fields) ───────────────
            $table->enum('charge_kind', ['fixed', 'variable', 'exceptional'])->nullable()->after('type_charge');
            $table->enum('category', [
                'water', 'electricity', 'parking', 'internet',
                'syndic', 'maintenance', 'repair', 'other',
            ])->nullable()->after('charge_kind');

            // ── Generation source ─────────────────────────────────────────────
            $table->enum('source_type', ['auto', 'manual'])->default('manual')->after('category');

            // ── Lifecycle status ──────────────────────────────────────────────
            // Default: 'published' so existing rows remain visible in the UI
            $table->enum('status', [
                'draft', 'published', 'partially_paid', 'paid', 'overdue', 'cancelled',
            ])->default('published')->after('source_type');

            // ── Internal notes ────────────────────────────────────────────────
            $table->text('notes')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('charges', function (Blueprint $table) {
            $table->dropForeign(['template_id']);
            $table->dropForeign(['lot_id']);
            $table->dropForeign(['user_id']);
            $table->dropForeign(['incident_id']);
            $table->dropColumn([
                'template_id', 'lot_id', 'user_id', 'incident_id',
                'period_label', 'due_date', 'charge_kind', 'category',
                'source_type', 'status', 'notes',
            ]);
        });
    }
};
