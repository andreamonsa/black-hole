import type { Server } from "node:http";
import { defineConfig } from "vite";
import { attachRelay } from "./server/relay.ts";

export default defineConfig({
  server: {
    host: true, // also answer the local network, or phones can't reach us
    port: 5173,
    strictPort: true,
  },
  plugins: [
    {
      name: "phone-relay",
      configureServer(server) {
        // Runs inside Vite's server, so one `npm run dev` starts everything.
        if (server.httpServer) attachRelay(server.httpServer as Server);
      },
    },
  ],
});
