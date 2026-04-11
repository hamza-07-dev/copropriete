<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('verification_status')->default('guest')->after('id_role');
            $table->timestamp('verification_submitted_at')->nullable()->after('verification_status');
            $table->timestamp('verification_reviewed_at')->nullable()->after('verification_submitted_at');
            $table->unsignedBigInteger('verification_reviewed_by')->nullable()->after('verification_reviewed_at');
            $table->text('verification_rejection_reason')->nullable()->after('verification_reviewed_by');
            $table->string('profile_photo_path')->nullable()->after('verification_rejection_reason');
            $table->string('cin_recto_path')->nullable()->after('profile_photo_path');
            $table->string('cin_verso_path')->nullable()->after('cin_recto_path');

            $table->foreign('verification_reviewed_by')
                  ->references('id')->on('users')
                  ->nullOnDelete();
        });

        // Auto-verify trusted roles (admin, syndic, comptable) for existing users
        DB::statement("
            UPDATE users
            SET verification_status = 'verified'
            WHERE id_role IN (
                SELECT id_role FROM roles WHERE nom_role IN ('admin', 'syndic', 'comptable')
            )
        ");
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['verification_reviewed_by']);
            $table->dropColumn([
                'verification_status',
                'verification_submitted_at',
                'verification_reviewed_at',
                'verification_reviewed_by',
                'verification_rejection_reason',
                'profile_photo_path',
                'cin_recto_path',
                'cin_verso_path',
            ]);
        });
    }
};
