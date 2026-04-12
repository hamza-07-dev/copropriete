<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            if (!Schema::hasColumn('paiements', 'notes')) {
                $table->text('notes')->nullable()->after('reference');
            }

            if (!Schema::hasColumn('paiements', 'validated_at')) {
                $table->timestamp('validated_at')->nullable()->after('validated_by_user_id');
            }

            if (!Schema::hasColumn('paiements', 'paypal_order_id')) {
                $table->string('paypal_order_id')->nullable()->after('notes');
                $table->index('paypal_order_id');
            }

            if (!Schema::hasColumn('paiements', 'paypal_capture_id')) {
                $table->string('paypal_capture_id')->nullable()->after('paypal_order_id');
                $table->index('paypal_capture_id');
            }

            $legacyStripeColumns = array_filter([
                Schema::hasColumn('paiements', 'stripe_payment_intent_id') ? 'stripe_payment_intent_id' : null,
                Schema::hasColumn('paiements', 'stripe_session_id') ? 'stripe_session_id' : null,
            ]);

            if ($legacyStripeColumns) {
                $table->dropColumn($legacyStripeColumns);
            }
        });

        // The previous billing migration used a narrow enum. Hybrid payments need
        // gateway and manual-review states, so store the status as an extensible string.
        if (!Schema::hasColumn('paiements', 'payment_status')) {
            return;
        }

        DB::statement("UPDATE paiements SET payment_status = 'pending_manual_validation' WHERE payment_status = 'pending'");

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE paiements MODIFY payment_status VARCHAR(50) NOT NULL DEFAULT 'pending_manual_validation'");
        }
    }

    public function down(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            if (Schema::hasColumn('paiements', 'paypal_capture_id')) {
                $table->dropIndex(['paypal_capture_id']);
            }

            if (Schema::hasColumn('paiements', 'paypal_order_id')) {
                $table->dropIndex(['paypal_order_id']);
            }

            $table->dropColumn([
                'notes',
                'validated_at',
                'paypal_order_id',
                'paypal_capture_id',
            ]);
        });

        if (!Schema::hasColumn('paiements', 'payment_status')) {
            return;
        }

        DB::statement("UPDATE paiements SET payment_status = 'pending' WHERE payment_status IN ('pending_manual_validation', 'pending_online', 'rejected')");

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE paiements MODIFY payment_status ENUM('pending', 'succeeded', 'failed', 'refunded') NOT NULL DEFAULT 'pending'");
        }
    }
};
