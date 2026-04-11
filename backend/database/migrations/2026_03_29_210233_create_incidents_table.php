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
        Schema::create('incidents', function (Blueprint $table) {
            $table->id('id_incident');
            $table->text('description');
            $table->string('categorie');
            $table->date('date_signalement');
            $table->string('statut');
            $table->foreignId('id_utilisateur')->constrained('users')->cascadeOnDelete();
            $table->foreignId('id_lot')->constrained('lots', 'id_lot')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('incidents');
    }
};
