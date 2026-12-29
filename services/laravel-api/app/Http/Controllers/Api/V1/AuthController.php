<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\LoginRequest;
use App\Http\Resources\UserResource;
use App\Services\AuthCompatibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;

class AuthController extends Controller
{
    public function __construct(private readonly AuthCompatibilityService $authService)
    {
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $payload = $request->validated();
        $result = $this->authService->authenticate(
            $payload['institutionCode'] ?? 'PEC01',
            $payload['email'],
            $payload['password']
        );

        return response()->json($result);
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }
}
