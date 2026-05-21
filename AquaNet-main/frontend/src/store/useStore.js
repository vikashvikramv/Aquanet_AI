import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useStore = create(
  persist(
    (set, get) => ({
      // ─── Auth ─────────────────────────────────────────────────────────
      user: null,
      token: null,
      isAuthenticated: false,
      authLoading: false,
      authError: null,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setToken: (token) => set({ token }),

      login: async (username, password) => {
        set({ authLoading: true, authError: null });
        try {
          const { authAPI } = await import("../services/api");
          const res = await authAPI.login({ username, password });
          const { access_token, user } = res.data;

          const port = {
            lat: user.port_lat,
            lon: user.port_lon,
            portName: user.port_name,
          };

          set({
            token: access_token,
            user,
            isAuthenticated: true,
            authLoading: false,
            authError: null,
            portLocation: port,
          });

          get()._syncResolvedLocation();
          return user;
        } catch (err) {
          const message = err.response?.data?.detail || "Login failed. Please try again.";
          set({ authLoading: false, authError: message });
          throw new Error(message);
        }
      },

      fetchCurrentUser: async () => {
        const { token } = get();
        if (!token) return null;
        try {
          const { authAPI } = await import("../services/api");
          const res = await authAPI.me();
          const user = res.data;
          const port = {
            lat: user.port_lat,
            lon: user.port_lon,
            portName: user.port_name,
          };

          set({ user, isAuthenticated: true, portLocation: port });
          get()._syncResolvedLocation();
          return res.data;
        } catch {
          set({ user: null, token: null, isAuthenticated: false });
          return null;
        }
      },

      logout: () => set({ user: null, token: null, isAuthenticated: false, authError: null, userLocation: null }),

      clearAuthError: () => set({ authError: null }),

      // ─── Localization (State) ──────────────────────────────────────────

      portLocation: {
        lat: 8.7642,
        lon: 78.1348,
        portName: "Tuticorin",
      },

      userLocation: null, // Latest GPS coords { lat, lon, timestamp }

      resolvedLocation: {
        lat: 8.7642,
        lon: 78.1348,
        source: "port",
        portName: "Tuticorin",
      },

      // ─── Localization (Actions) ────────────────────────────────────────

      /**
       * INTERNAL HELPER: The Single Source of Truth for resolution.
       * Priority: GPS (userLocation) > Port (portLocation)
       */
      _syncResolvedLocation: () => {
        const { userLocation, portLocation } = get();
        
        let newResolved;
        if (userLocation && userLocation.lat != null && userLocation.lon != null) {
          newResolved = {
            lat: userLocation.lat,
            lon: userLocation.lon,
            source: "gps",
            portName: portLocation.portName,
          };
        } else {
          newResolved = {
            lat: portLocation.lat,
            lon: portLocation.lon,
            source: "port",
            portName: portLocation.portName,
          };
        }

        set({ resolvedLocation: newResolved });
        return newResolved;
      },

      /**
       * Initialization: Try to get GPS. Fallback to Port.
       */
      initLocation: async () => {
        if (!navigator.geolocation) {
          set({ userLocation: null });
          return get()._syncResolvedLocation();
        }

        return new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const loc = {
                lat: pos.coords.latitude,
                lon: pos.coords.longitude,
                timestamp: Date.now(),
              };
              set({ userLocation: loc });
              resolve(get()._syncResolvedLocation());
            },
            () => {
              set({ userLocation: null });
              resolve(get()._syncResolvedLocation());
            },
            { enableHighAccuracy: true, timeout: 5000 }
          );
        });
      },

      /**
       * Update harbor and re-sync.
       */
      updatePort: async (portName) => {
        try {
          const { authAPI } = await import("../services/api");
          const res = await authAPI.updateMe({ port_name: portName });
          const updatedUser = res.data;

          const port = {
            lat: updatedUser.port_lat,
            lon: updatedUser.port_lon,
            portName: updatedUser.port_name,
          };

          set({ user: updatedUser, portLocation: port, zones: [], route: null });
          
          const synced = get()._syncResolvedLocation();
          
          // Only force refetch if we are currently using the port as our primary location
          if (synced.source === "port") {
            await get().fetchZones();
          }

          return updatedUser;
        } catch (err) {
          console.error("Port update failed:", err);
          return null;
        }
      },

      // ─── Map & Zones ──────────────────────────────────────────────────
      selectedZoneId: null,
      activeMapLayer: "PFZ Zones",
      zones: [],
      zonesLoading: false,
      zonesError: null,
      favoritedZones: [],

      setSelectedZone: (id) => set({ selectedZoneId: id }),
      setActiveMapLayer: (layer) => set({ activeMapLayer: layer }),

      fetchZones: async () => {
        set({ zonesLoading: true, zonesError: null });
        try {
          const { zonesAPI } = await import("../services/api");
          const { resolvedLocation } = get();

          // Always use resolvedLocation as the authoritative source for the API request.
          // If source is GPS, we send coordinates. If Port, we send them too, but 
          // the backend knows how to prioritize based on the existence of coords.
          const params = {
            lat: resolvedLocation.lat,
            lon: resolvedLocation.lon,
            source: resolvedLocation.source // Tell backend our resolution mode
          };

          const res = await zonesAPI.list(params);
          set({ zones: res.data.zones, zonesLoading: false });
        } catch (err) {
          set({ zonesLoading: false, zonesError: "Zones unavailable. Using offline cache." });
        }
      },

      toggleFavoriteZone: (id) => {
        const { favoritedZones } = get();
        if (favoritedZones.includes(id)) {
          set({ favoritedZones: favoritedZones.filter((z) => z !== id) });
        } else {
          set({ favoritedZones: [...favoritedZones, id] });
        }
      },

      // ─── Route Optimization ───────────────────────────────────────────
      route: null,
      routeLoading: false,
      routeError: null,

      fetchRoute: async (selectedZoneIds) => {
        if (!selectedZoneIds?.length) return;
        set({ routeLoading: true, routeError: null });
        try {
          const { zonesAPI } = await import("../services/api");
          const { resolvedLocation } = get();

          const payload = {
            lat: resolvedLocation.lat,
            lon: resolvedLocation.lon,
            zone_ids: selectedZoneIds
          };

          const res = await zonesAPI.optimizeRoute(payload);
          set({ route: res.data, routeLoading: false });
        } catch (err) {
          set({ routeLoading: false, routeError: "Route calculation failed." });
        }
      },

      clearRoute: () => set({ route: null }),

      // ─── Trips & Economics ───────────────────────────────────────────
      trips: [],
      tripsAnalytics: null,
      tripsLoading: false,
      tripsError: null,

      fetchTrips: async () => {
        set({ tripsLoading: true, tripsError: null });
        try {
          const { tripsAPI } = await import("../services/api");
          const res = await tripsAPI.list();
          set({ trips: res.data, tripsLoading: false });
        } catch (err) {
          set({ tripsLoading: false, tripsError: "Trip history offline" });
        }
      },

      fetchTripsAnalytics: async () => {
        try {
          const { tripsAPI } = await import("../services/api");
          const res = await tripsAPI.analytics();
          set({ tripsAnalytics: res.data });
        } catch (err) {
          console.warn("Analytics fetch failed");
        }
      },

      createTrip: async (tripData) => {
        set({ tripsLoading: true, tripsError: null });
        try {
          const { tripsAPI } = await import("../services/api");
          await tripsAPI.create(tripData);
          await get().fetchTrips();
          await get().fetchTripsAnalytics();
          set({ tripsLoading: false });
          return true;
        } catch (err) {
          set({ tripsLoading: false, tripsError: "Failed to log trip" });
          return false;
        }
      }
    }),
    {
      name: "aquanet-storage-v3",
      partialize: (state) => ({ 
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        favoritedZones: state.favoritedZones,
        portLocation: state.portLocation,
        userLocation: state.userLocation,
        resolvedLocation: state.resolvedLocation,
      }),
    }
  )
);

export default useStore;
