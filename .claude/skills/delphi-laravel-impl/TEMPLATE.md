# Acc Module Implementation Template

Copy-paste ini saat minta AI implementasi modul/fitur Acc ERP.

---

Saya mau implementasi [NAMA FITUR/MODUL] untuk Acc ERP.
Ini adalah migrasi dari Delphi ke Laravel + Next.js dengan **Dynamic Rendering Engine**.

**PAKAI SKILL /delphi-laravel-impl UNTUK PEKERJAAN INI.**

Detail:
- Modul: [nama modul]
- File Delphi: [nama file .pas jika ada]
- KODEMENU: [dari DBMENU]
- Requirement: [deskripsi singkat]

---

## Acc-specific Context

**Arsitektur:** Dynamic Rendering Engine (bukan per-module pages)
- Backend generates JSON contract `{ columns, rows }` → frontend GenericTableRenderer
- Service: `MetaGeneratorService` + `TransactionApprovalService` (bukan per-modul)
- No `{Module}Page.tsx` — semua modul dirender generik

**Auth:** `DBFLPASS` dengan `UID2` Base64 encoded password

**Database:** SQL Server 2008 — column names UPPERCASE

---

## Contoh Penggunaan

> Saya mau implementasi modul Jurnal untuk Acc ERP.
> Ini adalah migrasi dari Delphi FrmJurnal.
> KODEMENU: JV001
>
> **PAKAI SKILL /delphi-laravel-impl UNTUK PEKERJAAN INI.**
>
> Detail:
> - Modul: Jurnal (Journal Voucher)
> - File Delphi: D:\TestLaB\Acc\pwt\Trasaksi\Jurnal\frmJurnal.pas
> - KODEMENU: JV001
> - Requirement: List + approve + batch approve transaksi jurnal