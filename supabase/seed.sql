-- ============================================================
-- Seed data demo: 8 node sensor virtual di wilayah rawan karhutla
-- Jalankan setelah 001_init.sql.
-- ============================================================

insert into public.sensor_nodes (name, province, location, status)
values
  ('Node Pelalawan', 'Riau', st_setsrid(st_makepoint(102.1574, -0.2712), 4326), 'critical'),
  ('Node Ogan Komering Ilir', 'Sumatera Selatan', st_setsrid(st_makepoint(105.5000, -3.5000), 4326), 'safe'),
  ('Node Muaro Jambi', 'Jambi', st_setsrid(st_makepoint(103.8000, -1.6000), 4326), 'safe'),
  ('Node Ketapang', 'Kalimantan Barat', st_setsrid(st_makepoint(109.9833, -1.8500), 4326), 'warning'),
  ('Node Kotawaringin Timur', 'Kalimantan Tengah', st_setsrid(st_makepoint(112.9500, -2.5333), 4326), 'warning'),
  ('Node Banjar', 'Kalimantan Selatan', st_setsrid(st_makepoint(114.9667, -3.3167), 4326), 'safe'),
  ('Node Kutai Kartanegara', 'Kalimantan Timur', st_setsrid(st_makepoint(116.5000, -0.5000), 4326), 'safe'),
  ('Node Merauke', 'Papua Selatan', st_setsrid(st_makepoint(140.4018, -8.4932), 4326), 'safe')
on conflict (name, province) do nothing;

-- Satu telemetry awal per sensor (hanya jika belum ada)
insert into public.telemetry_logs
  (sensor_id, temperature, humidity, smoke_level, wind_speed, risk_level, created_at)
select
  s.id,
  case s.name
    when 'Node Pelalawan' then 39.2
    when 'Node Ketapang' then 34.6
    when 'Node Kotawaringin Timur' then 35.4
    else 30.5
  end as temperature,
  case s.name
    when 'Node Pelalawan' then 31.0
    when 'Node Ketapang' then 49.0
    when 'Node Kotawaringin Timur' then 44.0
    else 72.0
  end as humidity,
  case s.name
    when 'Node Pelalawan' then 820.0
    when 'Node Ketapang' then 315.0
    when 'Node Kotawaringin Timur' then 360.0
    else 120.0
  end as smoke_level,
  case s.name
    when 'Node Pelalawan' then 24.0
    when 'Node Ketapang' then 18.0
    when 'Node Kotawaringin Timur' then 21.0
    else 8.0
  end as wind_speed,
  case s.name
    when 'Node Pelalawan' then 'critical'
    when 'Node Ketapang' then 'warning'
    when 'Node Kotawaringin Timur' then 'warning'
    else 'safe'
  end as risk_level,
  now() - (case s.name
    when 'Node Pelalawan' then interval '3 minutes'
    when 'Node Ketapang' then interval '12 minutes'
    when 'Node Kotawaringin Timur' then interval '20 minutes'
    else interval '5 minutes'
  end) as created_at
from public.sensor_nodes s
where not exists (
  select 1 from public.telemetry_logs t where t.sensor_id = s.id
);

-- Contoh notifikasi bilingual (hanya jika tabel masih kosong)
with sample(
  sensor_name, title_id, title_en, message_id, message_en,
  severity, is_read, telegram_sent, age_minutes
) as (
  values
    (
      'Node Pelalawan',
      'PERINGATAN KARHUTLA - BAHAYA',
      'WILDFIRE ALERT - CRITICAL',
      'Sensor Node Pelalawan (Riau) mendeteksi risiko BAHAYA: suhu 39.2 C, kelembapan 31%, asap 820 ppm, angin 24 km/jam.',
      'Sensor Node Pelalawan (Riau) detected CRITICAL risk: 39.2 C, 31% humidity, 820 ppm smoke, 24 km/h wind.',
      'critical', false, false, 8
    ),
    (
      'Node Kotawaringin Timur',
      'Peringatan Karhutla - Waspada',
      'Wildfire Warning - Warning',
      'Sensor Node Kotawaringin Timur (Kalimantan Tengah) mendeteksi risiko WASPADA: suhu 35.4 C, kelembapan 44%, asap 360 ppm, angin 21 km/jam.',
      'Sensor Node Kotawaringin Timur (Central Kalimantan) detected WARNING risk: 35.4 C, 44% humidity, 360 ppm smoke, 21 km/h wind.',
      'warning', false, false, 25
    ),
    (
      'Node Ketapang',
      'Peringatan Karhutla - Waspada',
      'Wildfire Warning - Warning',
      'Sensor Node Ketapang (Kalimantan Barat) mendeteksi risiko WASPADA: suhu 34.6 C, kelembapan 49%, asap 315 ppm, angin 18 km/jam.',
      'Sensor Node Ketapang (West Kalimantan) detected WARNING risk: 34.6 C, 49% humidity, 315 ppm smoke, 18 km/h wind.',
      'warning', true, false, 55
    )
)
insert into public.notification_logs
  (sensor_id, title_id, title_en, message_id, message_en, severity, is_read, telegram_sent, created_at)
select
  s.id,
  v.title_id,
  v.title_en,
  v.message_id,
  v.message_en,
  v.severity,
  v.is_read,
  v.telegram_sent,
  now() - (v.age_minutes * interval '1 minute')
from sample v
join public.sensor_nodes s on s.name = v.sensor_name
where not exists (select 1 from public.notification_logs);
