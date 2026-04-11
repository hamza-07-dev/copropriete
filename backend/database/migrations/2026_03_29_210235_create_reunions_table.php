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
        Schema::create('reunions', function (Blueprint $table) {
            $table->id('id_reunion');
            $table->date('date_meeting');
            $table->text('ordre_du_jour');
            $table->foreignId('id_administrateur')->constrained('users')->cascadeOnDelete();
            $table->foreignId('id_immeuble')->constrained('immeubles', 'id_immeuble')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reunions');
    }
};
