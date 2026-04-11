<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->boolean('security_email')->default(true)->after('system_updates');
            $table->boolean('annonces_email')->default(true)->after('security_email');
            $table->boolean('urgent_incidents_email')->default(true)->after('annonces_email');
            $table->boolean('late_payments_email')->default(true)->after('urgent_incidents_email');
            $table->boolean('new_messages_email')->default(true)->after('late_payments_email');
            $table->boolean('shared_documents_email')->default(false)->after('new_messages_email');
            $table->boolean('system_updates_email')->default(false)->after('shared_documents_email');
        });
    }

    public function down(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->dropColumn([
                'security_email',
                'annonces_email',
                'urgent_incidents_email',
                'late_payments_email',
                'new_messages_email',
                'shared_documents_email',
                'system_updates_email',
            ]);
        });
    }
};
