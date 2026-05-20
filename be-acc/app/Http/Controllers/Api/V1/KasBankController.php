<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\KasBankService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use JWTAuth;

class KasBankController extends Controller
{
    protected KasBankService $kb;

    public function __construct(KasBankService $kb)
    {
        $this->kb = $kb;
    }

    /**
     * Update transaction header.
     * PUT /api/trans/{kodeMenu}/{myId}
     */
    public function update(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $fields = $request->validate([
            'note' => 'nullable|string|max:255',
            'tanggal' => 'nullable|date',
            'devisi' => 'nullable|string|max:10',
            'perkiraan' => 'nullable|string|max:50',
        ]);

        $result = $this->kb->updateHeader($myId, $fields, $user->USERID);

        return response()->json($result);
    }

    /**
     * Insert/Update/Delete a detail line.
     * POST /api/trans/{kodeMenu}/{myId}/lines
     */
    public function updateLine(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $body = $request->validate([
            'urut' => 'nullable|integer|min:1',
            'choice' => 'required|in:I,U,D',
            'fields' => 'required|array',
        ]);

        $noBukti = $this->kb->getNoBuktiFromMyId($myId);
        if (!$noBukti) {
            return response()->json([
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ], 404);
        }

        $urut = (int) ($body['urut'] ?? 0);
        $choice = $body['choice'];
        $fields = $body['fields'];

        $result = $this->kb->updateLine($noBukti, $urut, $fields, $choice, $user->USERID);

        return response()->json($result);
    }

    /**
     * Delete a detail line.
     * DELETE /api/trans/{kodeMenu}/{myId}/lines?urut=X
     */
    public function deleteLine(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $urut = (int) $request->input('urut', 0);
        if ($urut <= 0) {
            return response()->json([
                'success' => false,
                'message' => 'Parameter urut diperlukan',
                'code' => 'INVALID_PARAM',
            ], 400);
        }

        $noBukti = $this->kb->getNoBuktiFromMyId($myId);
        if (!$noBukti) {
            return response()->json([
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ], 404);
        }

        $result = $this->kb->updateLine($noBukti, $urut, [], 'D', $user->USERID);

        return response()->json($result);
    }
}