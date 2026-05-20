<?php

namespace App\Http\Controllers;

use App\Models\DBFLPASS;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

class LoginController extends Controller
{
    public function login(Request $request)
    {
        $request->validate([
            'userid' => 'required|string',
            'password' => 'required|string',
        ]);

        $user = DBFLPASS::where('USERID', $request->userid)->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not found: ' . $request->userid,
            ], 401);
        }

        // Check password - UID2 is Base64 encoded
        $decodedPassword = base64_decode($user->UID2);
        $passwordMatch = $decodedPassword === $request->password;

        // Debug: remove this after testing
        \Log::info('Login attempt', [
            'userid' => $request->userid,
            'input_password' => $request->password,
            'UID2_length' => strlen($user->UID2 ?? ''),
            'UID2_value' => $user->UID2,
            'decoded' => $decodedPassword,
            'password_match' => $passwordMatch,
        ]);

        if (!$passwordMatch) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid password',
            ], 401);
        }

        $token = JWTAuth::fromUser($user);

        return response()->json([
            'success' => true,
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
            'user' => [
                'userid' => $user->USERID,
                'kodeBag' => $user->kodeBag ?? null,
                'nama' => $user->FullName ?? null,
                'status' => $user->STATUS ?? null,
            ],
        ]);
    }

    public function logout(Request $request)
    {
        JWTAuth::invalidate(JWTAuth::getToken());

        return response()->json([
            'success' => true,
            'message' => 'Successfully logged out',
        ]);
    }

    public function me(Request $request)
    {
        $user = JWTAuth::parseToken()->authenticate();

        return response()->json([
            'success' => true,
            'user' => [
                'userid' => $user->USERID,
                'kodeBag' => $user->kodeBag ?? null,
                'nama' => $user->FullName ?? null,
                'status' => $user->STATUS ?? null,
            ],
        ]);
    }

    public function refresh(Request $request)
    {
        $token = JWTAuth::refresh(JWTAuth::getToken());

        return response()->json([
            'success' => true,
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
        ]);
    }
}