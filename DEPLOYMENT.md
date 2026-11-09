# Deployment: Vercel + Render + Supabase

Panduan ini menjelaskan cara men-deploy **Siaga Karhutla** secara terpisah:

| Bagian | Platform | Domain |
|---|---|---|
| Frontend Next.js | Vercel | `karhutla.bybran.my.id` |
| Backend FastAPI | Render | `api-karhutla.bybran.my.id` |
| Database + Realtime | Supabase | `https://<project-ref>.supabase.co` |

> Domain `bybran.my.id` dan `www.bybran.my.id` **jangan diubah** karena sudah dipakai website lain. Gunakan subdomain di atas.

---

## 1. Prasyarat

- Repo GitHub berisi seluruh project (frontend + backend dalam satu repo).
- Project Supabase sudah dibuat dan `supabase/migrations/001_init.sql` + `supabase/seed.sql` sudah dijalankan.
- Akun Vercel dan Render (free tier cukup).
- Domain `bybran.my.id` terdaftar di akun Vercel yang sama.

Struktur repo yang dipakai:

```text
siaga-karhutla/
├── backend/          -> Render (Root Directory: backend)
├── frontend/         -> Vercel (Root Directory: frontend)
├── supabase/
├── render.yaml
└── DEPLOYMENT.md
```

Satu repository cukup. Tidak perlu memisahkan frontend dan backend ke dua repo.

---

## 2. Push ke GitHub

Dari root project:

```powershell
git add .
git status
git commit -m "feat: Siaga Karhutla early warning system"
```

Pastikan `backend/.env` dan `frontend/.env.local` **tidak** ikut ter-stage.

Buat repo kosong di GitHub (tanpa README), lalu:

```powershell
git remote add origin https://github.com/USERNAME/siaga-karhutla.git
git push -u origin master
```

Jika memakai GitHub CLI:

```powershell
gh repo create USERNAME/siaga-karhutla --private --source=. --remote=origin --push
```

---

## 3. Deploy backend ke Render

### Opsi A — Blueprint `render.yaml`

1. Buka Render Dashboard -> **New** -> **Blueprint**.
2. Hubungkan repo GitHub.
3. Render membaca `render.yaml` dan membuat service `siaga-karhutla-api`.
4. Isi environment variable yang bertanda `sync: false` (lihat tabel di bawah).
5. Deploy.

### Opsi B — Manual Web Service

1. **New** -> **Web Service** -> hubungkan repo.
2. Isi:
   - **Name:** `siaga-karhutla-api`
   - **Root Directory:** `backend`
   - **Runtime:** Python 3.12
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
   - **Plan:** Free
3. Tambahkan environment variables:

| Key | Contoh nilai | Wajib |
|---|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Ya |
| `SUPABASE_SERVICE_ROLE_KEY` | `service-role-secret` | Ya |
| `CORS_ORIGINS` | `https://karhutla.bybran.my.id,http://localhost:3000` | Ya |
| `TELEGRAM_BOT_TOKEN` | token bot | Opsional |
| `TELEGRAM_CHAT_ID` | chat id | Opsional |
| `OPENWEATHER_API_KEY` | API key OWM | Opsional |
| `FIRMS_MAP_KEY` | MAP_KEY NASA | Opsional |
| `FIRMS_SOURCE` | `VIIRS_SNPP_NRT` | Opsional |
| `NOTIFICATION_COOLDOWN_SECONDS` | `600` | Opsional |
| `PYTHON_VERSION` | `3.12.10` | Disarankan |

4. Deploy dan catat URL sementara, misal:
   `https://siaga-karhutla-api.onrender.com`

5. Tes:

```powershell
curl https://siaga-karhutla-api.onrender.com/api/health
```

Harus muncul `"supabase_connected": true`.

> Render free tier akan tidur setelah ±15 menit tanpa request. Request pertama bisa lambat 30–60 detik.

---

## 4. Deploy frontend ke Vercel

1. Vercel Dashboard -> **Add New** -> **Project** -> import repo yang sama.
2. Konfigurasi:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Next.js
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install`
3. Environment variables:

| Key | Nilai |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api-karhutla.bybran.my.id` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable key |

4. Deploy.

> `NEXT_PUBLIC_*` dibaca saat build. Setelah mengubah nilainya, lakukan **Redeploy**, bukan hanya restart.

---

## 5. Pasang domain

### 5.1 Frontend: `karhutla.bybran.my.id`

1. Buka project frontend di Vercel.
2. **Settings** -> **Domains** -> **Add**.
3. Masukkan `karhutla.bybran.my.id`.
4. Karena nameserver `bybran.my.id` sudah di Vercel, record DNS biasanya dibuat otomatis. Jika diminta manual:
   - Type: `CNAME`
   - Name: `karhutla`
   - Value: `cname.vercel-dns.com`
5. Tunggu status **Valid Configuration** dan SSL aktif.

### 5.2 Backend: `api-karhutla.bybran.my.id`

1. Buka service backend di Render.
2. **Settings** -> **Custom Domains** -> **Add Custom Domain**.
3. Masukkan `api-karhutla.bybran.my.id`.
4. Render menampilkan target CNAME, misal:
   `siaga-karhutla-api.onrender.com`.
5. Buka **Vercel Dashboard** -> **Domains** -> `bybran.my.id` -> **DNS Records**.
6. Tambahkan:

| Type | Name | Value | TTL |
|---|---|---|---|
| `CNAME` | `api-karhutla` | `siaga-karhutla-api.onrender.com` | Auto / 60 |

7. Tunggu Render memverifikasi domain dan menerbitkan SSL.

> Jangan mengubah record apex `bybran.my.id` atau `www`. Keduanya milik website lama.

### 5.3 Update CORS

Setelah domain frontend aktif, ubah environment backend:

```env
CORS_ORIGINS=https://karhutla.bybran.my.id,http://localhost:3000
```

Redeploy backend. Tanpa ini browser akan terkena error CORS.

### 5.4 Update API URL frontend

Pastikan Vercel memakai:

```env
NEXT_PUBLIC_API_URL=https://api-karhutla.bybran.my.id
```

Tanpa trailing slash. Redeploy frontend.

---

## 6. Verifikasi hosting

```powershell
# backend
curl https://api-karhutla.bybran.my.id/api/health

# frontend
curl -I https://karhutla.bybran.my.id
```

Cek manual:

- [ ] `https://karhutla.bybran.my.id/map` menampilkan 8 sensor dari Supabase.
- [ ] Banner **Mode demo** tidak muncul.
- [ ] `https://karhutla.bybran.my.id/notifications` menampilkan **Realtime aktif**.
- [ ] Notifikasi baru muncul tanpa reload.
- [ ] Cuaca Open-Meteo muncul di panel sensor.
- [ ] Layer NASA FIRMS tampil di peta.
- [ ] Toggle ID/EN bekerja.

---

## 7. Simulator ke backend hosting

Simulator tidak dijalankan di Vercel/Render free tier. Jalankan dari laptop dan arahkan ke backend publik:

```powershell
cd backend
.\.venv\Scripts\python.exe simulator.py `
  --base-url https://api-karhutla.bybran.my.id `
  --interval 6 `
  --scenario cycle
```

Notifikasi akan masuk ke dashboard Vercel secara realtime.

Untuk satu batch saja:

```powershell
.\.venv\Scripts\python.exe simulator.py --base-url https://api-karhutla.bybran.my.id --once --scenario bahaya
```

---

## 8. Troubleshooting

| Gejala | Penyebab / solusi |
|---|---|
| Frontend menampilkan Mode demo | `NEXT_PUBLIC_API_URL` salah, backend belum deploy, atau CORS menolak |
| `CORS error` di console | Tambahkan domain Vercel persis ke `CORS_ORIGINS`, lalu redeploy backend |
| `/api/health` 404 | Root Directory Render bukan `backend`, atau start command salah |
| Backend 503 Supabase | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` belum diisi di Render |
| Realtime tidak aktif | `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` kosong atau salah; redeploy Vercel |
| Realtime terputus | Cek Realtime publication `notification_logs` di Supabase |
| Domain SSL belum aktif | Tunggu propagasi DNS 5–30 menit; pastikan CNAME benar |
| Request pertama lambat | Render free tier cold start; buka `/api/health` dulu |
| Build Vercel gagal | Pastikan Root Directory `frontend`, bukan root repo |
| Data tidak update | Simulator belum berjalan; dashboard hanya menampilkan data terakhir |

---

## 9. Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` **hanya** di environment Render. Jangan pernah di Vercel atau frontend.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` memang publik dan aman untuk browser.
- File `.env` dan `.env.local` sudah masuk `.gitignore`.
- Jangan commit kredensial ke GitHub.
- Untuk produksi nyata, tambahkan autentikasi admin dan rate limit pada endpoint tulis.

---

## 10. Checklist deploy

- [ ] Repo GitHub berisi `frontend/`, `backend/`, `supabase/`, `render.yaml`.
- [ ] Migrasi + seed Supabase sudah dijalankan.
- [ ] Render backend deploy sukses dan `/api/health` mengembalikan `supabase_connected: true`.
- [ ] Custom domain backend aktif dan SSL valid.
- [ ] Vercel frontend deploy sukses.
- [ ] Custom domain frontend aktif dan SSL valid.
- [ ] `CORS_ORIGINS` berisi domain frontend.
- [ ] `NEXT_PUBLIC_API_URL` berisi domain backend.
- [ ] Dashboard menampilkan data Supabase, bukan mode demo.
- [ ] Realtime notifikasi terbukti bekerja.
- [ ] Simulator berhasil mengirim data ke backend hosting.
