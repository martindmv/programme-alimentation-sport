import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Régénérer les icônes : npm run icones (les PNG produits sont versionnés dans public/).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#1f5f4a' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#1f5f4a' } },
  },
  images: ['public/favicon.svg'],
})
