import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Local copies of the forecast file (public/dev-*.json) are for `npm run dev`
// only. The built site reads the public bucket, so drop them from dist/.
function dropDevData(): Plugin {
  return {
    name: "drop-dev-data",
    apply: "build",
    closeBundle() {
      for (const f of readdirSync("dist")) if (f.startsWith("dev-")) rmSync(join("dist", f));
    },
  };
}

// Served from https://ammarzaki1608.github.io/malaysia-inflation-intel/
export default defineConfig({
  base: "/malaysia-inflation-intel/",
  plugins: [react(), dropDevData()],
});
