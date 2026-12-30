import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * Sólo el embudo de punta a punta, sin el login del admin de `.env.local` (crea
 * el suyo y lo borra). Contra lo desplegado, para que los correos salgan:
 *
 *   E2E_BASE_URL=https://cosmic-eagle.vercel.app E2E_EMAIL=nombre+e2e@gmail.com \
 *     pnpm exec playwright test -c playwright.punta.config.ts
 */
export default defineConfig({
  ...base,
  // El Chrome del sistema (o `E2E_BROWSER=ruta`), para no depender de la
  // descarga de navegadores de Playwright.
  projects: [
    {
      name: "punta",
      testMatch: /inscripcion\.escritura\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          executablePath: process.env.E2E_BROWSER ?? "/usr/bin/google-chrome-stable",
        },
      },
    },
  ],
});
