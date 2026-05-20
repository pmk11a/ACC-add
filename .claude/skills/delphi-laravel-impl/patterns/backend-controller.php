<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\MetaGeneratorService;
use App\Services\TransactionApprovalService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

/**
 * TransController — Acc Dynamic Rendering Engine
 *
 * Handles all transaction modules via KODEMENU-based routing.
 * Generates JSON contract for GenericTableRenderer.
 *
 * Migrated from: Delphi Frm{Xxx} event handlers
 */
class TransController extends Controller
{
    public function __construct(
        protected MetaGeneratorService $meta,
        protected TransactionApprovalService $approval
    ) {}

    /**
     * Get transaction list for KODEMENU
     * Returns: { success, columns, rows }
     *
     * Migrated from: Delphi FormShow + Query.Open
     */
    public function list(Request $request, string $kodeMenu): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $data = $this->meta->generateList($kodeMenu, [
            'userId' => $user->USERID,
            'kodeBag' => $user->KODEBAG,
            'period' => $this->getActivePeriod($user->USERID),
        ]);

        return response()->json($data);
    }

    /**
     * Get transaction detail for KODEMENU + MyID
     * Returns: { success, columns, row }
     */
    public function detail(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $data = $this->meta->generateDetail($kodeMenu, $myId, [
            'userId' => $user->USERID,
            'kodeBag' => $user->KODEBAG,
        ]);

        return response()->json($data);
    }

    /**
     * Get active period for user
     */
    protected function getActivePeriod(string $userId): ?string
    {
        $period = DB::table('dbPeriode')
            ->where('UserID', $userId)
            ->where('Status', 1)
            ->first();

        return $period ? $period->PeriodBln . '/' . $period->PeriodThn : null;
    }
}

/**
 * ApprovalController — Acc Multi-Level Authorization
 *
 * Handles approve, batch-approve, cancel, reject.
 * Uses TransactionApprovalService for business logic.
 */
class ApprovalController extends Controller
{
    public function __construct(
        protected TransactionApprovalService $approval
    ) {}

    /**
     * Approve single transaction
     * From Delphi: BitBtn1Click (Otorisasi)
     *
     * Validation order:
     * 1. JWT (middleware)
     * 2. dbTrans exists (MyID)
     * 3. CanOto from DBFLMENU.IsOtorisasi{N}
     * 4. Anti-lompat (previous step done)
     * 5. Period lock (dbLockPeriode)
     * 6. D/K balance (dbTransaksi)
     * 7. EXECUTE + journal
     * 8. COMMIT + dbLogFile
     */
    public function approve(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $result = $this->approval->approve($kodeMenu, $myId, $user->USERID);

        return response()->json($result);
    }

    /**
     * Batch approve multiple transactions
     * From Delphi: cxGrid batch selection
     */
    public function batchApprove(Request $request): JsonResponse
    {
        $request->validate([
            'myIds' => 'required|array',
            'myIds.*' => 'required|string',
        ]);

        $user = JWTAuth::parseToken()->authenticate();

        $result = $this->approval->batchApprove(
            $request->myIds,
            $user->USERID
        );

        return response()->json($result);
    }

    /**
     * Cancel transaction (batalkan otorisasi)
     * From Delphi: BitBtn2Click (Batal)
     *
     * Only allowed if:
     * - User has IsBatal permission in DBFLMENU
     * - Transaction is at a cancellable step
     * - Step is not final (otherwise clear NoJurnal, TglJurnal, nourutJurnal)
     */
    public function cancel(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $request->validate([
            'reason' => 'nullable|string|max:500',
        ]);

        $user = JWTAuth::parseToken()->authenticate();

        $result = $this->approval->cancel(
            $kodeMenu,
            $myId,
            $user->USERID,
            $request->reason
        );

        return response()->json($result);
    }

    /**
     * Reject transaction (tolak)
     */
    public function reject(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $user = JWTAuth::parseToken()->authenticate();

        $result = $this->approval->reject(
            $kodeMenu,
            $myId,
            $user->USERID,
            $request->reason
        );

        return response()->json($result);
    }
}

/**
 * Per-Module Controller — Only if generic TransController not enough
 *
 * Use only if module has special logic that cannot fit in generic pattern.
 * Most modules should use TransController + ApprovalController.
 */
class {Module}Controller extends Controller
{
    public function __construct(
        protected MetaGeneratorService $meta,
        protected TransactionApprovalService $approval
    ) {}

    public function index(Request $request): JsonResponse
    {
        // ⚠️ PENTING: USERID bukan userid
        $userId = $request->user()->USERID;
        $kodeBag = $request->user()->KODEBAG;

        $data = $this->meta->generateList('KODEMENU', [
            'userId' => $userId,
            'kodeBag' => $kodeBag,
            'period' => null,
        ]);

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        // ⚠️ PENTING: USERID bukan userid
        $userId = $request->user()->USERID;

        $validated = $request->validate([
            'field1' => 'required|string',
            'field2' => 'required|integer|min:1|max:9999',
        ]);

        $errors = $this->service->validate($validated);
        if (!empty($errors)) {
            return response()->json([
                'success' => false,
                'message' => 'Validasi gagal',
                'errors' => $errors,
            ], 422);
        }

        $this->service->save($userId, $validated);

        return response()->json([
            'success' => true,
            'message' => 'Data berhasil disimpan',
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $userId = $request->user()->USERID;
        $this->service->delete($userId);

        return response()->json([
            'success' => true,
            'message' => 'Data berhasil dihapus',
        ]);
    }
}