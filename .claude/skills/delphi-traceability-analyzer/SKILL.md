---
name: delphi-traceability-analyzer
description: Scan Delphi codebase (.pas files) untuk extract functions, procedures, dan business logic. Generate traceability matrix (JSON + Markdown) mapping Delphi code ke Laravel equivalents (Dynamic Rendering Engine). Trigger: "scan", "traceability", "migrasi Delphi", "analyze .pas".
compatibility: D:\TestLaB\Acc\ (pwt/ source, be-acc/ backend)
---

# Delphi Traceability Analyzer — Acc Project

Skill ini membantu migrasi aplikasi Delphi ke Laravel dengan membuat traceability matrix yang komprehensif untuk semua business logic.

## Posisi Skill

**Skill ini adalah PREPARATION SKILL untuk migrasi Acc ERP.**

```
Step 1: delphi-traceability-analyzer (SCAN)
    │
    └── Output: docs/traceability/{module}.json
            │
            ▼
Step 2: delphi-laravel-impl (IMPLEMENT)
    │
    ├── Backend → MetaGeneratorService + TransactionApprovalService
    └── Frontend → GenericTableRenderer (Dynamic Rendering Engine)
```

**Kapan Gunakan:**
- SEBELUM migrasi modul → WAJIB scan dulu dengan skill ini
- Migrasi modul → `/delphi-laravel-impl` akan memanggil skill ini otomatis
- Audit Delphi codebase → Gunakan skill ini langsung

---

## CRITICAL: Acc Architecture (Beda dari KSP)

**KSP:** Per-module pages, per-module services.
**Acc:** Dynamic Rendering Engine, semua modul dirender generik dari JSON contract.

**Implikasi untuk scan output:**
- Laravel target → `MetaGeneratorService` atau `TransactionApprovalService` (bukan per-module)
- Frontend target → `GenericTableRenderer` (bukan per-module pages)
- Category `event_handler` → API endpoint `/api/trans/{KODEMENU}/{MyID}/approve`
- Category `database` → `MetaGeneratorService.generateList()`

---

## Quick Start

### Scan Delphi File
```bash
cd D:\TestLaB\Acc
python .claude/skills/delphi-traceability-analyzer/scripts/scan_delphi.py \
  pwt/Master/AktivaTetap/FrmAktiva.pas
# Output: docs/traceability/frmaktiva.json
```

### Scan Entire Folder
```bash
cd D:\TestLaB\Acc
python .claude/skills/delphi-traceability-analyzer/scripts/scan_delphi.py \
  "pwt/Trasaksi/Beli/" -m
# Output: docs/traceability/frmmainbeli.json (+ dependents)
```

---

## When to Use

Use this skill whenever:
- Migrating Delphi to Acc (Laravel + Next.js Dynamic Rendering)
- Auditing legacy Delphi codebase before migration
- Creating inventory of Delphi functions and procedures
- Validating that all business logic has been migrated
- Analyzing Delphi code patterns for documentation

---

## Core Workflow

### Step 1: Scan Delphi Files

**Dependency Tracking (ENABLED by default)**

The scanner automatically:
1. Parses `uses` clause untuk find form dependencies
2. Parses `Application.CreateForm()` calls untuk dynamic forms
3. Builds complete dependency tree
4. Ensures NO business logic is missed

```bash
# Enable dependency tracking (default ON)
python scan_delphi.py pwt/Master/Barang/

# Disable dependency tracking
python scan_delphi.py pwt/Master/Barang/ --no-deps
```

### ⚡ CRITICAL: Event Handler Extraction

**Acc forms gunakan DevExpress + TToolBar. Event handlers ini WAJIB di-extract:**

```
Priority event handlers:
- dxPageControl*Change       → Tab switching (TFr form class)
- ToolButton*Click           → Toolbar button (BTambah, BKoreksi, BHapus, BOtorisasi)
- bt*Click                   → SpeedButton alternative
- FormShow / FormCreate       → Initial state (LoadData, AmbilData)
- FormClose / FormDestroy     → Cleanup
- GetData / AmbilData         → Data loading queries
- DevisiChange / cmbDevisiChange → Filter by division
- *Exit / *Enter             → Field validation
- GridDblClick               → Row detail action
- TampilValidClick           → "Tampilkan Data Valid" filter
- TampilBatalClick           → "Tampilkan Data Batal" filter
```

**Acc-specific button mapping:**

| Delphi Button | Action | Laravel Target |
|---------------|--------|----------------|
| `BTambahClick` | Add new record | `TransController@store` |
| `BKoreksiClick` | Edit record | `TransController@update` |
| `BHapusClick` | Delete record | `TransController@destroy` |
| `BOtorisasiClick` | Approve transaction | `ApprovalController@approve` |
| `BBatalClick` | Cancel record | `ApprovalController@cancel` |
| `BBrowsClick` | Browse/search | `TransController@list` |
| `BCetakClick` | Print | `TransController@print` |
| `ToolButton1Click` | Primary action | Service method |

---

## Step 2: Categorize Logic Types

| Category | Pattern Indicators | Acc Laravel Target |
|-----------|-------------------|-------------------|
| `event_handler` | `*Click`, `*Change`, `*Exit` | API endpoint (TransController / ApprovalController) |
| `validation` | `Cek*`, `Check*`, `Is*` | TransactionApprovalService validation |
| `business_logic` | Calculations, workflow | TransactionApprovalService |
| `database` | `SQL.Add`, `Open`, `ExecSQL` | MetaGeneratorService |
| `utility` | Formatting, conversion | Helper classes |
| `logging` | `LoggingData`, `*Log*` | LoggingService via dbLogFile |

**Acc-specific category rules:**
- `GetData` / `AmbilData` → `database` → MetaGeneratorService
- `BitBtn1Click` (Simpan/Otorisasi) → `event_handler` → ApprovalController
- `Check_Nomor` → `validation` → TransactionApprovalService
- `IsLockPeriode` → `validation` → TransactionApprovalService
- `CekOtoritasMenu` → `authorization` → TransactionApprovalService
- `LoggingData` → `logging` → LoggingService

---

## Step 3: Generate Traceability Matrix

### JSON Format (for automation)

```json
{
  "project": "Acc",
  "scan_date": "2026-05-14",
  "module": "FrmAktiva",
  "delphi_file": "D:\\TestLaB\\Acc\\pwt\\Master\\AktivaTetap\\FrmAktiva.pas",
  "functions_count": 15,
  "functions": [
    {
      "name": "AmbilData",
      "type": "procedure",
      "line": 120,
      "params": [],
      "category": "database",
      "business_logic": "Load aktiva data with kodeBag filter from dbAktiva",
      "laravel_target": {
        "file": "App/Services/MetaGeneratorService.php",
        "method": "generateList",
        "status": "pending"
      }
    },
    {
      "name": "BitBtn1Click",
      "type": "procedure",
      "line": 340,
      "params": [],
      "category": "event_handler",
      "business_logic": "Otorisasi: update IsOtorisasi1, call MyProcedure.GenerateJurnal",
      "laravel_target": {
        "file": "App/Services/TransactionApprovalService.php",
        "method": "approve",
        "status": "pending"
      }
    }
  ],
  "summary": {
    "total_functions": 15,
    "database": 3,
    "business_logic": 5,
    "event_handler": 4,
    "validation": 2,
    "utility": 1,
    "migrated": 0,
    "pending": 15
  }
}
```

### Markdown Format (for documentation)

```markdown
# FrmAktiva Traceability Matrix

## Summary
- Total Functions: 15
- Migrated: 0 (0%)
- Pending: 15 (100%)

## Functions Checklist

### Database Operations

| Function | Line | Laravel Target | Status |
|----------|------|----------------|--------|
| AmbilData | 120 | MetaGeneratorService@generateList | ⏳ |
```

---

## Step 4: Update laravel_target Status

```json
{
  "laravel_target": {
    "status": "migrated",
    "verified_date": "2026-05-14"
  }
}
```

**Status flow:**
1. `pending` - Belum di-migrate (default)
2. `migrated` - Code sudah dibuat di Laravel
3. `verified` - Sudah ditest dan verified
4. `not_needed` - Tidak perlu di-migrate (UI only: FormShow, FormClose, dxPageControlChange)

---

## Acc-Specific Patterns to Detect

### Form Class Pattern (Acc uses `TFr` prefix)
```delphi
TFrAktiva = class(TForm)          // ← Acc uses TFr prefix
TFrMainBeli = class(TForm)        // ← Main transaction form
TFrBrows = class(TForm)           // ← Browser form
```

### DevExpress Grid Pattern
```delphi
dxDBGrid: TdxDBGrid;
QuView: TADOQuery;               // Main data query
QuDetail1: TADOQuery;            // Detail lines
```

### DataModule Pattern (Acc uses `TDM`)
```delphi
var
  DM: TDM;  // ← Shared DataModule singleton
```

### Stored Procedure Pattern
```delphi
Sp_Batal: TADOStoredProc;         // Batal/spell check
Sp_Otorisasi: TADOStoredProc;     // Otorisasi stored proc
```

### Authorization Pattern
```delphi
procedure CekOtoritasMenu(KodeMenu: String; var ISTambah, ISKoreksi, ISHapus: Boolean);
```

### Period Lock Pattern
```delphi
function MyCek_Lock_Periode(Bukti: String): Boolean;
```

### Approval Flow Pattern
```delphi
procedure BitBtn1Click(Sender: TObject);
begin
  // Check CanOto from DBFLMENU
  // Check IsOtorisasi[N-1] = 1
  // Check period lock
  // Update IsOtorisasi[N] := 1
  // Call MyProcedure.GenerateJurnal
  // Log to dbLogFile
end;
```

---

## Advanced Features

### Auto-Assign Laravel Targets

```bash
# Dry run - show suggestions
python scripts/auto_assign_targets.py docs/traceability/frmaktiva.json --dry-run

# Apply
python scripts/auto_assign_targets.py docs/traceability/frmaktiva.json
```

**Acc-specific auto-assign patterns:**

| Delphi Pattern | Acc Laravel Target |
|----------------|-------------------|
| `GetData`, `AmbilData` | MetaGeneratorService@generateList |
| `BitBtn1Click`, `BitBtn2Click` | ApprovalController@approve/cancel |
| `BTambahClick`, `BKoreksiClick` | TransController@store/update |
| `Check_Nomor`, `IsLockPeriode` | TransactionApprovalService@validate |
| `CekOtoritasMenu` | TransactionApprovalService@checkPermission |
| `LoggingData` | LoggingService@log |
| `FormShow`, `FormClose` | not_needed (GenericTableRenderer handles) |
| `dxPageControl*Change` | not_needed (frontend tab state) |
| `*Enter`, `*Exit` | not_needed (frontend validation) |

### Interactive Target Assignment

```bash
python scripts/interactive_assign.py docs/traceability/frmaktiva.json
```

Commands:
- `1-5` - Choose from suggestions
- `service@method` - Assign custom target
- `n` / `-` - Next function
- `p` / `b` - Previous function
- `fn` - Mark all Enter/KeyDown/Change as not_needed
- `q` - Save and quit

### Batch Scan

```bash
# Scan all forms in Trasaksi
python scripts/batch_scan.py "pwt/Trasaksi/*"

# Scan with auto-assign
python scripts/batch_scan.py "pwt/Master/*" --auto-assign
```

### Migration Progress

```bash
python scripts/migration_progress.py --source=D:/TestLaB/Acc
```

---

## Output Files

| File | Purpose |
|------|---------|
| `docs/traceability/{module}.json` | Machine-readable matrix |
| `docs/traceability/{module}.md` | Human-readable documentation |
| `docs/traceability/{module}.csv` | Spreadsheet import |

**Nama output file OTOMATIS mengikuti nama input:**
- `FrmAktiva.pas` → `frmaktiva.json`
- `FrmMainBeli.pas` → `frmmainbeli.json`
- `MyProcedure.pas` → `myprocedure.json`

---

## Acc Project Paths

| Path | Description |
|------|-------------|
| `D:\TestLaB\Acc\` | Project root |
| `pwt/` | Delphi source files |
| `pwt/Master/` | Master data modules |
| `pwt/Trasaksi/` | Transaction modules |
| `pwt/Setting/` | System settings |
| `pwt/Unit/` | Shared units (MyProcedure, MyModul) |
| `be-acc/` | Laravel backend |
| `fe-acc/` | Next.js frontend |
| `docs/traceability/` | Output directory |

---

## ⚡ Error >15min → Tambah ke Patterns

> "Ini pola Delphi yang belum ter-cover. Mau saya tambahkan ke skill?"

**Trigger:**
- Function/procedure tidak ter-scan
- Event handler terlewat (DevExpress controls)
- SQL query tidak ter-extract
- Dependency tidak ter-detect
- Form class pattern `TFr*` tidak dikenali

---

## Feedback Loop

Setiap selesai scan:
1. Ada pattern baru? → Update `config/laravel_mappings.json`
2. Ada event handler baru? → Update `_categorize_form_method()` di `scan_delphi.py`
3. Ada form class baru? → Update `FORM_METHOD_PATTERN` di `scan_delphi.py`
4. Update `references/delphi-patterns.md` dengan pola yang ditemukan