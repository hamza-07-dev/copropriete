<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('budgets')) {
            Schema::create('budgets', function (Blueprint $table) {
                $table->id();
                $table->foreignId('immeuble_id')->constrained('immeubles', 'id_immeuble')->cascadeOnDelete();
                $table->enum('type', ['courant', 'travaux']);
                $table->decimal('montant_total', 12, 2);
                $table->date('date_debut');
                $table->date('date_fin');
                $table->enum('statut', ['draft', 'active', 'closed'])->default('draft');
                $table->unsignedInteger('number_of_calls')->default(1);
                $table->string('frequency', 20)->default('monthly');
                $table->timestamp('activated_at')->nullable();
                $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('charges') && !Schema::hasColumn('charges', 'budget_id')) {
            Schema::table('charges', function (Blueprint $table) {
                $table->foreignId('budget_id')
                    ->nullable()
                    ->after('template_id')
                    ->constrained('budgets')
                    ->nullOnDelete();
            });
        }

        if (Schema::hasTable('charges') && DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE charges MODIFY charge_kind ENUM('fixed','variable','exceptional','courant','travaux') NULL");
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('charges') && Schema::hasColumn('charges', 'budget_id')) {
            Schema::table('charges', function (Blueprint $table) {
                $table->dropForeign(['budget_id']);
                $table->dropColumn('budget_id');
            });
        }

        if (Schema::hasTable('charges') && DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE charges MODIFY charge_kind ENUM('fixed','variable','exceptional') NULL");
        }

        Schema::dropIfExists('budgets');
    }
};
