<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('incidents', function (Blueprint $table) {
            $table->foreignId('prestataire_id')->nullable()->constrained('users')->nullOnDelete()->after('id_lot');
            $table->text('note')->nullable()->after('prestataire_id');
            $table->text('note_resolution')->nullable()->after('note');
        });
    }

    public function down(): void
    {
        Schema::table('incidents', function (Blueprint $table) {
            $table->dropForeign(['prestataire_id']);
            $table->dropColumn(['prestataire_id', 'note', 'note_resolution']);
        });
    }
};
