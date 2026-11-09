export type RiskLevel = "safe" | "warning" | "critical";
export type SensorStatus = RiskLevel | "offline";
export type Severity = "info" | "warning" | "critical";

export interface Sensor {
  id: string;
  name: string;
  province: string;
  status: SensorStatus;
  latitude: number;
  longitude: number;
  temperature: number | null;
  humidity: number | null;
  smoke_level: number | null;
  wind_speed: number | null;
  last_risk_level: RiskLevel | null;
  last_seen_at: string | null;
  updated_at?: string;
}

export interface NotificationRow {
  id: number;
  sensor_id: string;
  title_id: string;
  title_en: string;
  message_id: string;
  message_en: string;
  severity: Severity;
  is_read: boolean;
  telegram_sent: boolean;
  created_at: string;
  sensor_name?: string | null;
  province?: string | null;
}

export interface Hotspot {
  latitude: number;
  longitude: number;
  confidence?: string;
  acq_date?: string;
  acq_time?: string;
  satellite?: string;
  frp?: number | null;
  daynight?: string;
}

export interface WeatherInfo {
  source: string;
  temperature: number | null;
  humidity: number | null;
  wind_speed: number | null;
  precipitation: number | null;
  condition_id: string;
  condition_en: string;
  observed_at?: string | null;
}

export interface SensorsResponse {
  data: Sensor[];
}

export interface NotificationsResponse {
  data: NotificationRow[];
  unread_count: number;
}

export interface HotspotsResponse {
  data: Hotspot[];
  count: number;
  source: string;
  window_days: number;
  stale: boolean;
  fetched_at: string;
}
