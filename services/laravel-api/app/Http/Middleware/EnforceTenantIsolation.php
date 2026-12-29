<?php

namespace App\Http\Middleware;

use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Enforces multi-tenant isolation strictly from the verified authenticated user/session token.
 * Client-supplied institution_id headers or body fields are never trusted.
 */
class EnforceTenantIsolation
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (!$user || empty($user->institution_id)) {
            TenantContext::clear();
            return response()->json(['message' => 'Authenticated institutional context required.'], 401);
        }

        $institutionId = (string) $user->institution_id;
        TenantContext::set($institutionId);

        // Bind connection-level variable cleanly inside DB transaction/session depending on driver
        $driver = DB::getDriverName();
        if ($driver === 'pgsql') {
            DB::statement("SELECT set_config('app.current_institution_id', ?, true)", [$institutionId]);
        } elseif ($driver === 'mysql') {
            DB::statement('SET @campusone_institution_id = ?', [$institutionId]);
        }

        try {
            return $next($request);
        } finally {
            TenantContext::clear();
        }
    }
}
