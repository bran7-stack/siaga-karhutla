"""
IoT Telemetry Data Simulator
============================
Mensimulasikan node sensor virtual di wilayah rawan karhutla Indonesia dan
mengirim telemetri periodik ke FastAPI `/api/telemetry`.

Contoh:
    python simulator.py --interval 6 --scenario cycle
    python simulator.py --scenario bahaya --interval 3
    python simulator.py --once --scenario waspada

Skenario:
    normal   -> nilai aman (hijau)
    waspada  -> suhu/asap tinggi (kuning)
    bahaya   -> kondisi ekstrem (merah)
    cycle    -> berganti skenario tiap 5 tick (default, cocok untuk demo)
"""

from __future__ import annotations

import argparse
import math
import random
import sys
import time
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import requests

WIB = ZoneInfo("Asia/Jakarta")
VALID_SCENARIOS = ("normal", "waspada", "bahaya", "cycle")


def fetch_sensors(base_url: str) -> list[dict[str, Any]]:
    response = requests.get(f"{base_url}/api/sensors", timeout=15)
    response.raise_for_status()
    payload = response.json()
    return payload.get("data", [])


def diurnal_baseline() -> tuple[float, float]:
    """Suhu & kelembapan dasar mengikuti siklus harian."""
    hour = datetime.now(WIB).hour + datetime.now(WIB).minute / 60.0
    day_factor = max(0.0, math.sin(math.pi * (hour - 6.0) / 12.0))
    temperature = 26.0 + 6.0 * day_factor
    humidity = 85.0 - 30.0 * day_factor
    return temperature, humidity


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def jitter(value: float, spread: float, low: float, high: float) -> float:
    return round(clamp(value + random.uniform(-spread, spread), low, high), 1)


def generate_values(scenario: str) -> dict[str, float]:
    """Hasilkan satu set pembacaan sensor yang realistis."""
    base_temp, base_humidity = diurnal_baseline()

    if scenario == "normal":
        temperature = jitter(base_temp, 1.2, 24.0, 33.0)
        humidity = jitter(base_humidity, 5.0, 55.0, 95.0)
        smoke = jitter(random.uniform(80.0, 180.0), 25.0, 20.0, 260.0)
        wind = jitter(random.uniform(5.0, 14.0), 2.0, 1.0, 20.0)
    elif scenario == "waspada":
        temperature = jitter(random.uniform(34.0, 36.5), 0.8, 33.0, 37.5)
        humidity = jitter(random.uniform(42.0, 50.0), 2.5, 38.0, 54.0)
        smoke = jitter(random.uniform(320.0, 480.0), 35.0, 280.0, 540.0)
        wind = jitter(random.uniform(18.0, 24.0), 2.0, 14.0, 28.0)
    elif scenario == "bahaya":
        temperature = jitter(random.uniform(38.0, 41.0), 0.8, 37.0, 43.0)
        humidity = jitter(random.uniform(25.0, 34.0), 2.0, 20.0, 37.0)
        smoke = jitter(random.uniform(650.0, 950.0), 60.0, 580.0, 1100.0)
        wind = jitter(random.uniform(26.0, 36.0), 3.0, 20.0, 42.0)
    else:
        raise ValueError(f"Skenario tidak dikenal: {scenario}")

    return {
        "temperature": round(temperature, 1),
        "humidity": round(humidity, 1),
        "smoke_level": round(smoke, 1),
        "wind_speed": round(wind, 1),
    }


def scenario_for(
    base_scenario: str, sensor_index: int, tick: int, cycle_ticks: int
) -> str:
    if base_scenario != "cycle":
        return base_scenario
    # Setiap sensor berganti skenario, dan berganti lagi tiap `cycle_ticks`.
    phase = (tick // max(1, cycle_ticks) + sensor_index) % 3
    return ("normal", "waspada", "bahaya")[phase]


def send_telemetry(
    base_url: str, sensor: dict[str, Any], values: dict[str, float]
) -> dict[str, Any] | None:
    payload = {"sensor_id": sensor["id"], **values}
    try:
        response = requests.post(
            f"{base_url}/api/telemetry", json=payload, timeout=20
        )
    except requests.RequestException as exc:
        print(f"  [ERROR] Gagal menghubungi backend: {exc}")
        return None

    if response.status_code >= 400:
        print(
            f"  [ERROR] HTTP {response.status_code} untuk {sensor['name']}: "
            f"{response.text[:180]}"
        )
        return None

    return response.json()


def format_line(
    sensor: dict[str, Any],
    scenario: str,
    values: dict[str, float],
    result: dict[str, Any] | None,
) -> str:
    if result is None:
        return f"  {sensor['name']:<28} [{scenario:^7}] gagal"
    risk = result.get("risk", {})
    level = str(risk.get("level", "?")).upper()
    notification = "YA" if result.get("notification_created") else "tidak"
    telegram = "terkirim" if result.get("telegram_sent") else "-"
    return (
        f"  {sensor['name']:<28} [{scenario:^7}] "
        f"T={values['temperature']:>5.1f}C H={values['humidity']:>5.1f}% "
        f"S={values['smoke_level']:>6.1f}ppm W={values['wind_speed']:>5.1f}km/h "
        f"-> {level:<8} notif={notification:<5} telegram={telegram}"
    )


def run(args: argparse.Namespace) -> int:
    base_url = args.base_url.rstrip("/")
    print("=" * 100)
    print(" Siaga Karhutla - IoT Telemetry Simulator")
    print(f" Backend      : {base_url}")
    print(f" Skenario     : {args.scenario}")
    print(f" Interval     : {args.interval}s")
    print(f" Cycle ticks  : {args.cycle_ticks}")
    print("=" * 100)

    try:
        sensors = fetch_sensors(base_url)
    except requests.RequestException as exc:
        print(f"[FATAL] Backend tidak dapat diakses: {exc}")
        print("Pastikan FastAPI berjalan dan SUPABASE_URL sudah dikonfigurasi.")
        return 1

    if not sensors:
        print("[FATAL] Tidak ada sensor. Jalankan supabase/seed.sql terlebih dahulu.")
        return 1

    if args.sensor:
        needle = args.sensor.lower()
        sensors = [s for s in sensors if needle in s["name"].lower()]
        if not sensors:
            print(f"[FATAL] Tidak ada sensor yang cocok dengan '{args.sensor}'.")
            return 1

    print(f"[INFO] {len(sensors)} sensor ditemukan.")
    print()

    tick = 0
    try:
        while True:
            print(
                f"[{datetime.now(WIB).strftime('%H:%M:%S')} WIB] batch #{tick + 1}"
            )
            for index, sensor in enumerate(sensors):
                scenario = scenario_for(
                    args.scenario, index, tick, args.cycle_ticks
                )
                values = generate_values(scenario)
                result = send_telemetry(base_url, sensor, values)
                print(format_line(sensor, scenario, values, result))
            print()

            tick += 1
            if args.once:
                break
            time.sleep(args.interval)
    except KeyboardInterrupt:
        print("\n[INFO] Simulator dihentikan.")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Simulator telemetri IoT untuk Siaga Karhutla"
    )
    parser.add_argument(
        "--base-url",
        default="http://localhost:8000",
        help="Base URL FastAPI (default: http://localhost:8000)",
    )
    parser.add_argument(
        "--interval",
        type=float,
        default=6.0,
        help="Interval antar batch dalam detik (default: 6)",
    )
    parser.add_argument(
        "--scenario",
        choices=VALID_SCENARIOS,
        default="cycle",
        help="Skenario telemetri (default: cycle)",
    )
    parser.add_argument(
        "--cycle-ticks",
        type=int,
        default=5,
        help="Jumlah tick sebelum skenario cycle berganti (default: 5)",
    )
    parser.add_argument(
        "--sensor",
        default=None,
        help="Filter nama sensor (substring, opsional)",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Kirim satu batch lalu keluar",
    )
    args = parser.parse_args()
    if args.interval <= 0:
        parser.error("--interval harus > 0")
    if args.cycle_ticks < 1:
        parser.error("--cycle-ticks harus >= 1")
    sys.exit(run(args))


if __name__ == "__main__":
    main()
