import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

// 1. Definimos valores padrão ou permitimos que sejam vazios durante o build
const rawPort = process.env.PORT || "5173"; // Default do Vite caso não exista
const basePath = process.env.BASE_PATH || "/"; // Default para a raiz caso não exista

// 2. Validação da Porta (apenas se você realmente quiser validar no dev local)
const port = Number(rawPort);
if (isNaN(port) || port <= 0) {
  console.warn(`Aviso: Porta inválida "${rawPort}". Usando padrão 5173.`);
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    // Lógica para plugins específicos do Replit/Dev
    ...(process.env.NODE_ENV !== "production" && process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    // Importante: no Netlify, verifique se o "Publish directory" está configurado como 'dist/public'
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port: port || 5173,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    port: port || 5173,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
