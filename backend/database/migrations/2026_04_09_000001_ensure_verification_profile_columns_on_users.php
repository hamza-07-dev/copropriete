<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Safe, idempotent migration.
 * Adds each verification/profile column only if it does not already exist.
 * Handles any partial state left by a previously failed migration run.
 */
return new class extends Migration
{
    private array $columns = [
        'verification_status',
        'verification_submitted_at',
        'verification_reviewed_at',
        'verification_reviewed_by',
        'verification_rejection_reason',
        'profile_photo_path',
        'cin_recto_path',
        'cin_verso_path',
    ];

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {

            if (!Schema::hasColumn('users', 'verification_status')) {
                $table->string('verification_status')->default('guest')->after('id_role');
            }
            if (!Schema::hasColumn('users', 'verification_submitted_at')) {
                $table->timestamp('verification_submitted_at')->nullable();
            }
            if (!Schema::hasColumn('users', 'verification_reviewed_at')) {
                $table->timestamp('verification_reviewed_at')->nullable();
            }
            if (!Schema::hasColumn('users', 'verification_reviewed_by')) {
                $table->unsignedBigInteger('verification_reviewed_by')->nullable();
            }
            if (!Schema::hasColumn('users', 'verification_rejection_reason')) {
                $table->text('verification_rejection_reason')->nullable();
            }
            if (!Schema::hasColumn('users', 'profile_photo_path')) {
                $table->string('profile_photo_path')->nullable();
            }
            if (!Schema::hasColumn('users', 'cin_recto_path')) {
                $table->string('cin_recto_path')->nullable();
            }
            if (!Schema::hasColumn('users', 'cin_verso_path')) {
                $table->string('cin_verso_path')->nullable();
            }
        });

        // Add FK only if column now exists and FK is not already there
        try {
            if (Schema::hasColumn('users', 'verification_reviewed_by')) {
                Schema::table('users', function (Blueprint $table) {
                    // Check if FK already exists before adding
                    $sm = Schema::getConnection()->getDoctrineSchemaManager();
                    $fks = $sm->listTableForeignKeys('users');
                    $fkNames = array_map(fn($fk) => $fk->getName(), $fks);
                    if (!in_array('users_verification_reviewed_by_foreign', $fkNames)) {
                        $table->foreign('verification_reviewed_by')
                              ->references('id')->on('users')
                              ->nullOnDelete();
                    }
                });
            }
        } catch (\Throwable $e) {
            // FK addition is a nice-to-have; don't let it block the migration
        }

        // Auto-verify trusted roles for any existing or new users missing the status
        if (Schema::hasColumn('users', 'verification_status')) {
            DB::statement("
                UPDATE users
                SET verification_status = 'verified'
                WHERE id_role IN (
                    SELECT id_role FROM roles WHERE nom_role IN ('admin', 'syndic', 'comptable')
                )
                AND (verification_status IS NULL OR verification_status = 'guest')
            ");
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            try { $table->dropForeign(['verification_reviewed_by']); } catch (\Throwable $e) {}

            $toDrop = array_filter(
                $this->columns,
                fn($col) => Schema::hasColumn('users', $col)
            );
            if ($toDrop) {
                $table->dropColumn(array_values($toDrop));
            }
        });
    }
};
