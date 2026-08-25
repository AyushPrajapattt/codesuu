import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // In dev, proxy all /api requests (REST + Socket.IO) to the Express backend.
      // withCredentials: true means cookies are forwarded correctly.
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        secure: false,
        ws: true,   // Required for Socket.IO WebSocket upgrade
      },
    },
  },
  build: {
    // Increase chunk warning limit slightly for monaco-editor (it's large by design)
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          // Split large vendor bundles for faster initial load
          "vendor-react":  ["react", "react-dom", "react-router"],
          "vendor-monaco": ["@monaco-editor/react"],
          "vendor-stream": ["@stream-io/video-react-sdk", "stream-chat", "stream-chat-react"],
          "vendor-clerk":  ["@clerk/clerk-react"],
        },
      },
    },
  },
});
