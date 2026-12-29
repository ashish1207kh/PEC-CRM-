<?php

namespace App\Http\Controllers\Api\V1;

use Illuminate\Http\JsonResponse;
use Illuminate\Routing\Controller;

class HealthController extends Controller
{
    public function check(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'campusone-laravel-compat-api',
            'version' => trim((string) @file_get_contents(base_path('../../VERSION'))) ?: '2.0.0-alpha.1',
            'contracts' => '/api/v1/*',
        ]);
    }
}
