<?php

namespace App\Policies;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class TenantResourcePolicy
{
    public function view(User $actor, Model $resource): bool
    {
        return (string) $actor->institution_id === (string) $resource->getAttribute('institution_id');
    }

    public function update(User $actor, Model $resource): bool
    {
        if ((string) $actor->institution_id !== (string) $resource->getAttribute('institution_id')) {
            return false;
        }
        return in_array($actor->role, ['INSTITUTION_SUPER_ADMIN', 'PRINCIPAL', 'HOD', 'REGISTRAR'], true);
    }
}
