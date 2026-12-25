import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // Las librerías cambian poco: separadas, el navegador las conserva en
        // caché entre versiones de la app.
        codeSplitting: {
          groups: [
            { name: 'supabase', test: /node_modules[\\/]@supabase/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 1 },
            // Solo se descarga al generar un documento.
            { name: 'pdf', test: /node_modules[\\/](@react-pdf|qrcode)[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La versión nueva espera a que el usuario toque "Actualizar" (src/lib/actualizacion.ts).
      registerType: 'prompt',
      injectRegister: false,
      // El generador de PDF es pesado y muchos equipos nunca lo usan.
      workbox: {
        globIgnores: ['**/node_modules/**/*', '**/pdf-*.js', 'sw-transicion.js'],
        importScripts: ['/sw-transicion.js'],
      },
      includeAssets: ['icono.svg', 'apple-touch-icon.png'],
      // Solo se precachea la app. Las respuestas de Supabase nunca se guardan
      // en caché, para no dejar datos del taller en equipos compartidos.
      manifest: {
        id: '/',
        name: 'Gestión Taller — Bordado y Láser',
        short_name: 'Gestión Taller',
        description: 'Pedidos, producción y bóveda de diseños del taller de bordado y grabado láser.',
        lang: 'es-MX',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#1e3a5f',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
