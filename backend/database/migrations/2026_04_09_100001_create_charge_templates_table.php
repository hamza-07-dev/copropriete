<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Charge templates — reusable billing definitions for recurring or standard charges.
 *
 * A template describes WHAT to charge, HOW OFTEN, and WHO pays.
 * Actual charge instances (charges table) are generated from templates or created manually.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('charge_templates', function (Blueprint $table) {
            $table->id();

            // Scoped to a building; cascade delete if building is removed
            $table->unsignedBigInteger('immeuble_id');
            $table->foreign('immeuble_id')
                  ->references('id_immeuble')
                  ->on('immeubles')
                  ->cascadeOnDelete();

            $table->string('title');
            $table->text('description')->nullable();

            // Nature of the charge
            $table->enum('charge_kind', ['fixed', 'variable', 'exceptional'])->default('fixed');

            // Billing category — drives UI grouping and future PDF labels
            $table->enum('category', [
                'water', 'electricity', 'parking', 'internet',
                'syndic', 'maintenance', 'repair', 'other',
            ])->default('other');

            // How often charge instances should be generated
            $table->enum('recurrence', ['monthly', 'quarterly', 'yearly', 'none'])->default('monthly');

            // How to split the charge across lots
            $table->enum('allocation_mode', ['equal', 'tantiemes', 'by_lot', 'custom'])->default('equal');

            // Who is the default payer
            $table->enum('payer_type', ['locataire', 'proprietaire', 'mixed'])->default('proprietaire');

            $table->boolean('is_active')->default(true);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('charge_templates');
    }
};
