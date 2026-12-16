import { healthSchema } from "@hle/shared";
import { useEffect, useState, useSyncExternalStore } from "react";

/** true si la pantalla es de móvil: cada app ocupa toda la pantalla. */
export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 640px)");
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Hora actual, refrescada cada pocos segundos. */
export function useNow(intervalMs = 10_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export type NetworkStatus = "checking" | "online" | "offline";

/** Estado de la red del PC simulado: en realidad consulta /api/health del servidor del juego. */
export function useNetworkStatus(intervalMs = 30_000): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>("checking");
  useEffect(() => {
    let cancelled = false;
    const check = () =>
      fetch("/api/health")
        .then((res) => res.json())
        .then((json) => healthSchema.parse(json))
        .then((h) => !cancelled && setStatus(h.status === "ok" ? "online" : "offline"))
        .catch(() => !cancelled && setStatus("offline"));
    void check();
    const t = setInterval(check, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [intervalMs]);
  return status;
}

export const formatTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
export const formatDate = (d: Date) => d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
export const formatLongDate = (d: Date) => d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
