<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Middleware\EnforceTenantIsolation;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', [HealthController::class, 'check']);
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:20,1');

    Route::middleware(['auth:api', EnforceTenantIsolation::class])->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
    });
});
