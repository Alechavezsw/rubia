import test from 'node:test'
import assert from 'node:assert/strict'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { signStaffJwt } from './staffJwt'
import designStudio from '../plotai/design-studio'
import elevenlabsTts from '../plotai/elevenlabs-tts'
import generateImage from '../plotai/generate-image'
import generateVideo from '../plotai/generate-video'
import liveVoice from '../plotai/live-voice'
import notifyOrdenLista from '../notify-orden-lista'

// Sin claves de proveedores: si un endpoint deja pasar, responde 4xx/5xx por otra cosa y no llama a nadie.
for (const k of ['GEMINI_API_KEY', 'VITE_GEMINI_API_KEY', 'ELEVENLABS_API_KEY', 'RESEND_API_KEY', 'NOTIFY_ORDEN_WEBHOOK_SECRET'])
  delete process.env[k]
process.env.PLOT_LAB_STAFF_JWT_SECRET = 'clave-solo-para-esta-prueba-0123456789'

type Handler = (req: VercelRequest, res: VercelResponse) => unknown

async function llamar(handler: Handler, method: string, headers: Record<string, string> = {}) {
  let estado = 200
  const res = {
    setHeader: () => res,
    status: (n: number) => ((estado = n), res),
    json: () => res,
    send: () => res,
    end: () => res
  }
  await handler({ method, headers, body: {}, query: {} } as unknown as VercelRequest, res as unknown as VercelResponse)
  return estado
}

const ENDPOINTS: [string, Handler, string][] = [
  ['live-voice', liveVoice, 'GET'],
  ['elevenlabs-tts', elevenlabsTts, 'POST'],
  ['design-studio', designStudio, 'POST'],
  ['generate-image', generateImage, 'POST'],
  ['generate-video', generateVideo, 'POST'],
  ['notify-orden-lista', notifyOrdenLista, 'POST']
]

for (const [nombre, handler, metodo] of ENDPOINTS) {
  test(`${nombre} pide haber ingresado`, async () => {
    assert.equal(await llamar(handler, metodo), 401)
    // Decir que se viene del propio sitio no alcanza.
    assert.equal(await llamar(handler, metodo, { origin: 'http://localhost:5180' }), 401)
    assert.equal(await llamar(handler, metodo, { authorization: 'Bearer inventado' }), 401)
  })
  test(`${nombre} deja pasar al equipo`, async () => {
    const token = signStaffJwt({ id: 1, nombre: 'Prueba', rol: 'mostrador' })
    assert.notEqual(await llamar(handler, metodo, { authorization: `Bearer ${token}` }), 401)
  })
}
