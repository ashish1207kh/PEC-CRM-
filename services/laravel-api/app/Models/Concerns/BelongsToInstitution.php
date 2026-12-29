<?php

namespace App\Models\Concerns;

use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

trait BelongsToInstitution
{
    public static function bootBelongsToInstitution(): void
    {
        static::addGlobalScope('institution_isolation', function (Builder $builder) {
            $tenantId = TenantContext::get();
            if ($tenantId !== null) {
                $builder->where($builder->getModel()->getTable() . '.institution_id', '=', $tenantId);
            }
        });

        static::creating(function (Model $model) {
            $tenantId = TenantContext::get();
            if ($tenantId !== null && empty($model->getAttribute('institution_id'))) {
                $model->setAttribute('institution_id', $tenantId);
            }
        });
    }
}
