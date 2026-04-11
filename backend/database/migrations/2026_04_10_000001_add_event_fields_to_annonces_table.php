<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('annonces', function (Blueprint $table) {
            $table->date('date_event')->nullable()->after('date_fin');
            $table->time('time_event')->nullable()->after('date_event');
            $table->string('location')->nullable()->after('time_event');
            $table->boolean('is_public')->default(true)->after('location');
        });
    }

    public function down(): void
    {
        Schema::table('annonces', function (Blueprint $table) {
            $table->dropColumn(['date_event', 'time_event', 'location', 'is_public']);
        });
    }
};
