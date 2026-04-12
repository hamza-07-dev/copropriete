<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('depenses', function (Blueprint $table) {
            $table->string('statut')->default('creee')->after('montant');
            $table->date('date_paiement')->nullable()->after('statut');
            $table->string('receipt_path')->nullable()->after('date_paiement');
        });
    }

    public function down(): void
    {
        Schema::table('depenses', function (Blueprint $table) {
            $table->dropColumn(['statut', 'date_paiement', 'receipt_path']);
        });
    }
};
