"use client";

import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  Flame,
  Info,
  Loader2,
  MailOpen,
  Radio,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import NotificationCard from "@/components/NotificationCard";
import { api } from "@/lib/api";
import {
  createDemoNotifications,
  createDemoSensors,
} from "@/lib/demo-data";
import { useLanguage } from "@/lib/language-context";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { NotificationRow, Sensor, Severity } from "@/lib/types";

type RealtimeStatus = "connecting" | "connected" | "disconnected" | "disabled";

export default function NotificationsPage() {
  const { t, language } = useLanguage();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [sensorMap, setSensorMap] = useState<Record<string, Sensor>>({});
  const [filter, setFilter] = useState<"all" | Severity>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>("connecting");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | "all" | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [notificationsResult, sensorsResult] = await Promise.allSettled([
        api.notifications({ limit: 100 }),
        api.sensors(),
      ]);
      if (cancelled) return;

      if (sensorsResult.status === "fulfilled") {
        setSensorMap(
          Object.fromEntries(
            sensorsResult.value.data.map((sensor) => [sensor.id, sensor]),
          ),
        );
      }

      if (notificationsResult.status === "fulfilled") {
        setNotifications(notificationsResult.value.data);
        setIsDemo(false);
      } else {
        setNotifications(createDemoNotifications());
        if (sensorsResult.status === "rejected") {
          setSensorMap(
            Object.fromEntries(
              createDemoSensors().map((sensor) => [sensor.id, sensor]),
            ),
          );
        }
        setIsDemo(true);
      }

      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setRealtimeStatus("disabled");
      return;
    }

    setRealtimeStatus("connecting");
    const channel = client
      .channel("notification-logs-live")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notification_logs",
        },
        (payload) => {
          const row = payload.new as unknown as NotificationRow;
          if (!row?.id) return;
          setNotifications((previous) => [
            row,
            ...previous.filter((item) => item.id !== row.id),
          ].slice(0, 100));
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setRealtimeStatus("disconnected");
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, []);

  const markRead = useCallback(
    async (id: number) => {
      setActionError(null);
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id ? { ...item, is_read: true } : item,
        ),
      );
      if (isDemo) return;

      setActionLoading(id);
      try {
        await api.markRead(id);
      } catch {
        setActionError(t.notifications.actionError);
      } finally {
        setActionLoading(null);
      }
    },
    [isDemo, t.notifications.actionError],
  );

  const markAllRead = useCallback(async () => {
    setActionError(null);
    setNotifications((previous) =>
      previous.map((item) => ({ ...item, is_read: true })),
    );
    if (isDemo) return;

    setActionLoading("all");
    try {
      await api.markAllRead();
    } catch {
      setActionError(t.notifications.actionError);
    } finally {
      setActionLoading(null);
    }
  }, [isDemo, t.notifications.actionError]);

  const counts = useMemo(
    () => ({
      all: notifications.length,
      info: notifications.filter((item) => item.severity === "info").length,
      warning: notifications.filter((item) => item.severity === "warning")
        .length,
      critical: notifications.filter((item) => item.severity === "critical")
        .length,
      unread: notifications.filter((item) => !item.is_read).length,
    }),
    [notifications],
  );

  const filtered = useMemo(
    () =>
      notifications.filter(
        (item) =>
          (filter === "all" || item.severity === filter) &&
          (!unreadOnly || !item.is_read),
      ),
    [notifications, filter, unreadOnly],
  );

  const filterOptions: Array<{
    key: "all" | Severity;
    label: string;
    count: number;
    icon: LucideIcon;
    iconClass: string;
  }> = [
    {
      key: "all",
      label: t.notifications.filterAll,
      count: counts.all,
      icon: Bell,
      iconClass: "text-slate-400",
    },
    {
      key: "critical",
      label: t.severity.critical,
      count: counts.critical,
      icon: Flame,
      iconClass: "text-red-500",
    },
    {
      key: "warning",
      label: t.severity.warning,
      count: counts.warning,
      icon: AlertTriangle,
      iconClass: "text-amber-500",
    },
    {
      key: "info",
      label: t.severity.info,
      count: counts.info,
      icon: Info,
      iconClass: "text-sky-500",
    },
  ];

  const realtimeStyles: Record<
    RealtimeStatus,
    { label: string; pill: string; dot: string }
  > = {
    connected: {
      label: t.notifications.realtimeConnected,
      pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
      dot: "bg-emerald-500 animate-pulse-soft",
    },
    connecting: {
      label: t.notifications.realtimeConnecting,
      pill: "bg-amber-50 text-amber-700 ring-amber-600/20",
      dot: "bg-amber-500 animate-pulse",
    },
    disconnected: {
      label: t.notifications.realtimeDisconnected,
      pill: "bg-red-50 text-red-700 ring-red-600/20",
      dot: "bg-red-500",
    },
    disabled: {
      label: t.notifications.realtimeDisabled,
      pill: "bg-slate-100 text-slate-600 ring-slate-500/20",
      dot: "bg-slate-400",
    },
  };
  const realtime = realtimeStyles[realtimeStatus];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-600">
            <Radio className="h-4 w-4" />
            {t.brand.prototype}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.notifications.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t.notifications.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ring-inset ${realtime.pill}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${realtime.dot}`} />
            {realtime.label}
          </span>
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={counts.unread === 0 || actionLoading === "all"}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLoading === "all" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="h-4 w-4" />
            )}
            {t.notifications.markAllRead}
          </button>
        </div>
      </div>

      {isDemo && (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="text-sm font-semibold">
              {t.notifications.demoTitle}
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              {t.notifications.demoHint}
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {actionError}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {filterOptions.map((option) => {
            const active = filter === option.key;
            const Icon = option.icon;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setFilter(option.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? "text-white" : option.iconClass
                  }`}
                />
                {option.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {option.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setUnreadOnly((value) => !value)}
          className={`inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:self-auto ${
            unreadOnly
              ? "bg-sky-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <MailOpen className="h-3.5 w-3.5" />
          {t.notifications.unreadOnly}
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              unreadOnly
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {counts.unread}
          </span>
        </button>
      </div>

      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="space-y-3" aria-label={t.notifications.loading}>
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 shadow-card"
              >
                <div className="flex gap-3.5">
                  <div className="h-10 w-10 rounded-xl bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded bg-slate-100" />
                    <div className="h-3 w-5/6 rounded bg-slate-100" />
                    <div className="h-3 w-2/5 rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <BellOff className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              {t.notifications.empty}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {t.notifications.emptyHint}
            </p>
          </div>
        ) : (
          filtered.map((notification) => {
            const sensor = sensorMap[notification.sensor_id];
            const sensorName =
              notification.sensor_name ||
              sensor?.name ||
              t.notifications.unknownSensor;
            const province =
              notification.province || sensor?.province || null;

            return (
              <NotificationCard
                key={notification.id}
                notification={notification}
                sensorName={sensorName}
                province={province}
                language={language}
                t={t}
                marking={actionLoading === notification.id}
                onMarkRead={(id) => void markRead(id)}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
