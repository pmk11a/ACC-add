---
name: tailwind-v4-fix
description: Tailwind v4 CSS rendering fix untuk fe-acc — sidebar blank karena @tailwind directives tidak dikenali
type: project
---

# Tailwind v4 CSS Rendering Fix — fe-acc

## Problem

Sidebar dan seluruh UI DPEN tidak tampil (layar putih) di browser meskipun DOM elements terdeteksi via Playwright snapshot.

## Penyebab

- **Tailwind v4** (`^4`) menggunakan CSS-first approach
- File `app/globals.css` masih pakai syntax lama Tailwind v3:
  ```css
  @tailwind base;
  @tailwind components;
  @tailwind utilities;
  ```
- Direktif `@tailwind` **tidak dikenali** di Tailwind v4 → tidak ada CSS class (`bg-gray-900`, `fixed`, `md:ml-64`, dll.) yang dirender
- Akibatnya semua elemen ada di DOM tapi tidak terlihat

## Fix

**File: `fe-acc/app/globals.css`**

```css
@import "tailwindcss";

@theme {
  --width-16: 4rem;
  --width-64: 16rem;
}
```

**File: `fe-acc/tailwind.config.js`**

- Hapus/direset (tidak diperlukan di Tailwind v4)

**File: `fe-acc/postcss.config.js`**

- Sudah正确 menggunakan `@tailwindcss/postcss`

## Kenapa Tidak Ada Error?

Playwright snapshot menangkap DOM elements karena elements tetap di-render oleh React. Yang kosong adalah **CSS output** dari Tailwind, bukan HTML. Поэтому tidak ada error di console — hanya styling yang hilang.

## Verifikasi

1. Reload halaman (`Ctrl+Shift+R`)
2. Sidebar kiri (`bg-gray-900`) + menu items harus tampil
3. Dashboard content area (margin `md:ml-64`) harus visible

## Catatan Tambahan

- Tailwind v4 menggunakan `@import "tailwindcss"` bukan `@tailwind` directives
- Custom utilities di `@theme {}` block
- No `tailwind.config.js` needed — cukup di CSS
- Fast Refresh otomatis reload tanpa restart dev server