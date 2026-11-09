# Siaga Karhutla

**Sistem Peringatan Dini Karhutla Indonesia** — prototipe penelitian yang mengintegrasikan telemetri sensor IoT (virtual/real), data cuaca Open API, titik panas satelit NASA FIRMS, dan visualisasi Web GIS.

- **Backend:** Python FastAPI
- **Database:** Supabase (PostgreSQL + PostGIS + Realtime)
- **Frontend:** Next.js App Router, Tailwind CSS, Leaflet, Lucide React
- **Integrasi:** OpenWeatherMap (opsional) / Open-Meteo (fallback gratis), NASA FIRMS, Telegram Bot (opsional)
- **Bahasa:** Indonesia & English (toggle instan)

---

## 1. Fitur

| Modul | Deskripsi |
|---|---|
| Ingest telemetri | `POST /api/telemetry` menerima suhu, kelembapan, asap, angin |
| Rule engine | Mengklasifikasikan **Aman / Waspada / Bahaya** secara transparan |
| Notifikasi bilingual | Judul & pesan tersimpan dalam Bahasa Indonesia dan English |
| Telegram alert | Otomatis untuk level **WARNING / CRITICAL** (jika dikonfigurasi) |
| Web GIS | Peta Indonesia dengan marker sensor berwarna + layer titik panas FIRMS |
| Realtime notification center | Supabase Realtime (`postgres_changes`) + filter severity + mark as read |
| Cuaca per sensor | OpenWeatherMap, fallback otomatis ke Open-Meteo tanpa API key |
| Simulator IoT | Node virtual Riau, Kalbar, Kalteng, Sumsel, Jambi, Kalsel, Kaltim, Papua |
| Demo mode | UI tetap bisa dieksplorasi tanpa backend/Supabase (data contoh) |

Wilayah peta dibatasi pada Indonesia: `[95.0, -11.0, 141.0, 6.0]`, center `[-2.5489, 118.0149]`, zoom `5`.

---

## 2. Arsitektur

```
┌──────────────────────┐        HTTP POST        ┌─────────────────────────┐
│ Simulator IoT        │ ──────────────────────> │ FastAPI                 │
│ (virtual sensor node)│                         │ - rule engine           │
└──────────────────────┘                         │ - notifikasi bilingual  │
                                                 │ - Telegram              │
┌──────────────────────┐                         │ - proxy cuaca/FIRMS     │
│ OpenWeatherMap /     │ <─────────────────────> │                         │
│ Open-Meteo           │                         └────────────┬────────────┘
└──────────────────────┘                                      │ service_role
┌──────────────────────┐                                      ▼
│ NASA FIRMS           │ <─────────────────────> ┌─────────────────────────┐
└──────────────────────┘                         │ Supabase                │
                                                 │ PostgreSQL + PostGIS    │
                                                 │ Realtime + RLS          │
                                                 └────────────┬────────────┘
                                                              │ anon + Realtime
                                                              ▼
                                                 ┌─────────────────────────┐
                                                 │ Next.js Dashboard       │
                                                 │ Leaflet + Tailwind      │
                                                 │ i18n ID/EN              │
                                                 └─────────────────────────┘
```

---

## 3. Struktur Project

```
.
├── backend/
│   ├── main.py              # FastAPI, rule engine, Telegram, cuaca, FIRMS
│   ├── simulator.py         # Simulator telemetri IoT
│   ├── test_rule_engine.py  # Unit test rule engine
│   ├── requirements.txt
│   ├── Procfile             # Start command Railway/Render
│   ├── .python-version
│   └── .env.example
├── frontend/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx         # redirect ke /map
│   │   ├── map/page.tsx     # Web GIS dashboard
│   │   └── notifications/page.tsx
│   ├── components/
│   │   ├── Header.tsx
│   │   ├── LanguageToggle.tsx
│   │   ├── MapView.tsx
│   │   └── NotificationCard.tsx
│   ├── lib/
│   │   ├── dictionary.ts    # kamus ID/EN
│   │   ├── language-context.tsx
│   │   ├── supabase.ts
│   │   ├── api.ts
│   │   ├── demo-data.ts
│   │   ├── format.ts
│   │   ├── types.ts
│   │   └── ui.ts
│   └── .env.local.example
├── supabase/
│   ├── migrations/001_init.sql
│   └── seed.sql
├── render.yaml              # Blueprint backend Render
├── DEPLOYMENT.md            # Panduan deploy Vercel + Render
└── README.md
```

---

## 4. Prasyarat

- **Node.js 20+** (diuji dengan Node 24)
- **Python 3.11+** (diuji dengan Python 3.12)
- Akun **Supabase** gratis: <https://supabase.com>
- (Opsional) Bot Telegram
- (Opsional) API key OpenWeatherMap / NASA FIRMS

> Tanpa API key pun sistem tetap berjalan: cuaca memakai **Open-Meteo** dan hotspot memakai **CSV publik NASA FIRMS**.

---

## 5. Setup Supabase

1. Buat project baru di Supabase (region **Southeast Asia / Singapore** disarankan).
2. Buka **SQL Editor** → New query.
3. Copy-paste seluruh isi `supabase/migrations/001_init.sql` → **Run**.
   Script ini membuat:
   - ekstensi `postgis`
   - tabel `sensor_nodes`, `telemetry_logs`, `notification_logs`
   - spatial index `GIST(location)`
   - view `sensor_live` (sensor + telemetry terakhir)
   - RLS read-only untuk anon
   - publikasi Realtime untuk `notification_logs`
4. Jalankan `supabase/seed.sql` untuk mengisi 8 node sensor + contoh telemetri/notifikasi.
5. Ambil kredensial di **Project Settings → API**:
   - `Project URL` → `SUPABASE_URL` (backend) & `NEXT_PUBLIC_SUPABASE_URL` (frontend)
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY` (frontend saja)
   - `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY` (backend saja, **jangan pernah** ditaruh di frontend)

> **Realtime:** migrasi sudah menambahkan `notification_logs` ke publication `supabase_realtime`. Jika belum menerima event, cek **Database → Replication** di dashboard Supabase, atau jalankan:
> ```sql
> alter publication supabase_realtime add table public.notification_logs;
> ```

---

## 6. Setup Backend

### Windows (PowerShell)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# edit .env lalu isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY
uvicorn main:app --reload --port 8000
```

Jika `py` tidak tersedia:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Jika PowerShell memblokir aktivasi venv:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### macOS / Linux

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env
uvicorn main:app --reload --port 8000
```

Cek kesehatan:

```bash
curl http://localhost:8000/api/health
```

Dokumentasi interaktif (Swagger): <http://localhost:8000/docs>

### Tes rule engine

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest test_rule_engine -v
```

13 skenario menguji batas ambang **Aman / Waspada / Bahaya**, kombinasi panas-kering, prioritas critical, dan kelengkapan alasan bilingual.

### Isi `backend/.env`

```env
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
TELEGRAM_BOT_TOKEN=            # opsional
TELEGRAM_CHAT_ID=              # opsional
OPENWEATHER_API_KEY=           # opsional (fallback Open-Meteo)
FIRMS_MAP_KEY=                 # opsional (fallback CSV publik)
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
NOTIFICATION_COOLDOWN_SECONDS=600
```

---

## 7. Menjalankan Simulator IoT

Simulator mengambil daftar sensor dari backend, lalu mengirim telemetri periodik.

```powershell
cd backend
.\.venv\Scripts\Activate.ps1

# Demo lengkap: skenario berganti tiap 5 tick
python simulator.py --interval 6 --scenario cycle

# Skenario tetap
python simulator.py --scenario normal --interval 5
python simulator.py --scenario waspada --interval 5
python simulator.py --scenario bahaya --interval 5

# Satu batch saja
python simulator.py --once --scenario bahaya
```

Skenario `cycle` akan membuat status node bergantian **Aman → Waspada → Bahaya**, sehingga notifikasi dan alert Telegram dapat teruji.

> Simulator membutuhkan seed SQL sudah dijalankan (`supabase/seed.sql`).

---

## 8. Setup Frontend

```powershell
cd frontend
npm install
copy .env.local.example .env.local
# edit .env.local
npm run dev
```

Isi `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Buka:

- <http://localhost:3000> → otomatis ke `/map`
- <http://localhost:3000/map> → Web GIS dashboard
- <http://localhost:3000/notifications> → Notification Center

Build produksi:

```bash
npm run build
npm run start
```

---

## 9. Setup Telegram (Opsional)

1. Chat **@BotFather** → `/newbot` → simpan token.
2. Kirim pesan apa pun ke bot (tekan **Start**).
3. Ambil chat id:
   - buka `https://api.telegram.org/bot<TOKEN>/getUpdates`, atau
   - gunakan **@userinfobot**.
4. Isi `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` di `backend/.env`.
5. Restart FastAPI.

Telegram hanya dikirim untuk level **WARNING** dan **CRITICAL**. Status pengiriman tampil di badge notification center (`Telegram terkirim` / `Belum terkirim`).

---

## 10. Rule Engine

Threshold ada di `backend/main.py` dan mudah diubah untuk penelitian.

| Level | Kondisi (salah satu) |
|---|---|
| **BAHAYA / CRITICAL** | suhu ≥ 38 °C; asap ≥ 600 ppm; kelembapan ≤ 35%; kombinasi suhu ≥ 35 °C & kelembapan ≤ 40%; angin ≥ 40 km/jam |
| **WASPADA / WARNING** | suhu ≥ 34 °C; asap ≥ 300 ppm; kelembapan ≤ 50%; angin ≥ 25 km/jam |
| **AMAN / SAFE** | seluruh parameter di bawah ambang |

Notifikasi dibuat saat **status berubah** (termasuk recovery ke Aman) atau setelah **cooldown 10 menit** untuk level yang sama, agar tidak spam. Nilai cooldown dapat diubah lewat `NOTIFICATION_COOLDOWN_SECONDS`.

---

## 11. API Endpoints

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | Status backend & konfigurasi integrasi |
| POST | `/api/telemetry` | Ingest telemetri + rule engine + notifikasi |
| GET | `/api/notifications` | Daftar notifikasi (`limit`, `severity`, `unread_only`) |
| PATCH | `/api/notifications/{id}/read` | Tandai satu notifikasi dibaca |
| POST | `/api/notifications/read-all` | Tandai semua dibaca |
| GET | `/api/sensors` | Sensor + telemetri terakhir (view `sensor_live`) |
| GET | `/api/weather?lat=&lon=` | Cuaca (OpenWeatherMap → Open-Meteo) |
| GET | `/api/hotspots?days=&limit=` | Titik panas NASA FIRMS |
| GET | `/docs` | Swagger UI |

Contoh telemetri manual:

```bash
curl -X POST http://localhost:8000/api/telemetry \
  -H "Content-Type: application/json" \
  -d "{\"sensor_id\":\"<UUID-SENSOR>\",\"temperature\":39.2,\"humidity\":31,\"smoke_level\":820,\"wind_speed\":24}"
```

---

## 12. Mode Demo

Jika frontend dijalankan tanpa backend/Supabase:

- `/map` menampilkan 8 node sensor contoh + 12 titik panas contoh.
- `/notifications` menampilkan 4 notifikasi bilingual contoh.
- Banner kuning **Mode demo** muncul, dan realtime otomatis nonaktif jika env Supabase kosong.

Mode ini berguna untuk screenshot, presentasi awal, atau pengembangan UI sebelum infrastruktur siap.

---

## 13. Troubleshooting

| Masalah | Solusi |
|---|---|
| Backend 503 “Supabase belum dikonfigurasi” | Isi `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` di `backend/.env`, restart uvicorn |
| Realtime tidak menerima event | Pastikan `notification_logs` ada di publication `supabase_realtime` dan RLS SELECT policy aktif |
| Peta kosong / marker tidak muncul | Cek `GET /api/sensors`; pastikan seed SQL dijalankan; buka console browser |
| CORS error | Tambahkan origin frontend ke `CORS_ORIGINS` |
| Telegram tidak terkirim | Token/chat id salah, atau bot belum dimulai (tekan Start) |
| Cuaca gagal | Backend otomatis fallback ke Open-Meteo; cek koneksi internet |
| FIRMS 502 | API satelit sedang tidak tersedia; backend memakai cache lama jika ada |
| `python` tidak ditemukan | Install Python 3.12, atau gunakan `py -3.12` |
| `npm install` lambat | Gunakan Node 20+ dan koneksi stabil; dependency sudah dipin |
| Dev error `Cannot find module './897.js'` | Jangan jalankan `npm run build` saat `npm run dev` aktif; hentikan dev, hapus folder `.next`, lalu `npm run dev` lagi |

---

## 14. Catatan untuk Penelitian

- **Sensor virtual:** simulator berperan sebagai *virtual sensor node* untuk menguji pipeline ingest → rule engine → notifikasi → Web GIS tanpa pemasangan hardware di hutan. Dokumentasikan model generatif data (siklus harian, noise, skenario) di Bab 3.
- **Kontribusi model:** rule engine saat ini adalah baseline yang transparan. Pengembangan lanjutan dapat membandingkan **weighted sum**, **fuzzy Mamdani**, atau model ML, lalu memvalidasi hasilnya terhadap hotspot NASA FIRMS (confusion matrix, precision/recall/F1).
- **Keterbatasan prototipe:** belum ada autentikasi pengguna, notifikasi hanya di dashboard/Telegram, dan cakupan peta bersifat nasional dengan node virtual pada titik rawan — bukan pengganti sistem operasional BMKG/BNPB.
- **Kebaruan:** integrasi data sensor lokal (suhu, kelembapan, asap) dengan data cuaca open API dan hotspot satelit dalam satu pipeline peringatan dini bilingual berbasis Web GIS.

---

## 15. Deployment (Vercel + Render)

Panduan lengkap ada di **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

Ringkasan:

| Bagian | Platform | Root Directory | Domain |
|---|---|---|---|
| Frontend | Vercel | `frontend` | `karhutla.bybran.my.id` |
| Backend | Render | `backend` | `api-karhutla.bybran.my.id` |
| Database + Realtime | Supabase | — | `https://xxxx.supabase.co` |

Satu repo GitHub dipakai untuk keduanya. Tidak perlu dua repository.

Langkah singkat:

1. Push repo ke GitHub.
2. Render → New Web Service/Blueprint → Root Directory `backend` → isi env Supabase.
3. Vercel → Import repo → Root Directory `frontend` → isi `NEXT_PUBLIC_API_URL` dan env Supabase.
4. Tambahkan domain frontend ke Vercel dan domain backend ke Render.
5. Karena nameserver `bybran.my.id` ada di Vercel, CNAME `api-karhutla` dibuat di **Vercel → Domains → DNS Records**.
6. Set `CORS_ORIGINS=https://karhutla.bybran.my.id` di Render, lalu redeploy.
7. Jalankan simulator dari laptop dengan `--base-url https://api-karhutla.bybran.my.id`.

> Jangan mengubah apex `bybran.my.id` atau `www` karena sudah dipakai website lain.

---

## 16. Lisensi & Atribusi Data

- Peta: © OpenStreetMap contributors (tile standar OSM)
- Titik panas: NASA FIRMS (VIIRS S-NPP)
- Cuaca: OpenWeatherMap dan/atau Open-Meteo
- Data sensor: simulasi untuk penelitian

Project ini dibuat untuk keperluan penelitian akademik (skripsi/prototipe), bukan sistem operasional.
