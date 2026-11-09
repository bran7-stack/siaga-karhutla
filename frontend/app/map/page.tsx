"use client";

import dynamic from "next/dynamic";
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Droplets,
  Flame,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Thermometer,
  Wind,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { createDemoHotspots, createDemoSensors } from "@/lib/demo-data";
import { formatDateTime, formatNumber, formatTime } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import type { Hotspot, Sensor, WeatherInfo } from "@/lib/types";
import {
  STATUS_HEX,
  statusBadgeClass,
  statusDotClass,
} from "@/lib/ui";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <MapLoading />,
});

interface HotspotMeta {
  source: string;
  windowDays: number;
}

export default function MapPage() {
  const { t, language } = useLanguage();

  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [hotspotMeta, setHotspotMeta] = useState<HotspotMeta | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hotspotError, setHotspotError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const pickSelectedId = useCallback(
    (data: Sensor[], previous: string | null): string | null => {
      if (previous && data.some((sensor) => sensor.id === previous)) {
        return previous;
      }
      return data[0]?.id ?? null;
    },
    [],
  );

  const refreshSensors = useCallback(
    async (silent: boolean): Promise<boolean> => {
      try {
        const response = await api.sensors();
        setSensors(response.data);
        setIsDemo(false);
        setError(null);
        setLastUpdated(new Date());
        setSelectedId((previous) =>
          pickSelectedId(response.data, previous),
        );
        return true;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load sensors",
        );
        if (!silent) {
          const demo = createDemoSensors();
          setSensors(demo);
          setIsDemo(true);
          setLastUpdated(new Date());
          setSelectedId((previous) => pickSelectedId(demo, previous));
        }
        return false;
      }
    },
    [pickSelectedId],
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const sensorsOk = await refreshSensors(false);
      if (sensorsOk) {
        try {
          const response = await api.hotspots(7);
          setHotspots(response.data);
          setHotspotMeta({
            source: response.source,
            windowDays: response.window_days,
          });
          setHotspotError(false);
        } catch {
          setHotspotError(true);
        }
      } else {
        setHotspots(createDemoHotspots());
        setHotspotMeta({ source: "Demo", windowDays: 7 });
        setHotspotError(false);
      }
    } finally {
      setLoading(false);
    }
  }, [refreshSensors]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshSensors(true);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [refreshSensors]);

  const selectedSensor = useMemo(
    () => sensors.find((sensor) => sensor.id === selectedId) ?? null,
    [sensors, selectedId],
  );
  const selectedLat = selectedSensor?.latitude ?? null;
  const selectedLon = selectedSensor?.longitude ?? null;

  useEffect(() => {
    if (selectedLat === null || selectedLon === null) {
      setWeather(null);
      setWeatherError(false);
      setWeatherLoading(false);
      return;
    }
    let cancelled = false;
    setWeatherLoading(true);
    setWeatherError(false);
    api
      .weather(selectedLat, selectedLon)
      .then((data) => {
        if (!cancelled) setWeather(data);
      })
      .catch(() => {
        if (!cancelled) {
          setWeather(null);
          setWeatherError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLat, selectedLon]);

  const stats = useMemo(() => {
    return {
      total: sensors.length,
      safe: sensors.filter((sensor) => sensor.status === "safe").length,
      warning: sensors.filter((sensor) => sensor.status === "warning").length,
      critical: sensors.filter((sensor) => sensor.status === "critical")
        .length,
    };
  }, [sensors]);

  const sortedSensors = useMemo(() => {
    const order: Record<Sensor["status"], number> = {
      critical: 0,
      warning: 1,
      safe: 2,
      offline: 3,
    };
    return [...sensors].sort(
      (a, b) =>
        order[a.status] - order[b.status] || a.name.localeCompare(b.name),
    );
  }, [sensors]);

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-600">
            <Flame className="h-4 w-4" />
            {t.brand.prototype}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.map.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {t.map.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right text-[11px] text-slate-500">
            <span className="block font-semibold uppercase tracking-wide text-slate-400">
              {t.common.lastUpdated}
            </span>
            <span>
              {lastUpdated
                ? `${formatTime(lastUpdated, language)} WIB`
                : "—"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {isDemo && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="text-sm font-semibold">{t.map.demoTitle}</p>
            <p className="mt-0.5 text-xs text-amber-800">{t.map.demoHint}</p>
          </div>
        </div>
      )}

      {error && !isDemo && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t.common.error}</p>
            <p className="mt-0.5 break-words text-xs">{error}</p>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t.map.totalSensors}
          value={stats.total}
          icon={Layers}
          tone="slate"
        />
        <StatCard
          label={t.map.safeSensors}
          value={stats.safe}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label={t.map.warningSensors}
          value={stats.warning}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          label={t.map.criticalSensors}
          value={stats.critical}
          icon={Flame}
          tone="red"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 xl:order-1">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.map.sensors}
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {sensors.length}
              </span>
            </div>

            <div className="scroll-thin max-h-[420px] overflow-y-auto p-2">
              {loading && sensors.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.common.loading}
                </div>
              ) : sortedSensors.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-slate-500">
                  {t.map.noSensors}
                </p>
              ) : (
                sortedSensors.map((sensor) => {
                  const active = sensor.id === selectedId;
                  return (
                    <button
                      key={sensor.id}
                      type="button"
                      onClick={() => setSelectedId(sensor.id)}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active
                          ? "bg-slate-100 ring-1 ring-slate-200"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ${
                          statusDotClass[sensor.status]
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {sensor.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                              statusBadgeClass[sensor.status]
                            }`}
                          >
                            {t.status[sensor.status]}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {sensor.province}
                        </span>
                        <span className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Thermometer className="h-3 w-3" />
                            {formatNumber(sensor.temperature, 1)}°C
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Flame className="h-3 w-3" />
                            {formatNumber(sensor.smoke_level, 0)} ppm
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {selectedSensor ? (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.map.selectedSensor}
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                    statusBadgeClass[selectedSensor.status]
                  }`}
                >
                  {t.status[selectedSensor.status]}
                </span>
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {selectedSensor.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {selectedSensor.province}
                    </p>
                  </div>
                  <MapPin className="h-4 w-4 shrink-0 text-slate-300" />
                </div>

                <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[10px] text-slate-500">
                  <span className="font-semibold uppercase tracking-wide text-slate-400">
                    {t.map.coordinates}
                  </span>
                  <p className="mt-0.5 font-medium text-slate-600">
                    {formatNumber(selectedSensor.latitude, 4)},{" "}
                    {formatNumber(selectedSensor.longitude, 4)}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Metric
                    icon={Thermometer}
                    label={t.map.temperature}
                    value={`${formatNumber(selectedSensor.temperature, 1)} °C`}
                  />
                  <Metric
                    icon={Droplets}
                    label={t.map.humidity}
                    value={`${formatNumber(selectedSensor.humidity, 0)} %`}
                  />
                  <Metric
                    icon={Flame}
                    label={t.map.smoke}
                    value={`${formatNumber(selectedSensor.smoke_level, 0)} ppm`}
                  />
                  <Metric
                    icon={Wind}
                    label={t.map.wind}
                    value={`${formatNumber(selectedSensor.wind_speed, 1)} km/h`}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>{t.map.lastSeen}</span>
                  <span>
                    {formatDateTime(selectedSensor.last_seen_at, language)}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      <CloudRain className="h-3.5 w-3.5" />
                      {t.map.weather}
                    </div>
                    {weather && (
                      <span className="text-[9px] font-medium uppercase tracking-wide text-slate-400">
                        {weather.source}
                      </span>
                    )}
                  </div>

                  {weatherLoading ? (
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {t.common.loading}
                    </div>
                  ) : weatherError || !weather ? (
                    <p className="mt-2 text-xs text-slate-500">
                      {t.map.weatherUnavailable}
                    </p>
                  ) : (
                    <div className="mt-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {language === "id"
                          ? weather.condition_id
                          : weather.condition_en}
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Thermometer className="h-3 w-3 text-slate-400" />
                          {formatNumber(weather.temperature, 1)} °C
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="h-3 w-3 text-slate-400" />
                          {formatNumber(weather.humidity, 0)} %
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Wind className="h-3 w-3 text-slate-400" />
                          {formatNumber(weather.wind_speed, 1)} km/h
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CloudRain className="h-3 w-3 text-slate-400" />
                          {formatNumber(weather.precipitation, 1)} mm
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <p className="px-1 text-xs text-slate-500">{t.map.selectPrompt}</p>
          )}
        </aside>

        <section className="order-1 xl:order-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.map.mapTitle}
                </h2>
                <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700 ring-1 ring-inset ring-orange-600/20">
                  {hotspots.length} {t.map.hotspots}
                </span>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={showHotspots}
                  onChange={(event) => setShowHotspots(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                {t.map.showHotspots}
              </label>
            </div>

            <div className="relative h-[430px] w-full sm:h-[520px] xl:h-[calc(100vh-250px)] xl:min-h-[560px]">
              <MapView
                sensors={sensors}
                hotspots={hotspots}
                showHotspots={showHotspots}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />

              <div className="pointer-events-none absolute bottom-4 left-4 z-[800] rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur">
                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  {t.map.riskLegend}
                </p>
                <div className="flex flex-col gap-1">
                  {(["safe", "warning", "critical"] as const).map((level) => (
                    <div
                      key={level}
                      className="flex items-center gap-2 text-[11px] font-medium text-slate-600"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: STATUS_HEX[level] }}
                      />
                      {t.status[level]}
                    </div>
                  ))}
                  {showHotspots && (
                    <div className="mt-1 flex items-center gap-2 border-t border-slate-100 pt-1.5 text-[11px] font-medium text-slate-600">
                      <span className="h-2 w-2 rounded-full bg-orange-500" />
                      {t.map.hotspots}
                    </div>
                  )}
                </div>
              </div>

              {hotspotError && (
                <div className="absolute left-4 top-4 z-[800] max-w-[260px] rounded-lg border border-amber-200 bg-amber-50/95 px-3 py-2 text-[11px] font-medium text-amber-800 shadow-sm">
                  {t.map.hotspotsUnavailable}
                </div>
              )}
            </div>

            {hotspotMeta && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-[10px] text-slate-500">
                <span>
                  {t.map.hotspotSource}: {hotspotMeta.source}
                </span>
                <span>
                  {t.map.hotspotWindow}: {hotspotMeta.windowDays}{" "}
                  {language === "id" ? "hari" : "days"}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function MapLoading() {
  const { t } = useLanguage();
  return (
    <div className="flex h-full w-full items-center justify-center bg-slate-100">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t.map.loadingMap}
      </div>
    </div>
  );
}

type StatTone = "slate" | "emerald" | "amber" | "red";

const statToneClass: Record<StatTone, string> = {
  slate: "bg-slate-100 text-slate-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-600",
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: StatTone;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            statToneClass[tone]
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-2.5">
      <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}
