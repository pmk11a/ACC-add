# PPL Page Wireframes — ASCII Diagram

> Dokumentasi visual semua halaman PPL dalam format ASCII wireframe.
> Gunakan sebagai referensi cepat saat membuat atau me-review UI module baru.

---

## Halaman Index (`/ppl`)

```
┌─────────────────────────────────────────────────────────────────┐
│ ALERT: Error (jika ada)                                [×]       │
│ @if($errors->any()) ... @endif                                 │
│ @if(session('error')) ... @endif                              │
│ #authErrorAlert (untuk permission check JS)                    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ [h2] Daftar Permintaan Pembelian (PR)            [+ Tambah PR    │
│                                                  Baru onclick]   │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Filter ───────────────────────────────────────────────────┐
│ card-header: "Filter"                                           │
│ card-body: form[GET]                                            │
│ ┌────────────┬────────────┬────────┬──────────┬────────┬────────┐ │
│ │Dari Tgl   │Sampai Tgl │No PR  │ Dept     │Status ▼│ [CARI] │ │
│ │input:date │ input:date │input  │datalist  │select  │btn-info│ │
│ └────────────┴────────────┴────────┴──────────┴────────┴────────┘ │
└──────────────────────────────────────────────────────────────────┘

┌─ CARD ────────────────────────────────────────────────────────────┐
│ card-body: table-responsive                                       │
│ ┌──┬────────────┬────────┬────────┬────────┬─────────┬────────────┐ │
│ │  │ No PR     │ Tanggal│ Dept  │ Item  │ Status  │ Otorisasi  │ │
│ │  │ <a>link   │        │       │       │ badge   │ L1 | L2    │ │
│ ├──┼────────────┼────────┼────────┼────────┼─────────┼────────────┤ │
│ │▼ │ PR/0525/001│17-05-26│ PROD  │ 3     │ warning │ ✓  | ○    │ │
│ │  │           │        │       │       │ Terbuka │ admin01    │ │
│ │  │           │        │       │       │         │ [Batalkan]  │ │
│ │  ├───────────┼────────┼────────┼────────┼─────────┼────────────┤ │
│ │  │ EXPANSION-ROW (display:none)                           │ │
│ │  │ [detail table: kode,nama,qty,satuan,isi,ket]         │ │
│ │  ├───────────┼────────┼────────┼────────┼─────────┼────────────┤ │
│ │▼ │ PR/0525/002│17-05-26│GUDANG │ 1     │ success │ ✓  | ✓    │ │
│ │  │           │        │       │       │ Tutup   │ admin02    │ │
│ │  ├───────────┼────────┼────────┼────────┼─────────┼────────────┤ │
│ │▼ │ PR/0525/003│17-05-26│GUDANG │ 2     │ danger  │ ⛔        │ │
│ │  │           │        │       │       │ Batal   │ Batalkan   │ │
│ └──┴───────────┴────────┴────────┴────────┴─────────┴────────────┘ │
│                                                                  │
│ FOOTER: Showing 1-25 of 130        ◄  1  2  3  ...  6  ►        │
└──────────────────────────────────────────────────────────────────┘
```

### Kolom Action Button Group

```
┌─────────────────────────────────────────────────────────────────┐
│ ACTION BUTTONS per row:                                         │
│                                                                  │
│ [👁 btn-outline-info]  → route('ppl.show', nobukti)              │
│ [✏ btn-outline-primary] → route('ppl.edit', nobukti)           │
│                        → (visible jika !IsBatal && !IsClose)   │
│ [✓L1 btn-outline-success btn-authorize-direct]                   │
│                        → visible jika !IsBatal && user punya OL1 │
│                        → fetch POST /ppl/{nobukti}/authorize    │
│ [🖨 btn-outline-secondary] → route('ppl.print', nobukti)         │
└─────────────────────────────────────────────────────────────────┘
```

---

## Halaman Create (`/ppl/create`)

```
┌─────────────────────────────────────────────────────────────────┐
│ MODAL: Period Lock Warning (jika $currentMonthLockedWarning)    │
│ ┌─────────────────────────────────────────────────────────────┐  │
│ │ .modal-content.border-warning                               │  │
│ │ .modal-header.bg-warning                                   │  │
│ │ <i class="fas fa-lock"></i> Periode Terkunci               │  │
│ │ body: {{ $currentMonthLockedWarning }}                     │  │
│ │ footer: <a href="/ppl" class="btn btn-secondary">← Kembali  │  │
│ └─────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ [h2] Buat Permintaan Pembelian Baru         [← Kembali]          │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Data PR ─────────────────────────────────────────────────┐
│ card-header: "Data PR"        text-end: No. Bukti: PR/0525/006 │
│ card-body: row g-3                                                    │
│ ┌──────────────────┬──────────────────┬──────────────────┐   │
│ │Tanggal PR *[date]│Departemen *[select│Keterangan [text] │   │
│ │@error('tanggal') │@error('kddep')   │                  │   │
│ └──────────────────┴──────────────────┴──────────────────┘   │
└──────────────────────────────────────────────────────────────────┘

┌─ CARD: Detail Item ─────────────────────────────────────────────┐
│ card-header: "Detail Item"   [+ Tambah Item btn-success]      │
│ card-body: table-responsive                                       │
│ ┌──┬────────────┬────────────┬─────┬───────┬─────┬────────┬──┐ │
│ │# │Kode Barang ▼│Nama Barang│ Qty │Satuan │ Isi │Ket.    │× │ │
│ │  │datalist    │input       │num  │input  │num  │input   │  │ │
│ ├──┼────────────┼────────────┼─────┼───────┼─────┼────────┼──┤ │
│ │1 │ BRG-001  ▼│Material A  │ 10  │ PCS   │  1  │        │× │ │
│ │2 │ BRG-002  ▼│Material B  │  5  │ BOX   │ 12  │urgent  │× │ │
│ └──┴────────────┴────────────┴─────┴───────┴─────┴────────┴──┘ │
│                                                                  │
│ ▼ = datalist autocomplete (fetch /api/lookups/ppl-barang)      │
│ × = btn-danger deleteDetail (min 1 row harus tetap)           │
└──────────────────────────────────────────────────────────────────┘

#errorAlert (display:none, margin-top:20px)
  [ ERROR: <span id="errorMessage"></span>  [×] ]

[ 💾 SIMPAN PR (onclick="submitPPLForm();return false;") ]
[ BATAL (href="/ppl") ]

── JavaScript ──────────────────────────────────────────────────
submitPPLForm() {
  → FormData → jsonData object
  → if (!details) alert("Minimal 1 detail")
  → fetch POST /ppl (JSON)
  → submitBtn: disabled + spinner
  → success: alert + redirect show
  → error: #errorAlert
}

DOMContentLoaded:
  → initializeItemLookup() → datalist API fetch
  → addDetailBtn click → insert TR + init lookup
  → deleteDetail → min 1 row check
  → updateRowNumbers()
```

---

## Halaman Show (`/ppl/{nobukti}`)

```
┌─────────────────────────────────────────────────────────────────┐
│ #authErrorAlert (display:none) ← untuk checkUpdatePermission     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ [h2] Permintaan Pembelian                                        │
│      {{ $ppl->Nobukti }} | {{ $ppl->Tanggal->format('d-m-Y') }}│
│                                                    [←] [✏ Edit]│
│                                                    [🖨 Cetak]   │
│                                                    ↑ hanya jika │
│                                                        !IsBatal │
└─────────────────────────────────────────────────────────────────┘

┌─ ALERT: Status ─────────────────────────────────────────────────┐
│ alert @if(IsBatal) alert-danger @elseif(IsClose) alert-success
│ @else alert-warning @endif
│ <strong>Status:</strong>
│ @if(IsBatal) <badge bg-danger>DIBATALKAN</badge> oleh {UserBatal}
│ @elseif(IsClose) <badge bg-success>TUTUP</badge>
│ @else <badge bg-warning>TERBUKA</badge>
│ @endif
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Data PR ─────────────────────────────────────────────────┐
│ card-header: "Data PR"                                          │
│ card-body: row → col-md-3 × 4                                  │
│ ┌───────────┬───────────┬───────────┬───────────┐               │
│ │ No PR:    │ Tanggal: │ Dept:    │ Total Item:│              │
│ │ PR/0525/001│17-05-26 │ PROD    │ 3           │              │
│ └───────────┴───────────┴───────────┴───────────┘               │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Detail Item ─────────────────────────────────────────────┐
│ card-header: "Detail Item"                                       │
│ table-responsive: table-striped                                │
│ ┌──┬────────┬──────────┬─────┬──────────┬─────┬────────────┐    │
│ │# │ Kode  │ Nama     │ Qty │Satuan   │ Isi │ Keterangan │    │
│ ├──┼────────┼──────────┼─────┼──────────┼─────┼────────────┤    │
│ │1 │BRG-001│Material A│10.00│ PCS     │  1  │ -          │    │
│ │2 │BRG-002│Material B│ 5.00│ BOX (2) │ 12  │ urgent     │    │
│ └──┴────────┴──────────┴─────┴──────────┴─────┴────────────┘    │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Otorisasi ───────────────────────────────────────────────┐
│ card-header: "Otorisasi"                                        │
│ table-sm: Level | Status | User | Tanggal | Aksi              │
│ ┌────────┬───────────────┬────────────┬─────────────┬──────────┐ │
│ │ L1     │ ✓ Otorisasi  │ admin01   │ 17-05 09:30│[Batalkan]│ │
│ │ L2     │ ○ Menunggu   │ -         │ -          │[Otorisasi]│ │
│ └────────┴───────────────┴────────────┴─────────────┴──────────┘ │
│                                                                  │
│ @if(!IsBatal && IsOtorisasiN) → [Batalkan] onclick="cancelAuth"│
│ @if(!IsBatal && !IsOtorisasiN) → [Otorisasi] onclick="authorize"│
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Aksi (visible jika !IsBatal) ──────────────────────────┐
│ card-header: "Aksi"                                             │
│                                                                  │
│ [🔓 TUTUP PR]    ← toggleClose() → POST /toggle-close         │
│                  ← icon: fa-lock (terbuka) / fa-lock-open(tutup)│
│                                                                  │
│ [⛔ BATALKAN PR] ← cancelPR() → prompt → POST /cancel          │
│                                                                  │
│ [🗑 HAPUS PR]    ← deletePR() → triple confirm → DELETE /     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Halaman Edit (`/ppl/{nobukti}/edit`)

```
┌─────────────────────────────────────────────────────────────────┐
│ MODAL: Period Lock Warning (jika $periodLockedWarning)         │
│ (sama pattern dengan create, tapi link ke show page)           │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ [h2] Edit Permintaan Pembelian    [NoBukti Badge] [← Kembali] │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Data PR ─────────────────────────────────────────────────┐
│ card-header: "Data PR"                                          │
│ card-body:                                                     │
│ ┌──────────┬──────────┬──────────┐                              │
│ │No PR     │Tanggal   │Dept      │                              │
│ │[readonly]│[input]   │[readonly]│ ← dept tidak bisa diubah    │
│ └──────────┴──────────┴──────────┘                              │
│ [☑ Tutup (IsClose)] ← form-check checkbox                    │
└─────────────────────────────────────────────────────────────────┘

┌─ CARD: Detail Item ─────────────────────────────────────────────┐
│ card-header: "Detail Item" [+ Tambah Item] ← open addDetailModal│
│ table table-sm table-striped                                    │
│ ┌────────┬───────┬─────────┬─────┬────────────┬──────┬─────────┐ │
│ │ Kode   │ Qty   │Satuan   │ Isi │Keterangan │ Sts  │ Aksi    │ │
│ ├────────┼───────┼─────────┼─────┼────────────┼──────┼─────────┤ │
│ │BRG-001 │ 10.00 │ PCS     │  1  │ -         │Terbuka│ [✏][🗑]│ │
│ │BRG-002 │  5.00 │ BOX(2)  │ 12  │ urgent    │Terbuka│ [✏][🗑]│ │
│ └────────┴───────┴─────────┴─────┴────────────┴──────┴─────────┘ │
│                                                                  │
│ [✏] onclick="editDetail(urut)" → open editDetailModal         │
│       data-attributes: qnt, satuan, nosat, isi, keterangan,      │
│                      namabrg, isjasa                             │
│ [🗑] onclick="deleteDetail(urut)" → fetch DELETE + reload      │
└─────────────────────────────────────────────────────────────────┘

[ 💾 SIMPAN PERUBAHAN (onclick="submitPRForm()") ]   [BATAL]

┌─ MODAL: Edit Detail Item (#editDetailModal) ──────────────────┐
│ .modal.fade                                                     │
│ .modal-dialog → .modal-content                                  │
│ ┌──────────────────────────────────────────────────────────┐  │
│ │ .modal-header: "Edit Detail Item" [×]                     │  │
│ │ .modal-body:                                              │  │
│ │   Nama Barang: [detail_namabrg  readonly]                 │  │
│ │   Qty:        [detail_qnt     ]  No.Satuan:[detail_nosat] │  │
│ │   Satuan:     [detail_satuan  ]                           │  │
│ │   Isi:        [detail_isi     ]                           │  │
│ │   Keterangan: [detail_keterangan textarea]                │  │
│ │   □ Jasa (Service) [detail_isjasa]                       │  │
│ │ .modal-footer: [BATAL] [💾 SIMPAN onclick]                │  │
│ └──────────────────────────────────────────────────────────┘  │
│ → submitDetailForm() → PUT /{nobukti}/detail/{urut}             │
└─────────────────────────────────────────────────────────────────┘

┌─ MODAL: Tambah Detail Item (#addDetailModal) ──────────────────┐
│ ┌──────────────────────────────────────────────────────────┐  │
│ │ .modal-header: "Tambah Detail Item Baru" [×]              │  │
│ │ .modal-body:                                              │  │
│ │   Kode Barang: [add_kodebrg datalist="barangListAdd"]     │  │
│ │   Nama Barang: [add_namabrg readonly]                      │  │
│ │   Qty:        [add_qnt]       No.Satuan: [add_nosat]     │  │
│ │   Satuan:     [add_satuan]                                 │  │
│ │   Isi:        [add_isi]                                    │  │
│ │   Keterangan: [add_keterangan]                            │  │
│ │   □ Jasa (Service)                                        │  │
│ │ .modal-footer: [BATAL] [+ TAMBAH onclick]                  │  │
│ └──────────────────────────────────────────────────────────┘  │
│ → submitAddDetailForm() → POST /{nobukti}/detail                │
└─────────────────────────────────────────────────────────────────┘
```

---

## Halaman Print (`/ppl/{nobukti}/print`)

```
STANDALONE HTML — TIDAK extends layouts.app

┌─────────────────────────────────────────────────────────────────┐
│ .no-print                                                       │
│ [ CETAK DOKUMEN onclick="window.print()" ]  [← Kembali]        │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ .header (text-align:center, border-bottom:2px solid #000)      │
│                                                                  │
│ <h1>PERMINTAAN PEMBELIAN</h1>                                   │
│ <p>No. PR: PR/0525/001</p>                                     │
│ <p>Cetakan ke: 3</p>                                            │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ .info-section (display:flex, justify-content:space-between)   │
│                                                                  │
│ <strong>Tanggal PR:</strong> 17-05-2026   │                   │
│ <strong>Departemen:</strong> PROD          │                   │
└─────────────────────────────────────────────────────────────────┘

.section-title: "Detail Item" (border-bottom, font-weight:bold)

┌─────────────────────────────────────────────────────────────────┐
│ TABLE (width:100%, border-collapse:collapse)                      │
│ th: background:#f0f0f0, border:1px solid #000                 │
│ td: border:1px solid #000                                      │
│ ┌──┬──────────┬──────────┬─────┬───────┬─────┬────────────┐      │
│ │# │Kode Brg  │Keterangan│ Qty │Satuan │ Isi │Remarks    │      │
│ ├──┼──────────┼──────────┼─────┼───────┼─────┼────────────┤      │
│ │1 │BRG-001  │Material A│10.00│ PCS   │  1  │ -         │      │
│ │2 │BRG-002  │<strong>  │ 5.00│ BOX   │ 12  │ urgent    │      │
│ │  │         │Material B│     │       │     │           │      │
│ └──┴──────────┴──────────┴─────┴───────┴─────┴────────────┘      │
│                                                                  │
│ .right { text-align:right }                                    │
│ .mono { font-family:'IBM Plex Mono',monospace }                 │
└─────────────────────────────────────────────────────────────────┘

.section-title: "Status & Otorisasi"

┌─────────────────────────────────────────────────────────────────┐
│ TABLE (2 kolom)                                                │
│ ┌─────────────────────┬──────────────────────────────┐        │
│ │ IsClose             │ Ya                            │        │
│ │ IsBatal             │ Tidak                         │        │
│ │ Otorisasi Level 1   │ Ya — admin01 (17-05 09:30)  │        │
│ │ Otorisasi Level 2   │ Tidak                         │        │
│ │ Otorisasi Level 3   │ Tidak                         │        │
│ └─────────────────────┴──────────────────────────────┘        │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ .footer (display:flex, justify-content:space-between)          │
│                                                                  │
│ .signature (width:25%, text-align:center)                       │
│ ┌───────────┬───────────┬───────────┐                           │
│ │Dibuat Oleh│Diperiksa  │Disetujui  │                           │
│ │  (p)      │  (p)      │  (p)      │                           │
│ │border-top │border-top │border-top │                           │
│ └───────────┴───────────┴───────────┘                           │
└─────────────────────────────────────────────────────────────────┘

@media print { .no-print { display:none } }
```

---

## Layout Base (`layouts.app`)

```
┌─────────────────────────────────────────────────────────────────┐
│ NAVBAR                                                          │
│ ════════════════════════════════════════════════════════════════ │
│ <nav class="navbar navbar-expand-lg navbar-dark">               │
│ gradient: #667eea → #764ba2                                     │
│ ┌──────────────────────────────┬────────────────────────────┐  │
│ │ <a class="navbar-brand">      │ <ul class="navbar-nav ms-auto">│ │
│ │ <i class="fas fa-cube"></i>   │ [User ▾ dropdown]          │  │
│ │ Trade2Exchange               │                            │  │
│ └──────────────────────────────┴────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘

┌───────────────────┬────────────────────────────────────────────┐
│ SIDEBAR           │ CONTENT WRAPPER                             │
│ col-md-2          │ col-md-10                                  │
│ d-none d-md-block │                                            │
│                   │ ┌──────────────────────────────────────┐  │
│ .sidebar          │ │ ALERTS (Bootstrap dismissible)         │  │
│ (white, border-r) │ │ @if($errors->any()) alert-danger      │  │
│                   │ │ @if(session('success')) alert-success │  │
│ [User Info]       │ │ @if(session('error')) alert-danger     │  │
│ ─────────────────  │ └──────────────────────────────────────┘  │
│ {{ Session user }} │                                            │
│ Period: ...        │ @yield('content')                          │
│                   │                                            │
│ [Search]          │                                            │
│ input-group        │                                            │
│ [🔍 Type to...]    │                                            │
│                   │                                            │
│ .sidebar-menu      │                                            │
│ (ul, no style)     │                                            │
│ ┌──────────────────┐                                           │
│ │ 📊 Dashboard     │                                           │
│ │ 📖 Memorial      │                                           │
│ │ 📈 HPP           │                                           │
│ │ 🏭 Warehouse     │                                           │
│ │ ...              │                                           │
│ │ 📄 PPL ● ←active │ ← sidebar-menu a.active                   │
│ │ 📦 PO            │                                           │
│ │ ...              │                                           │
│ └──────────────────┘                                           │
└───────────────────┴────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ FOOTER (bg-light, text-center, py-3)                           │
│ Trade2Exchange System | Powered by Laravel                   │
│ Version 2.0 | © 2025                                           │
└─────────────────────────────────────────────────────────────────┘

STACKS:
── @stack('styles')    → page-specific CSS
── @stack('scripts')   → page-specific JS
── @yield('scripts')   → alternative page-specific JS

DEPS:
── Bootstrap 5.3 CSS (CDN)
── Bootstrap 5.3 JS Bundle (CDN)
── FontAwesome 6.4 (CDN)
── Alpine.js 3.13 (defer, CDN)
── Bootstrap Icons 1.10 (CDN)
── jQuery 3.6 (CDN)
── Google Fonts: Inter + IBM Plex Mono (via layouts.app)
── <meta name="csrf-token" content="{{ csrf_token() }}">
```

---

## Quick Reference: CSS Class Mapping

```
┌──────────────────────┬────────────────────────────────────────┐
│ UI Element          │ Bootstrap Classes                      │
├──────────────────────┼────────────────────────────────────────┤
│ Alert (error)       │ alert alert-danger alert-dismissible    │
│                     │ fade show                               │
│ Alert (success)     │ alert alert-success alert-dismissible   │
│ Page header         │ row mb-4 → col-md-6 + col-md-6 text-end│
│ Card                 │ card mb-4 → card-header + card-body    │
│ Table (index)        │ table table-hover mb-0 table-sm         │
│ Table (detail)       │ table table-sm table-bordered          │
│ Badge (success)      │ badge bg-success                       │
│ Badge (warning)       │ badge bg-warning                       │
│ Badge (danger)        │ badge bg-danger                        │
│ Button (primary)      │ btn btn-primary                        │
│ Button (outline)      │ btn btn-outline-info/primary/success    │
│ Button (danger)        │ btn btn-danger                         │
│ Button (sm)            │ btn btn-sm                              │
│ Expand toggle         │ btn btn-sm btn-link expand-toggle p-0  │
│ Form input            │ form-control                            │
│ Form select           │ form-select                             │
│ Form textarea          │ form-control                            │
│ Modal                 │ modal fade → modal-dialog → modal-content│
│ Pagination            │ mt-4 → col-md-12 → ->links()           │
│ Datalist input        │ form-control + list="id" + datalist id │
└──────────────────────┴────────────────────────────────────────┘
```

---

## Quick Reference: JavaScript Function Map

```
┌────────────────────────────────┬─────────────────────────────────────┐
│ Function                       │ Purpose                              │
├────────────────────────────────┼─────────────────────────────────────┤
│ checkCreatePermission()       │ GET /check-create-permission → JSON │
│ checkUpdatePermission(nobukti)│ GET /check-update-permission?nobukti │
│ checkViewPermission(nobukti) │ GET /check-view-permission?nobukti   │
│ checkPrintPermission(nobukti)│ GET /check-print-permission?nobukti  │
│ showAuthError(message)        │ Tampilkan #authErrorAlert            │
├────────────────────────────────┼─────────────────────────────────────┤
│ authorize(level)              │ POST /authorize { auth_level }      │
│ cancelAuth(level)             │ POST /cancel-authorization          │
│ toggleClose()                 │ POST /toggle-close                  │
│ cancelPR()                    │ POST /cancel { reason }             │
│ deletePR()                    │ DELETE / (triple confirm)            │
├────────────────────────────────┼─────────────────────────────────────┤
│ initializeItemLookup(input)   │ datalist API fetch on input+blur    │
│ submitPPLForm()               │ FormData → JSON → POST /ppl          │
│ addDetail()                   │ DOM insert TR + init lookup           │
│ deleteDetail(urut)           │ DELETE /detail/{urut}               │
│ editDetail(urut)             │ Populate modal → show()              │
│ submitDetailForm()           │ PUT /detail/{urut}                   │
│ submitAddDetailForm()         │ POST /detail                         │
├────────────────────────────────┼─────────────────────────────────────┤
│ expand-toggle click           │ toggle display:none ↔ table-row     │
│ btn-authorize-direct click    │ POST /authorize (direct from index) │
│ btn-cancel-auth click        │ POST /cancel-authorization (index) │
└────────────────────────────────┴─────────────────────────────────────┘

SCOPE RULES:
── checkCreatePermission, checkUpdatePermission → GLOBAL (di luar DOMContentLoaded)
── semua event listener (addEventListener) → di dalam DOMContentLoaded
── showAuthError → GLOBAL (bisa dipanggil dari mana saja)
```