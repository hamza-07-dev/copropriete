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
            if (!Schema::hasColumn('users', 'email_verification_status')) {
                $table->string('email_verification_status')->default('pending')->after('email_verified_at');
            }
        });

        Schema::create('email_verification_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('code', 6);
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'code']);
            $table->index(['user_id', 'used_at', 'expires_at']);
        });

        DB::table('users')
            ->whereNotNull('email_verified_at')
            ->update(['email_verification_status' => 'verified']);

        DB::statement("
            UPDATE users
            SET email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP),
                email_verification_status = 'verified'
            WHERE id_role IN (
                SELECT id_role FROM roles WHERE nom_role IN ('admin', 'syndic', 'comptable')
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('email_verification_codes');

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'email_verification_status')) {
                $table->dropColumn('email_verification_status');
            }
        });
    }
};
