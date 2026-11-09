import type { Language } from "@/lib/dictionary";

export function formatDateTime(
  value: string | null | undefined,
  language: Language,
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const formatted = new Intl.DateTimeFormat(
    language === "id" ? "id-ID" : "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    },
  ).format(date);
  return `${formatted} WIB`;
}

export function formatTime(
  value: Date | null | undefined,
  language: Language,
): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

export function formatNumber(
  value: number | null | undefined,
  digits = 1,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits);
}
