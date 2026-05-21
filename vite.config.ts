import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, mergeConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

const srcPath = fileURLToPath(new URL("./src", import.meta.url)).replace(/\\/g, "/");

export default defineConfig(({ command }) => {
  const deployTarget = process.env.VERCEL ? "vercel" : process.env.DEPLOY_TARGET;
  const buildPlugins =
    command !== "build"
      ? []
      : deployTarget === "vercel"
        ? nitro({ preset: "vercel" })
        : [cloudflare({ viteEnvironment: { name: "ssr" } })];

  return mergeConfig(
    {
      server: {
        host: "::",
        port: 8080,
        watch: {
          awaitWriteFinish: {
            stabilityThreshold: 1000,
            pollInterval: 100,
          },
        },
      },
    },
    {
      resolve: {
        alias: {
          "@": srcPath,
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
      plugins: [
        tailwindcss(),
        tsConfigPaths({ projects: ["./tsconfig.json"] }),
        ...buildPlugins,
        tanstackStart({
          importProtection: {
            behavior: "error",
            client: {
              files: ["**/server/**"],
              specifiers: ["server-only"],
            },
          },
          server: { entry: "server" },
        }),
        viteReact(),
      ],
    },
  );
});
