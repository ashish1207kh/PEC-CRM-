<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Institution;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AuthCompatibilityService
{
    /**
     * Validates institutional credentials using Argon2id and records append-only LOGIN audit.
     *
     * @return array<string, mixed>
     */
    public function authenticate(string $institutionCode, string $email, string $password): array
    {
        $institution = Institution::query()
            ->where('code', strtoupper(trim($institutionCode)))
            ->where('is_active', true)
            ->first();

        if (!$institution) {
            throw ValidationException::withMessages([
                'institutionCode' => ['Institution code was not found or is inactive.'],
            ]);
        }

        TenantContext::set((string) $institution->id);

        try {
            $user = User::query()
                ->where('institution_id', $institution->id)
                ->whereRaw('LOWER(email) = ?', [strtolower(trim($email))])
                ->first();

            if (!$user || !$user->is_active || !$user->verifyPassword($password)) {
                throw ValidationException::withMessages([
                    'email' => ['Invalid institutional credentials or inactive account.'],
                ]);
            }

            AuditLog::query()->create([
                'institution_id' => $institution->id,
                'actor_id' => $user->id,
                'action' => 'LOGIN_LARAVEL_COMPAT',
                'entity' => 'Session',
                'entity_id' => $user->id,
                'metadata' => ['role' => $user->role],
                'created_at' => now(),
            ]);

            $availableRoles = array_values(array_unique(array_filter(array_merge(
                [$user->role],
                is_array($user->secondary_roles) ? $user->secondary_roles : []
            ))));

            return [
                'user' => [
                    'id' => $user->id,
                    'institutionId' => $institution->id,
                    'institutionCode' => $institution->code,
                    'institutionName' => $institution->name,
                    'email' => $user->email,
                    'fullName' => $user->full_name,
                    'role' => $user->role,
                    'availableRoles' => $availableRoles,
                ],
                'compatibilityEngine' => 'laravel-11-mysql8-ready',
                'dbDriver' => DB::getDriverName(),
            ];
        } finally {
            TenantContext::clear();
        }
    }
}
