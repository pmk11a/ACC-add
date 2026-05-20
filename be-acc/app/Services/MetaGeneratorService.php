<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class MetaGeneratorService
{
    /**
     * Generate list contract for a given KODEMENU.
     *
     * @param string $kodeMenu
     * @param array $filters ['kodeBag' => string, 'period' => 'YYYY-MM', 'userId' => string]
     * @return array
     */
    public function generateList(string $kodeMenu, array $filters): array
    {
        $kodeBag = $filters['kodeBag'] ?? '';
        $period = $filters['period'] ?? date('Y-m');
        $tahun = substr($period, 0, 4);
        $bulan = substr($period, 5, 2);

        // KasBank: tipe trans BKK, BKM, BBK, BBM (prefix di posisi 7, 3 char)
        $tipeTrans = ['BKK', 'BKM', 'BBK', 'BBM'];
        $inClause = implode(',', array_map(fn($t) => "'$t'", $tipeTrans));

        // Get menu config: OL (approval steps)
        $menuConfig = DB::table('DBMENU')
            ->where('KODEMENU', $kodeMenu)
            ->first();

        $ol = $menuConfig->OL ?? 0;

        // Master query: distinct NoBukti with aggregated values
        // CRITICAL: MyID is binary(8) — GROUP BY on it via JOIN corrupts the value.
        // Fix: select MyID in a derived table (subquery) so it comes directly from dbTrans
        // before the LEFT JOIN to dbTransaksi + GROUP BY aggregation.
        $sql = "
            SELECT
                t.NoBukti,
                t.Tanggal,
                t.Note,
                t.MyID,
                totals.TotalD,
                totals.TotalRp,
                t.IsOtorisasi1,
                t.IsOtorisasi2,
                t.IsOtorisasi3,
                t.IsOtorisasi4,
                t.IsOtorisasi5,
                t.OtoUser1,
                t.OtoUser2,
                t.OtoUser3,
                t.OtoUser4,
                t.OtoUser5,
                t.TglOto1,
                t.TglOto2,
                t.TglOto3,
                t.TglOto4,
                t.TglOto5,
                t.NoJurnal,
                t.TglJurnal,
                totals.Devisi,
                totals.Perkiraan,
                CAST((CASE WHEN t.IsOtorisasi1=1 THEN 1 ELSE 0 END +
                      CASE WHEN t.IsOtorisasi2=1 THEN 1 ELSE 0 END +
                      CASE WHEN t.IsOtorisasi3=1 THEN 1 ELSE 0 END +
                      CASE WHEN t.IsOtorisasi4=1 THEN 1 ELSE 0 END +
                      CASE WHEN t.IsOtorisasi5=1 THEN 1 ELSE 0 END) AS INT) as jmloto,
                " . $ol . " as maxoto
            FROM (
                SELECT NoBukti, Tanggal, Note, MyID,
                       IsOtorisasi1, IsOtorisasi2, IsOtorisasi3, IsOtorisasi4, IsOtorisasi5,
                       OtoUser1, OtoUser2, OtoUser3, OtoUser4, OtoUser5,
                       TglOto1, TglOto2, TglOto3, TglOto4, TglOto5,
                       NoJurnal, TglJurnal
                FROM dbTrans
                WHERE YEAR(Tanggal) = '" . $tahun . "'
                  AND MONTH(Tanggal) = '" . $bulan . "'
                  AND SUBSTRING(NoBukti, 7, 3) IN (" . $inClause . ")
            ) t
            OUTER APPLY (
                SELECT
                    SUM(CAST(Debet AS DECIMAL(18,4))) as TotalD,
                    SUM(CAST(DebetRp AS DECIMAL(18,4))) as TotalRp,
                    MIN(Devisi) as Devisi,
                    MIN(Perkiraan) as Perkiraan
                FROM dbTransaksi c
                WHERE c.NoBukti = t.NoBukti
            ) totals
            ORDER BY t.Tanggal ASC, t.NoBukti ASC
        ";
        $rows = DB::select($sql);

        // Convert stdClass to array, sanitize UTF-8, handle binary MyID
        $rows = array_map(function ($r) {
            $arr = (array) $r;
            foreach ($arr as $k => $v) {
                if (is_string($v)) {
                    $len = strlen($v);
                    // MyID is binary(8) from SQL Server — detect as binary if:
                    // (a) key is MyID, OR (b) contains null bytes, OR (c) not valid UTF-8
                    $isBinary = ($k === 'MyID') || (strpos($v, "\x00") !== false) || !mb_check_encoding($v, 'UTF-8');
                    if ($isBinary && $len > 0) {
                        $arr[$k] = bin2hex($v);
                    } else {
                        $arr[$k] = mb_convert_encoding($v, 'UTF-8', 'UTF-8');
                    }
                }
            }
            return $arr;
        }, $rows);

        // Build columns config
        $columns = $this->getListColumns($kodeMenu, $ol);

        return [
            'success' => true,
            'columns' => $columns,
            'rows' => $rows,
            'meta' => [
                'kodeMenu' => $kodeMenu,
                'period' => $period,
                'ol' => (int) $ol,
                'total' => count($rows),
            ],
        ];
    }

    /**
     * Generate detail contract for a single transaction (by MyID).
     *
     * @param string $kodeMenu
     * @param string $myId
     * @param array $filters
     * @return array
     */
    public function generateDetail(string $kodeMenu, string $myId, array $filters = []): array
    {
        // Parse MyID: 16 hex chars → decimal → BIGINT comparison in SQL
        $decMyId = null;
        if (preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            $decMyId = hexdec($myId);
        }

        // Get header from dbTrans by MyID (via BIGINT comparison)
        $headers = DB::select("SELECT * FROM dbTrans WHERE CONVERT(BIGINT, MyID) = ?", [$decMyId]);
        $header = $headers[0] ?? null;

        if (!$header) {
            return [
                'success' => false,
                'message' => 'Transaksi tidak ditemukan',
                'code' => 'NOT_FOUND',
            ];
        }

        $noBukti = $header->NoBukti;
        $headerArr = $this->sanitizeRow((array) $header);

        // Get detail lines from dbTransaksi
        $details = DB::table('dbTransaksi')
            ->where('NoBukti', $noBukti)
            ->orderBy('Urut')
            ->get()
            ->map(fn($r) => $this->sanitizeRow((array) $r))
            ->toArray();

        // Get Aktiva data — linked via dbTransaksi.NoAktivaP/NoAktivaL → dbAktiva.NoMuka
        // NoAktivaP format: Devisi.Perkaraan.NoBelakang (e.g. "01.5214.11.001")
        $aktiva = DB::select("
            SELECT a.* FROM dbAktiva a
            INNER JOIN dbTransaksi t ON t.NoBukti = ?
                AND (a.NoMuka = t.NoAktivaP OR a.NoMuka = t.NoAktivaL)
            WHERE a.Devisi = t.Devisi
        ", [$noBukti]);
        $aktiva = array_map(fn($r) => $this->sanitizeRow((array) $r), $aktiva);

        // Get HutPiut data — linked via dbHutPiut.NoBukti = dbTrans.NoBukti
        $hutPiut = DB::table('dbHutPiut')
            ->where('NoBukti', $noBukti)
            ->get()
            ->map(fn($r) => $this->sanitizeRow((array) $r))
            ->toArray();

        // Build columns for detail view
        $columns = $this->getDetailColumns($kodeMenu);

        return [
            'success' => true,
            'columns' => $columns,
            'row' => $this->sanitizeRow($headerArr),
            'details' => $details,
            'aktiva' => $aktiva,
            'hutPiut' => $hutPiut,
            'meta' => [
                'kodeMenu' => $kodeMenu,
                'noBukti' => $noBukti,
                'totalLines' => count($details),
                'totalAktiva' => count($aktiva),
                'totalHutPiut' => count($hutPiut),
            ],
        ];
    }

    /**
     * Parse MyID: if 16 hex chars → convert to binary, else return as-is.
     */
    protected function parseMyId(string $myId)
    {
        if (preg_match('/^[0-9a-fA-F]{16}$/', $myId)) {
            return hex2bin($myId);
        }
        return $myId;
    }

    /**
     * Detect if a string is binary data (contains null bytes or non-printable chars).
     * Binary MyID (binary(8)): any null byte or chars < 0x20 indicate binary.
     * Normal text: printable ASCII or valid multi-byte UTF-8.
     */
    protected function isBinary(string $str): bool
    {
        if (strlen($str) === 0) return false;
        // Contains null byte → definitely binary
        if (strpos($str, "\x00") !== false) return true;
        // Contains control chars (0x00-0x1F except \t\n\r) → likely binary
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $str)) return true;
        // Contains high bytes that don't form valid UTF-8 → likely binary
        $clean = preg_replace('/[\x09\x0A\x0D\x20-\x7E\x80-\xFF]/', '', $str);
        if ($clean !== '' && preg_match('/[\x80-\xFF]/', $clean)) {
            // Check if it's valid UTF-8, if not → binary
            if (!mb_check_encoding($str, 'UTF-8')) return true;
        }
        return false;
    }

    /**
     * Sanitize a row: handle binary columns, UTF-8 encoding.
     */
    protected function sanitizeRow(array $row): array
    {
        foreach ($row as $k => $v) {
            if (is_string($v)) {
                if ($this->isBinary($v)) {
                    $row[$k] = bin2hex($v);
                } else {
                    $row[$k] = mb_convert_encoding($v, 'UTF-8', 'UTF-8');
                }
            }
        }
        return $row;
    }

    /**
     * Get active period from dbPeriode.
     *
     * @param string $userId
     * @return string 'YYYY-MM'
     */
    public function getActivePeriod(string $userId): string
    {
        $period = DB::table('dbPeriode')
            ->where('USERID', $userId)
            ->first(['TAHUN', 'BULAN']);

        if ($period && $period->TAHUN && $period->BULAN) {
            $thn = str_pad((string) $period->TAHUN, 4, '0', STR_PAD_LEFT);
            $bln = str_pad((string) $period->BULAN, 2, '0', STR_PAD_LEFT);
            return $thn . '-' . $bln;
        }

        return date('Y-m');
    }

    /**
     * Check if period is locked.
     *
     * @param int $bulan
     * @param int $tahun
     * @return bool
     */
    public function isPeriodLocked(int $bulan, int $tahun): bool
    {
        $locked = DB::table('dbLockPeriode')
            ->where('Bulan', $bulan)
            ->where('Tahun', $tahun)
            ->first();

        return $locked ? true : false;
    }

    /**
     * Build list columns config for KasBank (KODEMENU: 02001).
     */
    protected function getListColumns(string $kodeMenu, int $ol): array
    {
        $cols = [
            ['field' => 'NoBukti', 'label' => 'No. Bukti', 'type' => 'text', 'visible' => true, 'width' => '180px'],
            ['field' => 'Tanggal', 'label' => 'Tanggal', 'type' => 'date', 'visible' => true, 'width' => '120px'],
            ['field' => 'Devisi', 'label' => 'Devisi', 'type' => 'text', 'visible' => true, 'width' => '80px'],
            ['field' => 'Perkiraan', 'label' => 'Perkiraan', 'type' => 'text', 'visible' => true, 'width' => '120px'],
            ['field' => 'Note', 'label' => 'Keterangan', 'type' => 'text', 'visible' => true, 'width' => 'auto'],
            ['field' => 'TotalRp', 'label' => 'Jumlah (Rp)', 'type' => 'currency', 'visible' => true, 'width' => '160px'],
        ];

        // Dynamic approval columns based on OL
        $approvalFields = [
            1 => 'IsOtorisasi1',
            2 => 'IsOtorisasi2',
            3 => 'IsOtorisasi3',
            4 => 'IsOtorisasi4',
            5 => 'IsOtorisasi5',
        ];

        for ($i = 1; $i <= $ol; $i++) {
            $field = $approvalFields[$i] ?? "IsOtorisasi$i";
            $cols[] = ['field' => $field, 'label' => "Oto $i", 'type' => 'status', 'visible' => true, 'width' => '70px'];
            $cols[] = ['field' => "OtoUser$i", 'label' => "User $i", 'type' => 'text', 'visible' => false, 'width' => '80px'];
            $cols[] = ['field' => "TglOto$i", 'label' => "Tgl $i", 'type' => 'date', 'visible' => false, 'width' => '80px'];
        }

        // Always include hidden MyID for actions
        $cols[] = ['field' => 'MyID', 'label' => 'MyID', 'type' => 'text', 'visible' => false, 'width' => '0px'];

        return $cols;
    }

    /**
     * Build detail columns config.
     */
    protected function getDetailColumns(string $kodeMenu): array
    {
        return [
            ['field' => 'NoBukti', 'label' => 'No. Bukti', 'type' => 'text', 'visible' => true],
            ['field' => 'Tanggal', 'label' => 'Tanggal', 'type' => 'date', 'visible' => true],
            ['field' => 'Note', 'label' => 'Keterangan', 'type' => 'text', 'visible' => true],
            ['field' => 'Devisi', 'label' => 'Devisi', 'type' => 'text', 'visible' => true],
            ['field' => 'TotalD', 'label' => 'Total Debet', 'type' => 'currency', 'visible' => true],
            ['field' => 'TotalRp', 'label' => 'Total Rupiah', 'type' => 'currency', 'visible' => true],
            ['field' => 'NoJurnal', 'label' => 'No. Jurnal', 'type' => 'text', 'visible' => true],
            ['field' => 'TglJurnal', 'label' => 'Tgl. Jurnal', 'type' => 'date', 'visible' => true],
            ['field' => 'IsOtorisasi1', 'label' => 'Oto 1', 'type' => 'status', 'visible' => true],
            ['field' => 'IsOtorisasi2', 'label' => 'Oto 2', 'type' => 'status', 'visible' => true],
            ['field' => 'IsOtorisasi3', 'label' => 'Oto 3', 'type' => 'status', 'visible' => true],
            ['field' => 'IsOtorisasi4', 'label' => 'Oto 4', 'type' => 'status', 'visible' => true],
            ['field' => 'IsOtorisasi5', 'label' => 'Oto 5', 'type' => 'status', 'visible' => true],
            ['field' => 'MyID', 'label' => 'MyID', 'type' => 'text', 'visible' => false],
        ];
    }

    /**
     * Get menu config (OL, TipeTrans, etc).
     */
    public function getMenuConfig(string $kodeMenu): ?object
    {
        return DB::table('DBMENU')
            ->where('KODEMENU', $kodeMenu)
            ->first();
    }

    /**
     * Get user permissions from DBFLMENU.
     */
    public function getUserPermissions(string $userId, string $kodeMenu): array
    {
        $perms = DB::table('DBFLMENU')
            ->join('DBMENU', 'DBMENU.KODEMENU', '=', 'DBFLMENU.L1')
            ->whereRaw('LOWER(DBFLMENU.USERID) = ?', [strtolower($userId)])
            ->where('DBFLMENU.L1', $kodeMenu)
            ->first();

        if (!$perms) {
            return [
                'isOto1' => false,
                'isOto2' => false,
                'isOto3' => false,
                'isOto4' => false,
                'isOto5' => false,
                'isBatal' => false,
                'canTambah' => false,
                'canKoreksi' => false,
                'canHapus' => false,
                'canCetak' => false,
                'canExcel' => false,
                'ol' => 0,
            ];
        }

        return [
            'isOto1' => (bool) ($perms->IsOtorisasi1 ?? false),
            'isOto2' => (bool) ($perms->IsOtorisasi2 ?? false),
            'isOto3' => (bool) ($perms->IsOtorisasi3 ?? false),
            'isOto4' => (bool) ($perms->IsOtorisasi4 ?? false),
            'isOto5' => (bool) ($perms->IsOtorisasi5 ?? false),
            'isBatal' => (bool) ($perms->IsBatal ?? false),
            'canTambah' => (bool) ($perms->ISTAMBAH ?? false),
            'canKoreksi' => (bool) ($perms->ISKOREKSI ?? false),
            'canHapus' => (bool) ($perms->ISHAPUS ?? false),
            'canCetak' => (bool) ($perms->ISCETAK ?? false),
            'canExcel' => (bool) ($perms->ISEXCEL ?? false),
            'ol' => (int) ($perms->OL ?? 0),
        ];
    }
}