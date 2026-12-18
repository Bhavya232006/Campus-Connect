import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Default backend port is 8082 (currently running on this port). You can
  // override this with VITE_API_BASE_URL if needed.
  const apiBase = env.VITE_API_BASE_URL || 'http://localhost:8082';

  return {
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: apiBase,
          changeOrigin: true,
          secure: false,
        },
        '/uploads': {
          target: apiBase,
          changeOrigin: true,
          secure: false,
        }
      }
    },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  };
});
