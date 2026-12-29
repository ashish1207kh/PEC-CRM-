<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'institutionId' => $this->institution_id,
            'email' => $this->email,
            'fullName' => $this->full_name,
            'role' => $this->role,
            'secondaryRoles' => $this->secondary_roles ?? [],
            'isActive' => (bool) $this->is_active,
            'mfaEnabled' => (bool) $this->mfa_enabled,
        ];
    }
}
