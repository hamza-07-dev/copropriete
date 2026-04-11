<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('immeubles', function (Blueprint $table) {
            $table->text('equipements_communs')->nullable()->after('nombre_etages');
            $table->foreignId('id_syndic')->nullable()->constrained('users')->nullOnDelete()->after('equipements_communs');
        });
    }

    public function down(): void
    {
        Schema::table('immeubles', function (Blueprint $table) {
            $table->dropForeign(['id_syndic']);
            $table->dropColumn(['equipements_communs', 'id_syndic']);
        });
    }
};
