# Chauffy Garage — Panel Web Direktur & Admin

@AGENTS.md

## 1. Konteks
- Panel web untuk app **Chauffy**, pencatat jam kerja supir pribadi direktur. Jam jemput = mulai kerja, antar pulang = selesai kerja.
- Memakai project Supabase yang **sama** dengan app Flutter di `d:\databaru\flutter\chauffy` (Singapore, `https://fzyoxgqiiakhlkpkejid.supabase.co`).
- Pengguna: driver (hanya app Flutter), direktur, dan Henry (developer + admin).
- Komunikasi dalam Bahasa Indonesia.

## 2. Status (per 2026-12-17)
Sudah selesai dan sudah dicek:
- **Akses** memakai `profiles.role` + `is_active`. `garage_admins`/`is_garage_admin()` sudah dihapus di DB (migrasi `20261216030000_drop_garage_admins.sql`, sudah dijalankan). Henry sudah bisa login.
- **i18n** en (default) / id / it lewat segmen `app/[lang]` + `next/root-params` + kamus TS. Tombol bendera ada di setiap layar.
- **Perjalanan** (`/[lang]/shifts`): `shift_overview` per bulan.
- **Rekap** (`/[lang]/rekap`): `daily_summary` + total per driver + Export Excel (`/[lang]/rekap/export?month=YYYY-MM`, `lib/report.ts` dengan exceljs): satu sheet per driver (nama, bulan, header di baris 6), satu baris per tanggal (mulai, selesai, jam kerja dan lembur dalam jam desimal, keterangan), warna akhir pekan/libur nasional/cuti bersama, total, legenda. Format diambil dari `public/docs/format-report.xlsx`.
- **Pengaturan** (`/[lang]/settings`, khusus admin): tambah/hapus aturan kerja (`add_work_policy`, `delete_work_policy`), ubah role/aktif/WA pengguna (`update_staff_profile`), CRUD titik jemput (RLS). Migrasi `20261216040000_panel_settings.sql` sudah dijalankan. Server action di `settings/actions.ts` cek `canEdit` dulu, lalu DB yang menegakkan.
- **Menu bisa disembunyikan** dari Pengaturan → Menu (tabel `menu_settings`, RPC `set_menu_visible`). Berlaku untuk semua orang termasuk admin; halaman yang disembunyikan ikut ditutup (redirect ke menu pertama yang tampil) dan Export Excel ikut menu Rekap. Pengaturan selalu tampil untuk admin; minimal satu menu lain harus tampil (ditegakkan di RPC). Daftar menu ada di `lib/menus.ts`, cek akses di `lib/menu-access.ts` (`requireMenu`). Keputusan Henry 2026-12-16.
- **Menu parent/child** (keputusan Henry 2026-12-16): Dashboard · Absensi → Absensi Driver (`attendance`), Rekap Absensi (`attendance_summary`) · Perjalanan → Perjalanan Driver (`shifts`), Rekap Perjalanan (`rekap`) · Pengaturan. Pohon di `lib/menus.ts` (`navTree`), sidebar di `components/nav-links.tsx`. Grup tanpa anak yang tampil ikut hilang. Key menu tetap (`shifts`, `rekap`) supaya data `menu_settings` lama tidak berubah.
- **Rekap Absensi** (`/[lang]/attendance/summary` + `/export`): RPC `attendance_summary(p_from, p_to)`. **Gaji dihitung dari absensi, bukan perjalanan** (keputusan Henry 2026-12-16). Aturan: jam kerja 07:00–17:00; waktu sebelum `work_start` tidak dihitung (migrasi `20261216110000`); waktu setelah `work_end` = overtime; di akhir pekan (kalau `weekend_is_overtime`) seluruh jam yang dihitung = overtime; hari libur nasional/cuti bersama dihitung seperti hari biasa. Jam kerja disimpan per aturan (`work_policies.work_start/work_end`) dan bisa diubah di Pengaturan.
- **Aturan absensi baru** (keputusan Henry 2026-12-17, migrasi `20261217000000_attendance_lunch_standard_overtime.sql`, sudah dijalankan): durasi absen = pulang − mulai hitung. **Mulai hitung bisa diatur per jenis hari** (migrasi `20261217010000_attendance_count_from_settings.sql`, sudah dijalankan): kolom `count_from_weekday/weekend/collective/national` di `work_policies` berisi `work_start` atau `clock_in`; urutan prioritas libur nasional > cuti bersama > akhir pekan > hari kerja. Default: hari kerja dan cuti bersama `work_start`, akhir pekan dan libur nasional `clock_in` (aturan lama yang `weekend_is_overtime = false` diisi `work_start` untuk akhir pekan). Mulai hitung terpisah dari aturan overtime. **Rumus overtime bisa diatur** (`work_policies.overtime_deducts_lunch`, default true, migrasi `20261217020000_overtime_lunch_setting.sql`, sudah dijalankan): aktif = (durasi − istirahat) − standar, mati = durasi − standar; akhir pekan/libur nasional memakai dasar yang sama tanpa standar. Baris hari non-kerja diberi warna (akhir pekan biru, cuti bersama kuning, libur nasional merah) di tabel absensi dan Excel, dengan legenda; kolom Tanggal dan Hari terpisah. Jam kerja = durasi − istirahat (`work_policies.lunch_minutes`, default 60, tetap dipotong di akhir pekan/libur). Hari kerja: overtime = jam kerja − standar (`normal_daily_minutes`, kosong = 8:00), minimal 0. Akhir pekan/libur nasional: standar 0, semua jam kerja = overtime. Cuti bersama dihitung seperti hari kerja. RPC mengembalikan `attendance_seconds`, `lunch_seconds`, `standard_seconds`, `count_start_at`, `holiday_name/kind`, `is_full_overtime`. Excel absensi mengikuti `public/docs/format-report-new.xlsx` (satu sheet, satu baris per absensi, terbaru di atas, durasi `[h]:mm` + kolom jam kerja desimal). Tabel Dashboard/Absensi/Rekap Absensi memakai kolom yang sama (`components/attendance-table.tsx`, data dari `attendance_summary`, bukan lagi `attendance_log`).
- **Aturan kerja pakai toggle** (keputusan Henry 2026-12-17, opsi B, migrasi `20261217030000_work_policy_toggle.sql`, sudah dijalankan): hanya satu aturan aktif. Menyalakan aturan (RPC `activate_work_policy`, admin) mencatat baris di `work_policy_activations` dengan `active_from` = hari ini WIB; `private.policy_for(date)` mengambil aktivasi terakhir dengan `active_from <= date` (urut `active_from`, `activated_at`), jadi hari sebelumnya tetap memakai aturan lama. Ini juga dipakai perhitungan Perjalanan. Aturan yang sedang aktif tidak bisa dimatikan langsung; nyalakan aturan lain. `effective_from` tidak dipakai lagi (nullable, unik dihapus). `add_work_policy` tanpa tanggal, aturan baru nonaktif. Hapus hanya untuk aturan yang belum pernah aktif. Panel memakai `fetchPolicyBook` + `policyOn` di `lib/policy.ts`.
- **Cuti** (migrasi Flutter `20261217040000_leave_requests.sql`, sudah dijalankan; panel tidak menulis SQL untuk fitur ini). Keputusan Henry 2026-12-17:
  - Menu Cuti → Pengajuan Cuti (`/[lang]/leave`, key nav `leave`) **selalu tampil** untuk director dan admin. Menu ini tidak ada di `menu_settings`, karena menambah key berarti mengubah constraint DB.
  - Isinya `leave_log` dengan filter status, driver, dan rentang tanggal. Default rentangnya bulan berjalan, terbaru di atas, dengan pagination.
  - Tombol Batalkan memanggil RPC `cancel_leave_request`. **Director boleh membatalkan** (`canCancelLeave` di `lib/staff.ts`); ini pengecualian dari aturan view-only. Notif WA dan push dikirim trigger DB.
  - Pengaturan → Jenis cuti (admin) memakai `add_leave_type`/`update_leave_type`. Kode tidak bisa diubah dan jenis cuti tidak bisa dihapus.
  - Fitur app `attendance_summary` dan `leave` ditambahkan ke `lib/features.ts`.
  - Lampiran cuti (migrasi `20261217060000_leave_attachments.sql`): bucket private `leave-attachments`. Tombol Lihat memanggil server action `attachmentLink`, yang membuat `createSignedUrl(path, 300)` dengan sesi user saat diklik, bukan saat halaman dirender. JPG dan PNG tampil sebagai pratinjau di dialog; selain itu dibuka di tab baru. Panel tidak meng-upload atau menghapus file. `reason` sekarang boleh null.
  - Switch per jenis cuti "Alasan wajib" / "Lampiran wajib" memanggil RPC `set_leave_type_requirements` (admin).
  - Hari cuti dihitung **hanya hari kerja** (`lib/workdays.ts`: bukan akhir pekan aturan aktif dan bukan libur nasional; cuti bersama tetap hari kerja), dan tanggal yang ada absensinya tidak dihitung cuti.
  - Hari cuti tampil sebagai **baris cuti** (ungu) di Rekap Absensi dan Excel-nya (`expandLeaveDays` di `lib/leave.ts`), plus jumlah "Hari cuti" per driver.
- **Terlambat & Kurang jam** (opsi C, keputusan Henry 2026-12-22, hanya di panel, tanpa migrasi): `lateSeconds` = absen masuk − `work_start` hari itu, dibulatkan ke bawah per menit. `shortSeconds` = standar − jam kerja, minimal 0, hanya untuk absensi yang sudah selesai. Keduanya kosong di hari tanpa standar (akhir pekan/libur nasional yang full overtime). Overtime tidak berubah. Kekurangan dihitung per hari dan **tidak boleh ditutup overtime hari lain**; total bulanan di Rekap Absensi menampilkan Terlambat dan Kurang jam terpisah (`bucketTotals`). Tampil di tabel absensi (Dashboard, Absensi, Rekap), Excel absensi, dan card Dashboard "Terlambat & kurang jam" (total bulan ini + jumlah hari). Penjelasan kolom (`lateInfo`, `shortInfo`) tampil di bawah tabel, lewat ikon (i) di judul kolom (`components/info-header.tsx`, Popover API bawaan browser, bukan tooltip hover, keputusan Henry 2026-12-22; id popover tetap, jadi satu tabel absensi per halaman), dan di Excel sebagai catatan header + dua baris di bawah legenda. Jam kerja hari biasa = jumlah per hari `min(jam kerja, standar)` (`normal_seconds` dari DB), jadi untuk absensi selesai di hari kerja berlaku jam kerja + kurang jam = standar. Absensi yang masih berjalan dihitung di klien (`runningSplit` di `lib/attendance.ts` dan `AttendanceDay.runningSplit` di app) dengan rumus DB dan setelan `overtime_deducts_lunch` hari itu, karena DB mengirim `normal_seconds = 0` selama belum absen pulang (keputusan Henry 2026-12-22); Overtime **hanya** dari absensi yang sudah absen pulang (opsi A, keputusan Henry 2026-12-22), jadi selama supir masih bekerja lewat standar, Working Hours + Overtime belum sama dengan Overall. Kartu driver Dashboard: "counted so far" = durasi − istirahat, dengan keterangan "sudah dipotong istirahat", dan overtime baru tampil setelah absen pulang.
- **Paksa update app** (keputusan Henry 2026-12-22: APK langsung, `package_info_plus` disetujui, migrasi `20261222000000_app_version_gate.sql` **BELUM dijalankan**): tabel singleton `app_release` (`min_build_number`, `download_url`), diubah lewat RPC `set_app_release` (admin) dari Pengaturan → Versi app (`app-release-editor.tsx`, `saveAppRelease`). App mengirim header `x-app-build` (build number dari `package_info_plus`); trigger `private.guard_app_version` di attendance, shifts, pickup_arrivals, pickup_requests, leave_requests, rest_days menolak `app_update_required` kalau build di bawah minimum. Dilewati kalau minimum 0, kalau tidak ada user app (cron, service role, SQL Editor), atau kalau header `x-chauffy-client: panel` (dipasang di `lib/supabase/server.ts`, jadi panel tidak pernah diblokir). App versi 1.1.5+7 ke atas menampilkan layar update penuh (`UpdateGate` di builder `MaterialApp`, cek ulang saat resume); versi lama (≤ 1.1.4+6) hanya kena tolakan dari DB.
- **Baris stand by** (teal, keputusan Henry 2026-12-21) di Rekap Absensi dan Excel-nya: `fetchStandBy(range)` di `lib/attendance.ts`. Isinya stand by yang ditandai driver (`rest_days`, sampai hari ini) dan stand by otomatis (hari kerja tanpa absen/cuti, sampai kemarin), dengan keterangan "Ditandai driver" / "Tanpa absen atau cuti". Tampil juga di tabel Absensi Driver dan Dashboard (rentang 365 hari, hanya driver aktif); angka Stand by di Dashboard = jumlah baris stand by bulan ini.
- **Dashboard** (2026-12-17): card besar Absensi (di samping info driver), Jam kerja, Overtime, Overall, dan Cuti & istirahat, masing-masing dibagi hari biasa / Sabtu / Minggu-libur nasional (`bucketTotals`). Istirahat = hari kerja tanpa absen dan tanpa cuti, dihitung sejak absen pertama driver sampai kemarin (`fetchStandBy`), ditambah hari yang ditandai stand by oleh driver di app (tabel `rest_days` status active, migrasi Flutter `20261218000000_rest_days.sql`) sampai hari ini, kecuali tanggal yang ada absen atau cuti. Sama dengan logika app Flutter (2026-12-21). Tabel absensi Dashboard memakai pagination 10 baris (365 hari).
- **Tampilan** (2026-12-17): sidebar bisa dilipat di desktop dan menjadi drawer di mobile (`components/sidebar.tsx`), dengan palet slate + aksen biru dan toggle mode gelap (`components/theme-toggle.tsx`, `lib/theme.ts`). Mode gelap menukar nilai variabel warna di `globals.css` (`.dark`), jadi warna status baru (misalnya palet lain) perlu nilai gelap di sana. Warna aksen dan sidebar memakai token `accent`, `link`, dan `nav-*`; jangan pakai `text-white` di permukaan yang ikut berubah warna.
- **Ambil hari libur dari API** (Pengaturan → Hari libur, keputusan Henry 2026-12-17): server action `previewHolidays` mengambil `https://api-hari-libur.pages.dev/api?year=YYYY` (sumber komunitas, `is_national_holiday: false` = cuti bersama; data 2026 lengkap, 2027 belum lengkap). Admin memilih per tanggal Libur nasional / Cuti bersama / Hari kerja, lalu `saveImportedHolidays` upsert (on `holiday_date`); Hari kerja **tidak disimpan** dan menghapus libur yang sudah ada di tanggal itu. Tidak ada migrasi.
- **Rekap Perjalanan** dan Excel-nya hanya menampilkan jumlah, mulai, selesai, durasi, dan waktu tunggu (tanpa normal/lembur). Dashboard mengambil jam kerja hari ini/bulan ini dan overtime dari `attendance_summary` (tampil kalau salah satu menu Absensi tampil); absensi yang masih terbuka dihitung berjalan dengan `countedSeconds` di `lib/attendance.ts`. Waktu tunggu tetap dari perjalanan.
- **Export Excel** dua jenis (`lib/report.ts`: `buildAttendanceReport`, `buildTripReport`); bagian bersama route ada di `lib/report-request.ts`. Nama file diberi timestamp WIB supaya unik, misalnya `chauffy-attendance-2026-12_20261222-143005.xlsx` (`xlsxResponse(workbook, name, generatedAt)`). Sudah dicek dengan data palsu (openpyxl).
- **Fitur app** (Pengaturan → Fitur app): `feature_settings` lewat RPC `set_feature_enabled` (dibuat sesi lain, 2026-12-16).
- **Absensi** (`/[lang]/attendance`, menu `attendance`): view `attendance_log` per bulan. Dashboard menampilkan absensi hari ini di kartu driver dan 5 absensi terakhir (hanya kalau menu Absensi tampil). Data dari migrasi `20261216070000_attendance.sql` (dibuat sesi lain).
- Aturan kerja hanya tampil di Pengaturan (konsumsi admin). Rekap dan Excel tidak menampilkan teks aturan; Excel tetap memakai aturan untuk warna akhir pekan dan lembur (keputusan Henry 2026-12-16).
- **Dashboard**: kartu driver memakai status absensi hari ini (sedang bekerja / sudah pulang / belum absen, jam masuk-pulang, jam terhitung, overtime), dengan baris Perjalanan di bawahnya (mengantar dari `shift_overview` state open, menunggu dari `pickup_arrivals` tanpa shift dan belum batal, atau tidak bertugas) kalau menu Perjalanan tampil. Kalau kedua menu Absensi disembunyikan, kartu kembali ke status perjalanan. Lalu jam kerja hari ini, jam/lembur/tunggu bulan berjalan (`daily_summary`), jumlah perjalanan tidak lengkap bulan ini, 5 perjalanan terakhir.
- `tsc`, `eslint`, dan `next build` bersih. Sudah dicek di `next start` lokal: redirect bahasa (cookie dan Accept-Language) serta redirect ke login saat belum masuk.

Belum dikonfirmasi atau dikerjakan:
- Pengaturan belum dicoba di browser dengan data asli: semua form sebagai admin, dan redirect ke Dashboard sebagai director.
- Belum ada log khusus perubahan pengaturan (`work_policies` hanya menyimpan `created_by`).
- Belum dikonfirmasi dengan data asli: Perjalanan, Rekap, dan Export Excel saat login sebagai director dan admin. Export Excel baru dicek dengan data palsu.
- Migrasi `20261216100000_attendance_summary.sql` sudah dijalankan (2026-12-16). **Migrasi `20261216110000_attendance_count_from_work_start.sql` BELUM dijalankan**; sebelum itu, absen sebelum 07:00 masih ikut terhitung jam kerja.
- Rekap Absensi, Export Absensi, Dashboard versi absensi, dan form jam kerja belum dicoba dengan data asli.
- `daily_summary` (perjalanan) masih menghitung normal/lembur di DB, tapi panel tidak menampilkannya lagi.
- Migrasi `20261216060000_menu_settings.sql` sudah dijalankan (2026-12-16). Sembunyikan/tampilkan menu belum dicoba di browser.
- Migrasi `20261216050000_public_holidays.sql` sudah dijalankan (2026-12-16). Bagian Hari libur di Pengaturan dan Export Excel belum dicoba dengan data asli.
- Hari libur baru dipakai untuk tampilan Excel. Belum memengaruhi hitungan lembur di `daily_summary`.
- `exceljs` (disetujui Henry 2026-12-16) membawa 8 peringatan `npm audit` dari dependency turunan (unzipper, glob, uuid). Panel hanya menulis xlsx, tidak membaca file dari luar.
- Dashboard belum dicek dengan data asli, terutama status "menunggu" dan "mengantar".
- Repo git: `https://github.com/hnrywlsnmarx/chauffy-garage` (branch `master`, **publik**). Jangan commit `.env`/secret; `.gitignore` sudah mengecualikan `.env*` kecuali `.env.example`.
- Belum ada test otomatis. Menambah test runner seperti vitest berarti dependency baru, jadi perlu approval.

## 3. Hak akses (keputusan Henry)
| Role | Panel |
|---|---|
| `admin` | Semua menu, termasuk Pengaturan |
| `director` | Dashboard, Absensi, Perjalanan, Rekap, Cuti, **hanya lihat** (badge "View only"), kecuali boleh membatalkan cuti. Menu Pengaturan disembunyikan dan `/settings` di-redirect ke Dashboard (keputusan 2026-12-16) |
| `driver` / nonaktif | Halaman "Akses ditolak" |

Pembatasan wajib ditegakkan di **database** (RLS/RPC hanya admin yang boleh menulis), tidak cukup dengan menyembunyikan tombol. Di UI, sembunyikan kontrol ubah dengan `canEdit(user)`.

## 4. Struktur & konvensi kode
- `src/proxy.ts` → `lib/supabase/proxy.ts`: menambah awalan bahasa (cookie `chauffy_lang`, lalu `Accept-Language`, lalu `en`), me-refresh session, dan mengarahkan ke login. Path publik: `/login` dan `/no-access`.
- `src/i18n/config.ts`: `locales`, `hasLocale`, `localePath`, `splitLocale`, `timeZone = "Asia/Jakarta"`.
- `src/i18n/dictionary.ts`: `getDictionary`, `currentLocale` (memakai root param, server-only).
- `src/i18n/dictionaries/{en,id,it}.ts`: `en` adalah sumber tipe `Dictionary`. **Semua teks UI masuk ke sini**, tidak boleh hard-code di komponen. Tambah key di tiga file sekaligus.
- `next/root-params` **tidak bisa** dipakai di Server Action dan Route Handler. Kirim `lang` lewat hidden input (lihat `signOut`, `signIn`), atau ambil dari `ctx.params` (lihat `rekap/export/route.ts`).
- `src/lib/auth.ts`: `requireStaff()` dipanggil di Server Component dalam `<Suspense>` dan me-redirect ke login atau no-access.
- `src/lib/staff.ts`: `lookupStaff(supabase)` (dipakai juga di Route Handler) dan `canEdit()`.
- `src/lib/month.ts` (param `?month=YYYY-MM`), `src/lib/format.ts` (jam dan durasi `H:MM`, zona Asia/Jakarta), `src/lib/summary.ts` (rekap per hari, total per driver, `rowFlags`), `src/lib/policy.ts` (aturan kerja per tanggal), `src/lib/report.ts` (workbook Excel).
- `src/app/actions.ts`: `signOut(formData)`, `setLanguage(locale)`. `setLanguage` menyimpan cookie dan memanggil RPC `set_my_language`, supaya bahasa WA dan push ikut berubah.
- Cache Components aktif. Baca waktu (`new Date()`) setelah `await io()`, dan taruh data runtime di dalam `<Suspense>`.
- Navigasi antar halaman panel tidak memakai `<Suspense>` di `(panel)/layout.tsx` (layout tidak dirender ulang), dan `loading.tsx` di `(panel)/` juga tidak menolong (validasi dev tetap error). Setiap folder halaman panel punya `loading.tsx` sendiri (dashboard, attendance, attendance/summary, shifts, rekap, settings). Halaman baru wajib diberi `loading.tsx` juga.

Aturan kerja:
- Tulis kode **tanpa komentar**. Penjelasan masuk ke catatan, bukan ke kode.
- Jangan menambah dependency tanpa approval Henry.
- Hanya publishable key. **Jangan pernah** memakai service_role atau secret key di panel, dan jangan beri prefix `NEXT_PUBLIC_` pada secret.
- Investigasi dulu, laporkan, ajukan rencana. Perubahan skema DB, RLS, business rule, dan arsitektur harus menunggu approval.
- Definition of Done: `npx tsc --noEmit`, `npm run lint`, dan `npm run build` bersih. Laporkan apa adanya, termasuk yang belum diuji.

## 5. Database (milik repo Flutter)
- **Semua migrasi ada di `d:\databaru\flutter\chauffy\supabase\migrations\`**, jadi satu sumber skema. Migrasi baru untuk panel ditulis di folder itu dengan timestamp setelah `20261216030000`, berisi query lengkap termasuk RLS, lalu dijalankan Henry lewat SQL Editor.
- Helper role: `private.current_app_role()` mengembalikan role user aktif, atau null.

Yang bisa dipakai panel:
| Objek | Isi | Akses |
|---|---|---|
| `profiles` | id, full_name, role, is_active, whatsapp_number, language | select: diri sendiri, atau semua untuk director/admin. Update role/is_active/WA: RPC `update_staff_profile` (admin) |
| `work_policies` | effective_from, normal_daily_minutes, weekend_days, weekend_is_overtime, max_open_hours, work_start, work_end, note | select: user aktif. Tambah: RPC `add_work_policy`, hapus yang belum berlaku: `delete_work_policy` (admin) |
| `shift_overview` (view, security_invoker) | id, driver_name, shift_date, start_at, end_at, state (open/closed/incomplete), duration_seconds, arrived_at, wait_seconds, flag offline, corrected_at | director/admin melihat semua |
| `daily_summary(p_from date, p_to date)` | per driver per hari: shift/closed/open/incomplete/corrected/offline_count, worked/normal/overtime/waiting_seconds, is_weekend | maksimal 366 hari |
| `correct_shift(p_shift_id, p_start_at, p_end_at, p_reason)` | koreksi shift, tercatat di audit log | **admin saja** |
| `shift_audit_log` | old_row/new_row, actor, reason, waktu | select: admin saja |
| `pickup_places` | name, lat, lng, radius_m (20–2000), is_active | select: user aktif. Insert/update/delete: admin, lewat RLS |
| `pickup_arrivals`, `pickup_requests` | data Arrived dan request jemput | select sesuai role |
| `set_my_language(p_language)` | mengubah bahasa profil sendiri | authenticated |
| `menu_settings` | menu_key (dashboard/attendance/attendance_summary/shifts/rekap), is_visible, updated_by | select: user aktif. Ubah: RPC `set_menu_visible` (admin) |
| `attendance_log` (view, security_invoker) | id, driver_id, driver_name, work_date, clock_in_at/out_at, flag offline, state (open/closed/incomplete), duration_seconds, is_today | director/admin melihat semua. Satu baris per driver per hari; `clock_out` ditolak setelah lewat tengah malam (`attendance_day_ended`); belum ada RPC koreksi absensi |
| `attendance_summary(p_from, p_to)` | per absensi: worked/normal/overtime_seconds (overtime = setelah work_end WIB), work_start/work_end aturan hari itu | maksimal 366 hari, security invoker |
| `feature_settings` | feature_key (arrival/attendance/pickup_request/trip_log), is_enabled | select: user aktif. Ubah: RPC `set_feature_enabled` (admin). Insert ke tabel fitur ditolak trigger kalau fitur dimatikan |
| `leave_types` | code, name_en/id/it, earliest_start_offset_days (-30..30), sort_order, is_active | select: user aktif. Ubah: RPC `add_leave_type`, `update_leave_type` (admin) |
| `leave_log` (view, security_invoker) | cuti + driver_name, nama jenis 3 bahasa, day_count (hari kalender), status active/cancelled, cancelled_by_name, cancel_reason, driver_can_cancel | director/admin melihat semua. Batal: RPC `cancel_leave_request(p_request_id, p_reason)` (director/admin kapan saja, driver sebelum mulai) |
| `app_release` | singleton: min_build_number (0 = tidak memblokir), download_url (https), updated_by | select: anon + authenticated. Ubah: RPC `set_app_release(p_min_build_number, p_download_url)` (admin) |
| `public_holidays` | holiday_date (unik), name, kind (national/collective) | select: user aktif. Insert/update/delete: admin, lewat RLS |

## 6. Langkah berikutnya (urutan disarankan)
0. Cek fitur Cuti, Rekap Absensi, Export-nya, Dashboard, sidebar, dan mode gelap di browser dengan data asli, sebagai admin dan director.
1. **Koreksi perjalanan** oleh admin lewat `correct_shift`, plus tampilan `shift_audit_log`.
2. Deploy ke Vercel (env: URL + publishable key; tambahkan URL Vercel di Supabase Auth → URL Configuration).
