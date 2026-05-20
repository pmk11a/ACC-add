<?php

use App\Http\Controllers\LoginController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\Api\V1\KasBankController;
use App\Http\Controllers\Api\V1\TransController;
use App\Http\Controllers\Api\V1\ApprovalController;
use App\Models\DBFLPASS;
use Illuminate\Support\Facades\Route;

Route::post('/login', [LoginController::class, 'login']);
Route::post('/logout', [LoginController::class, 'logout'])->middleware('auth:api');
Route::get('/me', [LoginController::class, 'me'])->middleware('auth:api');
Route::post('/refresh', [LoginController::class, 'refresh'])->middleware('auth:api');
Route::get('/menu', [MenuController::class, 'index'])->middleware('auth:api');

// Transaction routes (Dynamic KODEMENU-based rendering)
// KODEMENU format: numeric only (e.g. 02001) → use [^/]+ to prevent route conflicts
Route::get('trans/{kodeMenu}', [TransController::class, 'list'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

// Detail route - myId can be hex-encoded binary (16 hex chars)
Route::get('trans/{kodeMenu}/{myId}', [TransController::class, 'detail'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

Route::get('trans/{kodeMenu}/{myId}/journal-lines', [ApprovalController::class, 'journalLines'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

Route::post('trans/{kodeMenu}/{myId}/approve', [ApprovalController::class, 'approve'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

Route::post('trans/batch-approve', [ApprovalController::class, 'batchApprove'])
    ->middleware('auth:api');

Route::post('trans/batch-cancel', [ApprovalController::class, 'batchCancel'])
    ->middleware('auth:api');

Route::post('trans/{kodeMenu}/{myId}/cancel', [ApprovalController::class, 'cancel'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

// Edit transaction routes (KasBank)
Route::put('trans/{kodeMenu}/{myId}', [KasBankController::class, 'update'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

Route::post('trans/{kodeMenu}/{myId}/lines', [KasBankController::class, 'updateLine'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

Route::delete('trans/{kodeMenu}/{myId}/lines', [KasBankController::class, 'deleteLine'])
    ->middleware('auth:api')
    ->where('kodeMenu', '[^/]+');

// Debug route
Route::get('/debug-user/{userid}', function ($userid) {
    $user = DBFLPASS::where('USERID', $userid)->first();
    if (!$user) {
        return response()->json(['error' => 'User not found'], 404);
    }
    return response()->json([
        'USERID' => $user->USERID,
        'UID2_length' => strlen($user->UID2 ?? ''),
        'UID2_raw' => $user->UID2,
        'decoded' => base64_decode($user->UID2 ?? ''),
    ]);
});