<?php

namespace App\Models;

use App\Models\Concerns\BelongsToInstitution;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Facades\Hash;

class User extends Authenticatable
{
    use HasUuids, BelongsToInstitution;

    protected $table = 'users';

    protected $fillable = [
        'institution_id',
        'email',
        'password_hash',
        'full_name',
        'role',
        'secondary_roles',
        'is_active',
        'mfa_enabled',
    ];

    protected $hidden = [
        'password_hash',
        'mfa_secret',
        'activation_token',
    ];

    protected $casts = [
        'secondary_roles' => 'array',
        'is_active' => 'boolean',
        'mfa_enabled' => 'boolean',
    ];

    /**
     * Verifies PHC Argon2id hashes generated identically by Node `argon2` or PHP `PASSWORD_ARGON2ID`.
     */
    public function verifyPassword(string $plain): bool
    {
        return password_verify($plain, (string) $this->password_hash);
    }

    public function setPasswordPlain(string $plain): void
    {
        $this->password_hash = Hash::driver('argon2id')->make($plain);
    }
}
