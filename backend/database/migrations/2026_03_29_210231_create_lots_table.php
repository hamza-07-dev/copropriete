<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('lots', function (Blueprint $table) {
            $table->id('id_lot');
            $table->string('numero_lot');
            $table->string('type');
            $table->float('surface');
            $table->float('quote_part');
            $table->foreignId('id_immeuble')->constrained('immeubles', 'id_immeuble')->cascadeOnDelete();
            $table->foreignId('id_proprietaire')->nullable()->constrained('users', 'id')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('lots');
    }
};
