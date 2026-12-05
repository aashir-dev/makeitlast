import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the app icons from public/favicon.svg: run `npm run icons`.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0a0a0b' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0a0a0b' } },
  },
  images: ['public/favicon.svg'],
})
