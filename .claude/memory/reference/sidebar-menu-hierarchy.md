---
name: sidebar-menu-hierarchy
description: Reference untuk debugging menu hierarchy sidebar
type: reference
---

# Sidebar Menu Hierarchy - Quick Reference

## Sumber Data

Menu sidebar driven dari **dua tabel** di SQL Server:

| Tabel | Fungsi |
|-------|--------|
| `DBFLMENUREPORT` | Hak akses user per menu |
| `DBMENUREPORT` | Data master menu (KODEMENU, Keterangan, L0, ACCESS) |

## Flow Debugging

### 1. Cek API Endpoint
```
GET http://localhost:8080/api/menus/sidebar?userId=SA
```
Response harus ada `success: true` dan `data.menus` dengan hierarchy.

### 2. Cek Controller
**File:** `be-fitur/app/Http/Controllers/MenuController.php`

Method `sidebar()` memanggil `ReportService.getSidebarMenu()`:
```php
public function sidebar(Request $request): JsonResponse
{
    $userId = $request->input('userId', '');
    $tree = $this->reportService->getSidebarMenu($userId);
    // ...
}
```

### 3. Cek Service (Logic Utama)
**File:** `be-fitur/app/Services/ReportService.php`

Method `getSidebarMenu()` dan `buildMenuNode()`:

**Logika Hierarchy:**
- Items dengan L0 sama = sibling (sejajar di level yang sama)
- Children harus punya KODEMENU yang dimulai dengan parent KODEMENU + 1 digit tambahan
- Setiap child indentasi 2 spasi di bawah parent

**⚠️ STATUS SAAT INI (2026-05-15): Semua menu flat 1 level — tidak ada nesting**
- Semua 100+ items tampil sebagai top-level, tidak ada yang nested
- Parent (misal "Master Accounting") tampil di level yang sama dengan child-nya (misal "Perkiraan")
- Ini adalah **BUG** — hierarchy tidak berfungsi

### 4. Cek Frontend Store
**File:** `fe-fitur/stores/menu.ts`

Method `fetchMenus()` kirim `userId` ke API:
```typescript
const userId = authStore.user?.userId || authStore.user?.username || ''
const response = await $fetch(`/menus/sidebar?userId=${userId}`)
```

### 5. Cek Frontend Component
**File:** `fe-fitur/components/Sidebar.vue`
- Menggunakan `menuStore` untuk fetch dan render menu
- Menggunakan `MenuItem.vue` untuk recursive rendering

## Query Delphi Reference

Di `pwt/MyProject/FrmUtama.pas` baris 131-141:
```delphi
SQL.Add('Select A.USERID, B.L0, B.KodeMenu L1, B.Keterangan Caption, B.ACCESS, A.HASACCESS');
SQL.add('from DBFLMENU A');
Sql.add('left outer join dbMenu B on B.Kodemenu=A.L1');
Sql.Add('where A.Userid=:0');
Sql.Add('Order by A.Userid, A.L1');
```

**Penting:** Join `DBFLMENU` (hak akses) dengan `DBMENU` (data menu).

## Checklist Jika Menu Tidak Muncul

1. ✅ Cek `userId` sudah dikirim di request
2. ✅ Cek `DBFLMENUREPORT` punya record untuk user tersebut
3. ✅ Cek `Access = 1` di `DBFLMENUREPORT`
4. ✅ Cek `L0 > 0` di `DBMENUREPORT`
5. ✅ Cek KODEMENU prefix match untuk parent-child

## ⚠️ BUG SAAT INI (2026-05-15): All items flat 1 level

Semua menu tampil sebagai top-level, tidak ada nesting. Kemungkinan penyebab:

1. **Frontend tidak handle nested data** — `Sidebar.tsx` render semua items langsung tanpa parent-child logic
2. **API tidak return nested structure** — flat array, tidak ada `children` field
3. **SidebarItem.tsx tidak support recursive** — tidak ada nested rendering

**Files to check untuk fix:**
| File | Kemungkinan Masalah |
|------|---------------------|
| `fe-acc/src/components/Sidebar.tsx` | Render flat — perlu group by parent |
| `fe-acc/src/components/SidebarItem.tsx` | Tidak ada recursive/children handling |
| `fe-acc/src/store/menuStore.ts` | Data flat, tidak ada nested structure |
| Backend API response | Apakah response sudah nested atau flat? |

## Files to Check

| File | Line | Cek Jika |
|------|------|----------|
| `be-acc/app/Services/MenuService.php` | ~60-130 | Logic build tree hierarchy |
| `be-acc/app/Http/Controllers/MenuController.php` | ~30-45 | Endpoint sidebar |
| `fe-acc/src/store/menuStore.ts` | ~80-115 | Frontend fetch dengan userId |
| `fe-acc/src/components/Sidebar.tsx` | full | Render menu — cek apakah flat atau nested |
| `fe-acc/src/components/SidebarItem.tsx` | full | Recursive render — cek children handling |
