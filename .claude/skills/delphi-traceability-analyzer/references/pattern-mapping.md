# Delphi to Acc (Laravel) Pattern Mapping

Reference guide for mapping Delphi patterns to Acc Laravel equivalents (Dynamic Rendering Engine).

## Function Category Mapping (Acc-specific)

### Database Operations

| Delphi Pattern | Laravel Equivalent |
|----------------|-------------------|
| `GetData`, `AmbilData`, `LoadData` | `MetaGeneratorService.generateList()` |
| `GetDataDetail`, `GetDetail` | `MetaGeneratorService.generateDetail()` |
| `TADOQuery.SQL.Add` | `DB::table()->where()` |
| `Parameters[0].Value` | `->where('field', $value)` |
| `Open` | `->get()` |
| `ExecSQL` | `->insert()`, `->update()`, `->delete()` |

**Acc JSON Contract Output:**
```php
return [
    'success' => true,
    'columns' => [...],   // Column definitions
    'rows' => [...],      // Data rows
];
```

### Event Handlers → API Endpoints

| Delphi Button | Action | Laravel Endpoint |
|---------------|--------|------------------|
| `BTambahClick` | Add new | `POST /api/trans/{KODEMENU}` |
| `BKoreksiClick` | Edit | `PUT /api/trans/{KODEMENU}/{MyID}` |
| `BHapusClick` | Delete | `DELETE /api/trans/{KODEMENU}/{MyID}` |
| `BOtorisasiClick` | Approve | `POST /api/trans/{KODEMENU}/{MyID}/approve` |
| `BBatalClick` | Cancel | `POST /api/trans/{KODEMENU}/{MyID}/cancel` |
| `BCetakClick` | Print | `GET /api/trans/{KODEMENU}/{MyID}/print` |
| `BitBtn1Click` | Primary action | `POST /api/trans/{KODEMENU}/{MyID}/approve` |
| `ToolButton1Click` | Primary action | Service method |

### Validation Functions

| Delphi Pattern | Laravel Equivalent |
|----------------|-------------------|
| `MyCek_Lock_Periode` | `TransactionApprovalService.checkPeriodLock()` |
| `Check_Nomor` | `TransactionApprovalService.validateNoBukti()` |
| `IsLockPeriode` | `TransactionApprovalService.isLocked()` |
| `CekOtoritasMenu` | `TransactionApprovalService.checkPermission()` |
| `CanApprove` | `TransactionApprovalService.canApprove()` |

**Laravel Implementation Examples:**

```php
// Period lock check (from MyCek_Lock_Periode)
public function checkPeriodLock(string $myId): bool
{
    $trans = DB::table('dbTrans')->where('MyID', $myId)->first();
    $period = date('Y-m', strtotime($trans->TglTrans ?? date('Y-m')));

    return DB::table('dbLockPeriode')
        ->where('PERIODE', $period)
        ->where('Status', 1)
        ->exists();
}

// Authorization check (from CekOtoritasMenu)
public function checkPermission(string $userId, string $kodeMenu, int $step): bool
{
    $field = 'IsOtorisasi' . $step;
    return DB::table('DBFLMENU')
        ->where('USERID', $userId)
        ->where('L1', $kodeMenu)
        ->where($field, 1)
        ->exists();
}

// Anti-lompat: Check previous step done
public function canApprove(string $myId, int $step): bool
{
    $trans = DB::table('dbTrans')->where('MyID', $myId)->first();

    if ($step > 1) {
        $prevField = 'IsOtorisasi' . ($step - 1);
        if (!($trans->$prevField ?? false)) {
            return false;  // Anti-lompat: previous step not done
        }
    }
    return true;
}
```

### Business Logic → TransactionApprovalService

```php
// Delphi: BitBtn1Click → Approve
// Acc: TransactionApprovalService.approve()

public function approve(string $kodeMenu, string $myId, string $userId): array
{
    // 1. Get transaction
    // 2. Check CanOto from DBFLMENU
    // 3. Anti-lompat check
    // 4. Period lock check
    // 5. D/K balance check
    // 6. Update IsOtorisasi[N]
    // 7. Generate journal (MyProcedure call)
    // 8. Log to dbLogFile with "(Batch Web Dynamic)"
    // 9. Return result
}
```

### Stored Procedures

```php
// Delphi: Sp_Batal stored procedure
// Acc: DB::statement() or raw query

$result = DB::select('EXEC Sp_BatalTransaksi ?, ?, ?', [$myId, $userId, $reason]);
```

### Utility Functions → Laravel Helpers

| Delphi | Laravel |
|--------|---------|
| `NewNo` (zero-padding) | `Str::padLeft($no, $digit, '0')` |
| `Copy(String, 1, 5)` | `Str::substr($string, 0, 5)` |
| `Pos(SubStr, String)` | `Str::strpos($string, $substr)` |
| `FormatFloat('#,##0', V)` | `number_format($value, 0, ',', '.')` |
| `FormatDateTime('dd/MM/yyyy', D)` | `$date->format('d/m/Y')` |
| `Now` | `now()` or `Carbon::now()` |

---

## Global Variables Mapping

| Delphi Global | Laravel Equivalent |
|---------------|-------------------|
| `iduser` | `$request->user()->USERID` |
| `kodeBag` | `$request->user()->KODEBAG` |
| `PeriodThn` | From `dbPeriode` table (per-user) |
| `PeriodBln` | From `dbPeriode` table (per-user) |
| `DM` (DataModule) | `DB::table()` or injected service |

---

## Naming Convention Mapping

| Delphi | Laravel | Notes |
|--------|---------|-------|
| PascalCase columns | PascalCase | `NoBukti` → `NoBukti` (exact) |
| `TFr*` form class | N/A | Frontend-only |
| `TDM` DataModule | N/A | Backend uses `DB::` |
| `QuView` | Query result | `DB::table()->get()` |
| `IsOtorisasi1` | `IsOtorisasi1` | Exact column name |

---

## SQL Patterns Mapping

| Delphi SQL | Laravel Query Builder |
|------------|----------------------|
| `SELECT * FROM dbTrans` | `DB::table('dbTrans')->get()` |
| `WHERE kodeBag = :0` | `->where(' kodeBag', $kodeBag)` |
| `WHERE IsOtorisasi1 = 0` | `->where('IsOtorisasi1', 0)` |
| `ORDER BY TglTrans DESC` | `->orderBy('TglTrans', 'desc')` |
| `SUM(Debit)` | `->sum('Debit')` |
| `MAX(NoBukti)` | `DB::table('dbTrans')->max('NoBukti')` |

---

## Transaction Handling

| Delphi | Laravel |
|--------|---------|
| `BeginTrans` | `DB::transaction(function() { ... })` |
| `CommitTrans` | auto on success |
| `RollbackTrans` | auto on exception |

```php
// Acc transaction pattern
DB::transaction(function () use ($myId, $userId) {
    DB::table('dbTrans')
        ->where('MyID', $myId)
        ->update(['IsOtorisasi1' => 1]);

    $this->logAction($myId, $userId, 'APPROVE', 'Otorisasi step 1');

    // Generate journal via MyProcedure if final step
    if ($this->isFinalStep($myId)) {
        $this->generateJournal($myId);
    }
});
```

---

## Acc-specific Laravel Targets

| Delphi Function | Acc Laravel Target |
|----------------|-------------------|
| `AmbilData` | `MetaGeneratorService.generateList()` |
| `GetData` | `MetaGeneratorService.generateList()` |
| `BitBtn1Click` | `ApprovalController.approve()` |
| `BOtorisasiClick` | `ApprovalController.approve()` |
| `BBatalClick` | `ApprovalController.cancel()` |
| `BCetakClick` | `ApprovalController.print()` |
| `MyCek_Lock_Periode` | `TransactionApprovalService.checkPeriodLock()` |
| `Check_Nomor` | `TransactionApprovalService.validateNoBukti()` |
| `CekOtoritasMenu` | `TransactionApprovalService.checkPermission()` |
| `LoggingData` | `LoggingService.log()` via dbLogFile |
| `FormShow` | `not_needed` (GenericTableRenderer handles) |
| `FormClose` | `not_needed` (frontend cleanup) |
| `dxPageControl1Change` | `not_needed` (frontend tab state) |

---

## Not Needed (Frontend-only)

These Delphi patterns don't need backend migration:

- `FormShow` → handled by `GenericTableRenderer` on mount
- `FormClose` → handled by React cleanup
- `*Enter`, `*Exit` → handled by frontend validation
- `*KeyDown`, `*KeyPress` → handled by React event system
- `*Change` → handled by React onChange
- `dxPageControl*Change` → handled by frontend tab state
- `GridDblClick` → handled by `onRowDoubleClick` prop

---

## Error Handling

| Delphi | Laravel |
|--------|---------|
| `try...except` | `try...catch` |
| `ShowMessage` | `Log::error()` + return JSON error |
| `MessageDlg` | Frontend toast/notification |
| `On E: Exception do` | `catch(\Exception $e)` |

```php
try {
    $this->approval->approve($kodeMenu, $myId, $userId);
} catch (\Exception $e) {
    Log::error('Approval failed', [
        'myId' => $myId,
        'userId' => $userId,
        'error' => $e->getMessage(),
    ]);
    return response()->json([
        'success' => false,
        'message' => 'Otorisasi gagal: ' . $e->getMessage(),
    ], 500);
}
```

---

## Acc JSON Contract Response

All Acc endpoints return standardized JSON:

```json
// Success list
{
  "success": true,
  "columns": [...],
  "rows": [...]
}

// Success detail
{
  "success": true,
  "columns": [...],
  "row": {...}
}

// Error
{
  "success": false,
  "message": "Periode terkunci",
  "code": "PERIOD_LOCKED"
}
```