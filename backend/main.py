"""
Siaga Karhutla - FastAPI Backend
================================
Early Warning System untuk kebakaran hutan dan lahan (karhutla) Indonesia.

Fitur utama:
- Ingest telemetri sensor IoT (virtual/real) + rule engine risiko
- Update status sensor + notifikasi bilingual (ID/EN)
- Telegram alert untuk level WARNING/CRITICAL
- Proxy cuaca (OpenWeatherMap -> fallback Open-Meteo)
- Proxy titik panas NASA FIRMS (API key opsional, fallback CSV publik)
"""

from __future__ import annotations

import csv
import io
import logging
import os
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from typing import Any, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import Client, create_client

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger("siaga-karhutla")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "").strip()
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "").strip()
FIRMS_MAP_KEY = os.getenv("FIRMS_MAP_KEY", "").strip()
FIRMS_SOURCE = os.getenv("FIRMS_SOURCE", "VIIRS_SNPP_NRT").strip()

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8001,http://127.0.0.1:8001",
    ).split(",")
    if origin.strip()
]
NOTIFICATION_COOLDOWN_SECONDS = int(os.getenv("NOTIFICATION_COOLDOWN_SECONDS", "600"))

WIB = ZoneInfo("Asia/Jakarta")
INDONESIA_BBOX = {"west": 95.0, "south": -11.0, "east": 141.0, "north": 6.0}

# Rule engine thresholds (dapat disesuaikan untuk penelitian)
CRITICAL_TEMP = 38.0
CRITICAL_SMOKE = 600.0
CRITICAL_HUMIDITY = 35.0
CRITICAL_WIND = 40.0
WARNING_TEMP = 34.0
WARNING_SMOKE = 300.0
WARNING_HUMIDITY = 50.0
WARNING_WIND = 25.0

RISK_LABELS: dict[str, dict[str, str]] = {
    "safe": {"id": "Aman", "en": "Safe"},
    "warning": {"id": "Waspada", "en": "Warning"},
    "critical": {"id": "Bahaya", "en": "Critical"},
}

NOTIFICATION_TITLES: dict[str, dict[str, str]] = {
    "info": {
        "id": "Informasi Karhutla",
        "en": "Wildfire Information",
    },
    "warning": {
        "id": "Peringatan Karhutla - WASPADA",
        "en": "Wildfire Warning - WARNING",
    },
    "critical": {
        "id": "PERINGATAN KARHUTLA - BAHAYA",
        "en": "WILDFIRE ALERT - CRITICAL",
    },
}

WEATHER_CACHE_SECONDS = 600
HOTSPOT_CACHE_SECONDS = 900
_weather_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_hotspot_cache: dict[int, tuple[float, list[dict[str, Any]], str, int]] = {}

supabase: Client | None = None
if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    except Exception:
        logger.exception("Gagal menginisialisasi Supabase client saat startup")


# ---------------------------------------------------------------------------
# App lifecycle
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info("Siaga Karhutla API starting")
    logger.info("Supabase configured: %s", bool(supabase))
    logger.info("Telegram configured: %s", bool(TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID))
    logger.info(
        "Weather provider: %s",
        "OpenWeatherMap" if OPENWEATHER_API_KEY else "Open-Meteo (keyless)",
    )
    logger.info(
        "FIRMS mode: %s",
        "area API (MAP_KEY)" if FIRMS_MAP_KEY else "public CSV (keyless)",
    )
    yield
    logger.info("Siaga Karhutla API stopped")


app = FastAPI(
    title="Siaga Karhutla API",
    description=(
        "REST API untuk Sistem Peringatan Dini Karhutla Indonesia. "
        "Mengintegrasikan telemetri sensor IoT, data cuaca, dan titik panas satelit."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Models & rule engine
# ---------------------------------------------------------------------------
class TelemetryIn(BaseModel):
    sensor_id: UUID
    temperature: float = Field(..., ge=-10, le=80, description="Suhu udara (C)")
    humidity: float = Field(..., ge=0, le=100, description="Kelembapan relatif (%)")
    smoke_level: float = Field(..., ge=0, le=10000, description="Kadar asap (ppm)")
    wind_speed: float = Field(0, ge=0, le=300, description="Kecepatan angin (km/jam)")


@dataclass(slots=True)
class RiskResult:
    level: Literal["safe", "warning", "critical"]
    severity: Literal["info", "warning", "critical"]
    reasons_id: list[str] = field(default_factory=list)
    reasons_en: list[str] = field(default_factory=list)


def evaluate_risk(
    temperature: float,
    humidity: float,
    smoke_level: float,
    wind_speed: float,
) -> RiskResult:
    """Rule engine sederhana dan transparan (mudah dipertanggungjawabkan)."""
    critical_id: list[str] = []
    critical_en: list[str] = []
    warning_id: list[str] = []
    warning_en: list[str] = []

    # --- Critical ---
    if temperature >= CRITICAL_TEMP:
        critical_id.append(f"Suhu {temperature:.1f} C (ambang >= {CRITICAL_TEMP:.0f} C)")
        critical_en.append(
            f"Temperature {temperature:.1f} C (threshold >= {CRITICAL_TEMP:.0f} C)"
        )
    if smoke_level >= CRITICAL_SMOKE:
        critical_id.append(
            f"Asap {smoke_level:.0f} ppm (ambang >= {CRITICAL_SMOKE:.0f} ppm)"
        )
        critical_en.append(
            f"Smoke {smoke_level:.0f} ppm (threshold >= {CRITICAL_SMOKE:.0f} ppm)"
        )
    if humidity <= CRITICAL_HUMIDITY:
        critical_id.append(
            f"Kelembapan {humidity:.0f}% (ambang <= {CRITICAL_HUMIDITY:.0f}%)"
        )
        critical_en.append(
            f"Humidity {humidity:.0f}% (threshold <= {CRITICAL_HUMIDITY:.0f}%)"
        )
    if temperature >= 35.0 and humidity <= 40.0:
        critical_id.append(
            f"Kombinasi panas-kering: suhu {temperature:.1f} C, kelembapan {humidity:.0f}%"
        )
        critical_en.append(
            f"Hot-dry combination: {temperature:.1f} C, {humidity:.0f}% humidity"
        )
    if wind_speed >= CRITICAL_WIND:
        critical_id.append(f"Angin kencang {wind_speed:.0f} km/jam")
        critical_en.append(f"Strong wind {wind_speed:.0f} km/h")

    if critical_id:
        return RiskResult("critical", "critical", critical_id, critical_en)

    # --- Warning ---
    if temperature >= WARNING_TEMP:
        warning_id.append(f"Suhu {temperature:.1f} C (ambang >= {WARNING_TEMP:.0f} C)")
        warning_en.append(
            f"Temperature {temperature:.1f} C (threshold >= {WARNING_TEMP:.0f} C)"
        )
    if smoke_level >= WARNING_SMOKE:
        warning_id.append(
            f"Asap {smoke_level:.0f} ppm (ambang >= {WARNING_SMOKE:.0f} ppm)"
        )
        warning_en.append(
            f"Smoke {smoke_level:.0f} ppm (threshold >= {WARNING_SMOKE:.0f} ppm)"
        )
    if humidity <= WARNING_HUMIDITY:
        warning_id.append(
            f"Kelembapan rendah {humidity:.0f}% (ambang <= {WARNING_HUMIDITY:.0f}%)"
        )
        warning_en.append(
            f"Low humidity {humidity:.0f}% (threshold <= {WARNING_HUMIDITY:.0f}%)"
        )
    if wind_speed >= WARNING_WIND:
        warning_id.append(f"Angin {wind_speed:.0f} km/jam (ambang >= {WARNING_WIND:.0f})")
        warning_en.append(
            f"Wind {wind_speed:.0f} km/h (threshold >= {WARNING_WIND:.0f})"
        )

    if warning_id:
        return RiskResult("warning", "warning", warning_id, warning_en)

    return RiskResult(
        "safe",
        "info",
        ["Seluruh parameter berada dalam batas aman."],
        ["All parameters are within safe limits."],
    )


# ---------------------------------------------------------------------------
# Supabase helpers
# ---------------------------------------------------------------------------
def require_supabase() -> Client:
    global supabase
    if supabase is not None:
        return supabase
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=503,
            detail=(
                "Supabase belum dikonfigurasi. Isi SUPABASE_URL dan "
                "SUPABASE_SERVICE_ROLE_KEY pada backend/.env."
            ),
        )
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    except Exception as exc:
        logger.exception("Gagal membuat Supabase client")
        raise HTTPException(
            status_code=503, detail="Gagal menginisialisasi koneksi Supabase."
        ) from exc
    return supabase


def _parse_timestamp(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def cooldown_expired(sb: Client, sensor_id: UUID, severity: str) -> bool:
    """Cegah spam notifikasi untuk level yang sama dalam periode cooldown."""
    try:
        response = (
            sb.table("notification_logs")
            .select("created_at")
            .eq("sensor_id", str(sensor_id))
            .eq("severity", severity)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        if not response.data:
            return True
        last_created = _parse_timestamp(response.data[0]["created_at"])
        elapsed = (datetime.now(timezone.utc) - last_created).total_seconds()
        return elapsed >= NOTIFICATION_COOLDOWN_SECONDS
    except Exception:
        logger.exception("Gagal mengecek cooldown notifikasi")
        return True


def enrich_notifications(
    sb: Client, rows: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Tambahkan nama sensor & provinsi untuk kebutuhan tampilan."""
    sensor_ids = sorted({row["sensor_id"] for row in rows if row.get("sensor_id")})
    if not sensor_ids:
        return rows
    try:
        response = (
            sb.table("sensor_nodes")
            .select("id,name,province")
            .in_("id", sensor_ids)
            .execute()
        )
        sensor_map = {item["id"]: item for item in (response.data or [])}
    except Exception:
        logger.exception("Gagal memperkaya data notifikasi")
        return rows
    for row in rows:
        sensor = sensor_map.get(row.get("sensor_id"), {})
        row["sensor_name"] = sensor.get("name")
        row["province"] = sensor.get("province")
    return rows


# ---------------------------------------------------------------------------
# Telegram
# ---------------------------------------------------------------------------
async def send_telegram(text: str) -> bool:
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        logger.info("Telegram tidak dikonfigurasi, alert dilewati")
        return False
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.post(url, json=payload)
        if response.status_code == 200 and response.json().get("ok"):
            logger.info("Telegram alert terkirim")
            return True
        logger.warning(
            "Telegram menolak pesan (%s): %s",
            response.status_code,
            response.text[:300],
        )
    except Exception:
        logger.exception("Gagal mengirim Telegram alert")
    return False


# ---------------------------------------------------------------------------
# Weather helpers
# ---------------------------------------------------------------------------
OWM_CONDITIONS: dict[str, tuple[str, str]] = {
    "Clear": ("Cerah", "Clear"),
    "Clouds": ("Berawan", "Cloudy"),
    "Rain": ("Hujan", "Rain"),
    "Drizzle": ("Gerimis", "Drizzle"),
    "Thunderstorm": ("Badai petir", "Thunderstorm"),
    "Snow": ("Salju", "Snow"),
    "Mist": ("Berkabut", "Mist"),
    "Fog": ("Berkabut", "Fog"),
    "Haze": ("Kabut asap", "Haze"),
    "Smoke": ("Asap", "Smoke"),
    "Dust": ("Debu", "Dust"),
    "Sand": ("Pasir", "Sand"),
    "Ash": ("Abu vulkanik", "Volcanic ash"),
    "Squall": ("Angin kencang", "Squall"),
    "Tornado": ("Puting beliung", "Tornado"),
}

WMO_CONDITIONS: dict[int, tuple[str, str]] = {
    0: ("Cerah", "Clear"),
    1: ("Cerah berawan", "Mainly clear"),
    2: ("Berawan", "Partly cloudy"),
    3: ("Mendung", "Overcast"),
    45: ("Berkabut", "Fog"),
    48: ("Kabut beku", "Depositing rime fog"),
    51: ("Gerimis ringan", "Light drizzle"),
    53: ("Gerimis", "Moderate drizzle"),
    55: ("Gerimis lebat", "Dense drizzle"),
    56: ("Gerimis beku ringan", "Light freezing drizzle"),
    57: ("Gerimis beku lebat", "Dense freezing drizzle"),
    61: ("Hujan ringan", "Slight rain"),
    63: ("Hujan", "Moderate rain"),
    65: ("Hujan lebat", "Heavy rain"),
    66: ("Hujan beku ringan", "Light freezing rain"),
    67: ("Hujan beku lebat", "Heavy freezing rain"),
    71: ("Salju ringan", "Slight snow"),
    73: ("Salju", "Moderate snow"),
    75: ("Salju lebat", "Heavy snow"),
    77: ("Butiran salju", "Snow grains"),
    80: ("Hujan lokal ringan", "Slight rain showers"),
    81: ("Hujan lokal", "Moderate rain showers"),
    82: ("Hujan lokal lebat", "Violent rain showers"),
    85: ("Hujan salju ringan", "Slight snow showers"),
    86: ("Hujan salju lebat", "Heavy snow showers"),
    95: ("Badai petir", "Thunderstorm"),
    96: ("Badai petir + es ringan", "Thunderstorm with slight hail"),
    99: ("Badai petir + es lebat", "Thunderstorm with heavy hail"),
}


def _weather_from_owm(data: dict[str, Any]) -> dict[str, Any]:
    main = data.get("main") or {}
    wind = data.get("wind") or {}
    weather_items = data.get("weather") or [{}]
    condition_key = str(weather_items[0].get("main", "")).strip()
    condition_id, condition_en = OWM_CONDITIONS.get(
        condition_key, ("Cuaca tidak diketahui", "Unknown weather")
    )
    observed_at = None
    if data.get("dt"):
        observed_at = datetime.fromtimestamp(
            int(data["dt"]), tz=timezone.utc
        ).isoformat()
    return {
        "source": "OpenWeatherMap",
        "temperature": round(float(main.get("temp", 0)), 1),
        "humidity": round(float(main.get("humidity", 0)), 1),
        "wind_speed": round(float(wind.get("speed", 0)) * 3.6, 1),
        "precipitation": round(float((data.get("rain") or {}).get("1h", 0)), 1),
        "condition_id": condition_id,
        "condition_en": condition_en,
        "observed_at": observed_at,
    }


def _weather_from_open_meteo(data: dict[str, Any]) -> dict[str, Any]:
    current = data.get("current") or {}
    code_raw = current.get("weather_code", -1)
    try:
        code = int(code_raw)
    except (TypeError, ValueError):
        code = -1
    condition_id, condition_en = WMO_CONDITIONS.get(
        code, ("Cuaca tidak diketahui", "Unknown weather")
    )
    return {
        "source": "Open-Meteo",
        "temperature": round(float(current.get("temperature_2m", 0)), 1),
        "humidity": round(float(current.get("relative_humidity_2m", 0)), 1),
        "wind_speed": round(float(current.get("wind_speed_10m", 0)), 1),
        "precipitation": round(float(current.get("precipitation", 0)), 1),
        "condition_id": condition_id,
        "condition_en": condition_en,
        "observed_at": current.get("time"),
    }


async def fetch_weather(lat: float, lon: float) -> dict[str, Any]:
    cache_key = f"{lat:.2f},{lon:.2f}"
    cached = _weather_cache.get(cache_key)
    if cached and (time.time() - cached[0]) < WEATHER_CACHE_SECONDS:
        return cached[1]

    if OPENWEATHER_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=12) as client:
                response = await client.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={
                        "lat": lat,
                        "lon": lon,
                        "appid": OPENWEATHER_API_KEY,
                        "units": "metric",
                    },
                )
            if response.status_code == 200:
                payload = _weather_from_owm(response.json())
                _weather_cache[cache_key] = (time.time(), payload)
                return payload
            logger.warning(
                "OpenWeatherMap gagal (%s), fallback ke Open-Meteo",
                response.status_code,
            )
        except Exception:
            logger.exception("OpenWeatherMap error, fallback ke Open-Meteo")

    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": (
                        "temperature_2m,relative_humidity_2m,wind_speed_10m,"
                        "precipitation,weather_code"
                    ),
                    "timezone": "Asia/Jakarta",
                },
            )
        response.raise_for_status()
        payload = _weather_from_open_meteo(response.json())
        _weather_cache[cache_key] = (time.time(), payload)
        return payload
    except Exception as exc:
        if cached:
            logger.warning("Menggunakan cache cuaca lama untuk %s", cache_key)
            return cached[1]
        logger.exception("Gagal mengambil data cuaca")
        raise HTTPException(
            status_code=502, detail="Data cuaca tidak tersedia saat ini."
        ) from exc


# ---------------------------------------------------------------------------
# NASA FIRMS helpers
# ---------------------------------------------------------------------------
def _parse_firms_csv(text: str) -> list[dict[str, Any]]:
    reader = csv.DictReader(io.StringIO(text))
    results: list[dict[str, Any]] = []
    for row in reader:
        try:
            lat = float(row.get("latitude", ""))
            lon = float(row.get("longitude", ""))
        except (TypeError, ValueError):
            continue
        if not (
            INDONESIA_BBOX["west"] <= lon <= INDONESIA_BBOX["east"]
            and INDONESIA_BBOX["south"] <= lat <= INDONESIA_BBOX["north"]
        ):
            continue
        frp_raw = str(row.get("frp", "") or "").strip()
        try:
            frp = float(frp_raw) if frp_raw else None
        except ValueError:
            frp = None
        results.append(
            {
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "confidence": str(row.get("confidence", "") or ""),
                "acq_date": str(row.get("acq_date", "") or ""),
                "acq_time": str(row.get("acq_time", "") or "").zfill(4),
                "satellite": str(row.get("satellite", "") or ""),
                "frp": frp,
                "daynight": str(row.get("daynight", "") or ""),
            }
        )
    results.sort(key=lambda item: (item["acq_date"], item["acq_time"]), reverse=True)
    return results


async def fetch_hotspots(
    days: int,
) -> tuple[list[dict[str, Any]], str, int, bool]:
    cached = _hotspot_cache.get(days)
    if cached and (time.time() - cached[0]) < HOTSPOT_CACHE_SECONDS:
        return cached[1], cached[2], cached[3], False

    source = ""
    window_days = days
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            if FIRMS_MAP_KEY:
                day_range = max(1, min(days, 10))
                url = (
                    "https://firms.modaps.eosdis.nasa.gov/api/area/csv/"
                    f"{FIRMS_MAP_KEY}/{FIRMS_SOURCE}/"
                    f"{INDONESIA_BBOX['west']},{INDONESIA_BBOX['south']},"
                    f"{INDONESIA_BBOX['east']},{INDONESIA_BBOX['north']}/{day_range}"
                )
                response = await client.get(url)
                response.raise_for_status()
                data = _parse_firms_csv(response.text)
                source = f"NASA FIRMS area API ({FIRMS_SOURCE})"
                window_days = day_range
            else:
                if days <= 1:
                    url = (
                        "https://firms.modaps.eosdis.nasa.gov/data/active_fire/"
                        "suomi-npp-viirs-c2/csv/"
                        "SUOMI_VIIRS_C2_SouthEast_Asia_24h.csv"
                    )
                    window_days = 1
                else:
                    url = (
                        "https://firms.modaps.eosdis.nasa.gov/data/active_fire/"
                        "suomi-npp-viirs-c2/csv/"
                        "SUOMI_VIIRS_C2_SouthEast_Asia_7d.csv"
                    )
                    window_days = 7
                response = await client.get(url)
                response.raise_for_status()
                data = _parse_firms_csv(response.text)
                source = f"NASA FIRMS public CSV ({window_days} hari)"

                # File 24 jam kadang kosong -> fallback ke 7 hari.
                if not data and window_days == 1:
                    fallback_url = (
                        "https://firms.modaps.eosdis.nasa.gov/data/active_fire/"
                        "suomi-npp-viirs-c2/csv/"
                        "SUOMI_VIIRS_C2_SouthEast_Asia_7d.csv"
                    )
                    fallback = await client.get(fallback_url)
                    fallback.raise_for_status()
                    data = _parse_firms_csv(fallback.text)
                    window_days = 7
                    source = "NASA FIRMS public CSV (7 hari)"

        data = data[:2500]
        _hotspot_cache[days] = (time.time(), data, source, window_days)
        return data, source, window_days, False
    except Exception as exc:
        if cached:
            logger.warning("Menggunakan cache hotspot lama")
            return cached[1], cached[2], cached[3], True
        logger.exception("Gagal mengambil data NASA FIRMS")
        raise HTTPException(
            status_code=502, detail="Data titik panas NASA FIRMS tidak tersedia."
        ) from exc


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/", tags=["meta"])
def root() -> dict[str, Any]:
    return {
        "name": "Siaga Karhutla API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "Siaga Karhutla API",
        "version": "1.0.0",
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY),
        "supabase_connected": supabase is not None,
        "telegram_configured": bool(TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID),
        "weather_provider": (
            "OpenWeatherMap" if OPENWEATHER_API_KEY else "Open-Meteo (keyless)"
        ),
        "firms_mode": "area API" if FIRMS_MAP_KEY else "public CSV (keyless)",
        "server_time": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/telemetry", tags=["telemetry"])
async def ingest_telemetry(payload: TelemetryIn) -> dict[str, Any]:
    sb = require_supabase()

    try:
        sensor_response = (
            sb.table("sensor_nodes")
            .select("id,name,province,status")
            .eq("id", str(payload.sensor_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        logger.exception("Gagal membaca sensor")
        raise HTTPException(
            status_code=502, detail="Gagal membaca data sensor dari Supabase."
        ) from exc

    if not sensor_response.data:
        raise HTTPException(
            status_code=404, detail=f"Sensor {payload.sensor_id} tidak ditemukan."
        )

    sensor = sensor_response.data[0]
    previous_status = sensor.get("status") or "offline"
    risk = evaluate_risk(
        payload.temperature,
        payload.humidity,
        payload.smoke_level,
        payload.wind_speed,
    )

    try:
        sb.table("telemetry_logs").insert(
            {
                "sensor_id": str(payload.sensor_id),
                "temperature": payload.temperature,
                "humidity": payload.humidity,
                "smoke_level": payload.smoke_level,
                "wind_speed": payload.wind_speed,
                "risk_level": risk.level,
            }
        ).execute()
        sb.table("sensor_nodes").update({"status": risk.level}).eq(
            "id", str(payload.sensor_id)
        ).execute()
    except Exception as exc:
        logger.exception("Gagal menyimpan telemetri")
        raise HTTPException(
            status_code=502, detail="Gagal menyimpan data telemetri ke Supabase."
        ) from exc

    # Tentukan apakah perlu membuat notifikasi.
    notification_severity: str | None = None
    if risk.level == "safe":
        if previous_status in ("warning", "critical"):
            notification_severity = "info"
    else:
        if previous_status != risk.level:
            notification_severity = risk.severity
        elif cooldown_expired(sb, payload.sensor_id, risk.severity):
            notification_severity = risk.severity

    notification: dict[str, Any] | None = None
    telegram_sent = False

    if notification_severity:
        label_id = RISK_LABELS[risk.level]["id"]
        label_en = RISK_LABELS[risk.level]["en"]
        wib_time = datetime.now(WIB).strftime("%d/%m/%Y %H:%M WIB")
        params_id = (
            f"suhu {payload.temperature:.1f} C, kelembapan {payload.humidity:.0f}%, "
            f"asap {payload.smoke_level:.0f} ppm, angin {payload.wind_speed:.0f} km/jam"
        )
        params_en = (
            f"temperature {payload.temperature:.1f} C, humidity {payload.humidity:.0f}%, "
            f"smoke {payload.smoke_level:.0f} ppm, wind {payload.wind_speed:.0f} km/h"
        )

        if notification_severity == "info":
            message_id = (
                f"Kondisi sensor {sensor['name']} ({sensor['province']}) kembali NORMAL "
                f"pada {wib_time}. Parameter: {params_id}. "
                f"Seluruh parameter berada dalam batas aman."
            )
            message_en = (
                f"Sensor {sensor['name']} ({sensor['province']}) is back to NORMAL "
                f"at {wib_time}. Parameters: {params_en}. "
                f"All parameters are within safe limits."
            )
        else:
            reasons_id = "; ".join(risk.reasons_id)
            reasons_en = "; ".join(risk.reasons_en)
            message_id = (
                f"Sensor {sensor['name']} ({sensor['province']}) mendeteksi status "
                f"{label_id.upper()} pada {wib_time}. Parameter: {params_id}. "
                f"Pemicu: {reasons_id}."
            )
            message_en = (
                f"Sensor {sensor['name']} ({sensor['province']}) detected "
                f"{label_en.upper()} status at {wib_time}. Parameters: {params_en}. "
                f"Triggers: {reasons_en}."
            )

        title_id = NOTIFICATION_TITLES[notification_severity]["id"]
        title_en = NOTIFICATION_TITLES[notification_severity]["en"]

        try:
            insert_response = (
                sb.table("notification_logs")
                .insert(
                    {
                        "sensor_id": str(payload.sensor_id),
                        "title_id": title_id,
                        "title_en": title_en,
                        "message_id": message_id,
                        "message_en": message_en,
                        "severity": notification_severity,
                        "is_read": False,
                        "telegram_sent": False,
                    }
                )
                .execute()
            )
            notification = (
                insert_response.data[0] if insert_response.data else None
            )
        except Exception:
            logger.exception("Gagal menyimpan notifikasi")

        if notification and notification_severity in ("warning", "critical"):
            telegram_text = (
                f"<b>{escape(title_id)}</b>\n{escape(message_id)}\n\n"
                f"<b>{escape(title_en)}</b>\n{escape(message_en)}"
            )
            telegram_sent = await send_telegram(telegram_text)
            if telegram_sent:
                try:
                    sb.table("notification_logs").update(
                        {"telegram_sent": True}
                    ).eq("id", notification["id"]).execute()
                    notification["telegram_sent"] = True
                except Exception:
                    logger.exception("Gagal menandai telegram_sent")

    return {
        "ok": True,
        "sensor": {
            "id": sensor["id"],
            "name": sensor["name"],
            "province": sensor["province"],
        },
        "previous_status": previous_status,
        "risk": {
            "level": risk.level,
            "severity": risk.severity,
            "label_id": RISK_LABELS[risk.level]["id"],
            "label_en": RISK_LABELS[risk.level]["en"],
            "reasons_id": risk.reasons_id,
            "reasons_en": risk.reasons_en,
        },
        "notification_created": notification is not None,
        "notification": notification,
        "telegram_sent": telegram_sent,
    }


@app.get("/api/notifications", tags=["notifications"])
def list_notifications(
    limit: int = Query(60, ge=1, le=200),
    severity: str | None = Query(None, pattern="^(info|warning|critical)$"),
    unread_only: bool = False,
) -> dict[str, Any]:
    sb = require_supabase()
    try:
        query = (
            sb.table("notification_logs")
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
        )
        if severity:
            query = query.eq("severity", severity)
        if unread_only:
            query = query.eq("is_read", False)
        rows = query.execute().data or []
        rows = enrich_notifications(sb, rows)

        unread_response = (
            sb.table("notification_logs")
            .select("id")
            .eq("is_read", False)
            .limit(1000)
            .execute()
        )
        unread_count = len(unread_response.data or [])
    except Exception as exc:
        logger.exception("Gagal mengambil notifikasi")
        raise HTTPException(
            status_code=502, detail="Gagal mengambil notifikasi dari Supabase."
        ) from exc

    return {"data": rows, "unread_count": unread_count}


@app.patch("/api/notifications/{notification_id}/read", tags=["notifications"])
def mark_notification_read(notification_id: int) -> dict[str, Any]:
    sb = require_supabase()
    try:
        sb.table("notification_logs").update({"is_read": True}).eq(
            "id", notification_id
        ).execute()
    except Exception as exc:
        logger.exception("Gagal menandai notifikasi")
        raise HTTPException(
            status_code=502, detail="Gagal memperbarui notifikasi."
        ) from exc
    return {"ok": True, "id": notification_id, "is_read": True}


@app.post("/api/notifications/read-all", tags=["notifications"])
def mark_all_notifications_read() -> dict[str, Any]:
    sb = require_supabase()
    try:
        sb.table("notification_logs").update({"is_read": True}).eq(
            "is_read", False
        ).execute()
    except Exception as exc:
        logger.exception("Gagal menandai semua notifikasi")
        raise HTTPException(
            status_code=502, detail="Gagal memperbarui notifikasi."
        ) from exc
    return {"ok": True}


@app.get("/api/sensors", tags=["sensors"])
def list_sensors() -> dict[str, Any]:
    sb = require_supabase()
    try:
        response = sb.table("sensor_live").select("*").order("name").execute()
    except Exception as exc:
        logger.exception(
            "Gagal mengambil sensor: %s %s",
            type(exc).__name__,
            str(exc),
        )
        raise HTTPException(
            status_code=502,
            detail=f"Gagal mengambil data sensor dari Supabase: {type(exc).__name__}: {str(exc)}",
        ) from exc
    return {"data": response.data or []}


@app.get("/api/weather", tags=["weather"])
async def get_weather(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
) -> dict[str, Any]:
    if not (
        INDONESIA_BBOX["west"] <= lon <= INDONESIA_BBOX["east"]
        and INDONESIA_BBOX["south"] <= lat <= INDONESIA_BBOX["north"]
    ):
        raise HTTPException(
            status_code=400, detail="Koordinat berada di luar wilayah Indonesia."
        )
    return await fetch_weather(lat, lon)


@app.get("/api/hotspots", tags=["hotspots"])
async def get_hotspots(
    days: int = Query(2, ge=1, le=10),
    limit: int = Query(1500, ge=1, le=3000),
) -> dict[str, Any]:
    data, source, window_days, stale = await fetch_hotspots(days)
    data = data[:limit]
    return {
        "data": data,
        "count": len(data),
        "source": source,
        "window_days": window_days,
        "stale": stale,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }
