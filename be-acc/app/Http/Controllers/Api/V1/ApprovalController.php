<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\TransactionApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

class ApprovalController extends Controller
{
    public function __construct(
        protected TransactionApprovalService $approval
    ) {}

    /**
     * POST /api/trans/{kodeMenu}/{myId}/approve
     * Approve a single transaction.
     */
    public function approve(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        // Pass hex MyID directly — approve() handles validation + CONVERT itself
        $result = $this->approval->approve($kodeMenu, $myId, $user->USERID);

        return response()->json($result, $result['success'] ? 200 : 422);
    }

    /**
     * POST /api/trans/batch-approve
     * Batch approve multiple transactions.
     */
    public function batchApprove(Request $request): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $request->validate([
            'myIds' => 'required|array',
            'myIds.*' => 'required|string',
        ]);

        $myIdsRaw = $request->input('myIds', []);

        // Pass hex MyIDs directly — approve() handles hexdec() internally
        $myIds = $myIdsRaw;

        $result = $this->approval->batchApprove('02001', $myIds, $user->USERID);

        return response()->json($result);
    }

    /**
     * GET /api/trans/{kodeMenu}/{myId}/journal-lines
     * Returns journal lines for inline expansion in the table.
     */
    public function journalLines(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        // Validate hex MyID
        if (!preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return response()->json(['success' => false, 'message' => 'Invalid MyID format'], 422);
        }

        $decMyId = hexdec($myId);

        $rows = \Illuminate\Support\Facades\DB::select("
            SELECT
                c.Urut,
                c.Devisi,
                c.Perkiraan,
                c.Lawan,
                c.Keterangan,
                c.Debet,
                c.Kredit,
                c.DebetRp,
                c.KreditRp,
                c.TPHC
            FROM dbTrans a
            JOIN dbTransaksi c ON c.NoBukti = a.NoBukti
            WHERE CONVERT(BIGINT, a.MyID) = ?
            ORDER BY c.Urut
        ", [$decMyId]);

        $sanitized = array_map(fn($r) => $this->sanitizeRow((array) $r), $rows);

        return response()->json([
            'success' => true,
            'lines' => $sanitized,
        ]);
    }

    /**
     * POST /api/trans/batch-cancel
     * Batch cancel (BatalOtorisasi) multiple transactions.
     */
    public function batchCancel(Request $request): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $request->validate([
            'myIds' => 'required|array',
            'myIds.*' => 'required|string',
        ]);

        $myIds = $request->input('myIds', []);
        $result = $this->approval->batchCancel('02001', $myIds, $user->USERID);

        return response()->json($result);
    }

    /**
     * POST /api/trans/{kodeMenu}/{myId}/cancel
     * Cancel (BatalOtorisasi) a transaction.
     */
    public function cancel(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $result = $this->approval->cancel($kodeMenu, $myId, $user->USERID);

        return response()->json($result, $result['success'] ? 200 : 422);
    }

    /**
     * Detect if a string contains binary data (SQL Server binary columns).
     */
    protected function isBinary(string $str): bool
    {
        if (strlen($str) === 0) return false;
        if (strpos($str, "\x00") !== false) return true;
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $str)) return true;
        if (!mb_check_encoding($str, 'UTF-8')) return true;
        return false;
    }

    /**
     * Sanitize a row: convert binary MyID to hex, fix encoding.
     */
    protected function sanitizeRow(array $row): array
    {
        $out = [];
        foreach ($row as $key => $val) {
            if (is_string($val)) {
                if ($key === 'MyID' && strlen($val) === 8 && $this->isBinary($val)) {
                    $out[$key] = bin2hex($val);
                } elseif ($this->isBinary($val)) {
                    $out[$key] = null;
                } else {
                    $out[$key] = mb_convert_encoding($val, 'UTF-8', 'UTF-8');
                }
            } else {
                $out[$key] = $val;
            }
        }
        return $out;
    }

    /**
     * Convert hex string MyID to binary for SQL Server binary(8) column.
     */
    protected function hexToBinary(string $hex): string
    {
        if (preg_match('/^[0-9a-fA-F]{16}$/', $hex)) {
            return hex2bin($hex);
        }
        return $hex;
    }
}