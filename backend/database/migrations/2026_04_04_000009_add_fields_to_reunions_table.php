<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reunions', function (Blueprint $table) {
            $table->string('titre')->after('id_reunion');
            $table->string('lieu')->after('date_meeting');
            $table->string('heure_reunion')->after('lieu');
            $table->string('statut')->default('planifiée')->after('heure_reunion');
        });
    }

    public function down(): void
    {
        Schema::table('reunions', function (Blueprint $table) {
            $table->dropColumn(['titre', 'lieu', 'heure_reunion', 'statut']);
        });
    }
};
