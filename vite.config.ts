import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcssTemaDia from './scripts/tema-dia/postcssTemaDia.ts'
import postcssGridMovil from './scripts/mobile/postcssGridMovil.ts'
import { devServerlessApi } from './scripts/vite/devServerlessApi.ts'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

/**
 * CSS que reciben el modo día generado. Quedan afuera los que ya tienen su propio
 * tema claro (portal de clientes, tótem) y las apps aparte (admin, tablets). También el tablero de
 * instrumentos y la pista de carrera: son oscuros a propósito en los dos temas o traen su día a mano.
 */
const RE_SIN_TEMA_DIA =
  /\/src\/(tema-dia\.css|styles\/cliente|components\/cliente\/|portal\/(styles\/cliente|components\/|pages\/ClienteLogin)|pages\/(Totem(?!ImpresionBackoffice)|totem|ClienteLogin)|admin\/|tablet-firma\/|tablet-reloj\/|components\/(TableroInstrumentos|NavegacionStaff|Login|admin-module\/AdminModulePanel)\.css|animaciones\/|features\/concesionaria\/ingreso\/)/

function cssConTemaDia(archivo: string): boolean {
  return archivo.includes('/src/') && !archivo.includes('/node_modules/') && !RE_SIN_TEMA_DIA.test(archivo)
}

export default defineConfig({
  css: {
    postcss: {
      plugins: [
        // Grillas que no desbordan en el celular (todo el CSS propio, tótem y portal incluidos)
        postcssGridMovil({ incluir: (archivo) => archivo.includes('/src/') && !archivo.includes('/node_modules/') }),
        postcssTemaDia({ incluir: cssConTemaDia })
      ]
    }
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    },
    dedupe: ['react', 'react-dom', 'react/jsx-runtime']
  },
  plugins: [
    react(),
    devServerlessApi(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: false,
      workbox: {
        navigateFallback: '/index.html',
        // No precachear HTML: tras un deploy el index viejo apunta a chunks que ya no existen.
        globPatterns: ['**/*.{js,css,ico,png,svg,webp,woff,woff2,ttf,txt,md}'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'plotlab-pages',
              networkTimeoutSeconds: 2,
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ],
        // Chunks pesados: no precachear (carga inicial + riesgo SW corrupto tras deploy).
        globIgnores: [
          '**/xlsx*.js',
          '**/jspdf*.js',
          '**/html2canvas*.js',
          '**/CategoricalChart*.js',
          '**/pdf.worker*.js',
          '**/pdf.worker*.mjs',
          '**/main*.js',
          '**/api*.js',
          '**/vendor-*.js',
          // face-api (~1.3MB): se carga on-demand en tablet-reloj, no en el SW
          '**/face-api*.js',
          // three + robot 3D del tótem: solo /totem lo carga, on-demand
          '**/TotemPlotAIRobot3D*.js',
          // PWA propia en /lector-afip/ (su SW; el bundle supera el tope de precache)
          '**/lector-afip/**'
        ],
        maximumFileSizeToCacheInBytes: 400_000
      }
    })
  ],
  server: {
    // LAN solo si VITE_DEV_LAN=1 (evita exponer dev en toda la red)
    host: process.env.VITE_DEV_LAN === '1',
    // Sin proxy a producción: en desarrollo las rutas de IA salen de devServerlessApi con las claves propias.
    port: 5180
  },
  build: {
    modulePreload: {
      // El polyfill compartido terminaba en el chunk `api` y lo arrastraba al login.
      polyfill: false,
      resolveDependencies: (_filename, deps) =>
        deps.filter((dep) => !dep.includes('/api.') && !dep.includes('vendor-pdf'))
    },
    // Agregar hash a los nombres de archivos para evitar cache
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        // tablet-firma.html y tablet-reloj.html están fuera de servicio (src/routes/accesoPantallas.ts).
        admin: resolve(__dirname, 'admin.html')
      },
      output: {
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]',
        manualChunks(id) {
          // Helper de preload de Vite en un chunk mínimo propio: si queda dentro de `api` o de
          // `vendor-pdf`, cualquier pantalla con import() diferido baja ese chunk entero.
          if (id.includes('vite/preload-helper')) return 'preload-helper'
          if (!id.includes('node_modules')) {
            // El helper de preload de Vite termina aquí (mejor que en vendor-pdf).
            if (id.includes('/src/services/api.ts')) return 'api'
            if (id.includes('/src/services/supabaseClient.ts')) return 'supabase-client'
            if (id.includes('/src/utils/plotLabApiOrigin')) return 'plotlab-api'
            // Lo que el Portal de Clientes comparte con Plot Lab va aparte: si cae en el chunk
            // `api`, el portal termina bajando todo el servicio de Plot Lab (scripts/check-fronteras-portal.mjs).
            if (/\/src\/(services\/(commerceCatalogService|commerceStockService|clienteCarritoExtras)|utils\/(storage|clienteMensajesThread|pedidoMensajePiiFilter)|constants\/clienteBriefForm|data\/satisfaccionRatings)\./.test(id)) return 'portal-compartido'
            return undefined
          }
          if (id.includes('@supabase')) return 'vendor-supabase'
          if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('dompurify')) {
            return 'vendor-pdf'
          }
          if (id.includes('xlsx') || id.includes('sheetjs')) return 'vendor-xlsx'
          if (id.includes('pdfjs-dist')) return 'vendor-pdfjs'
          if (id.includes('@google/genai') || id.includes('@google/generative-ai')) return 'vendor-google-ai'
          if (id.includes('date-fns')) return 'vendor-date'
          // Se baja al abrir el auto 3D o el tótem; «vendor-» queda fuera del precache del SW.
          if (id.includes('node_modules/three/')) return 'vendor-three'
        }
      }
    }
  }
})


