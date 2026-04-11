<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('charge_templates', function (Blueprint $table) {
            $table->decimal('base_amount', 12, 2)->default(0)->after('description');
            $table->unsignedTinyInteger('due_day')->default(10)->after('base_amount');
        });
    }

    public function down(): void
    {
        Schema::table('charge_templates', function (Blueprint $table) {
            $table->dropColumn(['base_amount', 'due_day']);
        });
    }
};
