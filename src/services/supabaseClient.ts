import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Variables para la base de datos de stock
const stockUrl = import.meta.env.VITE_STOCK_SUPABASE_URL
const stockAnonKey = import.meta.env.VITE_STOCK_SUPABASE_ANON_KEY

/** Pase del equipo que entrega el servidor al ingresar. Sin pase, la base responde como a un visitante. */
export const PASE_BASE_KEY = 'rubia_pase_base'

let supabase: SupabaseClient | null = null
let stockSupabase: SupabaseClient | null = null

// Validar que la URL sea válida antes de crear el cliente
const isValidUrl = (urlString: string | undefined): boolean => {
  if (!urlString || typeof urlString !== 'string') {
    return false
  }
  try {
    const urlObj = new URL(urlString)
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Los avisos en vivo son solo para el equipo: todo canal se abre privado y la base decide quién
 * escucha y quién avisa (supabase/007_avisos_en_vivo.sql). El pase se toma al abrir cada canal,
 * porque al ingresar la página no se recarga.
 */
function soloCanalesPrivados(cliente: SupabaseClient) {
  const abrir = cliente.channel.bind(cliente)
  cliente.channel = (nombre, opciones) => {
    const pase = localStorage.getItem(PASE_BASE_KEY)
    if (pase) void cliente.realtime.setAuth(pase)
    return abrir(nombre, { config: { ...opciones?.config, private: true } })
  }
}

// Cliente principal de Supabase
if (url && anonKey && isValidUrl(url)) {
  try {
    supabase = createClient(url, anonKey, {
      accessToken: async () => localStorage.getItem(PASE_BASE_KEY)
    })
    soloCanalesPrivados(supabase)
    console.log('✅ Cliente de Supabase inicializado correctamente')
  } catch (error) {
    console.error('❌ Error al inicializar Supabase:', error)
    console.warn('⚠️ La aplicación funcionará con datos mock o fallback')
  }
} else {
  if (!url || !isValidUrl(url)) {
    console.warn(
      '⚠️ VITE_SUPABASE_URL no está configurada o no es una URL válida.',
      'La aplicación funcionará con datos mock o fallback.'
    )
  }
  if (!anonKey) {
    console.warn(
      '⚠️ VITE_SUPABASE_ANON_KEY no está configurada.',
      'La aplicación funcionará con datos mock o fallback.'
    )
  }
}

// Cliente de Supabase para stock/materiales
if (stockUrl && stockAnonKey && isValidUrl(stockUrl)) {
  try {
    stockSupabase = createClient(stockUrl, stockAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    })
    console.log('✅ Cliente de Supabase Stock inicializado correctamente')
  } catch (error) {
    console.error('❌ Error al inicializar Supabase Stock:', error)
    console.warn('⚠️ Los materiales se cargarán desde la base de datos principal')
  }
} else {
  console.warn(
    '⚠️ VITE_STOCK_SUPABASE_URL o VITE_STOCK_SUPABASE_ANON_KEY no están configuradas.',
    'Los materiales se cargarán desde la base de datos principal.'
  )
}

export { supabase, stockSupabase }


