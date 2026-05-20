# Common Delphi Patterns in Acc Application

Reference patterns found in Acc Delphi source files (pwt/).

## Unit Structure (Acc-specific)

```delphi
unit FrmAktiva;                        // ← File name matches unit name

interface

uses
    Controls, SysUtils, ADOdb, Windows, Messages, Forms, Dialogs,
    dxDBGrid, cxGrid, frxClass, frxDBSet,          // DevExpress + FastReport
    Variants;

var
  iduser: String;                      // ← Global user ID (set from login)
  PeriodThn: String;                  // ← Active year
  PeriodBln: String;                  // ← Active month

procedure GetData;
procedure BitBtn1Click(Sender: TObject);

implementation

uses MyModul, MyProcedure, MyGlobal;  // ← Shared units
```

## Form Class Pattern (Acc uses `TFr`)

```delphi
TFrAktiva = class(TForm)              // ← Acc uses TFr prefix
  BTambah: TSpeedButton;
  BKoreksi: TSpeedButton;
  BHapus: TSpeedButton;
  BOtorisasi: TSpeedButton;
  dxDBGrid1: TdxDBGrid;
  QuView: TADOQuery;
  QuDetail1: TADOQuery;
  Sp_Batal: TADOStoredProc;
  procedure FormShow(Sender: TObject);
  procedure BitBtn1Click(Sender: TObject);
  procedure dxDBGrid1DblClick(Sender: TObject);
end;
```

## DataModule Pattern (Acc uses `TDM`)

```delphi
var
  DM: TDM;  // ← Shared DataModule singleton

// Access in forms:
with DM.QuCari do
begin
  Close;
  SQL.Clear;
  SQL.Add('SELECT * FROM dbTrans WHERE UserID = :0');
  Parameters[0].Value := iduser;
  Open;
end;
```

## Function/Procedure Declaration Patterns

### Function with Return Type

```delphi
function Check_Nomor(Bulan, Tahun: Integer; Tipe: String): Boolean;
function MyCek_Lock_Periode(Bukti: String): Boolean;
function IsLockPeriode(Bulan, Tahun: Integer): Boolean;
```

### Procedure (No Return)

```delphi
procedure AmbilData;
procedure GetData;
procedure BitBtn1Click(Sender: TObject);
procedure ToolButton1Click(Sender: TObject);
procedure dxPageControl1Change(Sender: TObject);
```

## Database Query Patterns (Acc)

### Standard SELECT Query

```delphi
with DM.QuCari do
begin
  Close;
  SQL.Clear;
  SQL.Add('SELECT NoBukti, TglTrans, Nominal, IsOtorisasi1, IsOtorisasi2, IsOtorisasi3, MyID');
  SQL.Add('FROM dbTrans');
  SQL.Add('WHERE kodeBag = :0 AND PeriodThn = :1 AND PeriodBln = :2');
  SQL.Add('ORDER BY TglTrans DESC');
  Parameters[0].Value := kodeBag;
  Parameters[1].Value := PeriodThn;
  Parameters[2].Value := PeriodBln;
  Prepared;
  Open;
end;
```

### Parameterized INSERT (Log)

```delphi
with DM.QuLogFile do
begin
  Close;
  SQL.Clear;
  SQL.Add('INSERT INTO dbLogFile (MyID, UserID, Action, Note, Tanggal, IP, UserAgent)');
  SQL.Add('VALUES (:0, :1, :2, :3, GetDate(), :4, :5)');
  Parameters[0].Value := MyID;
  Parameters[1].Value := iduser;
  Parameters[2].Value := 'APPROVE';
  Parameters[3].Value := 'Otorisasi step 1 (Batch Web Dynamic)';
  Parameters[4].Value := '127.0.0.1';
  Parameters[5].Value := 'Browser';
  ExecSQL;
end;
```

### Stored Procedure Execution

```delphi
with DM.Sp_Batal do
begin
  Close;
  ProcedureName := 'Sp_BatalTransaksi';
  Parameters.Refresh;
  Parameters.ParamByName('@MyID').Value := MyID;
  Parameters.ParamByName('@UserID').Value := iduser;
  Parameters.ParamByName('@Alasan').Value := Reason;
  ExecProc;
end;
```

## Common Function Categories (Acc)

### Validation Functions

```delphi
function MyCek_Lock_Periode(Bukti: String): Boolean;
function Check_Nomor(Bulan, Tahun: Integer; Tipe: String): Boolean;
function IsLockPeriode(Bulan, Tahun: Integer): Boolean;
function CekOtoritasMenu(KodeMenu: String): Boolean;
function CanApprove(Step: Integer): Boolean;
```

### Data Loading Functions

```delphi
procedure AmbilData;
procedure GetData;
procedure GetDataDetail;
procedure LoadComboDevisi;
procedure LoadComboPerkiraan;
procedure GetGridData;
```

### Button Event Handlers

```delphi
procedure BTambahClick(Sender: TObject);    // Add new
procedure BKoreksiClick(Sender: TObject);   // Edit
procedure BHapusClick(Sender: TObject);     // Delete
procedure BOtorisasiClick(Sender: TObject);  // Approve
procedure BBatalClick(Sender: TObject);      // Cancel
procedure BCetakClick(Sender: TObject);     // Print
procedure BBrowsClick(Sender: TObject);     // Browse/Search

// Alternative: BitBtn + ToolButton
procedure BitBtn1Click(Sender: TObject);    // Primary action
procedure BitBtn2Click(Sender: TObject);    // Secondary action
procedure ToolButton1Click(Sender: TObject);
procedure ToolButton4Click(Sender: TObject);
```

### Tab/Control Change Events

```delphi
procedure dxPageControl1Change(Sender: TObject);
procedure cmbDevisiChange(Sender: TObject);
procedure TampilValidClick(Sender: TObject);   // Filter: show valid only
procedure TampilBatalClick(Sender: TObject);   // Filter: show cancelled only
```

### Form Lifecycle Events

```delphi
procedure FormShow(Sender: TObject);
procedure FormClose(Sender: TObject; var Action: TCloseAction);
procedure FormCreate(Sender: TObject);
procedure FormDestroy(Sender: TObject);
```

## Global Variables (Acc)

```delphi
var
  iduser: String;         // Current user ID
  kodeBag: String;        // Current user's bagian/department code
  PeriodThn: String;      // Active year (e.g., '2026')
  PeriodBln: String;      // Active month (e.g., '05')
```

## Authorization Patterns (Acc)

```delphi
procedure CekOtoritasMenu(KodeMenu: String; var ISTambah, ISKoreksi, ISHapus: Boolean);
begin
  with DM.QuCari do
  begin
    Close;
    SQL.Clear;
    SQL.Add('SELECT HASACCESS, ISTAMBAH, ISKOREKSI, ISHapus');
    SQL.Add('FROM DBFLMENU WHERE USERID = :0 AND L1 = :1');
    Parameters[0].Value := iduser;
    Parameters[1].Value := KodeMenu;
    Open;
    if RecordCount > 0 then
    begin
      ISTambah := FieldByName('ISTAMBAH').AsBoolean;
      ISKoreksi := FieldByName('ISKOREKSI').AsBoolean;
      ISHapus := FieldByName('ISHapus').AsBoolean;
    end;
  end;
end;
```

### Approval Step Logic

```delphi
procedure BitBtn1Click(Sender: TObject);
var
  currentStep: Integer;
begin
  // Find current step (first IsOtorisasi that is 0)
  if QuView.FieldByName('IsOtorisasi1').AsInteger = 0 then
    currentStep := 1
  else if QuView.FieldByName('IsOtorisasi2').AsInteger = 0 then
    currentStep := 2
  else if QuView.FieldByName('IsOtorisasi3').AsInteger = 0 then
    currentStep := 3
  else
    Exit; // All steps done

  // Update IsOtorisasi[currentStep] := 1
  // Generate journal via MyProcedure
  // Log to dbLogFile with "(Batch Web Dynamic)"
end;
```

## Transaction Patterns (Acc)

```delphi
// Start transaction
DM.MyStock.BeginTrans;

try
  // Execute queries
  QuMaster.Append;
  QuMaster.FieldByName('NoBukti').AsString := GenerateNo(...);
  QuMaster.Post;

  QuDetail1.Append;
  QuDetail1.FieldByName('Debit').AsFloat := Amount;
  QuDetail1.Post;

  DM.MyStock.CommitTrans;
except
  DM.MyStock.RollbackTrans;
  ShowMessage('Error: ' + E.Message);
end;
```

## DevExpress Grid Patterns (Acc)

```delphi
// Grid column setup (usually in .dfm)
dxDBGrid1DBTableView1NoBukti.FieldName := 'NoBukti';
dxDBGrid1DBTableView1Nominal.FieldName := 'Nominal';
dxDBGrid1DBTableView1TglTrans.FieldName := 'TglTrans';

// Row double-click → open detail
procedure dxDBGrid1DblClick(Sender: TObject);
begin
  if QuView.RecordCount > 0 then
  begin
    MyID := QuView.FieldByName('MyID').AsString;
    // Open detail form / show modal
  end;
end;
```

## Common Data Access Components (Acc)

| Component | Usage |
|-----------|-------|
| `DM.QuCari` | General search/query |
| `DM.QuView` | Main transaction view |
| `DM.QuDetail1` | Detail lines |
| `DM.Sp_Batal` | Stored procedure for cancellation |
| `DM.MyStock` | Main ADO connection for transactions |
| `DM.MyStockMkt` | Marketing ADO connection |
| `DM.DBTransfer` | Data transfer connection |

## Approval Status Indicators (Acc)

```delphi
// IsOtorisasi array in dbTrans:
// IsOtorisasi1 = 0/1 (Step 1 pending/done)
// IsOtorisasi2 = 0/1 (Step 2 pending/done)
// IsOtorisasi3 = 0/1 (Step 3 pending/done)

// DBMENU.OL = number of approval steps (1-5)

// Anti-lompat: Cannot approve step 2 if step 1 is not done
```

## Type Conversions (Delphi → Laravel)

| Delphi | Laravel |
|--------|---------|
| `StrToInt(StringValue)` | `intval($string)` or `(int)$string` |
| `IntToStr(IntValue)` | `(string)$int` or `strval()` |
| `StrToFloat(StringValue)` | `floatval($string)` |
| `FloatToStr(FloatValue)` | `(string)$float` |
| `DateToStr(DateValue)` | `$date->format('Y-m-d')` |
| `StrToDate(StringValue)` | `Carbon::parse($string)` |
| `Copy(String, 1, 5)` | `substr($string, 0, 5)` |
| `Pos(SubStr, String)` | `strpos($string, $substr)` |
| `Trim(String)` | `trim($string)` |
| `FormatFloat('#,##0', Value)` | `number_format($value, 0, ',', '.')` |
| `FormatDateTime('dd/MM/yyyy', DateValue)` | `$date->format('d/m/Y')` |

## Common Constants in Acc

```delphi
// Period format
PeriodThn = '2026';
PeriodBln = '05';

// User info (set during login)
iduser = 'ADMIN';
kodeBag = 'ACC';

// Number formatting
DecimalSeparator = '.';
ThousandSeparator = ',';
```

## Field Naming Convention (Acc - PascalCase)

All database fields use PascalCase:
- `NoBukti`, `TglTrans`, `Nominal`, `KodePerk`
- `IsOtorisasi1`, `IsOtorisasi2`, `IsOtorisasi3`
- ` kodeBag`, `UserID`, `MyID`, `NoJurnal`
- `PeriodBln`, `PeriodThn`, `TglJurnal`