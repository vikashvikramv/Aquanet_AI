import axios from "axios";
import { useStore } from "../store/useStore";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 60000,
});

// ─── Request interceptor: attach JWT from Zustand store ──────────────────────
api.interceptors.request.use(
  (config) => {
    const token = useStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (err) => Promise.reject(err)
);

// ─── Response interceptor: auto-logout on 401 ───────────────────────────────
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Token expired or invalid — clear auth state and redirect to login
      const { logout } = useStore.getState();
      logout();
      // Only redirect if not already on login page
      if (window.location.pathname !== "/") {
        window.location.href = "/";
      }
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authAPI = {
  login: (credentials) => api.post("/api/auth/login", credentials),
  register: (data) => api.post("/api/auth/register", data),
  me: () => api.get("/api/auth/me"),
  updateMe: (data) => api.patch("/api/auth/me", data),
};

// ─── Fishing Zones ──────────────────────────────────────────────────────────
export const zonesAPI = {
  list: (params = {}) => api.get("/api/zones", { params }),
  getById: (id) => api.get(`/api/zones/${id}`),
  getNearest: (lat, lon, limit = 3) =>
    api.get("/api/zones/nearest", { params: { lat, lon, limit } }),
  triggerPrediction: (params) =>
    api.post("/api/zones/predict", params || {
      sst: 27.5, chlorophyll: 4.0, salinity: 33.0,
      wind_speed: 12.0, wave_height: 1.0, month: new Date().getMonth() + 1,
    }),
  getForecast: (id, hours = 12) =>
    api.get(`/api/zones/${id}/forecast`, { params: { hours } }),

  /**
   * POST /api/zones/route
   * Returns: { location_source, resolved_lat, resolved_lon, route }
   */
  optimizeRoute: (payload) =>
    api.post("/api/zones/route", payload),
};

// ─── Satellite ──────────────────────────────────────────────────────────────
export const satelliteAPI = {
  getSST: (bbox) => api.get("/api/satellite/sst", { params: { bbox } }),
  getChlorophyll: (bbox) =>
    api.get("/api/satellite/chlorophyll", { params: { bbox } }),
  getSAR: () => api.get("/api/satellite/sar"),
  ingestData: (formData) =>
    api.post("/api/satellite/ingest", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  getLatestPass: () => api.get("/api/satellite/latest-pass"),
};

// ─── Weather ────────────────────────────────────────────────────────────────
export const weatherAPI = {
  getCurrent: (lat, lon) =>
    api.get("/api/weather/current", { params: { lat, lon } }),
  getForecast: (lat, lon, days = 5) =>
    api.get("/api/weather/forecast", { params: { lat, lon, days } }),
  getAlerts: (region = "tamil_nadu") =>
    api.get("/api/weather/alerts", { params: { region } }),
  getCyclones: () => api.get("/api/weather/cyclones"),
};

// ─── Trips ──────────────────────────────────────────────────────────────────
export const tripsAPI = {
  list: () => api.get("/api/trips"),
  create: (data) => api.post("/api/trips", data),
  analytics: () => api.get("/api/trips/analytics"),
  // Note: update and delete were removed to keep the API clean for production
};

// ─── Admin ──────────────────────────────────────────────────────────────────
export const adminAPI = {
  getUsers: (params) => api.get("/api/admin/users", { params }),
  getSystemHealth: () => api.get("/api/admin/system-health"),
  getSatelliteSchedule: () => api.get("/api/admin/satellite-schedule"),
  updateZoneStatus: (id, status) =>
    api.patch(`/api/admin/zones/${id}`, { status }),
  getModelAccuracy: () => api.get("/api/admin/model-accuracy"),
};

// ─── Offline cache helpers ─────────────────────────────────────────────────
export const offlineCache = {
  saveZones: (zones) => {
    try {
      localStorage.setItem("aquanet_zones_cache", JSON.stringify({
        data: zones,
        timestamp: Date.now(),
      }));
    } catch {}
  },

  getZones: () => {
    try {
      const cached = localStorage.getItem("aquanet_zones_cache");
      if (!cached) return null;
      const { data, timestamp } = JSON.parse(cached);
      const FOUR_HOURS = 4 * 60 * 60 * 1000;
      if (Date.now() - timestamp > FOUR_HOURS) return null;
      return data;
    } catch {
      return null;
    }
  },

  saveWeather: (weather) => {
    try {
      localStorage.setItem("aquanet_weather_cache", JSON.stringify({
        data: weather,
        timestamp: Date.now(),
      }));
    } catch {}
  },

  getWeather: () => {
    try {
      const cached = localStorage.getItem("aquanet_weather_cache");
      if (!cached) return null;
      const { data, timestamp } = JSON.parse(cached);
      const SIX_HOURS = 6 * 60 * 60 * 1000;
      if (Date.now() - timestamp > SIX_HOURS) return null;
      return data;
    } catch {
      return null;
    }
  },

  isStale: (key, maxAgeMs) => {
    try {
      const item = localStorage.getItem(key);
      if (!item) return true;
      const { timestamp } = JSON.parse(item);
      return Date.now() - timestamp > maxAgeMs;
    } catch {
      return true;
    }
  },
};

export default api;
