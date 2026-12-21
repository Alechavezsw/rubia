import crypto from 'node:crypto'

/**
 * Pase que Supabase reconoce como usuario del equipo (rol de base `authenticated`).
 * Se firma con una clave ES256 propia, importada en Supabase → Settings → JWT Keys.
 * Lleva solo el número de usuario: el rol y si sigue activo los lee la base en cada pedido.
 */
type ClavePrivada = crypto.JsonWebKey & { kid?: string }

function leerClave(): ClavePrivada | null {
  const texto = (process.env.SUPABASE_JWT_PRIVATE_JWK || '').trim()
  if (!texto) return null
  let clave: ClavePrivada
  try {
    clave = JSON.parse(texto) as ClavePrivada
  } catch {
    throw new Error('SUPABASE_JWT_PRIVATE_JWK no es un JSON válido.')
  }
  if (clave.kty !== 'EC' || clave.crv !== 'P-256' || !clave.d || !clave.kid)
    throw new Error('SUPABASE_JWT_PRIVATE_JWK tiene que ser una clave privada ES256 con kid.')
  return clave
}

const b64 = (dato: unknown) => Buffer.from(JSON.stringify(dato)).toString('base64url')

/** Null mientras la clave no esté configurada. `exp` en segundos: el mismo vencimiento que la sesión. */
export function firmarPaseSupabase(idUsuario: number, exp: number): string | null {
  const clave = leerClave()
  if (!clave) return null
  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) throw new Error('Usuario inválido para el pase.')
  const datos = `${b64({ alg: 'ES256', typ: 'JWT', kid: clave.kid })}.${b64({
    role: 'authenticated',
    aud: 'authenticated',
    // Supabase espera un uuid; el número real va en staff_id.
    sub: `00000000-0000-4000-8000-${String(idUsuario).padStart(12, '0')}`,
    staff_id: idUsuario,
    iat: Math.floor(Date.now() / 1000),
    exp
  })}`
  const firma = crypto.sign('sha256', Buffer.from(datos), {
    key: crypto.createPrivateKey({ key: clave, format: 'jwk' }),
    dsaEncoding: 'ieee-p1363'
  })
  return `${datos}.${firma.toString('base64url')}`
}
