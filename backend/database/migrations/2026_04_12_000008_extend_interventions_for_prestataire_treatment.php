<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('interventions')) {
            return;
        }

        Schema::table('interventions', function (Blueprint $table) {
            if (!Schema::hasColumn('interventions', 'notes')) {
                $table->text('notes')->nullable()->after('description');
            }

            if (!Schema::hasColumn('interventions', 'status_suggestion')) {
                $table->string('status_suggestion', 40)->nullable()->after('notes');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('interventions')) {
            return;
        }

        Schema::table('interventions', function (Blueprint $table) {
            if (Schema::hasColumn('interventions', 'status_suggestion')) {
                $table->dropColumn('status_suggestion');
            }

            if (Schema::hasColumn('interventions', 'notes')) {
                $table->dropColumn('notes');
            }
        });
    }
};
