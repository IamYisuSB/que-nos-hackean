import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** Color de fondo de la web (el de --os-bg en modo oscuro). */
const BACKGROUND = "#0c1a15";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // PWA: el juego se puede instalar y carga rápido. No funciona sin conexión: las partidas las valida el servidor.
    VitePWA({
      registerType: "autoUpdate",
      // El registro va en el código de la web (src/pwa.ts), no en un script en línea: así la CSP sigue sin permitirlos.
      injectRegister: false,
      manifest: {
        name: "¡Que nos hackean!",
        short_name: "Que nos hackean",
        description: "Juego educativo de ciberseguridad: un PC de oficina simulado donde aprendes a reconocer amenazas.",
        lang: "es",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        theme_color: BACKGROUND,
        background_color: BACKGROUND,
        categories: ["education", "games"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      // Los iconos los pide el navegador al instalar: no hace falta guardarlos también en la caché.
      includeManifestIcons: false,
      workbox: {
        // Se guardan el código, los estilos y las imágenes. El vídeo final (casi 4 MB) se pide cuando hace falta.
        globPatterns: ["**/*.{js,css,html,webp,png,svg,woff2}"],
        globIgnores: ["icons/**"],
        // La API nunca sale de la caché: siempre va al servidor.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // La versión nueva se activa sola al instalarse, sin esperar a que se cierren todas las pestañas.
        // Sin esto se quedaba esperando un mensaje que nadie enviaba, y los jugadores seguían con la versión vieja.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5173,
    // En desarrollo, las llamadas a /api van a Hono. En producción es el mismo dominio.
    proxy: { "/api": "http://localhost:3000" },
  },
});
