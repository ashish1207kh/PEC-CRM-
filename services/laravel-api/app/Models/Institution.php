<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Institution extends Model
{
    use HasUuids;

    protected $table = 'institutions';

    protected $fillable = [
        'name',
        'code',
        'tnea_code',
        'subtitle',
        'accreditation',
        'address',
        'phone',
        'email',
        'website',
        'is_active',
        'policy_revision',
    ];
}
