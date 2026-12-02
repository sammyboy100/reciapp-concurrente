
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Configuración del backend
const BACKEND = process.env.BACKEND_URL || "http://127.0.0.1:8000";

// Proxy para conectar el frontend con el backend
const proxy = {
  "/api": { target: BACKEND, changeOrigin: true },
  "/auth/": { target: BACKEND, changeOrigin: true },
  "/uploads": { target: BACKEND, changeOrigin: true },
  "/ws": { target: BACKEND, changeOrigin: true, ws: true },
};

// Hosts permitidos para Docker y túneles externos
const TUNELES = [
  "web",
  "localhost",
  ".trycloudflare.com",
  ".lhr.life",
  ".localhost.run",
  ".pinggy.link",
  ".pinggy-free.link",
  ".pinggy.net",
  ".pinggy.online",
  ".serveo.net",
  ".serveousercontent.com",
  ".loca.lt",
];

export default defineConfig({
  plugins: [react()],

  // Entorno de desarrollo
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy,
    allowedHosts: TUNELES,
  },

  // Entorno de previsualización en Docker
  preview: {
    host: "0.0.0.0",
    port: 4173,
    proxy,
    allowedHosts: TUNELES,
  },
});
