# Chauffy Garage

Panel web Chauffy untuk **direktur** dan **admin**: absensi dan perjalanan driver, masing-masing dengan rekap bulanan dan Export Excel.
Memakai project Supabase yang **sama** dengan app Flutter Chauffy.

**Stack:** Next.js 16 (App Router, Turbopack, Cache Components) · Supabase (`@supabase/ssr`) · Tailwind CSS 4 · TypeScript · deploy ke Vercel

## Hak akses

Role diambil dari `public.profiles.role` + `is_active`, sama dengan yang dipakai app Flutter.

| Role | Panel |
|---|---|
| `admin` | Semua menu, termasuk Pengaturan |
| `director` | Dashboard, Absensi, Perjalanan, **hanya lihat** (tanpa menu Pengaturan) |
| `driver` / akun nonaktif | Halaman "Akses ditolak" |

Pembatasan ditegakkan di database (RLS/RPC hanya mengizinkan admin menulis), bukan cuma disembunyikan di UI.
Tabel lama `garage_admins` sudah dihapus lewat migrasi `20261216030000_drop_garage_admins.sql` di repo Flutter.
Semua migrasi database bersama ada di repo Flutter: `d:\databaru\flutter\chauffy\supabase\migrations\`.

## Menu

```
Dashboard
Absensi      → Absensi Driver (/attendance), Rekap Absensi (/attendance/summary + /export)
Perjalanan   → Perjalanan Driver (/shifts), Rekap Perjalanan (/rekap + /export)
Pengaturan   (admin)
```

Pohon menu ada di `src/lib/menus.ts`. Setiap menu bisa disembunyikan admin dari Pengaturan → Menu. Export Excel mengikuti menu rekapnya.

## Bahasa

English (default), Bahasa Indonesia, Italiano. URL memakai awalan bahasa: `/en/...`, `/id/...`, `/it/...`.

- Tanpa awalan, `proxy.ts` memilih bahasa dari cookie `chauffy_lang`, lalu header `Accept-Language`, lalu `en`.
- Tombol bendera di setiap layar mengganti bahasa, menyimpan cookie, dan (kalau sudah login) memanggil `set_my_language` supaya bahasa WA/push ikut sama.
- Teks ada di `src/i18n/dictionaries/{en,id,it}.ts`. Jangan menulis teks UI langsung di komponen.

## Struktur

```
src/
├── proxy.ts                       # awalan bahasa + refresh session + redirect login
├── i18n/                          # config bahasa, kamus en/id/it, getDictionary/currentLocale
├── lib/
│   ├── auth.ts                    # requireStaff(): login + role director/admin aktif
│   ├── staff.ts                   # lookupStaff(), canEdit()
│   ├── month.ts / format.ts       # rentang bulan, format jam/durasi (Asia/Jakarta)
│   ├── summary.ts                 # daily_summary, total per driver
│   ├── attendance.ts              # attendance_log, attendance_summary, total per driver
│   ├── menus.ts / menu-access.ts  # pohon menu, menu yang tampil, requireMenu()
│   ├── features.ts                # daftar fitur app (feature_settings)
│   ├── policy.ts / report.ts      # aturan kerja per tanggal, workbook Excel (exceljs)
│   ├── report-request.ts          # bagian bersama route Export Excel
│   └── supabase/                  # client browser/server/proxy
├── components/                    # logo, nav, language switcher, month filter
└── app/
    ├── actions.ts                 # signOut, setLanguage
    └── [lang]/
        ├── login/  no-access/
        └── (panel)/               # dashboard, attendance(/summary/export), shifts, rekap(/export), settings
```

## Setup lokal

```bash
npm install
cp .env.example .env.local      # isi URL + publishable key Supabase
npm run dev                     # http://localhost:3000
```

Akun panel = akun Supabase Auth yang sama dengan app. Pastikan `profiles.role` = `director` atau `admin` dan `is_active = true`.

## Cek sebelum selesai

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Deploy ke Vercel

1. Import repo ke Vercel, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. Supabase → Authentication → URL Configuration → tambahkan URL Vercel.

## Catatan keamanan

- Publishable key terbaca di browser, jadi semua tabel wajib RLS.
- `service_role` / secret key jangan pernah diberi prefix `NEXT_PUBLIC_` dan jangan dipakai di panel.
- Situs di-set `noindex`.

## Next step

- Koreksi perjalanan oleh admin (`correct_shift`) + tampilan log koreksi.
