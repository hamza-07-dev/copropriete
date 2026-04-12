<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('depenses') || Schema::hasColumn('depenses', 'intervention_id')) {
            return;
        }

        Schema::table('depenses', function (Blueprint $table) {
            $table->foreignId('intervention_id')
                ->nullable()
                ->after('incident_id')
                ->constrained('interventions', 'id_intervention')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('depenses') || !Schema::hasColumn('depenses', 'intervention_id')) {
            return;
        }

        Schema::table('depenses', function (Blueprint $table) {
            $table->dropForeign(['intervention_id']);
            $table->dropColumn('intervention_id');
        });
    }
};
