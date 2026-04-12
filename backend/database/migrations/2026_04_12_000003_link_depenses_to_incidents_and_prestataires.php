<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('depenses', function (Blueprint $table) {
            if (!Schema::hasColumn('depenses', 'categorie')) {
                $table->string('categorie', 100)->nullable()->after('montant');
            }

            if (!Schema::hasColumn('depenses', 'incident_id')) {
                $table->foreignId('incident_id')
                    ->nullable()
                    ->after('id_immeuble')
                    ->constrained('incidents', 'id_incident')
                    ->nullOnDelete();
            }

            if (!Schema::hasColumn('depenses', 'prestataire_id')) {
                $table->foreignId('prestataire_id')
                    ->nullable()
                    ->after('incident_id')
                    ->constrained('users')
                    ->nullOnDelete();
            }

            if (!Schema::hasColumn('depenses', 'created_by_user_id')) {
                $table->foreignId('created_by_user_id')
                    ->nullable()
                    ->after('prestataire_id')
                    ->constrained('users')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('depenses', function (Blueprint $table) {
            foreach (['created_by_user_id', 'prestataire_id', 'incident_id'] as $column) {
                if (Schema::hasColumn('depenses', $column)) {
                    $table->dropConstrainedForeignId($column);
                }
            }

            if (Schema::hasColumn('depenses', 'categorie')) {
                $table->dropColumn('categorie');
            }
        });
    }
};
