import type { SensorStatus, Severity } from "@/lib/types";

/** Warna marker Leaflet (hex, bukan class Tailwind). */
export const STATUS_HEX: Record<SensorStatus, string> = {
  safe: "#16a34a",
  warning: "#f59e0b",
  critical: "#dc2626",
  offline: "#64748b",
};

export const statusDotClass: Record<SensorStatus, string> = {
  safe: "bg-emerald-500 ring-emerald-100",
  warning: "bg-amber-500 ring-amber-100",
  critical: "bg-red-500 ring-red-100",
  offline: "bg-slate-400 ring-slate-100",
};

export const statusBadgeClass: Record<SensorStatus, string> = {
  safe: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  critical: "bg-red-50 text-red-700 ring-red-600/20",
  offline: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export const severityBadgeClass: Record<Severity, string> = {
  info: "bg-sky-50 text-sky-700 ring-sky-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  critical: "bg-red-50 text-red-700 ring-red-600/20",
};

export const severityIconClass: Record<Severity, string> = {
  info: "bg-sky-50 text-sky-600",
  warning: "bg-amber-50 text-amber-600",
  critical: "bg-red-50 text-red-600",
};

export const severityCardClass: Record<Severity, string> = {
  info: "border-sky-100",
  warning: "border-amber-100",
  critical: "border-red-100",
};
