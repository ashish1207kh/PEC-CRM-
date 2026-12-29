<?php

namespace App\Models;

use App\Models\Concerns\BelongsToInstitution;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use RuntimeException;

class AuditLog extends Model
{
    use HasUuids, BelongsToInstitution;

    protected $table = 'audit_logs';
    public $timestamps = false;

    protected $fillable = [
        'id',
        'institution_id',
        'actor_id',
        'action',
        'entity',
        'entity_id',
        'metadata',
        'created_at',
    ];

    protected $casts = [
        'metadata' => 'array',
        'created_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::updating(function () {
            throw new RuntimeException('AuditLog is append-only; updates are prohibited.');
        });
        static::deleting(function () {
            throw new RuntimeException('AuditLog is append-only; deletions are prohibited.');
        });
    }
}
