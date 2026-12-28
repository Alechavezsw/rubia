import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'
import { leerAreas } from '../_lib/areasUsuario'
import {
  getSupabaseServerKey,
  getSupabaseServerUrl,
  handleOptions,
  isPlotLabSameOrigin,
  isProduction,
  setCorsRestricted
} from '../_lib/security'
import { isStaffJwtConfigured, signStaffJwt, verifyStaffJwt } from '../_lib/staffJwt'
import { firmarPaseSupabase } from '../_lib/supabasePase'

type LoginRow = { id: number; nombre: string; rol: string }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleOptions(req, res)) return
  setCorsRestricted(req, res, 'POST, OPTIONS')

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  if (isProduction() && !isPlotLabSameOrigin(req)) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }

  if (!isStaffJwtConfigured()) {
    res.status(503).json({
      error: 'PLOT_LAB_STAFF_JWT_SECRET no configurado. Login con JWT deshabilitado en producción.'
    })
    return
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}
  const usuario = String(body.usuario || '').trim()
  const password = String(body.password || '')

  if (!usuario || !password) {
    res.status(400).json({ error: 'Usuario y contraseña requeridos' })
    return
  }

  const supabaseUrl = getSupabaseServerUrl()
  const supabaseKey = getSupabaseServerKey()
  if (!supabaseUrl || !supabaseKey) {
    res.status(503).json({ error: 'Supabase no configurado en el servidor' })
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  const { data, error } = await supabase.rpc('login_usuario', {
    p_usuario: usuario,
    p_password: password
  })

  if (error) {
    console.error('staff-login RPC:', error)
    res.status(500).json({ error: 'Error de autenticación' })
    return
  }

  const row = (Array.isArray(data) ? data[0] : data) as LoginRow | null
  if (!row?.id) {
    const { data: deBaja } = await supabase.rpc('usuario_inactivo_login_hint', { p_usuario: usuario })
    res.status(401).json({
      error:
        deBaja === true
          ? 'Tu usuario fue dado de baja. Contactá a Recursos Humanos si necesitás acceso.'
          : 'Usuario o contraseña incorrectos'
    })
    return
  }

  const { error: errorSync } = await supabase.rpc('sync_usuario_notificacion', {
    p_id: row.id,
    p_nombre: row.nombre,
    p_rol: row.rol
  })
  if (errorSync) console.error('sync_usuario_notificacion:', errorSync.message)

  try {
    const areas = await leerAreas(row.id)
    const token = signStaffJwt({ id: row.id, nombre: row.nombre, rol: row.rol })
    const paseBase = firmarPaseSupabase(row.id, verifyStaffJwt(token)!.exp)
    res.status(200).json({
      success: true,
      token,
      paseBase,
      usuario: { id: row.id, nombre: row.nombre, rol: row.rol, areas }
    })
  } catch (e) {
    console.error('staff-login sign:', e)
    res.status(503).json({ error: 'No se pudo emitir sesión' })
  }
}
