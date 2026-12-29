<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'institutionCode' => ['nullable', 'string', 'max:32'],
            'email' => ['required', 'string', 'max:254'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'rememberDevice' => ['nullable', 'boolean'],
        ];
    }
}
