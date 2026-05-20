# PRD — Project Requirements Document

## 1. Overview
Aplikasi web berbasis Next.js berfungsi sebagai jembatan antarmuka antara sistem legacy Delphi 6/SQL Server 2008 dengan kebutuhan manajemen modern. Seluruh UI frontend dihasilkan secara dinamis melalui *Dynamic Rendering Engine* yang memetakan kontrak metadata JSON dari backend, memastikan skalabilitas penuh tanpa modifikasi kode saat skema data berubah. Backend menangani validasi bisnis, otorisasi berbasis JWT, dan sinkronisasi jurnal, sementara frontend bertindak sebagai renderer generik yang tunduk sepenuhnya pada kontrak data.

## 2. Requirements
- **Integrasi Legacy & Read-Only Safety:** Membaca data dari SQL Server 2008 dan menulis status otorisasi/jurnal tanpa mengubah skema atau logika inti Delphi.
- **Mobile-Responsive & PWA-Ready:** UI dioptimalkan untuk perangkat mobile menggunakan React Server Components.
- **Keamanan & Akses:** Autentikasi menggunakan JWT (backend: `php-open-source-saver/jwt-auth`). Validasi profil via `DBFLPASS` (Status/Departemen/Jabatan), pembatasan data berdasarkan `kodeBag`, dan hak akses menu/langkah approval sesuai `DBFLMENU` dan konfigurasi `OL` di `DBMENU`.
- **Kontrak Metadata Terpusat:** Backend menyediakan skema, validasi, dan konfigurasi UI dalam format JSON terstruktur; frontend hanya bertugas merender komponen generik sesuai kontrak.
- **State Management Terstruktur:** Pisah logika *server state* (caching/sync) dengan TanStack Query dan *client/global state* (UI/session/selection) dengan Zustand.

## 3. Core Features
### A. Mesin Otorisasi & Kontrol Akses
1. Inisialisasi profil user berbasis `kodeBag` dan status akun setelah verifikasi JWT.
2. Evaluasi hak akses (`HASACCESS = 1`) dan jumlah langkah approval (`OL`).
3. Render tombol aksi otorisasi bertingkat secara dinamis sesuai status `IsOtorisasi[N]` dan tahap terkini.
### B. Dynamic UI Rendering
Komponen `GenericFormRenderer` dan `GenericTableRenderer` membaca struktur kolom, constraint, visibilitas, dan tipe input dari kontrak JSON backend. Secara eksplisit, renderer akan melakukan iterasi melalui array `columns` yang disediakan oleh API untuk membangun layout dan tabel dinamis. Layout dan logika tampilan tidak terikat pada nama field spesifik, memungkinkan adaptasi otomatis terhadap perubahan struktur data legacy.
### C. Pencarian & Filter Global
- Scope default terkunci pada `kodeBag` user.
- Periode kerja default mengikuti `dbPeriode` aktif.
### D. Integrasi Modul Pendukung
Validasi lintas modul (`DBHUTPIUT`, `DBAKTIVA`, `dbNomor`) dijalankan oleh backend sebagai bagian dari kontrak validasi. Frontend hanya menampilkan hasil dan status eksekusi.

## 4. User Flow
1. **Login:** User mengirimkan kredensial ke backend PHP. Backend memvalidasi dan mengembalikan JWT + payload profil (`kodeBag`, hak akses).
2. **Dashboard:** TanStack Query mengambil metadata dashboard, Zustand mengelola state sesi. Visualisasi transaksi pending sesuai kontrak metadata.
3. **Data Fetching:** Frontend meminta kontrak skema dan daftar transaksi. Data di-cache via TanStack Query sesuai konfigurasi server.
4. **Dynamic Rendering:** Engine memetakan JSON ke tabel interaktif dan form detail. Zustand menangani seleksi dan kondisi UI lokal.
5. **Selection & Review:** User memilih record (single/batch) atau membuka detail.
6. **Eksekusi:** Permintaan otorisasi dikirim ke Server Action dengan JWT di header. Backend memvalidasi token, menjalankan protokol eksekusi, dan mengembalikan hasil.
7. **Penyelesaian:** Update status di `dbTrans`, pembuatan jurnal, invalidasi cache TanStack Query, dan feedback real-time ke UI.

## 5. Architecture
Next.js bertindak sebagai facade rendering dan orchestrator sesi. Arsitektur memisahkan secara ketat antara *Metadata Generation* (backend PHP/JSON), kontrak antarmuka, dan *Rendering Logic* (frontend). Komunikasi terjamin keamanannya via JWT, sementara pengelolaan state dibagi rapi antara server caching dan client interactivity.
```mermaid
flowchart TD
    A[Manager Mobile] -->|Request Login & Menu| B(Next.js App)
    B -->|Forward to PHP JWT Auth| C{Backend PHP API}
    C -->|Return JWT + Profile Payload| B
    B -->|Attach JWT & Fetch Data| D[TanStack Query & Zustand]
    D -->|Trigger Server Action| E[Next.js Server Layer]
    E -->|Validate JWT & Generate JSON Contract| F[PHP Metadata & Transaction Service]
    F -->|Execute Protocol & Return JSON| E
    E -->|Update State & Render| A
```

## 6. Database Schema
- **`dbTrans` (Header):** Tabel utama dokumen. Menyimpan status otorisasi (`IsOtorisasi[N]`), token konkurensi (`MyID`), penomoran, lock periode, referensi nomor jurnal, dan informasi eksekusi.
- **`dbTransaksi` (Detail/Jurnal):** Tabel baris jurnal. Menyimpan Debit/Kredit, kode akun, dan nominal untuk validasi keseimbangan buku besar.
- **Tabel Pendukung:** `dbBukuBesar` (saldo), `dbBank` (rekonsiliasi/dana), `dbLockPeriode` (status lock), `dbLogFile` (audit), `DBFLPASS`/`DBFLMENU`/`DBMENU` (akses). `dbTransDetail` tidak digunakan.

## 7. Tech Stack
- **Framework:** Next.js 14+ (App Router, Server Actions, RSC).
- **Backend Auth & Logic:** PHP Framework dengan paket `php-open-source-saver/jwt-auth`.
- **State Management:** Zustand (Global/Client UI State), TanStack Query (Server State/Caching & Invalidation).
- **Styling:** Tailwind CSS.
- **UI Library:** Radix UI / Headless UI (komponen generik berbasis kontrak).
- **Database Driver:** SQL Server native / mssql.

## 8. Technical Implementation (Server-Side)
Backend PHP mengekspor seluruh logika bisnis dan validasi. `MetaGeneratorService` menyusun kontrak JSON dari struktur tabel dan rule akses. `TransactionApprovalService` menangani eksekusi batch, manajemen transaksi SQL, dan sinkronisasi ke legacy. Autentikasi dan otorisasi sesi dijamin oleh middleware JWT (`php-open-source-saver/jwt-auth`) yang memverifikasi token pada setiap request ke endpoint API atau Server Action. Frontend tidak memuat logika bisnis spesifik tabel; hanya mengeksekusi instruksi rendering dan meneruskan payload terverifikasi sesuai kontrak.

## 9. Penanganan Pembatalan (Un-Authorization)
Pembatalan hanya diizinkan pada tahap yang dikonfigurasi di `DBMENU`. Jika level yang dibatalkan adalah final, sistem mengosongkan `NoJurnal`, `TglJurnal`, dan `nourutJurnal` di `dbTrans`. Tombol batal dirender dinamis hanya saat kontrak metadata menandai transaksi sebagai `rollbackable`.

## 10. Audit Trail
Setiap aksi otorisasi, penolakan, atau pembatalan dicatat secara atomic ke `dbLogFile`. Log menyertakan ID transaksi, user ID, IP, user agent, timestamp, dan tag `(Batch Web Dynamic)` untuk eksekusi massal. Audit immutable dan tercatat setelah commit berhasil.

## 11. High-Volume Batch Authorization
Dukungan 500+ transaksi via chunking, streaming server-side, dan progres UI real-time. Backend memecah batch, menjalankan protokol validasi, dan mengembalikan ringkasan status per chunk. Frontend hanya menampilkan overlay progres dan menangani timeout/error kritis.

## 12. Smart Auto-Journaling Logic
Jurnal dihasilkan otomatis setelah validasi lolos. Backend menggunakan `Atomic Increment` pada `dbNomor` dan memanggil `MyProcedure` legacy untuk menulis ke `dbTrans` dan `dbTransaksi`. Balance Debit/Kredit diverifikasi sebelum commit. Ketidakseimbangan atau constraint error memicu rollback total tanpa jurnal parsial.

## 13. Technical Sequence Workflow (Web-to-Legacy)
Semua permintaan otorisasi wajib mengikuti protokol eksekusi tunggal berikut:
1. **JWT VALIDATION:** Middleware backend memverifikasi token via `php-open-source-saver/jwt-auth`, mengekstrak `User ID` dan `kodeBag`. Gagal jika token tidak valid atau kedaluwarsa.
2. **START TRANSACTION** (SQL Boundary)
3. **CONCURRENCY CHECK:** Validasi `MyID` di `dbTrans` untuk mencegah konflik paralel.
4. **PERIOD LOCK CHECK:** Verifikasi `dbLockPeriode`. Gagal jika periode terkunci/tidak aktif.
5. **AUTH ORDER VALIDATION:** Cek `CanOto`, posisi `IsOtorisasi[N]`, dan jumlah `OL` dari `DBMENU`. Menerapkan *anti-lompat level*.
6. **D/K BALANCE CHECK:** Validasi total Debit = Kredit pada `dbTransaksi`.
7. **EXECUTION & JOURNAL:** Update status approval di `dbTrans`, generate jurnal via `MyProcedure`, sinkronisasi penomoran `dbNomor` dengan `UPDLOCK, ROWLOCK` (*anti-gap numbering*), dan unlock record.
8. **COMMIT.** Gagal pada satu tahap memicu rollback otomatis; error dikembalikan dalam response kontrak.

## 14. Mobile UI/UX Design (Dynamic Batch Mode)
- **Selection Mode:** Aktivasi batch via checkbox yang dirender otomatis sesuai kontrak. State seleksi dikelola oleh Zustand. Tidak ada event handler hardcode.
- **Smart Filter:** Filter "Siap Approve" dijalankan di backend menggunakan protokol Sec 13. Hasil dikirim sebagai subset kontrak dan di-cache via TanStack Query.
- **Progress Overlay:** UI menampilkan streaming status Server Action. Indikator visual memetakan `success`, `skipped`, atau `failed` per chunk tanpa parsing manual. Cache otomatis di-invalidate setelah eksekusi selesai.

## 15. Cross-System State Mapping
Record yang sedang diedit di Delphi (terdeteksi via status lock di `dbTrans`) menampilkan badge `Sedang Diedit (Delphi)`. Renderer menonaktifkan tombol aksi secara otomatis. Status ini dikirim sebagai metadata tambahan dalam kontrak JSON.

## 16. Software Design Principles (SOLID & Architecture)
- **Single Responsibility:** `MetaGeneratorService` (kontrak), `TransactionApprovalService` (eksekusi/validasi), `Dynamic Rendering Engine` (UI mapping). Isolasi total antara lapisan.
- **Open/Closed:** Sistem dapat diekstensikan (field/modul/rule baru) melalui kontrak JSON tanpa modifikasi kode inti backend/frontend yang stabil.
- **Liskov Substitution:** Semua kontrak mematuhi interface `IMetaSchema`. Penggantian sumber data atau logika validasi tidak mengubah mekanisme parsing UI selama kontrak kompatibel.
- **Interface Segregation:** Kontrak JSON diskriminatif per konteks (daftar, detail, batch). Frontend hanya menerima field relevan untuk mengoptimalkan jaringan dan parsing mobile.
- **Dependency Inversion:** Komponen UI bergantung pada abstraksi kontrak JSON, bukan struktur tabel SQL. Evolusi database legacy hanya mempengaruhi output kontrak backend, menjaga frontend tetap generik dan stabil.

## 17. State & Cache Strategy (Frontend)
- **TanStack Query (Server Data):** Mengelola siklus hidup data server (caching, fetching, background updates, dan re-fetching otomatis setelah otorisasi/pembatalan). Setiap permintaan metadata dan daftar transaksi menggunakan `queryKey` yang terstruktur. Invalidation otomatis dipicu setelah sukses eksekusi otorisasi atau pembatalan.
- **Zustand (Client UI State):** Mengelola state klien yang bersifat lokal dan lintas-komponen, seperti array seleksi batch (`selectedIds`), status modal (`isModalOpen`), indikator loading/progres, dan status autentikasi mentah. State ini tidak di-cache di server dan di-reset saat session berakhir atau user logout.

## 18. UI/API Data Contract Specification
Untuk menjamin fleksibilitas *Dynamic Rendering Engine*, seluruh endpoint yang menyediakan data tabel atau form wajib mengikuti kontrak JSON standar berikut. Frontend tidak akan mem-parsing respons yang menyimpang dari struktur ini.

- **Struktur Root:** Objek JSON harus memuat dua kunci utama: `columns` (definisi skema) dan `rows` (data aktual).
- **Array `columns`:** Berisi metadata tampilan. Setiap objek wajib memiliki properti:
  - `field` (string): Nama kunci field (harus konsisten dengan data di `rows`).
  - `label` (string): Teks header yang ditampilkan ke user.
  - `type` (string): Tipedata/rendering (`text`, `numeric`, `currency`, `date`, `boolean`, `status`, `action`).
  - `visible` (boolean): Flag visibilitas kolom berdasarkan hak akses atau konteks.
  - `width` (string): Lebar kolom opsional (contoh: `"150px"`, `"auto"`).
- **Array `rows`:** Berisi data transaksi. Setiap objek harus memiliki kunci yang sesuai dengan nilai `field` pada `columns`, ditambah kunci sistem wajib:
  - `MyID` (string): Token konkurensi untuk validasi optimistik.
  - `IsOtorisasi` (array/object): Status langkah approval saat ini.
  - `isLocked` (boolean, opsional): Indikator status lock dari Delphi.

**Contoh Kontrak API Respons:**
```json
{
  "columns": [
    { "field": "NoBukti", "label": "Nomor Transaksi", "type": "text", "visible": true, "width": "180px" },
    { "field": "TglTrans", "label": "Tanggal", "type": "date", "visible": true, "width": "120px" },
    { "field": "Nominal", "label": "Jumlah (Rp)", "type": "currency", "visible": true, "width": "160px" },
    { "field": "Keterangan", "label": "Keterangan", "type": "text", "visible": false, "width": "auto" }
  ],
  "rows": [
    {
      "MyID": "ck92jd29s8",
      "NoBukti": "JV-001/2024",
      "TglTrans": "2024-10-25",
      "Nominal": 15000000,
      "Keterangan": "Pembelian Aset Tetap",
      "IsOtorisasi": [1, 0, 0],
      "isLocked": false
    },
    {
      "MyID": "x7f9dk20d1",
      "NoBukti": "JV-002/2024",
      "TglTrans": "2024-10-26",
      "Nominal": 3500000,
      "Keterangan": "Biaya Operasional",
      "IsOtorisasi": [1, 1, 0],
      "isLocked": true
    }
  ]
}
```
Frontend akan secara otomatis melakukan iterasi dan pemetaan berdasarkan pola ini tanpa hardcoding nama field atau struktur tabel, memastikan kepatuhan penuh terhadap prinsip *Dependency Inversion* dan skalabilitas sistem.