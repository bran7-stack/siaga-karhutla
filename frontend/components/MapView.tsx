"use client";

import { Fragment } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  ZoomControl,
} from "react-leaflet";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language-context";
import { STATUS_HEX } from "@/lib/ui";
import type { Hotspot, Sensor } from "@/lib/types";

interface MapViewProps {
  sensors: Sensor[];
  hotspots: Hotspot[];
  showHotspots: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function MapView({
  sensors,
  hotspots,
  showHotspots,
  selectedId,
  onSelect,
}: MapViewProps) {
  const { t, language } = useLanguage();

  return (
    <MapContainer
      center={[-2.5489, 118.0149]}
      zoom={5}
      minZoom={4}
      maxZoom={13}
      maxBounds={[
        [-11, 95],
        [6, 141],
      ]}
      maxBoundsViscosity={0.9}
      preferCanvas
      zoomControl={false}
      className="h-full w-full"
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <ZoomControl position="bottomright" />

      {showHotspots &&
        hotspots.map((hotspot, index) => (
          <CircleMarker
            key={`hotspot-${index}-${hotspot.latitude}-${hotspot.longitude}`}
            center={[hotspot.latitude, hotspot.longitude]}
            radius={4}
            pathOptions={{
              color: "#c2410c",
              weight: 1,
              fillColor: "#f97316",
              fillOpacity: 0.85,
            }}
          >
            <Popup>
              <div className="p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                  {t.map.hotspots}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  NASA FIRMS
                </p>
                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  <p>
                    {t.map.coordinates}:{" "}
                    {formatNumber(hotspot.latitude, 4)},{" "}
                    {formatNumber(hotspot.longitude, 4)}
                  </p>
                  {hotspot.acq_date && (
                    <p>
                      {hotspot.acq_date} {hotspot.acq_time ?? ""}
                    </p>
                  )}
                  {hotspot.confidence && (
                    <p>Confidence: {hotspot.confidence}</p>
                  )}
                  {hotspot.frp !== null && hotspot.frp !== undefined && (
                    <p>FRP: {formatNumber(hotspot.frp, 1)} MW</p>
                  )}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}

      {sensors.map((sensor) => {
        const color = STATUS_HEX[sensor.status] ?? STATUS_HEX.offline;
        const selected = sensor.id === selectedId;
        return (
          <Fragment key={sensor.id}>
            {selected && (
              <Circle
                center={[sensor.latitude, sensor.longitude]}
                radius={35000}
                pathOptions={{
                  color,
                  weight: 1.5,
                  fillColor: color,
                  fillOpacity: 0.08,
                  dashArray: "4 8",
                }}
              />
            )}
            <CircleMarker
              center={[sensor.latitude, sensor.longitude]}
              radius={selected ? 12 : 8}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: color,
                fillOpacity: 1,
              }}
              eventHandlers={{
                click: () => onSelect(sensor.id),
              }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={1}>
                {sensor.name} · {t.status[sensor.status]}
              </Tooltip>
              <Popup>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {sensor.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {sensor.province}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: color }}
                    >
                      {t.status[sensor.status]}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                        {t.map.temperature}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatNumber(sensor.temperature, 1)} °C
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                        {t.map.humidity}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatNumber(sensor.humidity, 0)} %
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                        {t.map.smoke}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatNumber(sensor.smoke_level, 0)} ppm
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                        {t.map.wind}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatNumber(sensor.wind_speed, 0)} km/h
                      </span>
                    </div>
                  </div>

                  <p className="mt-2.5 text-[10px] text-slate-400">
                    {t.map.lastSeen}:{" "}
                    {formatDateTime(sensor.last_seen_at, language)}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          </Fragment>
        );
      })}
    </MapContainer>
  );
}
