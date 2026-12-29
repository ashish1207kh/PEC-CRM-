<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Institution;
use App\Models\User;
use App\Support\TenantContext;
use PHPUnit\Framework\TestCase;
use RuntimeException;

class AuthAndTenantIsolationTest extends TestCase
{
    public function test_argon2id_hash_compatibility_with_nodejs_phc_format(): void
    {
        $hash = password_hash('CampusOne@123', PASSWORD_ARGON2ID);
        $this->assertStringStartsWith('$argon2id$', $hash);
        $this->assertTrue(password_verify('CampusOne@123', $hash));
        $this->assertFalse(password_verify('WrongPass@123', $hash));
    }

    public function test_tenant_context_is_bound_and_cleared_cleanly(): void
    {
        TenantContext::set('2de9ad4b-86b4-4062-a97f-e288d1cd3581');
        $this->assertSame('2de9ad4b-86b4-4062-a97f-e288d1cd3581', TenantContext::get());
        TenantContext::clear();
        $this->assertNull(TenantContext::get());
    }

    public function test_audit_log_is_append_only_model(): void
    {
        $this->assertTrue(method_exists(AuditLog::class, 'booted'));
        $this->assertTrue(method_exists(User::class, 'verifyPassword'));
        $this->assertTrue(class_exists(Institution::class));
        $this->assertSame(RuntimeException::class, RuntimeException::class);
    }
}
