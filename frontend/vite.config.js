import { defineConfig, loadEnv } from "vite";
import { policy, publicApi } from "./build-policy.mjs";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const local = mode === "localdemo";
  const build = command === "build";
  if (
    build &&
    (env.VITE_USE_MOCK_API === "true" ||
      Object.keys(env).some(
        (key) => !["VITE_API_BASE_URL", "VITE_USE_MOCK_API"].includes(key),
      ))
  ) {
    throw Error("Build requires mock mode off and only approved VITE_ keys.");
  }
  const api = local
    ? "/api"
    : build
      ? publicApi(env.VITE_API_BASE_URL)
      : env.VITE_API_BASE_URL || "http://127.0.0.1:18080/api";
  return {
    plugins: [react(), tailwindcss(), build && policy(api, local)],
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify(api) },
    server: {
      port: 5173,
    },
    build: {
      outDir: local ? "dist-local" : "dist",
      // P7-003: es2022 target enables top-level await used for build-time
      // elimination of the mock layer (dynamic imports in src/services/api/*).
      // Requires Chrome/Edge 89+, Firefox 89+, Safari 15+ — acceptable baseline
      // for this internal application; older browsers are not targeted.
      target: "es2022",
      rollupOptions: {
        output: {
          // Keep heavy third-party libraries in their own chunks so the
          // initial download stays small.
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            charts: ["recharts"],
          },
        },
      },
    },
  };
});
