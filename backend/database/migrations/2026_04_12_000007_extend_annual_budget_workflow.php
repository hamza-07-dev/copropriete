<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('budgets')) {
            Schema::table('budgets', function (Blueprint $table) {
                if (!Schema::hasColumn('budgets', 'year')) {
                    $table->unsignedSmallInteger('year')->nullable()->after('immeuble_id');
                }

                if (!Schema::hasColumn('budgets', 'description')) {
                    $table->text('description')->nullable()->after('montant_total');
                }
            });
        }

        if (Schema::hasTable('charges') && !Schema::hasColumn('charges', 'charge_type')) {
            Schema::table('charges', function (Blueprint $table) {
                $table->string('charge_type', 30)->nullable()->after('charge_kind');
            });
        }

        if (Schema::hasTable('depenses') && !Schema::hasColumn('depenses', 'budget_id')) {
            Schema::table('depenses', function (Blueprint $table) {
                $table->foreignId('budget_id')
                    ->nullable()
                    ->after('id_immeuble')
                    ->constrained('budgets')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('depenses') && Schema::hasColumn('depenses', 'budget_id')) {
            Schema::table('depenses', function (Blueprint $table) {
                $table->dropForeign(['budget_id']);
                $table->dropColumn('budget_id');
            });
        }

        if (Schema::hasTable('charges') && Schema::hasColumn('charges', 'charge_type')) {
            Schema::table('charges', function (Blueprint $table) {
                $table->dropColumn('charge_type');
            });
        }

        if (Schema::hasTable('budgets')) {
            Schema::table('budgets', function (Blueprint $table) {
                if (Schema::hasColumn('budgets', 'year')) {
                    $table->dropColumn('year');
                }

                if (Schema::hasColumn('budgets', 'description')) {
                    $table->dropColumn('description');
                }
            });
        }
    }
};
