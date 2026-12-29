import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import fs from "node:fs";
import path from "node:path";

function getProfileFromEnv(): string {
  const envProfile = (process.env["PROFILE"] || process.env["VITE_PROFILE"] || "")
    .trim()
    .toUpperCase();
  if (envProfile) {
    return envProfile;
  }
  try {
    const envPath = path.resolve(import.meta.dirname, ".env");
    if (fs.existsSync(envPath)) {
      const text = fs.readFileSync(envPath, "utf-8");
      const match = text.match(/^PROFILE\s*=\s*([^#\r\n]+)/m);
      if (match?.[1]) {
        return match[1]
          .trim()
          .replace(/^['"]|['"]$/g, "")
          .toUpperCase();
      }
    }
  } catch {
    return "";
  }
  return "";
}

const activeProfile = getProfileFromEnv();

export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
    }),
    ...(command === "build"
      ? [
          nitro({
            defaultPreset: "standard",
          }),
        ]
      : []),
    viteReact(),
  ],
  css: {
    transformer: "lightningcss",
  },
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  server: {
    port: 8080,
  },
  envPrefix: ["VITE_", "PROFILE"],
  define: {
    "import.meta.env.PROFILE": JSON.stringify(activeProfile),
  },
}));
