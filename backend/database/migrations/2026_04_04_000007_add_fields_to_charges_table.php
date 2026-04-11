<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('charges', function (Blueprint $table) {
            $table->string('libelle')->after('id_charge');
            $table->string('type_charge')->nullable()->after('description');
            $table->string('periode')->nullable()->after('type_charge');
        });
    }

    public function down(): void
    {
        Schema::table('charges', function (Blueprint $table) {
            $table->dropColumn(['libelle', 'type_charge', 'periode']);
        });
    }
};
