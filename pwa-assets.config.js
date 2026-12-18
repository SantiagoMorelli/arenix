import { defineConfig } from '@vite-pwa/assets-generator/config'

// Icons for the installed app, from public/app-icon.svg (full bleed: no
// transparent corners, so iOS doesn't fill them with black).
export default defineConfig({
  preset: {
    transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']], padding: 0 },
    apple: { sizes: [180], padding: 0, resizeOptions: { background: '#0F1923' } },
    // Android crops to a circle or squircle: keep the ball inside the safe zone.
    maskable: { sizes: [512], padding: 0.2, resizeOptions: { background: '#0F1923' } },
  },
  images: ['public/app-icon.svg'],
})
