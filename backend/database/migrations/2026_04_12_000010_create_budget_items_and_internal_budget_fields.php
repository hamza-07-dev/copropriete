<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('budgets')) {
            Schema::table('budgets', function (Blueprint $table) {
                if (!Schema::hasColumn('budgets', 'annee')) {
                    $table->unsignedSmallInteger('annee')->nullable()->after('immeuble_id');
                }
            });

            DB::table('budgets')
                ->whereNull('annee')
                ->whereNotNull('year')
                ->update(['annee' => DB::raw('year')]);

            if (DB::getDriverName() === 'mysql') {
                DB::statement("ALTER TABLE budgets MODIFY type ENUM('courant','annuel','travaux','exceptionnel') NOT NULL DEFAULT 'annuel'");
                DB::statement("ALTER TABLE budgets MODIFY statut ENUM('draft','active','actif','closed','cloture') NOT NULL DEFAULT 'draft'");
            }
        }

        if (!Schema::hasTable('budget_items')) {
            Schema::create('budget_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('budget_id')->constrained('budgets')->cascadeOnDelete();
                $table->string('libelle');
                $table->decimal('montant_prevu', 12, 2);
                $table->decimal('montant_consomme', 12, 2)->default(0);
                $table->string('categorie', 100)->nullable();
                $table->text('description')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('budget_items');

        if (Schema::hasTable('budgets') && Schema::hasColumn('budgets', 'annee')) {
            Schema::table('budgets', function (Blueprint $table) {
                $table->dropColumn('annee');
            });
        }

        if (Schema::hasTable('budgets') && DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE budgets MODIFY type ENUM('courant','travaux') NOT NULL");
            DB::statement("ALTER TABLE budgets MODIFY statut ENUM('draft','active','closed') NOT NULL DEFAULT 'draft'");
        }
    }
};
