export type Language = "id" | "en";

export interface Dictionary {
  brand: {
    name: string;
    tagline: string;
    prototype: string;
  };
  nav: {
    map: string;
    notifications: string;
  };
  common: {
    loading: string;
    refresh: string;
    retry: string;
    lastUpdated: string;
    error: string;
    close: string;
    unknown: string;
    all: string;
    live: string;
    offline: string;
    demo: string;
  };
  status: {
    safe: string;
    warning: string;
    critical: string;
    offline: string;
  };
  severity: {
    info: string;
    warning: string;
    critical: string;
  };
  map: {
    title: string;
    subtitle: string;
    totalSensors: string;
    safeSensors: string;
    warningSensors: string;
    criticalSensors: string;
    mapTitle: string;
    showHotspots: string;
    hotspots: string;
    hotspotsUnavailable: string;
    sensors: string;
    noSensors: string;
    temperature: string;
    humidity: string;
    smoke: string;
    wind: string;
    lastSeen: string;
    selectPrompt: string;
    weather: string;
    weatherUnavailable: string;
    weatherSource: string;
    condition: string;
    precipitation: string;
    riskLegend: string;
    demoTitle: string;
    demoHint: string;
    loadingMap: string;
    selectedSensor: string;
    province: string;
    coordinates: string;
    hotspotSource: string;
    hotspotWindow: string;
  };
  notifications: {
    title: string;
    subtitle: string;
    filterAll: string;
    unreadOnly: string;
    markAllRead: string;
    markRead: string;
    read: string;
    unread: string;
    empty: string;
    emptyHint: string;
    demoTitle: string;
    demoHint: string;
    realtimeConnected: string;
    realtimeConnecting: string;
    realtimeDisconnected: string;
    realtimeDisabled: string;
    telegramSent: string;
    telegramNotSent: string;
    sensor: string;
    unknownSensor: string;
    received: string;
    actionError: string;
    loading: string;
    unreadCount: string;
  };
}

export const dictionary: Record<Language, Dictionary> = {
  id: {
    brand: {
      name: "Siaga Karhutla",
      tagline: "Sistem Peringatan Dini Karhutla",
      prototype: "Prototipe Penelitian",
    },
    nav: {
      map: "Peta",
      notifications: "Notifikasi",
    },
    common: {
      loading: "Memuat...",
      refresh: "Perbarui",
      retry: "Coba lagi",
      lastUpdated: "Diperbarui",
      error: "Terjadi kesalahan",
      close: "Tutup",
      unknown: "Tidak diketahui",
      all: "Semua",
      live: "Live",
      offline: "Offline",
      demo: "Demo",
    },
    status: {
      safe: "Aman",
      warning: "Waspada",
      critical: "Bahaya",
      offline: "Tidak aktif",
    },
    severity: {
      info: "Informasi",
      warning: "Waspada",
      critical: "Bahaya",
    },
    map: {
      title: "Pemantauan Karhutla Indonesia",
      subtitle:
        "Jaringan node sensor IoT dan titik panas satelit di seluruh Indonesia",
      totalSensors: "Total sensor",
      safeSensors: "Aman",
      warningSensors: "Waspada",
      criticalSensors: "Bahaya",
      mapTitle: "Peta Sebaran Sensor",
      showHotspots: "Tampilkan titik panas",
      hotspots: "Titik panas",
      hotspotsUnavailable: "Titik panas NASA FIRMS belum tersedia.",
      sensors: "Sensor",
      noSensors: "Belum ada sensor. Jalankan seed SQL terlebih dahulu.",
      temperature: "Suhu",
      humidity: "Kelembapan",
      smoke: "Asap",
      wind: "Angin",
      lastSeen: "Terakhir",
      selectPrompt: "Pilih sensor untuk melihat detail dan cuaca.",
      weather: "Cuaca di sekitar sensor",
      weatherUnavailable: "Data cuaca belum tersedia.",
      weatherSource: "Sumber",
      condition: "Kondisi",
      precipitation: "Curah hujan",
      riskLegend: "Legenda risiko",
      demoTitle: "Mode demo",
      demoHint:
        "Backend belum terhubung. Data di bawah adalah contoh statis agar dashboard tetap dapat dieksplorasi.",
      loadingMap: "Memuat peta...",
      selectedSensor: "Sensor terpilih",
      province: "Provinsi",
      coordinates: "Koordinat",
      hotspotSource: "Sumber titik panas",
      hotspotWindow: "Jendela data",
    },
    notifications: {
      title: "Pusat Notifikasi",
      subtitle:
        "Peringatan dini dari node sensor, diperbarui secara real-time",
      filterAll: "Semua",
      unreadOnly: "Belum dibaca",
      markAllRead: "Tandai semua dibaca",
      markRead: "Tandai dibaca",
      read: "Dibaca",
      unread: "Belum dibaca",
      empty: "Tidak ada notifikasi",
      emptyHint: "Belum ada peringatan yang cocok dengan filter ini.",
      demoTitle: "Mode demo",
      demoHint:
        "Backend atau Supabase belum terhubung. Notifikasi di bawah adalah contoh statis.",
      realtimeConnected: "Realtime aktif",
      realtimeConnecting: "Menghubungkan...",
      realtimeDisconnected: "Realtime terputus",
      realtimeDisabled: "Realtime nonaktif",
      telegramSent: "Telegram terkirim",
      telegramNotSent: "Belum terkirim",
      sensor: "Sensor",
      unknownSensor: "Sensor tidak dikenal",
      received: "Diterima",
      actionError: "Gagal memperbarui notifikasi.",
      loading: "Memuat notifikasi...",
      unreadCount: "Belum dibaca",
    },
  },
  en: {
    brand: {
      name: "Siaga Karhutla",
      tagline: "Wildfire Early Warning System",
      prototype: "Research Prototype",
    },
    nav: {
      map: "Map",
      notifications: "Notifications",
    },
    common: {
      loading: "Loading...",
      refresh: "Refresh",
      retry: "Retry",
      lastUpdated: "Updated",
      error: "Something went wrong",
      close: "Close",
      unknown: "Unknown",
      all: "All",
      live: "Live",
      offline: "Offline",
      demo: "Demo",
    },
    status: {
      safe: "Safe",
      warning: "Warning",
      critical: "Critical",
      offline: "Offline",
    },
    severity: {
      info: "Info",
      warning: "Warning",
      critical: "Critical",
    },
    map: {
      title: "Indonesia Wildfire Monitoring",
      subtitle:
        "IoT sensor nodes and satellite hotspots across the Indonesian archipelago",
      totalSensors: "Total sensors",
      safeSensors: "Safe",
      warningSensors: "Warning",
      criticalSensors: "Critical",
      mapTitle: "Sensor Distribution Map",
      showHotspots: "Show hotspots",
      hotspots: "Hotspots",
      hotspotsUnavailable: "NASA FIRMS hotspots are unavailable.",
      sensors: "Sensors",
      noSensors: "No sensors yet. Run the seed SQL first.",
      temperature: "Temperature",
      humidity: "Humidity",
      smoke: "Smoke",
      wind: "Wind",
      lastSeen: "Last seen",
      selectPrompt: "Select a sensor to view details and weather.",
      weather: "Weather around the sensor",
      weatherUnavailable: "Weather data is unavailable.",
      weatherSource: "Source",
      condition: "Condition",
      precipitation: "Precipitation",
      riskLegend: "Risk legend",
      demoTitle: "Demo mode",
      demoHint:
        "The backend is not connected. The data below is static sample data so the dashboard can still be explored.",
      loadingMap: "Loading map...",
      selectedSensor: "Selected sensor",
      province: "Province",
      coordinates: "Coordinates",
      hotspotSource: "Hotspot source",
      hotspotWindow: "Data window",
    },
    notifications: {
      title: "Notification Center",
      subtitle: "Early warnings from sensor nodes, updated in real time",
      filterAll: "All",
      unreadOnly: "Unread only",
      markAllRead: "Mark all as read",
      markRead: "Mark as read",
      read: "Read",
      unread: "Unread",
      empty: "No notifications",
      emptyHint: "No alerts match the current filter.",
      demoTitle: "Demo mode",
      demoHint:
        "The backend or Supabase is not connected. The notifications below are static samples.",
      realtimeConnected: "Realtime connected",
      realtimeConnecting: "Connecting...",
      realtimeDisconnected: "Realtime disconnected",
      realtimeDisabled: "Realtime disabled",
      telegramSent: "Telegram sent",
      telegramNotSent: "Not sent",
      sensor: "Sensor",
      unknownSensor: "Unknown sensor",
      received: "Received",
      actionError: "Failed to update the notification.",
      loading: "Loading notifications...",
      unreadCount: "Unread",
    },
  },
};
