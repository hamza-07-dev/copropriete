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
            if (!Schema::hasColumn('paiements', 'id_utilisateur')) {
                if (Schema::hasTable('users')) {
                    $table->foreignId('id_utilisateur')->nullable()->constrained('users')->nullOnDelete();
                } else {
                    $table->unsignedBigInteger('id_utilisateur')->nullable();
                }
            }

            if (!Schema::hasColumn('paiements', 'mode_paiement')) {
                $table->string('mode_paiement', 50)->default('virement');
            }

            if (!Schema::hasColumn('paiements', 'payment_status')) {
                $table->string('payment_status', 50)->default('pending_manual_validation');
            }

            if (!Schema::hasColumn('paiements', 'paid_at')) {
                $table->timestamp('paid_at')->nullable();
            }

            if (!Schema::hasColumn('paiements', 'reference')) {
                $table->string('reference', 100)->nullable();
            }

            if (!Schema::hasColumn('paiements', 'notes')) {
                $table->text('notes')->nullable();
            }

            if (!Schema::hasColumn('paiements', 'created_by_user_id')) {
                if (Schema::hasTable('users')) {
                    $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
                } else {
                    $table->unsignedBigInteger('created_by_user_id')->nullable();
                }
            }

            if (!Schema::hasColumn('paiements', 'validated_by_user_id')) {
                if (Schema::hasTable('users')) {
                    $table->foreignId('validated_by_user_id')->nullable()->constrained('users')->nullOnDelete();
                } else {
                    $table->unsignedBigInteger('validated_by_user_id')->nullable();
                }
            }

            if (!Schema::hasColumn('paiements', 'validated_at')) {
                $table->timestamp('validated_at')->nullable();
            }

            if (!Schema::hasColumn('paiements', 'paypal_order_id')) {
                $table->string('paypal_order_id')->nullable()->index();
            }

            if (!Schema::hasColumn('paiements', 'paypal_capture_id')) {
                $table->string('paypal_capture_id')->nullable()->index();
            }

            if (!Schema::hasColumn('paiements', 'receipt_document_id')) {
                if (Schema::hasTable('documents')) {
                    $table->foreignId('receipt_document_id')
                        ->nullable()
                        ->constrained('documents', 'id_document')
                        ->nullOnDelete();
                } else {
                    $table->unsignedBigInteger('receipt_document_id')->nullable();
                }
            }
        });

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE paiements MODIFY payment_status VARCHAR(50) NOT NULL DEFAULT 'pending_manual_validation'");
        }

        DB::table('paiements')
            ->whereNull('payment_status')
            ->orWhere('payment_status', '')
            ->update(['payment_status' => 'pending_manual_validation']);

        DB::table('paiements')
            ->where('payment_status', 'pending')
            ->update(['payment_status' => 'pending_manual_validation']);

        DB::table('paiements')
            ->where('statut', 'payé')
            ->where(function ($query) {
                $query->whereNull('payment_status')
                    ->orWhere('payment_status', 'pending_manual_validation');
            })
            ->update([
                'payment_status' => 'succeeded',
                'paid_at' => DB::raw('COALESCE(paid_at, date_paiement)'),
            ]);
    }

    public function down(): void
    {
        Schema::table('paiements', function (Blueprint $table) {
            foreach ([
                'paypal_capture_id',
                'paypal_order_id',
                'validated_at',
                'validated_by_user_id',
                'created_by_user_id',
                'notes',
            ] as $column) {
                if (Schema::hasColumn('paiements', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
