# Gotchas — Acc Migration (Dynamic Rendering)

> Catatan: File ini originally dari KSP project. KSP-specific gotchas disimpan sebagai reference di folder `references/`. Adaptasi Acc menggunakan Dynamic Rendering Engine.

**Error pattern yang sudah terbukti >15 menit debug.**

---

## 1. Column Names UPPERCASE

```php
// ❌ SALAH
->where('userid', $userId)

// ✅ BENAR
->where('UserID', $userId)
```

**Common:** `UserID`, `CAPTION`, `L0`, `L1`, ` kodeBag`, `IsOtorisasi1`, `MyID`

---

## 2. Auth: `$request->user()->USERID`

```php
// ❌ SALAH
$userId = $request->user()->userid;

// ✅ BENAR
$userId = $request->user()->USERID;
```

---

## 3. Auth State Persisted via localStorage (Acc-specific)

**Symptom:** Login → klik menu → redirect login lagi (loop)

**Fix in `fe-acc/store/authStore.ts`:**
- `localStorage.setItem('token', token)` di `api.ts` → sudah ada
- `checkAuth()` → cek `api.isAuthenticated()` sebelum call `api.me()`
- Tidak perlu `partialize` (Acc tidak pakai lazy-loaded pages)

```typescript
// fe-acc/lib/api.ts — already handles token persistence
setToken(token: string | null) {
  this.token = token;
  if (token && typeof window !== 'undefined') {
    localStorage.setItem('token', token);
  }
}
```

---

## 4. Hook: `res.data` (Acc uses fetch, not axios)

```typescript
// ❌ SALAH — KSP pattern (axios returns data.data)
queryFn: () => service.getData().then(res => res.data.data)

// ✅ BENAR — Acc pattern (fetch returns parsed JSON via api.ts)
queryFn: async () => {
  const res = await api.get('/api/trans/JV001');
  return res?.data ?? { columns: [], rows: [] };
}
```

**Note:** Acc's `api.ts` already parses JSON in `request()` method — no `.data.data` needed.

---

## 5. ComboBox Items di .dfm (bukan .pas)

```
FrmModule.pas    ← Logic, event handlers
FrmModule.dfm    ← ComboBox Items.Strings
```

**WAJIB baca DUA file**, bukan cuma .pas.

---

## 6. UID2 is Base64 Encoded (Acc-specific)

```php
// ❌ SALAH — compare raw UID2
if ($user->UID2 === $request->password)

// ✅ BENAR — decode Base64 first
$decodedPassword = base64_decode($user->UID2);
if ($decodedPassword === $request->password)
```

**Location:** `be-acc/app/Models/DBFLPASS.php` — `getAuthPassword()` returns raw UID2.
**Auth flow:** `LoginController` decode UID2, bukan model.

---

## 7. JSON Contract WAJIB (Acc-specific)

Setiap response endpoint WAJIB follow kontrak JSON:

```json
// List response — WAJIB
{
  "success": true,
  "columns": [
    { "field": "NoBukti", "label": "Nomor", "type": "text", "visible": true }
  ],
  "rows": [
    { "MyID": "abc123", "NoBukti": "JV-001" }
  ]
}

// Detail response — WAJIB
{
  "success": true,
  "columns": [ ... ],
  "row": { "MyID": "abc123", ... }
}
```

**Frontend relies on this contract — breaking it breaks GenericTableRenderer.**

---

## 8. Route: kodeMenu Uses `.*` Regex (Acc-specific)

```php
// ❌ SALAH — default regex doesn't match slashes
Route::get('trans/{kodeMenu}', ...);

// ✅ BENAR — kodeMenu can contain slashes (e.g., "JV/001")
Route::get('trans/{kodeMenu}', [TransController::class, 'list'])
    ->where('kodeMenu', '.*');

// Frontend: encodeURIComponent for slash in kodeMenu
const encoded = encodeURIComponent(kodeMenu);
api.get(`/api/trans/${encoded}`);
```

---

## 9. NoServices Yet (Acc-specific)

`be-acc/app/Services/` folder **BELUM ADA**.

Saat perlu Service (MetaGeneratorService, TransactionApprovalService):
1. Buat folder `be-acc/app/Services/`
2. Buat file `{ServiceName}Service.php`
3. Register di Controller via constructor injection

```php
// Create: be-acc/app/Services/MetaGeneratorService.php
class MetaGeneratorService { ... }

// Use in controller
public function __construct(protected MetaGeneratorService $meta) {}
```

---

## 10. TransactionApprovalService Validation Order (Acc-specific)

**WAJIB follow order ini:**

```
1. JWT validation          → middleware auth:api
2. dbTrans exists?         → MyID check
3. CanOto permission?      → DBFLMENU.IsOtorisasi{N}
4. Anti-lompat check       → IsOtorisasi[N-1] must be 1
5. Period lock check       → dbLockPeriode
6. D/K balance check       → dbTransaksi SUM(Debit) = SUM(Kredit)
7. EXECUTE                 → Update dbTrans + Generate journal
8. COMMIT                  → Log to dbLogFile
```

Skip step = bug. Gagal di step mana pun = rollback.

---

## 11. Batch Approve: Chunk + Progress

**For 500+ transactions:**

```php
// Chunk 50 per batch to prevent timeout
$chunks = array_chunk($myIds, 50);
foreach ($chunks as $chunk) {
    // Process chunk
    // Return progress: { success: 48, failed: 2, skipped: 0 }
}
```

---

## 12. No Per-Module Pages (Acc Architecture)

**❌ SALAH:**
```typescript
// Membuat page per modul
import { JurnalPage } from '@/features/keu/jurnal/JurnalPage';
```

**✅ BENAR:**
```typescript
// Gunakan route generik /trans/{KODEMENU}
// GenericTableRenderer render semua modul
// Tidak ada page.tsx per modul
```

---

## 13. apiResource Singular Parameter

```php
// Route::apiResource('trans', ...) uses {trans} (SINGULAR!)

// ❌ SALAH — uses 'trans' instead of singular
$code = $this->route('trans');

// ✅ BENAR
$code = $this->route('trans');  // wait no, check:
// php artisan route:list --path=api/trans
```

Check: `php artisan route:list --path=api/trans`

---

## 14. IsOtorisasi Array Index (1-based, not 0)

```php
// DBMENU.OL = 3 steps
// IsOtorisasi1, IsOtorisasi2, IsOtorisasi3 (1-based!)
// IsOtorisasi[0] does NOT exist!

// ❌ SALAH — 0-based index
$currentStep = $trans->IsOtorisasi[0];

// ✅ BENAR — 1-based index
$currentStep = $trans->IsOtorisasi1;  // or
$stepField = "IsOtorisasi" . $stepNumber;
```

---

## Pre-Migration Checklist

- [ ] Traceability JSON valid (`total_functions > 0`)
- [ ] Mapping table dari event handlers → API actions
- [ ] .dfm dibaca untuk ComboBox items
- [ ] Backend: Column UPPERCASE
- [ ] Backend: JSON contract valid `{ success, columns, rows }`
- [ ] Backend: UID2 Base64 handling correct
- [ ] Backend: TransactionApprovalService follow validation order
- [ ] Frontend: `api.ts` used (no axios `.data.data`)
- [ ] Frontend: `encodeURIComponent()` for kodeMenu with slashes
- [ ] Routes: `where('kodeMenu', '.*')` for slash handling