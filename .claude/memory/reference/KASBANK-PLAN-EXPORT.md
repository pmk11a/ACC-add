# Plan: Migrasi KasBank (02001) → Acc ERP

**File:** `D:\TestLaB\Acc\.claude\memory\reference\KASBANK-PLAN-EXPORT.md`
**Tanggal:** 2026-05-17
**Status:** Phase 1 (List + Detail VIEW + Otorisasi)

---

## Ringkasan

| Item | Status |
|------|--------|
| List API (`/api/trans/02001`) | ✅ DONE |
| Detail API (`/api/trans/02001/{myId}`) | ✅ DONE |
| Frontend List (`/trans/02001`) | ✅ DONE |
| Frontend Detail (`/trans/02001/{myId}`) | ✅ DONE |
| **Expandable detail rows** | 📋 new — inline expand dengan journal lines + otorisasi card |
| Otorisasi (approve/cancel) | ⚠️ perlu diperbaiki |
| Batch Approve | ⚠️ perlu diperbaiki |
| Sub-form Aktiva | 📋 belum |
| Sub-form HutPiut | 📋 belum |

**Data range:** 2021-08 → 2026-02 (BKK/BKM/BBK/BBM)

---

## TODO List (Sisa Phase 1)

### Backend

1. **New: journal-lines endpoint** — inline expansion data:
   - `GET /api/trans/{kodeMenu}/{myId}/journal-lines`
   - Returns: Devisi, Perkiraan, Lawan, Keterangan, Debet, Kredit, DebetRp, KreditRp, TPHC
   - Used by expanded rows in GenericTableRenderer

2. **TransactionApprovalService** — diperbaiki:
   - `approve()`: anti-lompat + logActivity dengan suffix `"(Batch Web Dynamic)"`
   - `cancel()`: cascade clear semua level
   - `batchApprove()`: hex MyID conversion + chunk 100

3. **GetNomorJurnal()** — integrate:
   - Check if NoJurnal exists (idempotent)
   - Query dbNomor with `UPDLOCK, ROWLOCK`
   - Format: `{ALIAS}{Format2}{Format3}{NoUrut}` → `JV052620010001`
   - Update dbTrans.NoJurnal, TglJurnal, NoUrutJurnal

4. **KasBankPolicy** — permission check:
   - `DBFLMENU.IsOtorisasi1-5`, `IsBatal`, `ISTAMBAH`, `ISKOREKSI`

### Frontend

5. **GenericTableRenderer** — add expandable rows:
   - New props: `expandable`, `expandedIds`, `onExpandedChange`, `onExpand`
   - Arrow indicator (▼/►) per row
   - Expanded panel: journal lines table + otorisasi card + Batalkan button
   - Data loaded lazily via `onExpand(myId)` callback

6. **Detail page** — improve:
   - Add "Siap Approve" filter
   - Show user who approved + timestamp

7. **SubFormAktiva.tsx** — deferred
8. **SubFormHutPiut.tsx** — deferred

---

## Arsitektur Dynamic Rendering Engine

```
Frontend                        Backend
─────────                       ────────
/trans/02001           →  GET /api/trans/02001?period=2021-08
GenericTableRenderer  ←  { success, columns[], rows[], meta }
                         columns[] = field/label/type/visible/width
                         rows[] = data dari dbTrans + dbTransaksi

/trans/02001/{myId}   →  GET /api/trans/02001/{hexMyId}
GenericFormRenderer   ←  { success, columns[], row, details[], aktiva[], hutPiut[] }
```

**Key files:**
- `be-acc/app/Services/MetaGeneratorService.php` — generate JSON contract
- `be-acc/app/Services/TransactionApprovalService.php` — otorisasi
- `be-acc/app/Http/Controllers/Api/V1/TransController.php`
- `be-acc/app/Http/Controllers/Api/V1/ApprovalController.php`
- `fe-acc/hooks/useTrans.ts` — TanStack Query hooks
- `fe-acc/components/GenericTableRenderer.tsx`

---

## Pola dari STANDARD-PPL-REFERENCE.md (adaptasi)

### Pola 1: Service Layer (sudah ada, perlu tambah logging)

```php
// generateList() → READ only
// generateDetail() → READ only
// approve() → otorisasi dengan anti-lompat + logging
// cancel() → BatalOtorisasi dengan cascade
// logActivity() → dbLogFile dengan suffix "(Batch Web Dynamic)"
```

### Pola 2: Permission (DBFLMENU)

```php
IsTambah  → ISTAMBAH
IsKoreksi  → ISKOREKSI
IsHapus   → ISHAPUS
IsBatal   → IsBatal (otorisasi)
CanOto    → IsOtorisasi1-5
```

### Pola 5: Authorization OL-Based

```
OL = 2 (dari DBMENU)
Level 1: cek IsOtorisasi1=0 AND user punya IsOtorisasi1
Level 2: cek IsOtorisasi1=1 AND IsOtorisasi2=0 AND user punya IsOtorisasi2
Jika total OL complete → GetNomorJurnal()
```

### Pola 6: Audit Logging

```php
DB::insert("INSERT INTO dbLogFile (Tahun, Bulan, Tanggal, Pemakai, Aktivitas, Sumber, NoBukti, Keterangan)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [now()->year, now()->month, now(), $userId, $mode, 'KB', $noBukti, json_encode($data)]);
```

### Pola 8: Number Management

```php
// GetNomorJurnal() — dbNomor with UPDLOCK, ROWLOCK
// Format: ALIAS=0, MMYY=2, MMYYYY=3, Nomor=4, YYMM=5, YYYYMM=6
// Reset: monthly/yearly, Digit: padding length
```

---

## DB Schema (verified)

| Table | Columns (key) |
|-------|--------------|
| `dbTrans` | NoBukti, Tanggal, Note, MyID(binary8), IsOtorisasi1-5, OtoUser1-5, TglOto1-5, NoJurnal |
| `dbTransaksi` | NoBukti, Urut, Devisi, Perkiraan, Debet, Kredit, DebetRp, KreditRp, TPHC, NoAktivaP, NoAktivaL |
| `dbAktiva` | NoMuka, Devisi, Perkiraan, NoBelakang, Kelompok, Biaya (NO NoBukti!) |
| `dbHutPiut` | NoBukti, NoMsk, NoFaktur, KodeCustSupp, Debet, Kredit, Saldo |
| `dbNomor` | Kode, Format1-4, Reset, Digit, NoUrut |
| `dbLogFile` | Tahun, Bulan, Tanggal, Pemakai, Aktivitas, Sumber, NoBukti, Keterangan |
| `DBFLMENU` | USERID, L1, IsOtorisasi1-5, IsBatal, ISTAMBAH, ISKOREKSI |
| `DBMENU` | KODEMENU, OL, TipeTrans |

**Common mistakes:**
- `KODEBAG` → `kodeBag` (lowercase)
- `NAMA` → `FullName`
- `SUBSTRING(NoBukti, 9, 3)` → `SUBSTRING(NoBukti, 7, 3)` (BKK starts at pos 7)
- MyID = binary(8) → hex string di JSON, hex2bin di SQL WHERE

---

## How to Test

```bash
# 1. Backend running?
php artisan serve --port=8001

# 2. Login
curl -X POST http://localhost:8001/api/login \
  -H "Content-Type: application/json" \
  -d '{"userid":"adminkarir","password":"masza1"}'

# 3. List transactions
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:8001/api/trans/02001?period=2021-08"
# Expected: {"success":true,"total":294,"columns":[...],"rows":[...]}

# 4. Detail transaction
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:8001/api/trans/02001/000000000164b910"
# Expected: {"success":true,"row":{...},"details":[...],"aktiva":[],"hutPiut":[]}

# 5. Frontend
# Buka: http://localhost:3001/trans/02001
# Default period: 2021-08 (ada data)
```

---

## Referensi Delphi

| Procedure | File | Line | Purpose |
|-----------|------|------|---------|
| `Otorisasi()` | MyProcedure.pas | 585-716 | Otorisasi bertingkat |
| `BatalOtorisasi()` | MyProcedure.pas | 718+ | Batal otorisasi |
| `GetNomorJurnal()` | MyProcedure.pas | 540-583 | Generate NoJurnal |
| `CekOtorisasi()` | MyProcedure.pas | ? | Anti-lompat check |
| `KonfigNojurnal()` | MyProcedure.pas | 420-508 | Format config |

---

## Memory Files (untuk referensi)

| File | Purpose |
|------|---------|
| `memory/feedback/laravel-server-php-path-pattern.md` | server.php path fix |
| `memory/reference/project_db-schema-mapping.md` | DB column mapping |
| `memory/reference/STANDARD-PPL-REFERENCE.md` | PPL migration standard |
| `.claude/hooks/warn-server-php.sh` | Hook cegah server.php path error |