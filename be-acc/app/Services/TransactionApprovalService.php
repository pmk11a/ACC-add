<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class TransactionApprovalService
{
    protected MetaGeneratorService $meta;

    public function __construct(MetaGeneratorService $meta)
    {
        $this->meta = $meta;
    }

    /**
     * Approve a single transaction (multi-level).
     *
     * @param string $kodeMenu
     * @param string $myId
     * @param string $userId
     * @return array ['success' => bool, 'message' => string, 'code' => string]
     */
    public function approve(string $kodeMenu, string $myId, string $userId): array
    {
        // Validate MyID: 16 hex chars = 8-byte integer stored as binary(8)
        if (!preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return [
                'success' => false,
                'message' => 'Invalid MyID format',
                'code' => 'INVALID_MYID',
            ];
        }

        // Use CONVERT(BIGINT) comparison — MyID stored as bigint-in-binary, not raw bytes
        // This avoids UCS-2 encoding issues and works reliably
        $decMyId = hexdec($myId);

        // 1. Get dbTrans by MyID using BIGINT comparison
        $trans = DB::selectOne("
            SELECT * FROM dbTrans
            WHERE CONVERT(BIGINT, MyID) = ?
        ", [$decMyId]);

        if (!$trans) {
            return [
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ];
        }

        $noBukti = $trans->NoBukti;
        $tanggal = $trans->Tanggal;
        $bulan = (int) date('m', strtotime($tanggal));
        $tahun = (int) date('Y', strtotime($tanggal));

        // 2. Check period lock
        if ($this->meta->isPeriodLocked($bulan, $tahun)) {
            return [
                'success' => false,
                'message' => 'Periode terkunci. Tidak bisa otorisasi.',
                'code' => 'PERIOD_LOCKED',
                'details' => ['bulan' => $bulan, 'tahun' => $tahun],
            ];
        }

        // 3. Get user permissions + menu OL
        $perms = $this->meta->getUserPermissions($userId, $kodeMenu);
        $menuConfig = $this->meta->getMenuConfig($kodeMenu);
        $ol = $menuConfig->OL ?? 0;

        // 4. Determine current approval step
        $currentStep = $this->determineCurrentStep($trans, $perms, $ol);

        if ($currentStep === 0) {
            return [
                'success' => false,
                'message' => 'Transaksi sudah diotorisasi sepenuhnya',
                'code' => 'ALREADY_APPROVED',
            ];
        }

        // 5. Check anti-lompat: previous steps must be done
        [$canProceed, $missingStep] = $this->checkAntiLompat($trans, $currentStep, $perms);
        if (!$canProceed) {
            return [
                'success' => false,
                'message' => "Level $missingStep belum diotorisasi. Otorisasi level $missingStep terlebih dahulu.",
                'code' => 'ANTI_LOMPAT',
                'details' => ['step' => $currentStep, 'missingStep' => $missingStep],
            ];
        }

        // 6. Check D/K balance on dbTransaksi
        $balance = $this->checkDebitKreditBalance($noBukti);
        if (!$balance['balanced']) {
            // KasBank transactions often have D-only or K-only entries (normal).
            // Only enforce balance if total Debet > 0 AND total Kredit > 0 (mixed entries).
            $debetTotal = (float) ($balance['totalDebet'] ?? 0);
            $kreditTotal = (float) ($balance['totalKredit'] ?? 0);
            $hasDebet = $debetTotal > 0;
            $hasKredit = $kreditTotal > 0;
            if ($hasDebet && $hasKredit) {
                return [
                    'success' => false,
                    'message' => 'Debit tidak sama dengan Kredit: ' . $balance['msg'],
                    'code' => 'D_K_IMBALANCE',
                    'details' => $balance,
                ];
            }
            // If only Debet or only Kredit (common in KasBank) → allow
        }

        // 7. Do the approval update
        $now = Carbon::now();
        $fieldIsOto = "IsOtorisasi$currentStep";
        $fieldUser = "OtoUser$currentStep";
        $fieldTgl = "TglOto$currentStep";

        DB::table('dbTrans')
            ->where('NoBukti', $noBukti)
            ->update([
                $fieldIsOto => 1,
                $fieldUser => $userId,
                $fieldTgl => $now,
            ]);

        // 8. Count total approved steps
        $totalApproved = $this->countApprovedSteps($trans);

        // 9. If all steps done AND TipeTrans config exists → generate NoJurnal
        if ($totalApproved == $ol && !empty($menuConfig->TipeTrans) && $menuConfig->TipeTrans !== '0') {
            $jurnalResult = $this->generateNoJurnal($kodeMenu, $noBukti, $tanggal, $menuConfig);
            if (!$jurnalResult['success']) {
                $this->logAction($noBukti, $userId, 'APPROVE_STEP', "Step $currentStep approved, but NoJurnal failed: " . $jurnalResult['message']);
            }
        }

        // 10. Log to dbLogFile
        $this->logAction($noBukti, $userId, 'APPROVE', "Approved step $currentStep of $ol (Batch Web Dynamic)");

        return [
            'success' => true,
            'message' => "Otorisasi step $currentStep berhasil",
            'code' => 'APPROVED',
            'details' => [
                'noBukti' => (string) $noBukti,
                'step' => (int) $currentStep,
                'totalApproved' => (int) $totalApproved,
                'ol' => (int) $ol,
            ],
        ];
    }

    /**
     * Batch approve multiple transactions.
     *
     * @param string $kodeMenu
     * @param array $myIds
     * @param string $userId
     * @return array
     */
    public function batchApprove(string $kodeMenu, array $myIds, string $userId): array
    {
        $results = [];
        $successCount = 0;
        $skippedCount = 0;
        $failedCount = 0;

        // Process in chunks of 100
        $chunks = array_chunk($myIds, 100);
        foreach ($chunks as $chunk) {
            foreach ($chunk as $myId) {
                $result = $this->approve($kodeMenu, $myId, $userId);
                $results[] = [
                    'myId' => $myId,
                    'status' => $result['success'] ? 'success' : ($result['code'] === 'ALREADY_APPROVED' ? 'skipped' : 'failed'),
                    'message' => $result['message'],
                    'code' => $result['code'] ?? null,
                ];

                if ($result['success']) {
                    $successCount++;
                } elseif ($result['code'] === 'ALREADY_APPROVED') {
                    $skippedCount++;
                } else {
                    $failedCount++;
                }
            }
        }

        $this->logAction('', $userId, 'BATCH_APPROVE', "Batch approve $successCount success, $skippedCount skipped, $failedCount failed (Batch Web Dynamic)");

        return [
            'success' => true,
            'message' => "$successCount transaksi berhasil diotorisasi",
            'results' => $results,
            'summary' => [
                'total' => count($myIds),
                'success' => $successCount,
                'skipped' => $skippedCount,
                'failed' => $failedCount,
            ],
        ];
    }

    /**
     * Cancel (BatalOtorisasi) a transaction.
     *
     * @param string $kodeMenu
     * @param string $myId
     * @param string $userId
     * @return array
     */
    public function cancel(string $kodeMenu, string $myId, string $userId): array
    {
        // Validate MyID: 16 hex chars = 8-byte integer stored as binary(8)
        if (!preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return [
                'success' => false,
                'message' => 'Invalid MyID format',
                'code' => 'INVALID_MYID',
            ];
        }
        $decMyId = hexdec($myId); // hexdec handles 16-char zero-padded hex correctly

        // 1. Get dbTrans by MyID using BIGINT comparison
        $trans = DB::selectOne("
            SELECT * FROM dbTrans
            WHERE CONVERT(BIGINT, MyID) = ?
        ", [$decMyId]);

        if (!$trans) {
            return [
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ];
        }

        $noBukti = $trans->NoBukti;
        $tanggal = $trans->Tanggal;
        $bulan = (int) date('m', strtotime($tanggal));
        $tahun = (int) date('Y', strtotime($tanggal));

        // 2. Check period lock
        if ($this->meta->isPeriodLocked($bulan, $tahun)) {
            return [
                'success' => false,
                'message' => 'Periode terkunci. Tidak bisa membatalkan.',
                'code' => 'PERIOD_LOCKED',
            ];
        }

        // 3. Check IsBatal permission
        $perms = $this->meta->getUserPermissions($userId, $kodeMenu);
        if (!$perms['isBatal']) {
            return [
                'success' => false,
                'message' => 'Anda tidak berhak membatalkan transaksi.',
                'code' => 'NO_PERMISSION',
            ];
        }

        // 4. Clear all IsOtorisasi fields
        $updateFields = [
            'IsOtorisasi1' => 0,
            'IsOtorisasi2' => 0,
            'IsOtorisasi3' => 0,
            'IsOtorisasi4' => 0,
            'IsOtorisasi5' => 0,
            'OtoUser1' => '',
            'OtoUser2' => '',
            'OtoUser3' => '',
            'OtoUser4' => '',
            'OtoUser5' => '',
            'TglOto1' => null,
            'TglOto2' => null,
            'TglOto3' => null,
            'TglOto4' => null,
            'TglOto5' => null,
        ];

        // 5. If NoJurnal exists → clear it (clear journal reference on Batal)
        if (!empty($trans->NoJurnal)) {
            $updateFields['NoJurnal'] = '';
            $updateFields['TglJurnal'] = null;
            $updateFields['NourutJurnal'] = '';
        }

        DB::table('dbTrans')
            ->where('NoBukti', $noBukti)
            ->update($updateFields);

        // 6. Log to dbLogFile
        $this->logAction($noBukti, $userId, 'CANCEL', "BatalOtorisasi (Batch Web Dynamic)");

        return [
            'success' => true,
            'message' => 'Pembatalan otorisasi berhasil',
            'code' => 'CANCELLED',
            'details' => [
                'noBukti' => $noBukti,
            ],
        ];
    }

    /**
     * Batch cancel (BatalOtorisasi) multiple transactions.
     *
     * @param string $kodeMenu
     * @param array $myIds
     * @param string $userId
     * @return array
     */
    public function batchCancel(string $kodeMenu, array $myIds, string $userId): array
    {
        $results = [];
        $successCount = 0;
        $skippedCount = 0;
        $failedCount = 0;

        $chunks = array_chunk($myIds, 100);
        foreach ($chunks as $chunk) {
            foreach ($chunk as $myId) {
                $result = $this->cancel($kodeMenu, $myId, $userId);
                $results[] = [
                    'myId' => $myId,
                    'status' => $result['success'] ? 'success' : 'failed',
                    'message' => $result['message'],
                    'code' => $result['code'] ?? null,
                ];

                if ($result['success']) {
                    $successCount++;
                } else {
                    $failedCount++;
                }
            }
        }

        $this->logAction('', $userId, 'BATCH_CANCEL', "Batch BatalOtorisasi $successCount success, $failedCount failed (Batch Web Dynamic)");

        return [
            'success' => true,
            'message' => "$successCount transaksi berhasil dibatalkan",
            'results' => $results,
            'summary' => [
                'total' => count($myIds),
                'success' => $successCount,
                'skipped' => $skippedCount,
                'failed' => $failedCount,
            ],
        ];
    }

    // ─────────────────────────────────────────────
    // Protected helpers
    // ─────────────────────────────────────────────

    /**
     * Determine the current approval step based on IsOtorisasi fields and user permissions.
     */
    protected function determineCurrentStep(object $trans, array $perms, int $ol): int
    {
        for ($step = 1; $step <= 5; $step++) {
            $field = "IsOtorisasi$step";
            $permField = "isOto$step";

            // Check if user has permission for this step AND step is not yet done
            if (isset($perms[$permField]) && $perms[$permField]) {
                if ($step <= $ol && ($trans->$field == 0 || $trans->$field === null)) {
                    return $step;
                }
            }
        }

        // Already fully approved or no permission
        return 0;
    }

    /**
     * Anti-lompat: verify all previous steps are done before approving current step.
     * Unlike Delphi, we check ALL steps 1..currentStep-1, not just the ones user has permission for.
     * A step must be approved (IsOtorisasiN = 1) before moving to the next.
     * Returns [bool, int|null] — [false, stepNumber] when blocked, [true, null] when OK.
     */
    protected function checkAntiLompat(object $trans, int $currentStep, array $perms): array
    {
        for ($i = 1; $i < $currentStep; $i++) {
            $field = "IsOtorisasi$i";
            // If step $i is not yet done → anti-lompat (cannot skip)
            if ($trans->$field != 1) {
                return [false, $i];
            }
        }
        return [true, null];
    }

    /**
     * Check D/K balance: SUM(Debet) should equal SUM(Kredit) on dbTransaksi.
     */
    protected function checkDebitKreditBalance(string $noBukti): array
    {
        $result = DB::select("
            SELECT
                SUM(Debet) as totalDebet,
                SUM(Kredit) as totalKredit,
                SUM(DebetRp) as totalDebetRp,
                SUM(KreditRp) as totalKreditRp
            FROM dbTransaksi
            WHERE NoBukti = ?
        ", [$noBukti]);

        if (count($result) === 0) {
            return ['balanced' => false, 'msg' => 'No detail found'];
        }

        $r = $result[0];
        $debet = (float) ($r->totalDebet ?? 0);
        $kredit = (float) ($r->totalKredit ?? 0);
        $debetRp = (float) ($r->totalDebetRp ?? 0);
        $kreditRp = (float) ($r->totalKreditRp ?? 0);

        // Use Rp amounts for balance check (main currency)
        $diff = abs($debetRp - $kreditRp);
        $tolerance = 0.01; // allow 1 cent tolerance

        if ($diff > $tolerance) {
            return [
                'balanced' => false,
                'totalDebet' => $debetRp,
                'totalKredit' => $kreditRp,
                'diff' => $diff,
                'msg' => "Debet=$debetRp, Kredit=$kreditRp, Diff=$diff",
            ];
        }

        return ['balanced' => true];
    }

    /**
     * Count how many steps are already approved.
     */
    protected function countApprovedSteps(object $trans): int
    {
        $count = 0;
        for ($i = 1; $i <= 5; $i++) {
            $field = "IsOtorisasi$i";
            if ($trans->$field == 1) {
                $count++;
            }
        }
        return $count;
    }

    /**
     * Generate NoJurnal using dbNomor with UPDLOCK, ROWLOCK.
     * Mirrors Delphi's GetNomorJurnal() from MyProcedure.pas.
     */
    protected function generateNoJurnal(string $kodeMenu, string $noBukti, $tanggal, object $menuConfig): array
    {
        // dbNomor is a single-row global config — no TIPE column
        $nomorConfig = DB::table('dbNomor')->first();
        if (!$nomorConfig) {
            return ['success' => false, 'message' => 'Konfigurasi dbNomor tidak ditemukan'];
        }

        $tglJurnal = Carbon::parse($tanggal);

        // Format: F1 (ALIAS) + F2 (Format2) + F3 (Format3) + NoUrut
        $alias = $nomorConfig->ALIAS ?? '';
        $inCab = $nomorConfig->INICAB ?? '';

        // Format2/3 based on config (see KonfigNojurnal in MyProcedure.pas)
        // Format1-4: 0=ALIAS, 1=InisialTrans, 2=MMYY, 3=MMYYYY, 4=Nomor, 5=YYMM, 6=YYYYMM
        $format2 = (int) ($nomorConfig->Format2 ?? 0);
        $format3 = (int) ($nomorConfig->Format3 ?? 0);

        $f2 = $this->formatNomorPart($format2, $tglJurnal, $nomorConfig);
        $f3 = $this->formatNomorPart($format3, $tglJurnal, $nomorConfig, $inCab);

        // Get next NoUrut with locking (dbNomor is global, no TIPE filter)
        $noUrut = $this->getNextNoUrut('', $tglJurnal);
        if (!$noUrut) {
            return ['success' => false, 'message' => 'Gagal generate nomor urut'];
        }

        $noJurnal = $alias . $f2 . $f3 . $noUrut;

        // Update dbTrans with NoJurnal
        DB::table('dbTrans')
            ->where('NoBukti', $noBukti)
            ->update([
                'NoJurnal' => $noJurnal,
                'TglJurnal' => $tglJurnal,
                'NourutJurnal' => $noUrut,
            ]);

        return ['success' => true, 'noJurnal' => $noJurnal, 'noUrut' => $noUrut];
    }

    /**
     * Format a single part of NoJurnal based on format code.
     */
    protected function formatNomorPart(int $format, Carbon $date, object $config, ?string $inCab = null): string
    {
        switch ($format) {
            case 0: // ALIAS
                return $config->ALIAS ?? '';
            case 1: // InisialTrans
                return $config->INICAB ?? '';
            case 2: // MMYY
                return $date->format('mdy');
            case 3: // MMYYYY
                return $date->format('mY');
            case 4: // Nomor (noUrut)
                return '';
            case 5: // YYMM
                return $date->format('ym');
            case 6: // YYYYMM
                return $date->format('Ym');
            default:
                return '';
        }
    }

    /**
     * Get next NoUrut from dbNomor with UPDLOCK, ROWLOCK.
     * dbNomor is a single-row global config — queries work without TIPE filter.
     */
    protected function getNextNoUrut(string $tipe, Carbon $date): ?string
    {
        $reset = 'M'; // monthly reset by default

        // Get the single dbNomor row
        $nomor = DB::table('dbNomor')->first();
        if (!$nomor) return null;

        // DigitNomor is the column name (not 'Digit')
        $digit = (int) ($nomor->DigitNomor ?? 5);

        // Use raw SQL for UPDLOCK, ROWLOCK to prevent race conditions
        $result = DB::select("
            UPDATE dbNomor WITH (UPDLOCK, ROWLOCK)
            SET NoUrut = ISNULL(NoUrut, 0) + 1
            SELECT NoUrut FROM dbNomor
        ");

        if (count($result) === 0) {
            return str_pad(1, $digit, '0', STR_PAD_LEFT);
        }

        $next = (int) ($result[0]->NoUrut ?? 1);
        return str_pad($next, $digit, '0', STR_PAD_LEFT);
    }

    /**
     * Log action to dbLogFile.
     */
    protected function logAction(string $noBukti, string $userId, string $activity, string $keterangan): void
    {
        $now = Carbon::now();

        DB::table('dbLogFile')->insert([
            'NoBukti' => $noBukti,
            'Pemakai' => $userId,
            'Tanggal' => $now,
            'Aktivitas' => $activity,
            'Sumber' => 'KB',
            'Keterangan' => $keterangan,
            'Tahun' => $now->year,
            'Bulan' => $now->month,
        ]);
    }
}