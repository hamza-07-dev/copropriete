<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            $table->foreignId('id_utilisateur')->nullable()->constrained('users')->nullOnDelete()->after('id_charge');
            $table->string('mode_paiement')->default('virement')->after('statut');
        });
    }

    public function down(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            $table->dropForeign(['id_utilisateur']);
            $table->dropColumn(['id_utilisateur', 'mode_paiement']);
        });
    }
};
