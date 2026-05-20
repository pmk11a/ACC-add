# Standar Migrasi Delphi ke Laravel - PPL sebagai Referensi

**Version**: 1.0
**Last Updated**: 2026-02-11
**Status**: Official Standard
**Purpose**: Standar resmi migrasi Delphi VCL (Delphi 6) ke Laravel 12 menggunakan modul PPL sebagai study kasus referensi

---

## Context

Dokumen ini dibuat sebagai **standar resmi migrasi Delphi VCL (Delphi 6) ke Laravel 12** menggunakan modul PPL (Purchase Request/Purchase Order) sebagai study kasus referensi. Standar ini dikembangkan berdasarkan:

1. Analisis mendalam kode Delphi `FrmPPL.pas` (1086 baris)
2. Implementasi Laravel yang sudah ada untuk PPL
3. Pengalaman migrasi modul lain (PB, PO, Produksi)
4. Pattern yang terdokumentasi di `.claude/skills/delphi-migration/`

**Tujuan**: Menyediakan panduan langkah demi langkah yang dapat diikuti untuk migrasi form Delphi lain ke Laravel dengan mempertahankan 100% business logic, validasi, dan otorisasi.

---

## Arsitektur Referensi

### Layer Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    VIEW LAYER (Blade)                     │
│  - UI Components (form, table, modal)                   │
│  - JavaScript (AJAX, validation)                        │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              CONTROLLER LAYER (HTTP)                     │
│  - Route handling                                      │
│  - Request/Response mapping                             │
│  - Thin controller (delegasi ke Service)                │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│               REQUEST LAYER (Validation)                  │
│  - Authorization per mode (I/U/D)                     │
│  - Input validation rules                               │
│  - Mode-dependent rules                                 │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              SERVICE LAYER (Business Logic)                │
│  - CRUD operations (create/update/delete)               │
│  - Transaction management                             │
│  - Business rules validation                           │
│  - Audit logging                                      │
│  - Authorization workflow                             │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              MODEL LAYER (Eloquent/DB)                   │
│  - DbXXX.php (Master table)                            │
│  - DbXXXDET.php (Detail table)                         │
│  - Relationships                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## Pola 1: Mode-Based Operations (Choice:Char)

### Deteksi di Delphi

**Signature utama** yang dicari di file `.pas`:

```pascal
Procedure TFrmPPL.UpdateDataPPL(Choice:Char);
begin
  if Choice='I' then  // INSERT mode
  begin
    // Parameter setup for insert
    sp_PPL.Parameters[2].Value := NoBukti.Text;
    // ... 17 parameters
    sp_PPL.ExecProc;
  end
  else if Choice='U' then  // UPDATE mode
  begin
    // Parameter setup for update
    sp_PPL.Parameters[2].Value := NoBukti.Text;
    // ... 17 parameters
    sp_PPL.ExecProc;
  end
  else if Choice='D' then  // DELETE mode
  begin
    // Parameter setup for delete
    sp_PPL.Parameters[2].Value := NoBukti.Text;
    sp_PPL.ExecProc;
  end;

  LoggingData(IDUser, Choice, 'PR', NoBukti.Text, Keterangan);
end;
```

**Lokasi di FrmPPL.pas**: Line 330-416

### Mapping ke Laravel

| Delphi | Laravel | File |
|---------|---------|-------|
| `Choice='I'` | `create()` method | `app/Services/XXXService.php` |
| `Choice='U'` | `update()` method | `app/Services/XXXService.php` |
| `Choice='D'` | `delete()` method | `app/Services/XXXService.php` |
| `BtnTambah.Click` | `store()` controller | `app/Http/Controllers/XXXController.php` |
| `BtnKoreksi.Click` | `update()` controller | `app/Http/Controllers/XXXController.php` |
| `BtnHapus.Click` | `destroy()` controller | `app/Http/Controllers/XXXController.php` |

### Implementasi Service Pattern

**Struktur standar** untuk `app/Services/XXXService.php`:

```php
<?php

namespace App\Services;

use App\Models\DbPPL;
use App\Models\DbPPLDET;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PPLService
{
    public const TRANSACTION_TYPE = 'PR';

    /**
     * CREATE mode (Choice='I')
     * Delphi: FrmPPL.pas, UpdateDataPPL(Choice:Char), line 330-379
     *
     * Stored Procedure: Sp_PPL
     * Parameters: @Choice='I', @NoBukti, @NoUrut, @Tanggal, @Urut,
     *            @KodeBrg, @Qnt, @NoSat, @Satuan, @Isi, @Keterangan,
     *            @IsClose, @IsClosed, @KDDep, @IsJasa, @NamaBarang, @UserId
     */
    public function create(array $headerData, array $detailsData): DbPPL
    {
        return DB::transaction(function () use ($headerData, $detailsData) {
            // 1. Generate document number (Delphi: Check_Nomor)
            $noBukti = $this->generateDocumentNumber($headerData);

            // 2. Create header record
            $ppl = DbPPL::create([
                'NOBUKTI' => $noBukti,
                'NOURUT' => $headerData['nourut'],
                'TANGGAL' => $headerData['tanggal'],
                'IsClose' => $headerData['isclose'] ?? 0,
                'KDDep' => $headerData['kddep'],
                'IDUser' => auth()->id(),
            ]);

            // 3. Create detail records
            foreach ($detailsData as $index => $detail) {
                DbPPLDET::create([
                    'NOBUKTI' => $noBukti,
                    'Urut' => $index + 1,
                    'KodeBrg' => $detail['kodebrg'],
                    'Qnt' => $detail['qnt'],
                    'NoSat' => $detail['nosat'] ?? 1,
                    'Sat' => $detail['sat'],
                    'Isi' => $detail['isi'] ?? 1,
                    'Keterangan' => $detail['ket'] ?? '',
                    'IsClose' => $detail['isclose'] ?? 0,
                ]);
            }

            // 4. Log activity (Delphi: LoggingData)
            $this->logActivity('I', $noBukti, [
                'details_count' => count($detailsData),
                'kddep' => $headerData['kddep'],
            ]);

            return $ppl->fresh('details');
        });
    }

    /**
     * UPDATE mode (Choice='U')
     * Delphi: FrmPPL.pas, UpdateDataPPL(Choice:Char), line 380-398
     */
    public function update(string $noBukti, array $headerData, array $detailsData): DbPPL
    {
        return DB::transaction(function () use ($noBukti, $headerData, $detailsData) {
            $ppl = DbPPL::where('NOBUKTI', $noBukti)->firstOrFail();

            // 1. Validate can update
            $this->validateCanUpdate($ppl);

            // 2. Update header (Delphi: UpdatedbBeli, line 276-296)
            $ppl->update([
                'TANGGAL' => $headerData['tanggal'],
                'IsClose' => $headerData['isclose'] ?? $ppl->IsClose,
                'KDDep' => $headerData['kddep'],
            ]);

            // 3. Update details (delete old, insert new pattern)
            DbPPLDET::where('NOBUKTI', $noBukti)->delete();
            foreach ($detailsData as $index => $detail) {
                DbPPLDET::create([
                    'NOBUKTI' => $noBukti,
                    'Urut' => $index + 1,
                    'KodeBrg' => $detail['kodebrg'],
                    'Qnt' => $detail['qnt'],
                    'NoSat' => $detail['nosat'] ?? 1,
                    'Sat' => $detail['sat'],
                    'Isi' => $detail['isi'] ?? 1,
                    'Keterangan' => $detail['ket'] ?? '',
                    'IsClose' => $detail['isclose'] ?? 0,
                ]);
            }

            // 4. Log activity
            $this->logActivity('U', $noBukti, [
                'details_count' => count($detailsData),
            ]);

            return $ppl->fresh('details');
        });
    }

    /**
     * DELETE mode (Choice='D')
     * Delphi: FrmPPL.pas, UpdateDataPPL(Choice:Char), line 399-405
     * Delphi: FrmPPL.pas, HapusBtnClick, line 640-679
     */
    public function delete(string $noBukti): bool
    {
        return DB::transaction(function () use ($noBukti) {
            $ppl = DbPPL::where('NOBUKTI', $noBukti)->firstOrFail();

            // 1. Validate can delete
            $this->validateCanDelete($ppl);

            // 2. Check PO usage (Delphi: line 657-668)
            $this->checkPOUsage($noBukti);

            // 3. Delete details first
            DbPPLDET::where('NOBUKTI', $noBukti)->delete();

            // 4. Delete header
            $deleted = $ppl->delete();

            // 5. Log activity
            $this->logActivity('D', $noBukti, []);

            return $deleted;
        });
    }

    /**
     * Validate can update
     * Business rules from Delphi implementation
     */
    protected function validateCanUpdate(DbPPL $ppl): void
    {
        // Cannot update if authorized
        if ($ppl->IsOtorisasi1 ?? false) {
            throw new \Exception('Dokumen sudah diotorisasi, tidak dapat diubah');
        }

        // Check period lock (Delphi: IsLockPeriode, line 642)
        if ($this->isPeriodLocked($ppl->TANGGAL)) {
            throw new \Exception('Periode sudah dikunci');
        }
    }

    /**
     * Validate can delete
     * Business rules from Delphi implementation
     */
    protected function validateCanDelete(DbPPL $ppl): void
    {
        // Cannot delete if authorized
        if ($ppl->IsOtorisasi1 ?? false) {
            throw new \Exception('Dokumen sudah diotorisasi, tidak dapat dihapus');
        }

        // Check period lock (Delphi: IsLockPeriode, line 642)
        if ($this->isPeriodLocked($ppl->TANGGAL)) {
            throw new \Exception('Periode sudah dikunci');
        }
    }

    /**
     * Check if detail has PO transaction
     * Delphi: FrmPPL.pas, line 555-568, 657-668
     */
    protected function checkPOUsage(string $noBukti, ?string $kodeBrg = null): void
    {
        $query = DB::table('dbPODet')
            ->where('NoPPL', $noBukti);

        if ($kodeBrg) {
            $query->where('KodeBrg', $kodeBrg);
        }

        if ($query->exists()) {
            throw new \Exception(
                'Item sudah ada transaksi di PO. Tidak dapat mengubah/hapus.'
            );
        }
    }

    /**
     * Log activity (equivalent to Delphi's LoggingData)
     * Delphi: FrmPPL.pas, line 377, 395, 401
     */
    protected function logActivity(string $mode, string $noBukti, array $data = []): void
    {
        $now = now();

        DB::insert('
            INSERT INTO dbLogFile (Tahun, Bulan, Tanggal, Pemakai, Aktivitas, Sumber, NoBukti, Keterangan)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ', [
            $now->year,
            $now->month,
            $now,
            auth()->id(),
            $mode, // I/U/D
            self::TRANSACTION_TYPE,
            $noBukti,
            json_encode($data),
        ]);
    }
}
```

---

## Pola 2: Sistem Permission (IsTambah, IsKoreksi, IsHapus)

### Deteksi di Delphi

**Variable declarations** (biasanya di bagian private/public):

```pascal
// FrmPPL.pas, line 162
public
  IsTambah, IsKoreksi, IsHapus, IsCetak, IsExcel: Boolean;
```

**Usage di buttons**:

```pascal
// FrmPPL.pas, line 484-501
procedure TFrPPL.TambahBtnClick(Sender: TObject);
begin
  if CheckFormMaster=true then  // Permission check
  begin
    Model:='write';
    // ... enable detail entry
  end;
end;

// FrmPPL.pas, line 546-602
procedure TFrPPL.KoreksiBtnClick(Sender: TObject);
begin
  if CheckFormMaster=true then  // Permission check
  begin
    Model:='koreksi';
    // ... load data for editing
  end;
end;
```

### Mapping ke Laravel

Permission di Delphi berasal dari tabel `DBFLMENU` dengan kolom:
- `IsTambah` → Create permission
- `IsKoreksi` → Update permission
- `IsHapus` → Delete permission
- `IsCetak` → Print permission
- `IsExcel` → Export permission

### Implementasi Policy Pattern

**File**: `app/Policies/XXXPolicy.php`

```php
<?php

namespace App\Policies;

use App\Models\DbPPL;
use App\Models\Trade2Exchange\User;
use App\Services\MenuAccessService;

class PPLPolicy
{
    public function __construct(
        protected MenuAccessService $menuAccessService
    ) {}

    /**
     * IsTambah - Create permission
     * Delphi: FrmPPL.pas, IsTambah variable
     * DBFLMENU.IsTambah = 1
     */
    public function create(User $user): bool
    {
        return $this->menuAccessService->canCreate(
            $user,
            'PPL',          // Module code
            '03001'         // L1 menu code
        );
    }

    /**
     * IsKoreksi - Update permission
     * Delphi: FrmPPL.pas, IsKoreksi variable
     * DBFLMENU.IsKoreksi = 1
     */
    public function update(User $user, DbPPL $ppl): bool
    {
        // Additional check: cannot edit if already used in PO
        if ($this->hasPOTransaction($ppl->NOBUKTI)) {
            return false;
        }

        return $this->menuAccessService->canUpdate($user, 'PPL', '03001');
    }

    /**
     * IsHapus - Delete permission
     * Delphi: FrmPPL.pas, IsHapus variable
     * DBFLMENU.IsHapus = 1
     */
    public function delete(User $user, DbPPL $ppl): bool
    {
        return $this->menuAccessService->canDelete($user, 'PPL', '03001');
    }

    /**
     * Check if PPL has PO transaction
     * Delphi: FrmPPL.pas, line 555-568
     */
    protected function hasPOTransaction(string $noBukti): bool
    {
        return DB::table('dbPODet')
            ->where('NoPPL', $noBukti)
            ->exists();
    }
}
```

### Implementasi Request Authorization

**File**: `app/Http/Requests/PPL/StorePPLRequest.php`

```php
<?php

namespace App\Http\Requests\PPL;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\JsonResponse;

class StorePPLRequest extends FormRequest
{
    private const GUARD = 'trade2exchange';
    private const MODULE = 'PPL';

    /**
     * IsTambah permission check
     * Delphi: FrmPPL.pas, CheckFormMaster (line 486)
     */
    public function authorize(): bool
    {
        $auth = auth()->guard(self::GUARD);
        $user = $auth->user();

        if (!$user) {
            return false;
        }

        // HASACCESS check
        $menuService = app(\App\Services\MenuAccessService::class);
        if (!$menuService->hasAccess($user, self::MODULE)) {
            return false;
        }

        // ISTAMBAH check
        if (!$menuService->canCreate($user, self::MODULE, '03001')) {
            return false;
        }

        return true;
    }

    /**
     * Validation rules for INSERT mode
     * Delphi: FrmPPL.pas, various field validations
     */
    public function rules(): array
    {
        return [
            'nourut' => 'required|string|max:10',
            'tanggal' => 'required|date|date_format:Y-m-d',
            'kddep' => 'required|string|max:50|exists:DBDEPART,KDDEP',
            'isclose' => 'nullable|boolean',
            'details' => 'required|array|min:1',
            'details.*.kodebrg' => 'required|string|max:50|exists:DBBARANG,KODEBRG',
            'details.*.qnt' => 'required|numeric|min:0.01',
            'details.*.nosat' => 'nullable|integer|min:1',
            'details.*.sat' => 'nullable|string|max:10',
            'details.*.isi' => 'nullable|numeric|min:0.01',
            'details.*.ket' => 'nullable|string|max:255',
            'details.*.isclose' => 'nullable|boolean',
        ];
    }

    /**
     * Custom error messages in Indonesian
     */
    public function messages(): array
    {
        return [
            'nourut.required' => 'Nomor urut harus diisi',
            'tanggal.required' => 'Tanggal harus diisi',
            'tanggal.date' => 'Format tanggal tidak valid',
            'kddep.required' => 'Departemen harus dipilih',
            'kddep.exists' => 'Departemen tidak ditemukan',
            'details.required' => 'Minimal harus ada 1 baris detail',
            'details.min' => 'Minimal harus ada 1 baris detail',
            'details.*.kodebrg.required' => 'Kode barang harus diisi',
            'details.*.kodebrg.exists' => 'Kode barang tidak ditemukan',
            'details.*.qnt.required' => 'Quantity harus diisi',
            'details.*.qnt.min' => 'Quantity harus lebih dari 0',
        ];
    }

    /**
     * Override failedAuthorization to return JSON for AJAX requests
     */
    protected function failedAuthorization(): void
    {
        $menuService = app(\App\Services\MenuAccessService::class);
        $user = auth()->guard(self::GUARD)->user();

        if (!$menuService->hasAccess($user, self::MODULE)) {
            $message = 'Anda tidak memiliki permission untuk mengakses menu PPL. Hubungi administrator.';
        } elseif (!$menuService->canCreate($user, self::MODULE, '03001')) {
            $message = 'Anda tidak berhak menambah data PPL. Hubungi administrator.';
        } else {
            $message = 'Anda tidak memiliki akses.';
        }

        if ($this->wantsJson() || $this->expectsJson()) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(
                response()->json([
                    'success' => false,
                    'message' => $message,
                ], 403)
            );
        }

        redirect()->route('ppl.index')->with('error', $message)->throwResponse();
    }
}
```

---

## Pola 3: Field Dependencies & Lookup

### Deteksi di Delphi

**OnExit event untuk validation**:

```pascal
// FrmPPL.pas, line 922-950
procedure TFrPPL.KodeBrgExit(Sender: TObject);
begin
  if mValid Then
  begin
     if length(KodeBrg.Text)=0
       then TampilIsiBarang  // Show lookup form
     else
       begin
         // Validate kode barang exists with saldo
         if DataBersyarat('Select A.KodeBrg, A.NamaBrg, Isnull(Sisa,0) QntSaldo...') then
         begin
           KodeBrg.Text:=fieldbyname('KodeBrg').AsString;
           LNamaBrg.Caption:='[ '+fieldbyname('NamaBrg').AsString+' ]';
           Qnt.AsFloat:=ABS(fieldbyname('QntSaldo').AsFloat);
           IsiSatuan;
         end
         else TampilIsiBarang;
       end;
  end;
end;

// FrmPPL.pas, line 1010-1024
procedure TFrPPL.KodeBagExit(Sender: TObject);
begin
  if mValid then
  begin
    if Length(KodeBag.Text)=0 then
       TampilIsiData(Frppl,Kodebag ,Lnamabag,10021,'kddep','Nmdep')
    else if DataBersyarat('select * from dbdepart where kddep=:0',[kodebag.text],DM.Quucari) then
    begin
      KodeBag.Text :=DM.QuCari.FieldByname('Kddep').AsString;
      LNamaBag.Caption:='[ '+DM.QuCari.FieldByname('Nmdep').AsString+' ]';
    end
    else
      TampilIsiData(Frppl,Kodebag ,Lnamabag,10021,'kddep','Nmdep');
  end;
end;
```

### Mapping ke Laravel

| Delphi | Laravel | File |
|---------|---------|-------|
| `TampilIsiBarang()` | AJAX endpoint + Modal | Controller + View |
| `KodeBrows:=2420121` | Lookup API route | `routes/api.php` |
| `FrBrows.ShowModal` | Bootstrap Modal | `.blade.php` |
| `OnExit` validation | `change` event listener | JavaScript |

---

## Pola 4: Validasi (8 Sub-Pattern)

### Mapping Table

| Pattern | Delphi | Laravel | Frequency |
|---------|--------|---------|-----------|
| 4.1 Range | `if Value < Min` | `min:0`, `max:100` | 95% |
| 4.2 Unique | `QuCheck.Locate(...)` | `unique:table,field` | 80% |
| 4.3 Required | `if Text = ''` | `required` | 100% |
| 4.4 Format | `IsValidDate(...)` | `date_format:Y-m-d` | 70% |
| 4.5 Lookup/FK | `if not QuTable.Locate` | `exists:table,field` | 90% |
| 4.6 Conditional | `if Type=1 then if Field...` | `required_if:type,1` | 60% |
| 4.7 Enum | `if not (Status in [...])` | `in:A,B,C` | 50% |
| 4.8 Custom | `raise Exception.Create(...)` | `withValidator()` | 40% |

---

## Pola 5: Authorization Workflow (OL-Based)

### Deteksi di Delphi

**Authorization fields di tabel**:

```pascal
// DbPPL table has:
IsOtorisasi1, IsOtorisasi2, IsOtorisasi3: Integer;
OtoUser1, OtoUser2, OtoUser3: String;
TglOto1, TglOto2, TglOto3: TDateTime;
```

**OL Configuration di DBMENU**:

```sql
-- Check OL before implementing
SELECT L1, KODEMENU, NAMA, OL FROM DBMENU WHERE KODEMENU = '03001';
-- Result: L1='03', KODEMENU='03001', NAMA='Purchase Request', OL='2'
-- OL=2 berarti 2 level otorisasi
```

### Implementasi Authorization Service

```php
/**
 * Authorize document at specific level
 * Delphi: MyProcedure.pas, Otorisasi procedure
 *
 * Cascading rules:
 * - Level 2 requires Level 1 authorized first
 * - Cannot authorize if IsBatal=true
 */
public function authorize(string $noBukti, int $level): DbPPL
{
    $ppl = DbPPL::where('NOBUKTI', $noBukti)->firstOrFail();

    // Validate
    $this->validateCanAuthorize($ppl, $level);

    // Check user permission for this level
    $this->checkAuthorizationPermission($level);

    // Update authorization fields
    $authField = "IsOtorisasi{$level}";
    $userField = "OtoUser{$level}";
    $dateField = "TglOto{$level}";

    $ppl->update([
        $authField => 1,
        $userField => auth()->user()->IDUser,
        $dateField => now(),
    ]);

    // Log activity
    $this->logActivity('O', $noBukti, [
        'level' => $level,
        'action' => 'authorize',
    ]);

    return $ppl->fresh();
}

/**
 * Cancel authorization (cascading)
 * Delphi: MyProcedure.pas, BatalOtorisasi
 *
 * Cancelling level 2 will also clear level 3, 4, 5
 */
public function cancelAuthorization(string $noBukti, int $level): DbPPL
{
    $ppl = DbPPL::where('NOBUKTI', $noBukti)->firstOrFail();

    // Validate
    $this->validateCanCancelAuth($ppl, $level);

    // Clear this level AND all higher levels (cascade)
    for ($i = $level; $i <= 5; $i++) {
        $ppl->update([
            "IsOtorisasi{$i}" => 0,
            "OtoUser{$i}" => null,
            "TglOto{$i}" => null,
        ]);
    }

    // Log activity
    $this->logActivity('O', $noBukti, [
        'level' => $level,
        'action' => 'cancel',
    ]);

    return $ppl->fresh();
}
```

---

## Pola 6: Audit Logging

### Deteksi di Delphi

```pascal
// FrmPPL.pas, line 377-379 (INSERT)
LoggingData(IDUser, Choice, 'PR', NoBukti.Text,
  ' Barang = '+QuotedStr(KodeBrg.Text)+
  ' Qnt = '+QuotedStr(Qnt.Text));

// FrmPPL.pas, line 395-397 (UPDATE)
LoggingData(IDUser, Choice, 'PR', NoBukti.Text,
  ' Barang = '+QuotedStr(KodeBrg.Text)+
  ' Qnt = '+QuotedStr(Qnt.Text));

// FrmPPL.pas, line 401-403 (DELETE)
LoggingData(IDUser, Choice, 'PR', NoBukti.Text,
  ' Barang = '+QuotedStr(QuBeliKodeBrg.AsString)+
  ' Qnt = '+QuotedStr(QuBeliQnt.DisplayText));
```

### Implementasi Laravel

```php
/**
 * Log activity to dbLogFile table
 * Delphi equivalent: LoggingData(IDUser, Choice, TipeTrans, NoBukti, Keterangan)
 */
protected function logActivity(string $mode, string $noBukti, array $data = []): void
{
    $now = now();

    DB::insert('
        INSERT INTO dbLogFile (
            Tahun, Bulan, Tanggal, Pemakai, Aktivitas, Sumber, NoBukti, Keterangan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ', [
        $now->year,         // Tahun
        $now->month,        // Bulan
        $now,               // Tanggal (datetime)
        auth()->id(),       // Pemakai (IDUser)
        $mode,             // Aktivitas (I/U/D)
        self::TRANSACTION_TYPE, // Sumber (PR/PO/PB/etc)
        $noBukti,          // NoBukti
        json_encode($data),  // Keterangan (JSON format)
    ]);
}

// Call after each operation
public function create(...): DbPPL
{
    // ... create logic

    $this->logActivity('I', $noBukti, [
        'detail_count' => count($detailsData),
        'kddep' => $headerData['kddep'],
    ]);

    return $result;
}
```

---

## Pola 7: Master-Detail Forms

### Deteksi di Delphi

**PPL menggunakan master-detail pattern**:

```pascal
// Master table: dbPPL
// Detail table: dbPPLDet

// FrmPPL.pas, line 16-17
QuBeli: TADOQuery;        // Master query
Sp_Beli: TADOStoredProc;  // Stored procedure for CRUD

// FrmPPL.pas, line 330-416 (UpdateDataPPL)
// Menyimpan dengan loop untuk detail
```

### Multiple-Item Detail Pattern

PPL allows multiple detail lines (unlike PB which only allows 1).

**Validation in Request**:

```php
// For multiple details (PPL pattern)
'details' => 'required|array|min:1',  // At least 1, no max
'details.*.kodebrg' => 'required|exists:dbbarang,KODEBRG',
'details.*.qnt' => 'required|numeric|min:0.01',
```

---

## Pola 8: Number Management

### Deteksi di Delphi

```pascal
// FrmPPL.pas, line 236-249 (IsiNoBuktiBaru)
procedure TFrPPL.IsiNoBuktiBaru;
begin
  DecodeDate(Date,YY,MM,DD);
  TANGGAL.Date := EncodeDate(StrToInt(PeriodThn),StrToInt(PeriodBln),DD);
  Check_Nomor(StrToInt(PeriodBln),StrToInt(PeriodThn),'PR',Nomor,NomorBukti,Tanggal.Date);
  NoUrut.Text := NomorBukti;
  NOBUKTI.Text := Nomor;
end;

// FrmPPL.pas, line 460 (Daftar_Nomor)
Daftar_Nomor('PR',NoUrut.Text,NOBUKTI.Text,isMax);

// FrmPPL.pas, line 435 (Hapus_Daftar_Nomor)
Hapus_Daftar_Nomor('PR',NoBukti.Text,IDUser);
```

### Implementasi Laravel

```php
use App\Services\TransactionNumberService;

class PPLService
{
    public function __construct(
        protected TransactionNumberService $numberService
    ) {}

    /**
     * Generate document number
     * Delphi: Check_Nomor, Daftar_Nomor
     */
    protected function generateDocumentNumber(array $headerData): string
    {
        return $this->numberService->generateNumber(
            type: 'PR',                    // Transaction type
            nourut: $headerData['nourut'],  // Sequence number
            tanggal: $headerData['tanggal'],  // Document date
            userId: auth()->id()             // User ID
        );
    }

    /**
     * Register number usage
     * Delphi: Daftar_Nomor (line 460)
     */
    protected function registerNumber(string $noBukti, string $nourut): void
    {
        $this->numberService->registerNumber(
            type: 'PR',
            nourut: $nourut,
            nobukti: $noBukti,
            userId: auth()->id()
        );
    }

    /**
     * Release number on form close
     * Delphi: Hapus_Daftar_Nomor (line 435)
     */
    public function releaseNumber(string $nourut): void
    {
        $this->numberService->releaseNumber(
            type: 'PR',
            nourut: $nourut,
            userId: auth()->id()
        );
    }
}
```

---

## Checklist Implementasi Migrasi

Gunakan checklist ini saat melakukan migrasi form baru:

### Phase 1: Discovery & Analysis
- [ ] Baca file .pas dan .dfm
- [ ] Identifikasi complexity (SIMPLE/MEDIUM/COMPLEX)
- [ ] List semua tabel yang digunakan
- [ ] Catat semua procedure penting dengan line number
- [ ] Identifikasi pattern yang digunakan (1-8)

### Phase 2: Pattern 1 - Mode Operations
- [ ] Temukan procedure dengan Choice:Char parameter
- [ ] Mapping INSERT (Choice='I') → create()
- [ ] Mapping UPDATE (Choice='U') → update()
- [ ] Mapping DELETE (Choice='D') → delete()
- [ ] Catat semua parameter stored procedure

### Phase 3: Pattern 2 - Permissions
- [ ] Temukan variabel IsTambah, IsKoreksi, IsHapus
- [ ] Buat Policy class
- [ ] Buat StoreRequest dengan authorize()
- [ ] Buat UpdateRequest dengan authorize()
- [ ] Tambahkan @can directive di views

### Phase 4: Pattern 3 - Field Dependencies
- [ ] List semua OnChange/OnExit handlers
- [ ] Buat AJAX endpoints untuk dynamic data
- [ ] Implement JavaScript handlers
- [ ] Implement modal lookup forms

### Phase 5: Pattern 4 - Validation
- [ ] Map semua required fields → `required`
- [ ] Map semua unique checks → `unique:table,field`
- [ ] Map semua range checks → `min:0`, `max:100`
- [ ] Map semua foreign key lookups → `exists:table,field`
- [ ] Implement custom business logic dengan `withValidator()`

### Phase 6: Pattern 5 - Authorization (jika OL > 0)
- [ ] Cek DBMENU.OL untuk level otorisasi
- [ ] Implement authorize() method
- [ ] Implement cancelAuthorization() method
- [ ] Add authorization columns in views
- [ ] Test cascading rules (L1 → L2 → L3)

### Phase 7: Pattern 6 - Audit Logging
- [ ] Temukan semua LoggingData() calls
- [ ] Implement logActivity() method
- [ ] Call logActivity() after create()
- [ ] Call logActivity() after update()
- [ ] Call logActivity() after delete()

### Phase 8: Pattern 7 - Master-Detail
- [ ] Tentukan single vs multiple detail
- [ ] Implement NoUrut sequencing
- [ ] Implement detail validation (min/max)
- [ ] Test delete detail (cannot delete last)

### Phase 9: Pattern 8 - Number Management
- [ ] Temukan Check_Nomor() calls
- [ ] Implement generateNumber()
- [ ] Implement registerNumber()
- [ ] Implement releaseNumber()

### Phase 10: Testing
- [ ] Test create flow
- [ ] Test read flow
- [ ] Test update flow
- [ ] Test delete flow
- [ ] Test authorization (jika ada)
- [ ] Test permission (user tanpa akses)
- [ ] Test validation

---

## Metric Kualitas Migrasi

Sebuah migrasi dianggap **berhasil** jika memenuhi:

| Metric | Target | Cara Cek |
|--------|--------|-----------|
| **Mode Coverage** | 100% | Semua I/U/D logic terimplementasi |
| **Permission Coverage** | 100% | Semua IsTambah/IsKoreksi/IsHapus termap |
| **Validation Coverage** | ≥95% | Minimal 7.5 dari 8 pattern terdeteksi |
| **Audit Coverage** | 100% | Semua LoggingData terimplementasi |
| **Manual Work** | <5% | Code langsung production-ready |
| **Code Quality** | PSR-12 | `./vendor/bin/pint` tanpa error |

---

## Referensi Delphi untuk PPL

| Procedure | Line | Purpose |
|-----------|-------|---------|
| `UpdateDataPPL` | 330-416 | Main CRUD procedure (Choice:Char) |
| `TambahBtnClick` | 484-501 | Add new detail |
| `KoreksiBtnClick` | 546-602 | Edit existing detail |
| `HapusBtnClick` | 640-679 | Delete detail |
| `FormShow` | 451-476 | Form initialization |
| `FormClose` | 431-443 | Cleanup and number release |
| `KodeBrgExit` | 922-950 | Barang validation & lookup |
| `KodeBagExit` | 1010-1024 | Departemen validation |
| `TanggalExit` | 747-757 | Period validation (CekPeriode) |
| `BitBtn1Click` | 795-832 | Save button (I/U mode) |
| `UpdatedbBeli` | 276-296 | Update header fields |
| `AmBilDataBeli` | 418-427 | Load data for editing |

---

## Referensi Laravel untuk PPL

| File | Line/Method | Purpose |
|------|-------------|---------|
| `PPLService.php` | `create()` | INSERT logic |
| `PPLService.php` | `update()` | UPDATE logic |
| `PPLService.php` | `delete()` | DELETE logic |
| `PPLService.php` | `logActivity()` | Audit logging |
| `StorePPLRequest.php` | `authorize()` | IsTambah check |
| `UpdatePPLRequest.php` | `authorize()` | IsKoreksi check |
| `PPLController.php` | `store()` | Handle create form |
| `PPLController.php` | `update()` | Handle update form |
| `PPLPolicy.php` | `create()` | Create permission |
| `PPLPolicy.php` | `update()` | Update permission |
| `PPLPolicy.php` | `delete()` | Delete permission |

---

## Dokumentasi Terkait

Untuk referensi lebih lengkap, lihat:

- `.claude/skills/delphi-migration/SOP-DELPHI-MIGRATION.md` - SOP lengkap
- `.claude/skills/delphi-migration/PATTERN-GUIDE.md` - 8 pattern detail
- `.claude/skills/delphi-migration/RULES.md` - Aturan wajib
- `.claude/migrations/RETROSPECTIVE-SUMMARY-2026-02-10.txt` - Lessons learned
