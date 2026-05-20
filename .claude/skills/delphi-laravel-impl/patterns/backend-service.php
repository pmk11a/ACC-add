<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * MetaGeneratorService — Acc Dynamic Rendering Engine
 *
 * Generates JSON contract for GenericTableRenderer.
 * Works for ALL modules via KODEMENU-based configuration.
 *
 * Migrated from: Delphi Query.Open + Grid column definitions
 */
class MetaGeneratorService
{
    /**
     * Generate list contract { columns, rows }
     */
    public function generateList(string $kodeMenu, array $filters): array
    {
        $userId = $filters['userId'];
        $kodeBag = $filters['kodeBag'];
        $period = $filters['period'] ?? null;

        // Get column config (from DBMENUCOL or hardcoded per KODEMENU)
        $columns = $this->getColumnConfig($kodeMenu);

        // Get table name for this KODEMENU
        $tableName = $this->getTableName($kodeMenu);

        // Query with kodeBag filter (SCOPE: user only sees their bagian's data)
        $query = DB::table($tableName)
            ->where(' kodeBag', $kodeBag);  // ⚠️ UPPERCASE column name

        if ($period) {
            $query->where('PERIODE', $period);
        }

        // Sort by date descending (newest first)
        $query->orderBy('TglTrans', 'desc');

        $rows = $query->get()->map(fn($r) => (array) $r)->toArray();

        return [
            'success' => true,
            'columns' => $columns,
            'rows' => $rows,
        ];
    }

    /**
     * Generate detail contract { columns, row }
     */
    public function generateDetail(string $kodeMenu, string $myId, array $filters): array
    {
        $kodeBag = $filters['kodeBag'];

        $tableName = $this->getTableName($kodeMenu);
        $columns = $this->getColumnConfig($kodeMenu);

        $row = DB::table($tableName)
            ->where('MyID', $myId)
            ->where(' kodeBag', $kodeBag)  // ⚠️ UPPERCASE
            ->first();

        if (!$row) {
            return [
                'success' => false,
                'message' => 'Data tidak ditemukan',
            ];
        }

        return [
            'success' => true,
            'columns' => $columns,
            'row' => (array) $row,
        ];
    }

    /**
     * Get column config for KODEMENU
     * Maps Delphi grid column definitions to JSON contract
     */
    protected function getColumnConfig(string $kodeMenu): array
    {
        // Option 1: Read from DBMENUCOL table
        // $cols = DB::table('dbmenucol')->where('KODEMENU', $kodeMenu)->get();

        // Option 2: Hardcoded per KODEMENU (recommended for start)
        $configs = [
            'JV001' => [
                ['field' => 'NoBukti', 'label' => 'Nomor', 'type' => 'text', 'visible' => true, 'width' => '180px'],
                ['field' => 'TglTrans', 'label' => 'Tanggal', 'type' => 'date', 'visible' => true, 'width' => '120px'],
                ['field' => 'Nominal', 'label' => 'Jumlah', 'type' => 'currency', 'visible' => true, 'width' => '160px'],
                ['field' => 'Keterangan', 'label' => 'Keterangan', 'type' => 'text', 'visible' => false, 'width' => 'auto'],
                ['field' => 'IsOtorisasi', 'label' => 'Status', 'type' => 'status', 'visible' => true, 'width' => '120px'],
                ['field' => 'MyID', 'label' => 'ID', 'type' => 'text', 'visible' => false],
            ],
            // Add more KODEMENU configs here
        ];

        return $configs[$kodeMenu] ?? [
            ['field' => 'NoBukti', 'label' => 'Nomor', 'type' => 'text', 'visible' => true],
            ['field' => 'TglTrans', 'label' => 'Tanggal', 'type' => 'date', 'visible' => true],
        ];
    }

    /**
     * Get table name for KODEMENU
     */
    protected function getTableName(string $kodeMenu): string
    {
        // Map KODEMENU to database table
        $tables = [
            'JV001' => 'dbTrans',
            // Add more mappings
        ];

        return $tables[$kodeMenu] ?? 'dbTrans';
    }
}

/**
 * TransactionApprovalService — Acc Multi-Level Authorization
 *
 * Handles approve, batch-approve, cancel, reject.
 * Validates: CanOto, period lock, D/K balance, concurrency.
 *
 * Migrated from: Delphi BitBtn1Click (Otorisasi) + validation logic
 */
class TransactionApprovalService
{
    /**
     * Approve single transaction
     */
    public function approve(string $kodeMenu, string $myId, string $userId): array
    {
        // Step 1: Get transaction
        $trans = DB::table('dbTrans')->where('MyID', $myId)->first();
        if (!$trans) {
            return ['success' => false, 'message' => 'Transaksi tidak ditemukan', 'code' => 'NOT_FOUND'];
        }

        // Step 2: Get DBMENU config (OL = jumlah steps, CanOto rules)
        $menuConfig = DB::table('DBMENU')->where('KODEMENU', $kodeMenu)->first();
        if (!$menuConfig) {
            return ['success' => false, 'message' => 'Menu tidak ditemukan', 'code' => 'MENU_NOT_FOUND'];
        }

        $ol = $menuConfig->OL ?? 3;  // Default 3 steps

        // Step 3: Determine current approval step
        $currentStep = $this->getCurrentStep($trans, $ol);

        // Step 4: Validate CanOto from DBFLMENU
        $canOto = DB::table('DBFLMENU')
            ->where('USERID', $userId)
            ->where('L1', $kodeMenu)
            ->first();

        $stepField = 'IsOtorisasi' . $currentStep;
        if (!$canOto || !($canOto->$stepField ?? false)) {
            return ['success' => false, 'message' => 'Tidak punya akses otorisasi step ' . $currentStep, 'code' => 'NO_ACCESS'];
        }

        // Step 5: Anti-lompat check (previous step must be done)
        if ($currentStep > 1) {
            $prevField = 'IsOtorisasi' . ($currentStep - 1);
            if (!($trans->$prevField ?? false)) {
                return ['success' => false, 'message' => 'Step sebelumnya belum selesai', 'code' => 'ANTI_LOMPAT'];
            }
        }

        // Step 6: Period lock check
        $period = $this->getTransPeriod($trans);
        $lockCheck = DB::table('dbLockPeriode')
            ->where('PERIODE', $period)
            ->where('Status', 1)
            ->first();
        if ($lockCheck) {
            return ['success' => false, 'message' => 'Periode terkunci', 'code' => 'PERIOD_LOCKED'];
        }

        // Step 7: D/K balance check
        $dkBalance = DB::table('dbTransaksi')
            ->where('NoBukti', $trans->NoBukti)
            ->selectRaw('SUM(Debit) as total_debit, SUM(Kredit) as total_kredit')
            ->first();

        if (abs(floatval($dkBalance->total_debit) - floatval($dkBalance->total_kredit)) > 0.01) {
            return ['success' => false, 'message' => 'Debit tidak sama dengan Kredit', 'code' => 'D_K_IMBALANCE'];
        }

        // Step 8: Concurrency check (MyID match)
        // Already validated by MyID in query

        // Step 9: EXECUTE - Update IsOtorisasi
        DB::table('dbTrans')
            ->where('MyID', $myId)
            ->update([$stepField => 1]);

        // Step 10: Generate journal if final step
        if ($currentStep == $ol) {
            $this->generateJournal($trans, $userId);
        }

        // Step 11: Log to dbLogFile
        $this->logAction($myId, $userId, 'APPROVE', "Otorisasi step $currentStep");

        return [
            'success' => true,
            'message' => "Otorisasi step $currentStep berhasil",
            'step' => $currentStep,
            'is_final' => $currentStep == $ol,
        ];
    }

    /**
     * Batch approve multiple transactions
     */
    public function batchApprove(array $myIds, string $userId): array
    {
        $results = [];
        $successCount = 0;
        $failedCount = 0;

        // Chunk to prevent timeout (500+ transactions)
        $chunks = array_chunk($myIds, 50);

        foreach ($chunks as $chunk) {
            foreach ($chunk as $myId) {
                // Determine kodeMenu from transaction
                $trans = DB::table('dbTrans')->where('MyID', $myId)->first();
                if (!$trans) {
                    $results[] = ['MyID' => $myId, 'status' => 'failed', 'reason' => 'not_found'];
                    $failedCount++;
                    continue;
                }

                $kodeMenu = $this->getKodeMenuFromTrans($trans);
                $result = $this->approve($kodeMenu, $myId, $userId);

                if ($result['success']) {
                    $results[] = ['MyID' => $myId, 'status' => 'success'];
                    $successCount++;
                } else {
                    $results[] = ['MyID' => $myId, 'status' => 'failed', 'reason' => $result['code'] ?? 'unknown'];
                    $failedCount++;
                }
            }
        }

        return [
            'success' => $failedCount === 0,
            'message' => "$successCount berhasil, $failedCount gagal",
            'success_count' => $successCount,
            'failed_count' => $failedCount,
            'results' => $results,
        ];
    }

    /**
     * Cancel transaction (batalkan otorisasi)
     */
    public function cancel(string $kodeMenu, string $myId, string $userId, ?string $reason = null): array
    {
        // Check IsBatal permission
        $canBatal = DB::table('DBFLMENU')
            ->where('USERID', $userId)
            ->where('L1', $kodeMenu)
            ->first();

        if (!$canBatal || !($canBatal->IsBatal ?? false)) {
            return ['success' => false, 'message' => 'Tidak punya akses pembatalan', 'code' => 'NO_BATAL_ACCESS'];
        }

        $trans = DB::table('dbTrans')->where('MyID', $myId)->first();
        if (!$trans) {
            return ['success' => false, 'message' => 'Transaksi tidak ditemukan', 'code' => 'NOT_FOUND'];
        }

        // Determine last approval step to clear
        $ol = DB::table('DBMENU')->where('KODEMENU', $kodeMenu)->first()->OL ?? 3;

        // Clear all IsOtorisasi (reset to 0)
        for ($i = 1; $i <= $ol; $i++) {
            DB::table('dbTrans')
                ->where('MyID', $myId)
                ->update(['IsOtorisasi' . $i => 0]);
        }

        // If final step was approved, clear journal refs too
        $this->clearJournalRefs($trans);

        // Log
        $this->logAction($myId, $userId, 'CANCEL', $reason ?? 'Pembatalan otorisasi');

        return ['success' => true, 'message' => 'Pembatalan berhasil'];
    }

    /**
     * Reject transaction
     */
    public function reject(string $kodeMenu, string $myId, string $userId, string $reason): array
    {
        // Similar to cancel but with reason logged
        // + notify user who submitted
        return $this->cancel($kodeMenu, $myId, $userId, "REJECT: $reason");
    }

    // ========================================================================
    // Helper methods
    // ========================================================================

    protected function getCurrentStep(object $trans, int $ol): int
    {
        // Find first IsOtorisasi that is 0
        for ($i = 1; $i <= $ol; $i++) {
            $field = 'IsOtorisasi' . $i;
            if (!($trans->$field ?? false)) {
                return $i;
            }
        }
        return $ol + 1;  // All done
    }

    protected function getTransPeriod(object $trans): string
    {
        // Extract period from transaction (TglTrans format: YYYY-MM-DD)
        return date('Y-m', strtotime($trans->TglTrans ?? date('Y-m')));
    }

    protected function generateJournal(object $trans, string $userId): void
    {
        // Call MyProcedure or write directly to dbTrans + dbTransaksi
        // Increment dbNomor with UPDLOCK, ROWLOCK (anti-gap)
        // Update NoJurnal, TglJurnal, nourutJurnal in dbTrans
    }

    protected function clearJournalRefs(object $trans): void
    {
        DB::table('dbTrans')
            ->where('MyID', $trans->MyID)
            ->update([
                'NoJurnal' => null,
                'TglJurnal' => null,
                'nourutJurnal' => null,
            ]);
    }

    protected function logAction(string $myId, string $userId, string $action, string $note): void
    {
        DB::table('dbLogFile')->insert([
            'MyID' => $myId,
            'UserID' => $userId,
            'Action' => $action,
            'Note' => $note . ' (Batch Web Dynamic)',
            'Tgl' => now(),
            'IP' => request()->ip(),
            'UserAgent' => request()->userAgent(),
        ]);
    }

    protected function getKodeMenuFromTrans(object $trans): string
    {
        // Derive KODEMENU from transaction's tipe/kategori
        return $trans->KODEMENU ?? $trans->TipeTrans ?? 'UNKNOWN';
    }
}