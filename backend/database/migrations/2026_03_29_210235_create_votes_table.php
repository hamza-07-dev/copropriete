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
        Schema::create('votes', function (Blueprint $table) {
            $table->id('id_vote');
            $table->string('decision');
            $table->string('valeur_vote');
            $table->foreignId('id_utilisateur')->constrained('users')->cascadeOnDelete();
            $table->foreignId('id_reunion')->constrained('reunions', 'id_reunion')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('votes');
    }
};
