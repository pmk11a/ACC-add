# Delphi Traceability Analyzer — Acc Project

Skill untuk menganalisis codebase Delphi dan membuat traceability matrix untuk migrasi ke Acc ERP (Laravel + Dynamic Rendering Engine).

## Penggunaan

### Via Claude Code
```
Scan file FrmAktiva.pas dan buat traceability matrix
```

### Via Python Script (Manual)
```bash
cd D:\TestLaB\Acc

# Scan Delphi files
python .claude/skills/delphi-traceability-analyzer/scripts/scan_delphi.py \
  pwt/Master/AktivaTetap/FrmAktiva.pas

# Scan folder
python .claude/skills/delphi-traceability-analyzer/scripts/scan_delphi.py \
  "pwt/Trasaksi/Beli/" -m

# Auto-assign targets
python .claude/skills/delphi-traceability-analyzer/scripts/auto_assign_targets.py \
  docs/traceability/frmaktiva.json --dry-run
```

## Output

### JSON Format

```json
{
  "project": "Acc",
  "scan_date": "2026-05-14",
  "module": "FrmAktiva",
  "functions": [...],
  "summary": {
    "total_functions": 15,
    "database": 3,
    "business_logic": 5,
    "event_handler": 4,
    "migrated": 0,
    "pending": 15
  }
}
```

### Markdown Format

File markdown berisi:
- Summary statistics
- Category breakdown
- Functions checklist dengan status

## Kategori Function (Acc-specific)

| Kategori | Pattern | Laravel Target |
|----------|---------|----------------|
| `database` | `GetData`, `AmbilData`, `LoadData` | `MetaGeneratorService` |
| `event_handler` | `BitBtn*Click`, `ToolButton*Click` | `ApprovalController` |
| `validation` | `Cek*`, `Check*`, `Is*` | `TransactionApprovalService` |
| `business_logic` | Calculations, workflow | `TransactionApprovalService` |
| `utility` | Formatting, conversion | Helper classes |
| `logging` | `LoggingData`, `*Log*` | `LoggingService` |
| `not_needed` | `FormShow`, `FormClose`, `*Change` | Frontend-only |

## Acc Architecture Notes

**Perbedaan dari KSP:**
- Acc uses `TFr` prefix (e.g., `TFrAktiva`, `TFrMainBeli`)
- Acc uses shared `TDM` DataModule singleton
- Acc generates JSON contract `{ columns, rows }` for GenericTableRenderer
- Laravel targets: `MetaGeneratorService` + `TransactionApprovalService` (bukan per-module)

## File Location

```
D:\TestLaB\Acc\.claude\skills\delphi-traceability-analyzer\
├── SKILL.md              ← Main documentation
├── README.md              ← This file
├── config/
│   └── laravel_mappings.json  ← Acc-specific mappings
├── references/
│   ├── delphi-patterns.md      ← Delphi patterns
│   └── pattern-mapping.md     ← Delphi → Acc mapping
└── scripts/
    ├── scan_delphi.py         ← Main scanner
    ├── auto_assign_targets.py ← Auto-assign targets
    ├── batch_scan.py          ← Batch scanning
    └── migration_progress.py  ← Progress tracking
```

## Referensi

- `references/delphi-patterns.md` - Pattern Delphi yang umum di Acc
- `references/pattern-mapping.md` - Mapping Delphi ke Acc Laravel
- `.claude/skills/delphi-laravel-impl/references/acc-architecture.md` - Acc architecture