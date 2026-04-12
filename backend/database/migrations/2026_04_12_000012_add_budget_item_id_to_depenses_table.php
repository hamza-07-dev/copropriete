<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('depenses') || Schema::hasColumn('depenses', 'budget_item_id')) {
            return;
        }

        Schema::table('depenses', function (Blueprint $table) {
            $table->foreignId('budget_item_id')
                ->nullable()
                ->after('budget_id')
                ->constrained('budget_items')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('depenses') || !Schema::hasColumn('depenses', 'budget_item_id')) {
            return;
        }

        Schema::table('depenses', function (Blueprint $table) {
            $table->dropForeign(['budget_item_id']);
            $table->dropColumn('budget_item_id');
        });
    }
};
