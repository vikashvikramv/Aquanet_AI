import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";

// ── Tamil Nadu Fishing Harbors ──────────────────────────────────────────────
export const HARBORS = [
  { id: "tuticorin",    name: "Tuticorin Harbor",     lat: 8.7642,  lon: 78.1348 },
  { id: "rameswaram",   name: "Rameswaram Harbor",    lat: 9.2885,  lon: 79.3129 },
  { id: "nagapattinam", name: "Nagapattinam Harbor",   lat: 10.7672, lon: 79.8449 },
  { id: "cuddalore",    name: "Cuddalore Harbor",     lat: 11.7480, lon: 79.7714 },
  { id: "kanyakumari",  name: "Kanyakumari Harbor",   lat: 8.0883,  lon: 77.5385 },
  { id: "mandapam",     name: "Mandapam Harbor",      lat: 9.2770,  lon: 79.1250 },
  { id: "colachel",     name: "Colachel Harbor",      lat: 8.1761,  lon: 77.2544 },
  { id: "pazhayar",     name: "Pazhayar Harbor",      lat: 11.3495, lon: 79.8515 },
];

const DEFAULT_HARBOR = HARBORS[0]; // Tuticorin

// ── Geo utilities ────────────────────────────────────────────────────────────
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDeg(lat1, lon1, lat2, lon2) {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;
  const x = Math.sin(dLambda) * Math.cos(phi2);
  const y =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (((Math.atan2(x, y) * 180) / Math.PI) + 360) % 360;
}

export function bearingToCompass(deg) {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

// ── Context ──────────────────────────────────────────────────────────────────
const LocationContext = createContext(null);

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used within LocationProvider");
  return ctx;
}

export default function LocationProvider({ children }) {
  const [position, setPosition] = useState(null);          // { lat, lon, accuracy, heading, speed }
  const [source, setSource] = useState("harbor");           // "gps" | "harbor"
  const [selectedHarbor, setSelectedHarbor] = useState(DEFAULT_HARBOR);
  const [gpsError, setGpsError] = useState(null);
  const [gpsPermission, setGpsPermission] = useState("prompt"); // "granted"|"denied"|"prompt"
  const watchRef = useRef(null);

  // ── Try GPS on mount ────────────────────────────────────────────────────
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsError("Geolocation not supported");
      setSource("harbor");
      setPosition({ lat: DEFAULT_HARBOR.lat, lon: DEFAULT_HARBOR.lon, accuracy: 0 });
      return;
    }

    // Check permission state (if API available)
    if (navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((result) => {
        setGpsPermission(result.state);
        result.onchange = () => setGpsPermission(result.state);
      });
    }
  }, []);

  // ── Start/stop GPS watch ───────────────────────────────────────────────
  const startGps = useCallback(() => {
    if (!navigator.geolocation) return;

    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
    }

    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setPosition({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          timestamp: pos.timestamp,
        });
        setSource("gps");
        setGpsError(null);
        setGpsPermission("granted");
      },
      (err) => {
        setGpsError(err.message);
        setGpsPermission("denied");
        // Keep current harbor position
        if (!position) {
          setPosition({ lat: selectedHarbor.lat, lon: selectedHarbor.lon, accuracy: 0 });
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [selectedHarbor, position]);

  const stopGps = useCallback(() => {
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => () => stopGps(), [stopGps]);

  // ── Set harbor manually ────────────────────────────────────────────────
  const selectHarbor = useCallback((harbor) => {
    stopGps();
    setSelectedHarbor(harbor);
    setSource("harbor");
    setPosition({ lat: harbor.lat, lon: harbor.lon, accuracy: 0 });
  }, [stopGps]);

  // ── Use GPS ────────────────────────────────────────────────────────────
  const useGps = useCallback(() => {
    startGps();
  }, [startGps]);

  // Initialize with default harbor position
  useEffect(() => {
    if (!position) {
      setPosition({ lat: DEFAULT_HARBOR.lat, lon: DEFAULT_HARBOR.lon, accuracy: 0 });
    }
  }, [position]);

  // ── Derived helpers ────────────────────────────────────────────────────
  const getDistanceTo = useCallback(
    (lat, lon) => (position ? haversineKm(position.lat, position.lon, lat, lon) : null),
    [position]
  );

  const getBearingTo = useCallback(
    (lat, lon) => (position ? bearingDeg(position.lat, position.lon, lat, lon) : null),
    [position]
  );

  const value = {
    position,
    source,
    selectedHarbor,
    gpsError,
    gpsPermission,
    selectHarbor,
    useGps,
    stopGps,
    getDistanceTo,
    getBearingTo,
    HARBORS,
  };

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}
