# Acc ERP — Dynamic Rendering Architecture

> Dokumentasi arsitektur Acc ERP untuk skill `delphi-laravel-impl`.
> Original: KSP project patterns → adapted untuk Acc's Dynamic Rendering Engine.

## Core Concept

Acc ERP menggunakan **Dynamic Rendering Engine** — frontend TIDAK punya per-module pages. Semua modul dirender dari JSON contract yang dihasilkan backend.

```
Delphi (source) → Backend (contract JSON) → Frontend (generic renderer)
```

**Perbedaan dari KSP:**
- KSP: tiap modul punya `{Module}Page.tsx` + hooks + service → per-module
- Acc: satu `GenericTableRenderer` render semua modul via JSON contract

---

## JSON Contract Schema (dari prd.md section 18)

### List Endpoint Contract

```json
{
  "success": true,
  "columns": [
    { "field": "NoBukti", "label": "Nomor Transaksi", "type": "text", "visible": true, "width": "180px" },
    { "field": "TglTrans", "label": "Tanggal", "type": "date", "visible": true, "width": "120px" },
    { "field": "Nominal", "label": "Jumlah (Rp)", "type": "currency", "visible": true, "width": "160px" },
    { "field": "Keterangan", "label": "Keterangan", "type": "text", "visible": false, "width": "auto" }
  ],
  "rows": [
    {
      "MyID": "ck92jd29s8",
      "NoBukti": "JV-001/2024",
      "TglTrans": "2024-10-25",
      "Nominal": 15000000,
      "Keterangan": "Pembelian Aset Tetap",
      "IsOtorisasi": [1, 0, 0],
      "isLocked": false
    },
    {
      "MyID": "x7f9dk20d1",
      "NoBukti": "JV-002/2024",
      "TglTrans": "2024-10-26",
      "Nominal": 3500000,
      "Keterangan": "Biaya Operasional",
      "IsOtorisasi": [1, 1, 0],
      "isLocked": true
    }
  ]
}
```

### Detail Endpoint Contract

```json
{
  "success": true,
  "columns": [
    { "field": "NoBukti", "label": "Nomor", "type": "text", "visible": true },
    { "field": "Keterangan", "label": "Keterangan", "type": "text", "visible": true },
    { "field": "Nominal", "label": "Nominal", "type": "currency", "visible": true }
  ],
  "row": {
    "MyID": "ck92jd29s8",
    "NoBukti": "JV-001/2024",
    "Keterangan": "Pembelian Aset Tetap",
    "Nominal": 15000000,
    "IsOtorisasi": [1, 0, 0]
  }
}
```

### Batch Action Contract (Otorisasi)

```json
{
  "success": true,
  "message": "3 transaksi berhasil diotorisasi",
  "results": [
    { "MyID": "ck92jd", "status": "success" },
    { "MyID": "x7f9dk", "status": "skipped", "reason": "already_approved" }
  ]
}
```

---

## Column Type Reference

| Type | Rendering | Notes |
|------|-----------|-------|
| `text` | Plain text | Default |
| `numeric` | Right-aligned number | |
| `currency` | Format: Rp 1.500.000 | ID locale |
| `date` | Format: 25 Okt 2024 | ID locale |
| `boolean` | Badge: Aktif / Nonaktif | |
| `status` | Colored badge | e.g. `[1,0,0]` → "Step 1 Done" |
| `action` | Action buttons | Edit, Delete, Approve |

---

## Frontend Component Mapping

```
API Response { columns, rows }
    ↓
GenericTableRenderer    ← iterates columns + renders rows
GenericFormRenderer      ← renders single row as form
    ↓
Dynamic action buttons  ← rendered from IsOtorisasi + OL config
```

**GenericTableRenderer must:**
1. Iterate `columns` array to build header
2. Map `field` to row data key
3. Render type-specific cell (currency, date, status badge)
4. Handle `isLocked` flag (disable actions if true)
5. Render batch checkbox from `MyID`

**GenericFormRenderer must:**
1. Iterate `columns` to build form fields
2. Map `type` to input component (text, number, date, select)
3. Show `visible: false` fields as hidden inputs (for submission)

---

## Backend Service Pattern

### MetaGeneratorService (generate contract)

```php
// be-acc/app/Services/MetaGeneratorService.php
class MetaGeneratorService
{
    // Generate list contract from table + column config
    public function generateList(string $tableName, array $userFilters): array
    {
        $columns = $this->getColumnConfig($tableName);  // from DBMENUCOL or config
        $rows = DB::table($tableName)
            ->where('UserID', $userFilters['userId'])
            ->where(' kodeBag', $userFilters['kodeBag'])
            ->get();

        return [
            'success' => true,
            'columns' => $columns,
            'rows' => $rows,
        ];
    }

    // Generate detail contract
    public function generateDetail(string $tableName, string $myId): array
    {
        $row = DB::table($tableName)->where('MyID', $myId)->first();
        return [
            'success' => true,
            'columns' => $this->getColumnConfig($tableName),
            'row' => $row,
        ];
    }
}
```

### TransactionApprovalService (otorisasi multi-level)

```php
// be-acc/app/Services/TransactionApprovalService.php
class TransactionApprovalService
{
    public function approve(string $myId, string $userId): array
    {
        // 1. Validate IsOtorisasi position + OL from DBMENU
        // 2. Check period lock (dbLockPeriode)
        // 3. Check D/K balance (dbTransaksi)
        // 4. Update IsOtorisasi[N] in dbTrans
        // 5. Generate journal (MyProcedure)
        // 6. Log to dbLogFile with "(Batch Web Dynamic)"
    }
}
```

---

## Route Registration Pattern

```php
// be-acc/routes/api.php

// Dynamic rendering routes (KODEMENU-based)
Route::get('trans/{kodeMenu}', [TransController::class, 'list'])
    ->middleware('auth:api')
    ->where('kodeMenu', '.*');

Route::get('trans/{kodeMenu}/{myId}', [TransController::class, 'detail'])
    ->middleware('auth:api')
    ->where('kodeMenu', '.*');

Route::post('trans/{kodeMenu}/{myId}/approve', [ApprovalController::class, 'approve'])
    ->middleware('auth:api')
    ->where('kodeMenu', '.*');

Route::post('trans/batch-approve', [ApprovalController::class, 'batchApprove'])
    ->middleware('auth:api');

// Note: kodeMenu uses regex .* because KODEMENU can contain slashes
```

---

## Backend Controller Pattern (Acc)

```php
// be-acc/app/Http/Controllers/Api/V1/TransController.php
class TransController extends Controller
{
    public function __construct(
        protected MetaGeneratorService $meta,
        protected TransactionApprovalService $approval
    ) {}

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

    public function detail(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $data = $this->meta->generateDetail($kodeMenu, $myId, [
            'userId' => $user->USERID,
            'kodeBag' => $user->KODEBAG,
        ]);

        return response()->json($data);
    }
}
```

---

## Authorization Flow (IsOtorisasi + OL)

```
dbTrans.IsOtorisasi = [1, 0, 0]  ← Step 1 approved, step 2 pending
DBMENU.OL = 3                    ← 3 approval steps

Approval button rendered IF:
  - IsOtorisasi[N] == 0  (current step not done)
  - IsOtorisasi[N-1] == 1  (previous step done)
  - CANOTO permission from DBFLMENU.IsOtorisasi{N}

Anti-lompat: Cannot approve step 3 before step 2 is done.
```

---

## Error Response Pattern

```json
{
  "success": false,
  "message": "Periode terkunci. Tidak bisa otorisasi.",
  "code": "PERIOD_LOCKED",
  "details": {
    "period": "2024-10",
    "locked_by": "ADMIN"
  }
}
```

---

## Acc vs KSP Pattern Mapping

| KSP (per-module) | Acc (dynamic) |
|------------------|---------------|
| `GET /api/v1/jurnal` | `GET /api/trans/JV001` |
| `{Module}Service` | `MetaGeneratorService` |
| `{Module}Controller` | `TransController` |
| `{Module}Page.tsx` | `GenericTableRenderer` |
| `use{Module}s()` hook | TanStack Query with `queryKey: ['trans', kodeMenu]` |
| `dbflpass` auth + custom service | Same (`DBFLPASS` + UID2 Base64) |

---

## Verified Code Locations

| Pattern | File |
|---------|------|
| ApiClient singleton | `fe-acc/lib/api.ts` |
| Auth state (Zustand) | `fe-acc/store/authStore.ts` |
| Menu state (Zustand) | `fe-acc/store/menuStore.ts` |
| Login flow | `fe-acc/components/LoginForm.tsx` |
| Auth guard | `fe-acc/app/(dashboard)/layout.tsx` |
| DBFLPASS model | `be-acc/app/Models/DBFLPASS.php` |
| JWT config | `be-acc/config/auth.php` |
| Routes | `be-acc/routes/api.php` |