import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Vins Code: built as a static single-page app served from https://<site>/ai-resume/
// (see scripts/build-vinscode.mjs, which copies the output into ../ai-resume/).
export default defineConfig({
  base: "/ai-resume/",
  server: {
    port: 3000
  },
  optimizeDeps: {
    exclude: ["pdfjs-dist"]
  },
  ssr: {
    noExternal: ["pdfjs-dist"]
  },
  plugins: [
    tsconfigPaths(),
    tanstackStart({
      srcDirectory: "src",
      router: {
        routesDirectory: "routes"
      },
      spa: {
        enabled: true
      }
    }),
    viteReact()
  ]
});
