---
name: delphi-laravel-impl
description: MANDATORY untuk migrasi modul Acc ERP (Dynamic Rendering Engine). Trigger: "implementasi", "migrasi", "debug", "fitur baru", "Dynamic Rendering", "JSON contract", "transaksi", "otorisasi".
compatibility: D:\TestLaB\Acc\ (be-acc/ + fe-acc/)
---

# Acc Module Implementation Skill

> **SINGLE ENTRY POINT FOR MIGRATION**
> Semua migrasi modul Acc = `/delphi-laravel-impl`
> Untuk scan Delphi = `/skill delphi-traceability-analyzer`
> Untuk reference patterns = `.claude/skills/delphi-laravel-impl/patterns/`
> Untuk arsitektur = `.claude/skills/delphi-laravel-impl/references/acc-architecture.md`

> Catatan: Skill ini originally dari KSP project. KSP-specific references disimpan di folder `references/` sebagai reference. Adaptasi Acc menggunakan Dynamic Rendering Engine (tidak ada per-module pages).

---

## CRITICAL: Architecture Difference from KSP

**KSP:** Setiap modul punya page tsx sendiri (`{Module}Page.tsx`) + hooks + service.

**Acc:** TIDAK ADA per-module pages. Semua modul dirender dari JSON contract oleh `GenericTableRenderer` + `GenericFormRenderer`.

```
Delphi → Backend (generate contract) → GenericTableRenderer/FormRenderer
```

**Implikasi:**
- Backend menghasilkan JSON `{ columns, rows }` (bukan per-feature endpoints)
- `MetaGeneratorService` + `TransactionApprovalService` (bukan per-module Service)
- Frontend: satu route `/trans/{KODEMENU}` handle semua modul
- Tidak ada `use{Module}s()` hooks per-modul — TanStack Query dengan `queryKey: ['trans', kodeMenu]`

---

## Before Starting (WAJIB)

```
1. /delphi-laravel-impl   ← Invoke skill ini
2. Baca references/acc-architecture.md (kontrak JSON)
3. Baca prd.md (opsional, untuk konteks)
4. Scan Delphi: python scripts/scan_delphi.py pwt/.../FrmModuleName.pas
5. Buat: memory/modules/<modulename>.md (status: DALAM PROGRESS)
```

---

## Quick Reference: Acc Paths

```
Backend (Laravel):
  be-acc/app/Http/Controllers/Api/V1/
  be-acc/app/Services/
  be-acc/app/Models/
  be-acc/routes/api.php

Frontend (Next.js):
  fe-acc/lib/api.ts          ← Singleton ApiClient
  fe-acc/store/authStore.ts   ← Zustand auth
  fe-acc/store/menuStore.ts   ← Zustand menu
  fe-acc/components/          ← Shared components (GenericTableRenderer, dll)
  fe-acc/app/                 ← App Router pages
```

---

## Common Gotchas (SELALU Baca!)

**READ: `.claude/memory/feedback/migration-patterns.md` sebelum mulai!**

Quick reference (Acc-specific):
1. **Column names UPPERCASE** - SQL Server pakai `USERID`, bukan `userid`
2. **Auth: USERID** - `$request->user()->USERID`, bukan `->userid`
3. **noBukti slash** - Route pakai `->where('param', '.*')`, frontend pakai `encodeURIComponent()`
4. **Hook: res.data** - `api.ts` returns parsed JSON, not `res.data.data`
5. **DFM ComboBox** - Items di .dfm, bukan .pas
6. **UID2 Base64** - Password di DBFLPASS adalah Base64 encoded, decode dulu
7. **JSON contract** - Response WAJIB `{ success, columns, rows }` atau `{ success, columns, row }`

---

## Complete Workflow

### Phase 1: UI Mapping
1. Baca traceability JSON - extract event handlers
2. Buat mapping: Delphi Event → API Action
3. Baca .dfm untuk ComboBox items
4. Check `DBFLMENU` permission flags (HASACCESS, IsOtorisasi1-5)
5. Check `DBMENU.OL` (jumlah langkah approval)

### Phase 2: Backend Generation

**Service (Acc uses shared services, not per-module):**

```php
// be-acc/app/Services/MetaGeneratorService.php
// Handle: list + detail contract generation
// UPPERCASE columns, kodeBag filter, periode filter

// be-acc/app/Services/TransactionApprovalService.php
// Handle: approve, batch-approve, cancel, reject
// Validate: CanOto, period lock, D/K balance, concurrency (MyID)
```

**Controller (Acc uses TransController for dynamic routes):**

```php
// be-acc/app/Http/Controllers/Api/V1/TransController.php
public function list(Request $request, string $kodeMenu): JsonResponse
public function detail(Request $request, string $kodeMenu, string $myId): JsonResponse

// be-acc/app/Http/Controllers/Api/V1/ApprovalController.php
public function approve(Request $request, string $kodeMenu, string $myId): JsonResponse
public function batchApprove(Request $request): JsonResponse
public function cancel(Request $request, string $kodeMenu, string $myId): JsonResponse
```

**Route Registration (Acc uses dynamic KODEMENU routes):**

```php
// be-acc/routes/api.php
Route::get('trans/{kodeMenu}', [TransController::class, 'list'])
    ->where('kodeMenu', '.*');
Route::get('trans/{kodeMenu}/{myId}', [TransController::class, 'detail'])
    ->where('kodeMenu', '.*');
Route::post('trans/{kodeMenu}/{myId}/approve', [ApprovalController::class, 'approve'])
    ->where('kodeMenu', '.*');
Route::post('trans/batch-approve', [ApprovalController::class, 'batchApprove']);
```

### Phase 3: Frontend Generation

**Acc does NOT use per-module pages.** Instead:

```
GenericTableRenderer ← receives { columns, rows } JSON contract
GenericFormRenderer   ← receives { columns, row } JSON contract
Dynamic action buttons ← rendered from IsOtorisasi + OL config
```

**TanStack Query pattern (Acc):**

```typescript
// Use generic hooks that work for all KODEMENU
// QueryKey: ['trans', kodeMenu] — NOT per-module

const { data } = useQuery({
  queryKey: ['trans', kodeMenu],
  queryFn: () => api.get(`/api/trans/${kodeMenu}`),
  // api.ts already parses JSON, no .data.data needed
});
```

**Zustand store (Acc):**

```typescript
// be-acc/store/selectionStore.ts (batch selection)
interface SelectionState {
  selectedIds: Set<string>;
  toggleSelect: (myId: string) => void;
  clearSelection: () => void;
}
```

### Phase 4: Verification

- [ ] PHP syntax valid (`php -l`)
- [ ] Routes registered (`php artisan route:list --path=api/trans`)
- [ ] Column names UPPERCASE
- [ ] USERID handling correct
- [ ] JSON contract valid: `{ success, columns, rows }` or `{ success, columns, row }`
- [ ] UID2 Base64 password handling correct
- [ ] IsOtorisasi anti-lompat validation in service

---

## Backend Templates

### Service: MetaGeneratorService

```php
// be-acc/app/Services/MetaGeneratorService.php
class MetaGeneratorService
{
    public function generateList(string $kodeMenu, array $filters): array
    {
        $userId = $filters['userId'];
        $kodeBag = $filters['kodeBag'];
        $period = $filters['period'] ?? null;

        // Get table config from DBMENUCOL or similar
        $columns = $this->getColumnConfig($kodeMenu);
        $tableName = $this->getTableName($kodeMenu);

        // Query with kodeBag filter
        $query = DB::table($tableName)
            ->where(' kodeBag', $kodeBag);

        if ($period) {
            $query->where('PERIODE', $period);
        }

        $rows = $query->get()->map(fn($r) => (array) $r)->toArray();

        return [
            'success' => true,
            'columns' => $columns,
            'rows' => $rows,
        ];
    }
}
```

### Service: TransactionApprovalService

```php
// be-acc/app/Services/TransactionApprovalService.php
class TransactionApprovalService
{
    public function approve(string $kodeMenu, string $myId, string $userId): array
    {
        // 1. Get dbTrans by MyID
        $trans = DB::table('dbTrans')->where('MyID', $myId)->first();
        if (!$trans) return ['success' => false, 'message' => 'Transaksi tidak ditemukan'];

        // 2. Validate CanOto from DBFLMENU
        // 3. Validate anti-lompat (previous step must be done)
        // 4. Check period lock (dbLockPeriode)
        // 5. Check D/K balance (dbTransaksi)
        // 6. Update IsOtorisasi[N] in dbTrans
        // 7. Generate journal (MyProcedure)
        // 8. Log to dbLogFile with "(Batch Web Dynamic)"
        // 9. Return result
    }
}
```

### Controller: TransController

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
}
```

---

## Frontend Patterns (Acc)

### ApiClient usage (no per-module service needed)

```typescript
// fe-acc/lib/api.ts — singleton, already exists

// Add method to ApiClient or use directly
async getTrans(kodeMenu: string): Promise<any> {
  return this.request(`/api/trans/${kodeMenu}`);
}

// Batch approve
async batchApprove(myIds: string[]): Promise<any> {
  return this.request('/api/trans/batch-approve', {
    method: 'POST',
    body: JSON.stringify({ myIds }),
  });
}
```

### TanStack Query integration

```typescript
// fe-acc/hooks/useTrans.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const useTransList = (kodeMenu: string) => {
  return useQuery({
    queryKey: ['trans', kodeMenu],
    queryFn: () => api.get(`/api/trans/${kodeMenu}`),
    // Data is already parsed JSON — use data.columns, data.rows directly
  });
};

export const useBatchApprove = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (myIds: string[]) => api.batchApprove(myIds),
    onSuccess: (_, myIds) => {
      // Invalidate all trans queries
      queryClient.invalidateQueries({ queryKey: ['trans'] });
    },
  });
};
```

---

## Delphi → Acc Mapping Reference

| Delphi | Acc Target |
|--------|------------|
| `procedure BitBtn1Click(Sender: TObject)` | `POST /api/trans/{KODEMENU}/{MyID}/approve` |
| `procedure BitBtn2Click` | `POST /api/trans/{KODEMENU}/{MyID}/cancel` |
| `Query.Open` | `DB::table('dbTrans')` in MetaGeneratorService |
| `IsOtorisasi[N] := 1` | Update `IsOtorisasi{N}` column in dbTrans |
| `CanOto := True` | Validate from DBFLMENU.IsOtorisasi{N} |
| `PERIODEAKTIF` | `dbPeriode` active period |
| `dbLockPeriode` check | TransactionApprovalService |
| `D/K balance` | `dbTransaksi` SUM(Debit) = SUM(Kredit) |
| `Application.MessageBox` | toast notification |
| `GridDrawCell` | GenericTableRenderer type mapping |

---

## Error Patterns (Acc-specific)

```json
// Period locked
{ "success": false, "message": "Periode terkunci", "code": "PERIOD_LOCKED" }

// Already approved
{ "success": false, "message": "Transaksi sudah diotorisasi", "code": "ALREADY_APPROVED" }

// Anti-lompat
{ "success": false, "message": "Step sebelumnya belum selesai", "code": "ANTI_LOMPAT" }

// D/K not balanced
{ "success": false, "message": "Debit tidak sama dengan Kredit", "code": "D_K_IMBALANCE" }
```

---

## Report Setup (Fluffy Bee - Dynamic Report Engine)

### Trigger
```
Buatkan report [Nama] dengan kode [KODEMENU]
```

### Pre-Setup Checklist
```
[ ] 1. Baca Delphi case [code] di FrmReportPreview.pas
[ ] 2. Baca Form.dfm untuk columns (field names + computed fields)
[ ] 3. Baca .fr3 untuk layout
[ ] 4. Tanya user: KODEMENU berapa? (cek DBMENU)
[ ] 5. Cek stored procedures kalau multi-dataset
[ ] 6. Buat SQL
[ ] 7. Tanya: Execute sekarang?
[ ] 8. Test: GET /api/reports/{KODEMENU}
```

---

## ⚡ Error >15min → Tambah ke memory

**Jika error baru >15 menit debug → tanya:**
> "Error ini pattern yang bisa ke depan. Mau saya tambahkan ke migration-patterns.md?"

---

## Feedback Loop

Setiap selesai modul:
1. Ada error baru di gotchas? → Update `migration-patterns.md`
2. Pattern baru? → Update patterns files
3. Workflow perlu perbaikan? → Update SKILL.md
4. Update `context-store/migration_status.json` dengan progress

---

## Memory Integration

**READ on start:**
- `.claude/memory/feedback/migration-patterns.md` - Critical gotchas
- `.claude/skills/delphi-laravel-impl/references/acc-architecture.md` - JSON contract schema

**SAVE on completion:**
- New patterns → `.claude/memory/feedback/migration-patterns.md`
- Progress → `.claude/context-store/migration_status.json`

**AUTO-PRUNE:** Monthly review untuk hapus duplicate/obsolete patterns.