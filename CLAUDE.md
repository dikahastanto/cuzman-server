# API Client Kantor

Aplikasi desktop mirip Postman untuk internal kantor. Frontend dulu, backend dibahas belakangan.
Dokumentasi dan percakapan memakai Bahasa Indonesia.

## Perintah

- Package manager: **pnpm** (jangan pakai npm/yarn)
- `pnpm dev` jalankan aplikasi
- `pnpm typecheck` cek tipe (node + web)
- `pnpm lint` dan `pnpm format`
- Tambah komponen shadcn: `pnpm dlx shadcn@latest add <nama>`

Setelah mengubah kode, jalankan `pnpm typecheck` dan perbaiki error sebelum selesai.

## Gaya kode (wajib)

- Tanpa titik koma (`;`)
- Tanpa komentar di kode
- Single quote, tanpa trailing comma, sesuai `.prettierrc.yaml`
- Arrow function + named export untuk komponen dan fungsi (`export const LoginPage = () => ...`)
- Nama file kebab-case (`login-page.tsx`, `session-store.ts`)
- TypeScript strict, hindari `any`

## Stack

- Electron + electron-vite + electron-builder
- React 19 + TypeScript
- Tailwind CSS v4 + shadcn/ui + lucide-react
- React Router (`createHashRouter`, import dari `react-router`)
- TanStack Query untuk data server, query key berupa konstanta di `src/renderer/src/api/query-keys.ts`
  (contoh `PROJECTS_QUERY_KEY`)
- Zustand hanya untuk state UI (session, tab terbuka, draft request)
- zod untuk validasi
- CodeMirror 6 (`@uiw/react-codemirror`) untuk editor body/response (belum dipasang)
- dnd-kit untuk drag-drop tree (belum dipasang)

Catatan shadcn: versi baru bisa berbasis Base UI, jadi jangan andalkan prop `asChild`.
Cek dulu file di `src/renderer/src/components/ui/` sebelum memakai API komponen.

## Struktur

```
src/
  main/       proses utama Electron (window, IPC handler, http executor)
  preload/    expose window.api lewat contextBridge
  shared/     tipe & helper yang dipakai main dan renderer
  renderer/src/
    api/          pemanggil backend + konstanta query key
    components/   komponen umum, ui/ hasil shadcn
    features/     auth, projects, workspace, members (satu folder per fitur)
    lib/          util, query-client
    stores/       store zustand
    router.tsx
```

Alias: `@/` → `src/renderer/src`, `@shared/` → `src/shared`.

## Aturan arsitektur

- Request HTTP ke API target **selalu** dijalankan di main process (`src/main/http.ts`) lewat IPC
  `http:send`, bukan `fetch` dari renderer. Tujuannya bebas CORS dan bisa akses API internal kantor.
- Setiap kemampuan baru main process: tambah ke interface `Api` di `src/shared/api.ts`,
  implementasi di `src/preload/index.ts`, handler di `src/main/`.
- Renderer tetap `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.

## Auth

- Tidak ada pendaftaran mandiri. Akun dibuat oleh superadmin lewat `/admin/users`.
  Superadmin pertama dibuat oleh seeder (`pnpm db:seed`) dari env `SUPERADMIN_*`.
- Role: `SUPERADMIN` dan `USER`. User punya `isActive`, `mustChangePassword`, dan `tokenVersion`.
- Satu JWT (default 30 hari, `TOKEN_TTL_DAYS`, tanpa refresh token). Payload: `id`, `email`, `name`,
  `tokenVersion`, `iat`, `exp`. Dikirim sebagai `Authorization: Bearer <token>`.
  Di aplikasi, token disimpan terenkripsi `safeStorage` di main process.
- Auth middleware mengambil user dari database di setiap request. User tidak ada, nonaktif, atau
  `tokenVersion` berbeda → 401 "Sesi berakhir, silakan login lagi". `c.get('auth')` berisi
  `id`, `email`, `name`, `role` (role selalu dari database, bukan dari token).
- `tokenVersion` naik saat user ganti password, password di-reset superadmin, atau akun dinonaktifkan.
  Semua token lama user itu langsung tidak berlaku.
- Sliding token: saat aplikasi dibuka, panggil `GET /auth/me`. Kalau token berumur lebih dari 1 hari,
  `data.token` berisi token baru yang wajib disimpan. Respons 401 → hapus token dan arahkan ke `/login`.
- `mustChangePassword: true` (user baru atau habis di-reset) → aplikasi mengarahkan user ke halaman ganti
  password. `PUT /auth/password` mengembalikan token baru, simpan supaya session tetap jalan.
- Logout cukup menghapus token di sisi aplikasi.
- Factory: `authFactory` (login), `projectFactory` (login + anggota project),
  `superAdminFactory` (login + role `SUPERADMIN`, selain itu 403).
- Aturan superadmin: tidak bisa menonaktifkan atau menurunkan role dirinya sendiri, dan minimal harus
  selalu ada 1 superadmin aktif (400). Password tidak pernah ikut di response.

## Endpoint

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/auth/login` | publik | `{ email, password }` → `{ user, token }`. Akun nonaktif → 403 |
| GET | `/auth/me` | login | `{ user, token }`, `token` null jika belum perlu diperbarui |
| PUT | `/auth/password` | login | `{ currentPassword, newPassword }` → `{ user, token }` |
| GET | `/admin/users` | superadmin | `page`, `limit`, `search` (nama/email), `role`, `status` (`active`/`inactive`) |
| POST | `/admin/users/create` | superadmin | `{ name, email, password, role }`, user wajib ganti password |
| PUT | `/admin/users/edit/:userId` | superadmin | `{ name, email, role }` |
| PATCH | `/admin/users/reset-password/:userId` | superadmin | `{ password }`, user wajib ganti password |
| PATCH | `/admin/users/status/:userId` | superadmin | `{ isActive }` |

Endpoint project, folder, request, dan anggota ada di `src/routes/routes.ts`.

## Env

Lihat `.env.example`. Divalidasi di `src/lib/env.ts`.

- `DATABASE_URL`, `JWT_SECRET` (min 10 karakter), `JWT_ALGORITHM`, `BCRYPT_SALT_ROUNDS`
- `TOKEN_TTL_DAYS` umur token dalam hari, default 30
- `SUPERADMIN_NAME`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD` (min 8 karakter): hanya dipakai seeder,
  wajib diisi sebelum `pnpm db:seed`. Kalau email itu sudah ada, seeder melewatinya tanpa mengubah password.

## Aturan bisnis

- Wajib login sebelum memakai aplikasi. Akun hanya dibuat oleh superadmin.
- Hierarki: User → Project → Folder (bisa bersarang, `parentId`) → Request.
  Request boleh di root project (`folderId: null`).
- Satu project punya tepat 1 owner (`projects.owner_id`), sisanya member.
- Member setara owner (CRUD folder/request, rename, hapus project), kecuali:
  undang anggota, keluarkan anggota, transfer kepemilikan → khusus owner.
- Owner tidak bisa keluar project sebelum transfer kepemilikan.
- Hapus project memakai konfirmasi mengetik nama project.
- Variabel `{{nama}}`: tidak ada environment Dev/Staging/Prod. Tiap user punya variabel sendiri
  per project, disimpan **lokal** terenkripsi `safeStorage`, tidak dikirim ke server.
  Helper ada di `src/shared/variables.ts`. Interpolasi dilakukan di main process sebelum request dikirim.
  Variabel yang belum didefinisikan ditandai merah di URL bar.
- Konflik edit request: kirim `updatedAt`, server menolak (409) jika versi sudah usang.

## Status

Sudah ada: scaffold, routing + guard login (login masih dummy), daftar project dummy,
workspace dengan URL bar + Send yang berjalan lewat IPC.

Berikutnya: sidebar tree folder/request, tab request (Params, Headers, Body, Auth), editor CodeMirror,
panel variabel, halaman pengaturan anggota, lalu integrasi backend.