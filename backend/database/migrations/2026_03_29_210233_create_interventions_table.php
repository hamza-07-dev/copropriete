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
        Schema::create('interventions', function (Blueprint $table) {
            $table->id('id_intervention');
            $table->date('date_intervention');
            $table->string('statut');
            $table->foreignId('id_utilisateur')->constrained('users')->cascadeOnDelete();
            $table->foreignId('id_incident')->constrained('incidents', 'id_incident')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('interventions');
    }
};
