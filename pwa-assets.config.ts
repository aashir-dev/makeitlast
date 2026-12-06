import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the app icons from public/favicon.svg: run `npm run icons`.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#b9a6ff' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#b9a6ff' } },
  },
  images: ['public/favicon.svg'],
})
