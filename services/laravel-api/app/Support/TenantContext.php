<?php

namespace App\Support;

final class TenantContext
{
    private static ?string $institutionId = null;

    public static function set(?string $institutionId): void
    {
        self::$institutionId = $institutionId;
    }

    public static function get(): ?string
    {
        return self::$institutionId;
    }

    public static function clear(): void
    {
        self::$institutionId = null;
    }
}
