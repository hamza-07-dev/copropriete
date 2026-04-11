<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notification_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('id_utilisateur')->unique()->constrained('users')->cascadeOnDelete();
            $table->boolean('urgent_incidents')->default(true);
            $table->boolean('late_payments')->default(true);
            $table->boolean('new_messages')->default(true);
            $table->boolean('shared_documents')->default(false);
            $table->boolean('system_updates')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_preferences');
    }
};
