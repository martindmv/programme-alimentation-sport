/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'

// L'app est servie par GitHub Pages sous https://<compte>.github.io/programme-alimentation-sport/
const BASE = '/programme-alimentation-sport/'

function versionApp(): string {
  const sha = process.env.GITHUB_SHA ?? lireShaLocal()
  return sha ? sha.slice(0, 7) : 'dev'
}

function lireShaLocal(): string | undefined {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return undefined
  }
}

export default defineConfig({
  base: BASE,
  define: {
    __VERSION_APP__: JSON.stringify(versionApp()),
    __DATE_BUILD__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    preact(),
    VitePWA({
      // La mise à jour est proposée par un bandeau, jamais imposée en pleine saisie.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: BASE,
        name: 'Programme alimentation & sport',
        short_name: 'Programme',
        description: 'Planifier ses Séances et ses Repas principaux, faire ses courses et suivre sa prise de masse.',
        lang: 'fr',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tout le nécessaire est précaché : l'app fonctionne entièrement hors-ligne.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,json,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Certains tests proposent des dizaines de Menus : sur une machine de CI lente, ils dépassent les 5 s par défaut.
    testTimeout: 30_000,
  },
})
