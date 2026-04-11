<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('locataires', function (Blueprint $table) {
            $table->string('nom')->after('id_locataire');
            $table->string('prenom')->after('nom');
            $table->string('email')->unique()->after('prenom');
            $table->string('telephone', 20)->after('email');
            $table->string('adresse')->nullable()->after('telephone');
        });
    }

    public function down(): void
    {
        Schema::table('locataires', function (Blueprint $table) {
            $table->dropUnique(['email']);
            $table->dropColumn(['nom', 'prenom', 'email', 'telephone', 'adresse']);
        });
    }
};
