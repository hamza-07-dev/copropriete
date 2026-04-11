<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('charges', 'description')) {
            return;
        }

        $driver = DB::getDriverName();

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement('ALTER TABLE charges MODIFY description TEXT NULL');
            return;
        }

        if ($driver === 'pgsql') {
            DB::statement('ALTER TABLE charges ALTER COLUMN description DROP NOT NULL');
            return;
        }

        Schema::table('charges', function (Blueprint $table) {
            $table->text('description')->nullable()->change();
        });
    }

    public function down(): void
    {
        if (!Schema::hasColumn('charges', 'description')) {
            return;
        }

        DB::table('charges')->whereNull('description')->update(['description' => '']);

        $driver = DB::getDriverName();

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement('ALTER TABLE charges MODIFY description TEXT NOT NULL');
            return;
        }

        if ($driver === 'pgsql') {
            DB::statement('ALTER TABLE charges ALTER COLUMN description SET NOT NULL');
            return;
        }

        Schema::table('charges', function (Blueprint $table) {
            $table->text('description')->nullable(false)->change();
        });
    }
};
