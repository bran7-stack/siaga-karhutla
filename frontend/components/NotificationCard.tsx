"use client";

import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Flame,
  Info,
  Loader2,
  MapPin,
  Send,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary, Language } from "@/lib/dictionary";
import { formatDateTime } from "@/lib/format";
import {
  severityBadgeClass,
  severityIconClass,
} from "@/lib/ui";
import type { NotificationRow, Severity } from "@/lib/types";

const severityIcons: Record<Severity, LucideIcon> = {
  info: Info,
  warning: AlertTriangle,
  critical: Flame,
};

const severityAccent: Record<Severity, string> = {
  info: "bg-sky-400",
  warning: "bg-amber-400",
  critical: "bg-red-500",
};

interface NotificationCardProps {
  notification: NotificationRow;
  sensorName: string;
  province?: string | null;
  language: Language;
  t: Dictionary;
  marking: boolean;
  onMarkRead: (id: number) => void;
}

export default function NotificationCard({
  notification,
  sensorName,
  province,
  language,
  t,
  marking,
  onMarkRead,
}: NotificationCardProps) {
  const Icon = severityIcons[notification.severity];
  const title =
    language === "id" ? notification.title_id : notification.title_en;
  const message =
    language === "id" ? notification.message_id : notification.message_en;

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border bg-white shadow-card transition ${
        notification.is_read
          ? "border-slate-200/80"
          : "border-slate-200 ring-1 ring-slate-100"
      }`}
    >
      <span
        className={`absolute inset-y-0 left-0 w-1 ${
          severityAccent[notification.severity]
        }`}
      />

      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
        <div className="flex gap-3.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              severityIconClass[notification.severity]
            }`}
          >
            <Icon className="h-5 w-5" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!notification.is_read && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-red-500"
                      aria-label={t.notifications.unread}
                    />
                  )}
                  <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {message}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${
                  severityBadgeClass[notification.severity]
                }`}
              >
                {t.severity[notification.severity]}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {sensorName}
                {province ? ` · ${province}` : ""}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatDateTime(notification.created_at, language)}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                  notification.telegram_sent
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <Send className="h-3 w-3" />
                {notification.telegram_sent
                  ? t.notifications.telegramSent
                  : t.notifications.telegramNotSent}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-3">
          {notification.is_read ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <CheckCheck className="h-3.5 w-3.5" />
              {t.notifications.read}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onMarkRead(notification.id)}
              disabled={marking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {marking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {t.notifications.markRead}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
