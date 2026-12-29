<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('institutions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('code')->unique();
            $table->string('tnea_code')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('policy_revision')->default(1);
            $table->timestamps();
        });

        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->index();
            $table->string('email');
            $table->string('password_hash');
            $table->string('full_name');
            $table->string('role', 64);
            $table->json('secondary_roles')->nullable();
            $table->boolean('is_active')->default(false);
            $table->boolean('mfa_enabled')->default(false);
            $table->timestamps();

            $table->unique(['institution_id', 'email']);
            $table->foreign('institution_id')->references('id')->on('institutions')->onDelete('cascade');
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->index();
            $table->uuid('actor_id')->nullable();
            $table->string('action', 96);
            $table->string('entity', 64);
            $table->string('entity_id', 96);
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['institution_id', 'created_at']);
            $table->foreign('institution_id')->references('id')->on('institutions')->onDelete('restrict');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('users');
        Schema::dropIfExists('institutions');
    }
};
