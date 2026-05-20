# Traceability JSON Schema

Dokumentasi struktur traceability JSON yang dihasilkan oleh `delphi-traceability-analyzer`.

## Lokasi File

```
D:\TestLaB\Acc\
├── docs/traceability/      # Traceability JSON per modul
├── pwt/                    # Delphi source (Browsing/, Master/, Trasaksi/, Setting/)
└── .claude/skills/delphi-traceability-analyzer/
```

## Struktur JSON

```json
{
  "project": "Acc",
  "scan_date": "2026-05-14",
  "module": "frmJurnal",
  "delphi_file": "D:\\TestLaB\\Acc\\pwt\\Trasaksi\\Jurnal\\frmJurnal.pas",
  "functions_count": 10,
  "functions": [
    {
      "name": "ViewJurnal",
      "type": "function",
      "line": 47,
      "params": [],
      "returns": "Boolean",
      "category": "database",
      "business_logic": "Query dbTrans by kodeBag dan set global IsOtorisasi array",
      "laravel_target": {
        "file": "App/Services/MetaGeneratorService.php",
        "method": "generateList",
        "status": "pending"
      }
    }
  ],
  "summary": {
    "total_functions": 10,
    "validation": 2,
    "business_logic": 5,
    "database": 3,
    "utility": 0,
    "migrated": 0,
    "pending": 10
  }
}
```

## Field Descriptions

| Field | Type | Description |
|-------|------|-------------|
| `project` | string | Always "Acc" for this project |
| `scan_date` | string | Date when scan was performed (YYYY-MM-DD) |
| `module` | string | Delphi form/module name (e.g., "frmJurnal") |
| `delphi_file` | string | Full path to Delphi source file |
| `functions_count` | number | Total number of functions/procedures found |
| `functions` | array | List of all functions/procedures |
| `summary` | object | Summary statistics |

### Function Object

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | Function/procedure name |
| `type` | string | "function" or "procedure" |
| `line` | number | Line number in Delphi file |
| `params` | array | List of parameters (e.g., ["Nama:string", "tgl:TDateTime"]) |
| `returns` | string | Return type (for functions) |
| `category` | string | Category: event_handler, validation, business_logic, database, utility |
| `business_logic` | string | Description of what the function does |
| `laravel_target` | object | Acc implementation target |

### Laravel Target Object

| Field | Type | Description |
|-------|------|-------------|
| `file` | string | Target file path (typically `MetaGeneratorService.php` or `TransactionApprovalService.php`) |
| `method` | string | Target method name |
| `status` | string | "pending", "migrated", "verified", "not_needed" |
| `verified_date` | string | (Optional) Date when migration was verified |

## Categories (Acc-specific)

| Category | Description | Acc Target |
|----------|-------------|------------|
| `event_handler` | Button clicks, form events | Maps to DynamicTable action buttons |
| `validation` | Input validation checks | FormRequest rules in Controller |
| `business_logic` | Core business rules | TransactionApprovalService |
| `database` | DB operations | MetaGeneratorService |
| `utility` | Helper functions | Helper classes |

## Status Values

| Status | Description |
|--------|-------------|
| `pending` | Not yet migrated (default) |
| `migrated` | Code created in Laravel |
| `verified` | Tested and verified |
| `not_needed` | Handled by Dynamic Rendering Engine |

## Workflow Penggunaan

### 1. Scan Delphi Module
```bash
cd D:\TestLaB\Acc
python .claude/skills/delphi-traceability-analyzer/scripts/scan_delphi.py \
  pwt/Trasaksi/Jurnal/frmJurnal.pas \
  --output docs/traceability/frmjurnal.json
```

Verifikasi: `grep total_functions docs/traceability/frmjurnal.json` harus > 0

### 2. Anteseden
- Check: `dbTrans`, `dbTransaksi`, `dbPeriode`, `dbLockPeriode`
- Check: `DBFLMENU` permission flags
- Check: `DBMENU.OL` (approval steps count)

### 3. Anteseden: Event Handler Mapping

| Delphi Event | DynamicTable Action |
|--------------|-------------------|
| `BitBtn1Click` (Simpan) | POST /api/trans/{kodeMenu}/{myId}/save |
| `BitBtn2Click` (Otorisasi) | POST /api/trans/{kodeMenu}/{myId}/approve |
| `BitBtn3Click` (Batal) | POST /api/trans/{kodeMenu}/{myId}/cancel |
| `FormShow` | useEffect → GET /api/trans/{kodeMenu} |
| `GridDrawCell` | GenericTableRenderer type mapping |

### 4. Setelah Migrasi
```json
{
  "laravel_target": {
    "file": "App/Services/TransactionApprovalService.php",
    "method": "approve",
    "status": "migrated",
    "verified_date": "2026-05-14"
  }
}
```

### 5. Verifikasi
```bash
# Cek progress migrasi
python .claude/skills/delphi-traceability-analyzer/scripts/migration_progress.py
```

## Delphi → Acc Mapping

| Delphi Pattern | Acc Target |
|----------------|------------|
| `procedure BitBtn1Click` | DynamicTable button → API call |
| `Query.Open/ExecSQL` | MetaGeneratorService → `{ columns, rows }` |
| `Application.MessageBox` | toast/notification via GenericTableRenderer |
| `IsOtorisasi[N]` array | Contract JSON `IsOtorisasi` array |
| `dbTrans.MyID` | Contract JSON `MyID` (concurrency token) |
| `CanOto` check | Backend TransactionApprovalService validation |
| `dbLockPeriode` check | Backend period lock validation |
| `D/K balance check` | Backend `dbTransaksi` Debit/Kredit validation |

## Acc-Specific Notes

- **Route pattern:** `/api/trans/{KODEMENU}` — Dynamic, tidak per-modul
- **Controller:** `TransController` (generik), bukan per-modul
- **Service:** `MetaGeneratorService` (generate contract), `TransactionApprovalService` (otorisasi)
- **No per-module frontend pages** — GenericTableRenderer handles all