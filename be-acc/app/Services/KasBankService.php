<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class KasBankService
{
    public const TRANSACTION_TYPE = 'KB';

    protected ?MetaGeneratorService $meta = null;

    public function setMetaGenerator(MetaGeneratorService $meta): void
    {
        $this->meta = $meta;
    }

    protected function getMeta(): MetaGeneratorService
    {
        if ($this->meta === null) {
            $this->meta = app(MetaGeneratorService::class);
        }
        return $this->meta;
    }

    /**
     * Update transaction header fields.
     *
     * @param string $myId 16-hex MyID
     * @param array $fields ['note' => string, 'tanggal' => string, 'devisi' => string, 'perkiraan' => string]
     * @param string $userId
     * @return array ['success' => bool, 'message' => string, 'code' => string]
     */
    public function updateHeader(string $myId, array $fields, string $userId): array
    {
        // Validate MyID format
        if (!preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return [
                'success' => false,
                'message' => 'Invalid MyID format',
                'code' => 'INVALID_MYID',
            ];
        }

        $decMyId = hexdec($myId);

        // Get dbTrans by MyID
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

        // Check if transaction is locked (jmloto > 0)
        $jmloto = 0;
        for ($i = 1; $i <= 5; $i++) {
            $field = "IsOtorisasi$i";
            if ($trans->$field == 1) {
                $jmloto++;
            }
        }

        if ($jmloto > 0) {
            return [
                'success' => false,
                'message' => 'Transaksi sudah diotorisasi. Tidak bisa diedit.',
                'code' => 'TRANSACTION_LOCKED',
            ];
        }

        // Check period lock
        if ($this->getMeta()->isPeriodLocked($bulan, $tahun)) {
            return [
                'success' => false,
                'message' => 'Periode terkunci. Tidak bisa mengedit.',
                'code' => 'PERIOD_LOCKED',
            ];
        }

        // Check ISKOREKSI permission
        $perms = $this->getMeta()->getUserPermissions($userId, '02001');
        if (!$perms['canKoreksi']) {
            return [
                'success' => false,
                'message' => 'Anda tidak berhak mengedit transaksi.',
                'code' => 'NO_PERMISSION',
            ];
        }

        // Build update fields
        $updateFields = [];

        if (isset($fields['note'])) {
            $updateFields['Note'] = trim($fields['note']);
        }

        if (isset($fields['tanggal'])) {
            $updateFields['Tanggal'] = Carbon::parse($fields['tanggal']);
        }

        if (isset($fields['devisi'])) {
            $updateFields['Devisi'] = trim($fields['devisi']);
        }

        if (isset($fields['perkiraan'])) {
            $updateFields['Perkiraan'] = trim($fields['perkiraan']);
        }

        if (empty($updateFields)) {
            return [
                'success' => false,
                'message' => 'Tidak ada fields yang diupdate',
                'code' => 'EMPTY_FIELDS',
            ];
        }

        // Perform update
        DB::table('dbTrans')
            ->where('NoBukti', $noBukti)
            ->update($updateFields);

        // Log to dbLogFile
        $this->logAction($noBukti, $userId, 'UPDATE_HEADER', json_encode($updateFields) . ' (Batch Web Dynamic)');

        return [
            'success' => true,
            'message' => 'Transaksi berhasil disimpan',
            'code' => 'UPDATED',
            'details' => [
                'noBukti' => (string) $noBukti,
                'updatedFields' => array_keys($updateFields),
            ],
        ];
    }

    /**
     * Update a single detail line on dbTransaksi.
     *
     * @param string $noBukti
     * @param int $urut Line number (1-based)
     * @param array $fields
     * @param string $choice 'I' (insert), 'U' (update), 'D' (delete)
     * @param string $userId
     * @return array
     */
    public function updateLine(string $noBukti, int $urut, array $fields, string $choice, string $userId): array
    {
        // Validate choice
        if (!in_array($choice, ['I', 'U', 'D'])) {
            return [
                'success' => false,
                'message' => 'Choice must be I, U, or D',
                'code' => 'INVALID_CHOICE',
            ];
        }

        // Get dbTrans header to check lock status
        $trans = DB::selectOne("SELECT * FROM dbTrans WHERE NoBukti = ?", [$noBukti]);

        if (!$trans) {
            return [
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ];
        }

        // Check if locked
        $jmloto = 0;
        for ($i = 1; $i <= 5; $i++) {
            $field = "IsOtorisasi$i";
            if ($trans->$field == 1) {
                $jmloto++;
            }
        }

        if ($jmloto > 0) {
            return [
                'success' => false,
                'message' => 'Transaksi sudah diotorisasi. Tidak bisa mengedit detail.',
                'code' => 'TRANSACTION_LOCKED',
            ];
        }

        $tanggal = $trans->Tanggal;
        $bulan = (int) date('m', strtotime($tanggal));
        $tahun = (int) date('Y', strtotime($tanggal));

        // Check period lock
        if ($this->getMeta()->isPeriodLocked($bulan, $tahun)) {
            return [
                'success' => false,
                'message' => 'Periode terkunci. Tidak bisa mengedit.',
                'code' => 'PERIOD_LOCKED',
            ];
        }

        // Check ISKOREKSI permission
        $perms = $this->getMeta()->getUserPermissions($userId, '02001');
        if (!$perms['canKoreksi']) {
            return [
                'success' => false,
                'message' => 'Anda tidak berhak mengedit detail transaksi.',
                'code' => 'NO_PERMISSION',
            ];
        }

        $now = Carbon::now();

        if ($choice === 'D') {
            // Delete line
            DB::table('dbTransaksi')
                ->where('NoBukti', $noBukti)
                ->where('Urut', $urut)
                ->delete();

            $this->logAction($noBukti, $userId, 'DELETE_LINE', "Urut=$urut (Batch Web Dynamic)");

            return [
                'success' => true,
                'message' => "Baris $urut berhasil dihapus",
                'code' => 'DELETED',
            ];
        }

        if ($choice === 'U') {
            // Update existing line
            $updateFields = [];

            $allowedFields = [
                'Devisi', 'Perkiraan', 'Lawan', 'Keterangan',
                'Debet', 'Kredit', 'DebetRp', 'KreditRp',
                'Valas', 'Kurs', 'TPHC', 'KodeBag',
            ];

            foreach ($allowedFields as $f) {
                if (array_key_exists($f, $fields)) {
                    $updateFields[$f] = $fields[$f];
                } elseif ($f === 'Keterangan') {
                    // Keterangan is NOT NULL, default to empty string
                    $updateFields['Keterangan'] = '';
                }
            }

            if (empty($updateFields)) {
                return [
                    'success' => false,
                    'message' => 'Tidak ada fields yang diupdate',
                    'code' => 'EMPTY_FIELDS',
                ];
            }

            DB::table('dbTransaksi')
                ->where('NoBukti', $noBukti)
                ->where('Urut', $urut)
                ->update($updateFields);

            $this->logAction($noBukti, $userId, 'UPDATE_LINE', "Urut=$urut, " . json_encode($updateFields) . ' (Batch Web Dynamic)');

            return [
                'success' => true,
                'message' => "Baris $urut berhasil diupdate",
                'code' => 'UPDATED',
            ];
        }

        if ($choice === 'I') {
            // Insert new line — determine next Urut
            $maxUrut = DB::table('dbTransaksi')
                ->where('NoBukti', $noBukti)
                ->max('Urut') ?? 0;

            $newUrut = $urut > 0 ? $urut : ($maxUrut + 1);

            // Build insert fields
            $insertFields = [
                'NoBukti' => $noBukti,
                'Urut' => $newUrut,
                'Devisi' => $fields['Devisi'] ?? '',
                'Perkiraan' => $fields['Perkiraan'] ?? '',
                'Lawan' => $fields['Lawan'] ?? '',
                'Keterangan' => $fields['Keterangan'] ?? '',
                'Debet' => $fields['Debet'] ?? 0,
                'Kredit' => $fields['Kredit'] ?? 0,
                'DebetRp' => $fields['DebetRp'] ?? $fields['Debet'] ?? 0,
                'KreditRp' => $fields['KreditRp'] ?? $fields['Kredit'] ?? 0,
                'Valas' => $fields['Valas'] ?? 0,
                'Kurs' => $fields['Kurs'] ?? 1,
                'TPHC' => $fields['TPHC'] ?? '',
                'KodeBag' => $fields['KodeBag'] ?? '',
            ];

            DB::table('dbTransaksi')->insert($insertFields);

            $this->logAction($noBukti, $userId, 'INSERT_LINE', "Urut=$newUrut, " . json_encode($insertFields) . ' (Batch Web Dynamic)');

            return [
                'success' => true,
                'message' => "Baris baru berhasil ditambahkan (Urut=$newUrut)",
                'code' => 'INSERTED',
                'details' => ['urut' => $newUrut],
            ];
        }

        return [
            'success' => false,
            'message' => 'Unknown choice',
            'code' => 'UNKNOWN_CHOICE',
        ];
    }

    /**
     * Get NoBukti from MyID (hex string).
     *
     * @param string $myId
     * @return string|null
     */
    public function getNoBuktiFromMyId(string $myId): ?string
    {
        if (!preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return null;
        }

        $decMyId = hexdec($myId);

        $trans = DB::selectOne("
            SELECT NoBukti FROM dbTrans
            WHERE CONVERT(BIGINT, MyID) = ?
        ", [$decMyId]);

        return $trans ? $trans->NoBukti : null;
    }

    protected function logAction(string $noBukti, string $userId, string $activity, string $keterangan): void
    {
        $now = Carbon::now();

        DB::table('dbLogFile')->insert([
            'NoBukti' => $noBukti,
            'Pemakai' => $userId,
            'Tanggal' => $now,
            'Aktivitas' => $activity,
            'Sumber' => self::TRANSACTION_TYPE,
            'Keterangan' => $keterangan,
            'Tahun' => $now->year,
            'Bulan' => $now->month,
        ]);
    }
}