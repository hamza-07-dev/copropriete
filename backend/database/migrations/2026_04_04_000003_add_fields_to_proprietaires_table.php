<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('proprietaires', function (Blueprint $table) {
            $table->string('nom')->after('id_proprietaire');
            $table->string('prenom')->after('nom');
            $table->string('email')->unique()->after('prenom');
            $table->string('telephone', 20)->after('email');
            $table->string('adresse')->nullable()->after('telephone');
            $table->foreignId('id_user')->nullable()->unique()->constrained('users')->nullOnDelete()->after('adresse');
        });
    }

    public function down(): void
    {
        Schema::table('proprietaires', function (Blueprint $table) {
            $table->dropForeign(['id_user']);
            $table->dropUnique(['email']);
            $table->dropUnique(['id_user']);
            $table->dropColumn(['nom', 'prenom', 'email', 'telephone', 'adresse', 'id_user']);
        });
    }
};
