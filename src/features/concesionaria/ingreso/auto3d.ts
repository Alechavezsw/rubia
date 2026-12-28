import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { sinMovimiento } from '../../../animaciones/motor'
import { construir } from './carroceria'
import { construirMotor, DESPIECE, ENVOLTURA, INTERIOR } from './motor3d'
import type { Acabado, Movimiento, Pieza } from './piezas'
import type { Capa, Marcas, ParteId, Silueta } from './revision'

/** Escena del auto. Dibuja solo cuando algo cambia, para no gastar batería en el celular. */

export const COLOR_MARCA = { revisar: '#ffb020', reparar: '#ff3b3b' } as const
/** Se tocan mal con el dedo: tienen un margen alrededor. */
const CHICAS = /^(faro|piloto|espejo|bateria|audio|volante|pedales|cinturones|direccion|mazas|depositos|servofreno|catalizador|sensores|bocina|camara|escaner|luces-|cierre|airbag|limpia|fusibles|computadora|m-(bujias|inyectores|valvulas|filtro-aceite|soportes|junta))/
/** Se ven mejor desde los asientos que desde el capot. */
const DESDE_ATRAS = /^(tablero|volante|audio|consola|pedales|instrumental|escaner|airbag|clima-elec)$/
const MARGEN_DEDO = 11

type Malla = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
type Vista = { malla: Malla; parte: ParteId | null; acabado: Acabado; capa: Capa; mov?: Movimiento; base: THREE.Color; opaco: number; op: number }

const MATERIALES: Record<Acabado, THREE.MeshPhysicalMaterialParameters> = {
  pintura: { color: '#ffffff', metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 },
  vidrio: { color: '#0d1420', metalness: 0.2, roughness: 0.04, clearcoat: 1, opacity: 0.86 },
  negro: { color: '#0c0e14', roughness: 0.6 },
  goma: { color: '#23262e', roughness: 0.82 },
  metal: { color: '#c3c9d4', metalness: 0.95, roughness: 0.24 },
  faro: { color: '#eaf3ff', emissive: '#bcd8ff', emissiveIntensity: 0.55, roughness: 0.1, clearcoat: 1 },
  piloto: { color: '#a5121a', emissive: '#e01020', emissiveIntensity: 0.45, roughness: 0.15, clearcoat: 1 },
  tela: { color: '#8f99b5', roughness: 0.9 },
  motor: { color: '#8b95ad', metalness: 0.6, roughness: 0.42 },
  pantalla: { color: '#0e1a3a', emissive: '#3f66ff', emissiveIntensity: 0.6, roughness: 0.2 },
  patente: { color: '#ffffff', roughness: 0.5 },
  aluminio: { color: '#b4bbc7', metalness: 0.75, roughness: 0.42 },
  hierro: { color: '#7b6256', metalness: 0.7, roughness: 0.5 },
  cobre: { color: '#c07a45', metalness: 0.85, roughness: 0.32 },
  tapa: { color: '#2c4aa8', metalness: 0.4, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.12 },
  ceramica: { color: '#eef0f3', roughness: 0.35 },
  cable: { color: '#27b8f5', emissive: '#0a86d8', emissiveIntensity: 0.35, roughness: 0.4 }
}

export type Auto3D = {
  silueta: (s: Silueta) => void
  color: (hex: string) => void
  capa: (c: Capa) => void
  marcas: (m: Marcas) => void
  elegir: (id: ParteId | null, girar: boolean) => void
  patente: (t: string) => void
  /** Motor y mecánica: separar las piezas en el aire. */
  desarmar: (si: boolean) => void
  /** Motor en marcha, transmisión andando o contacto dado, según lo que se esté viendo. */
  encender: (si: boolean) => void
  destruir: () => void
}

function dibujarPatente(cv: HTMLCanvasElement, texto: string) {
  const c = cv.getContext('2d')!
  c.fillStyle = '#f6f7fa'
  c.fillRect(0, 0, 384, 128)
  c.fillStyle = '#2446a8'
  c.fillRect(0, 0, 384, 26)
  c.fillStyle = '#14161c'
  c.font = '700 78px Saira, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(texto || 'RUBIA', 192, 80, 350)
}

/** Lanza si el navegador no puede dibujar en 3D. */
export function crearAuto3D(lienzo: HTMLCanvasElement, alTocar: (id: ParteId) => void, alFallar: () => void): Auto3D {
  const quieto = sinMovimiento()
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' })
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  render.toneMapping = THREE.NeutralToneMapping
  render.toneMappingExposure = 0.92
  const escena = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(render)
  const sala = new RoomEnvironment()
  const entorno = pmrem.fromScene(sala, 0.03)
  sala.dispose()
  pmrem.dispose()
  escena.environment = entorno.texture
  escena.environmentIntensity = 0.6
  const sol = new THREE.DirectionalLight('#ffffff', 1.25)
  sol.position.set(3, 6, 4)
  const contra = new THREE.DirectionalLight('#7f9cff', 1.1)
  contra.position.set(-5, 3, -4)
  escena.add(sol, contra)

  // Sombra bajo el auto y aro de la plataforma.
  const cvSombra = document.createElement('canvas')
  cvSombra.width = cvSombra.height = 128
  const cs = cvSombra.getContext('2d')!
  const grad = cs.createRadialGradient(64, 64, 8, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,.85)')
  grad.addColorStop(0.6, 'rgba(0,0,0,.5)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  cs.fillStyle = grad
  cs.fillRect(0, 0, 128, 128)
  const texSombra = new THREE.CanvasTexture(cvSombra)
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }))
  sombra.rotation.x = -Math.PI / 2
  sombra.position.y = 0.003
  const aro = new THREE.Mesh(new THREE.RingGeometry(2.92, 2.95, 120), new THREE.MeshBasicMaterial({ color: '#6f8bff', transparent: true, opacity: 0.55 }))
  aro.rotation.x = -Math.PI / 2
  escena.add(sombra, aro)

  const cvPatente = document.createElement('canvas')
  cvPatente.width = 384
  cvPatente.height = 128
  dibujarPatente(cvPatente, '')
  const texPatente = new THREE.CanvasTexture(cvPatente)
  texPatente.colorSpace = THREE.SRGBColorSpace

  const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 60)
  const control = new OrbitControls(camara, lienzo)
  control.enablePan = false
  control.enableDamping = !quieto
  control.dampingFactor = 0.08
  control.rotateSpeed = 0.85
  control.minPolarAngle = 0.25
  control.maxPolarAngle = Math.PI / 2 - 0.03
  control.target.set(0, 0.68, 0)

  const auto = new THREE.Group()
  escena.add(auto)
  const motor = new THREE.Group()
  escena.add(motor)
  let delAuto: Vista[] = []
  let delMotor: Vista[] = []
  let vistas: Vista[] = []
  /** Corriente: puntos de luz que recorren los cables con el contacto dado. */
  let rutas: THREE.CatmullRomCurve3[] = []
  let largoRutas: number[] = []
  const chispas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: '#e9fbff' }), 160)
  chispas.frustumCulled = false
  let flujo = 0
  let desarmado = false
  let encendido = false
  let separacion = 0
  let regimen = 0
  let giro = 0.6
  /** Hacia dónde se separa cada parte al armarse o al elegirla. */
  const salida = new Map<ParteId, THREE.Vector3>()
  const avance = new Map<ParteId, number>()
  let capa: Capa = 'fuera'
  let marcas: Marcas = {}
  let elegida: ParteId | null = null
  let pintura = new THREE.Color('#8d97aa')
  let armado = 1
  let distancia = 9
  let viaje: { t: number; de: THREE.Spherical; a: THREE.Spherical } | null = null

  /** Lo que se deja ver de fondo en Electricidad, para ubicarse. */
  const FONDO = /^(motor|tablero|volante|asientos-del)$/
  const corte = () => capa === 'motor' && !desarmado && (encendido || INTERIOR.test(elegida ?? ''))
  const meta = (v: Vista) => {
    const marca = v.parte && marcas[v.parte]
    const activa = v.capa === capa
    const color = v.acabado === 'pintura' ? pintura.clone() : v.base.clone()
    if (marca && v.acabado !== 'patente') color.lerp(new THREE.Color(COLOR_MARCA[marca.estado]), v.acabado === 'pintura' ? 0.92 : 0.75)
    // Con el auto por dentro la carrocería queda como una placa de rayos X.
    // En el motor, la envoltura se aclara para ver moverse lo de adentro.
    const op = v.capa === 'motor' ? (!activa ? 0 : corte() && ENVOLTURA.test(v.parte ?? '') ? 0.16 : 1) : capa === 'motor' ? 0 : v.capa !== 'fuera' ? (activa ? 1 : capa === 'electricidad' && FONDO.test(v.parte ?? '') ? 0.1 : 0) : activa ? v.opaco : v.acabado === 'pintura' ? 0.13 : v.acabado === 'goma' || v.acabado === 'metal' ? 0.12 : 0.05
    return { color, op, brillo: marca ? 0.42 : v.parte && v.parte === elegida ? 0.3 : 0, tono: marca ? COLOR_MARCA[marca.estado] : '#5b7cff' }
  }

  const crear = (p: Pieza, grupo: THREE.Group): Vista => {
    const def = MATERIALES[p.acabado]
    const mat = new THREE.MeshPhysicalMaterial({ ...def, side: THREE.DoubleSide, transparent: true })
    if (p.acabado === 'patente') mat.map = texPatente
    const malla = new THREE.Mesh(p.geo, mat)
    p.mov?.(giro, malla)
    grupo.add(malla)
    return { malla, parte: p.parte, acabado: p.acabado, capa: p.capa, mov: p.mov, base: new THREE.Color(def.color as string), opaco: def.opacity ?? 1, op: -1 }
  }
  /** El motor suelto se construye la primera vez que se abre. */
  const armarMotor = () => {
    if (delMotor.length) return
    delMotor = construirMotor().map((p) => crear(p, motor))
    for (const [id, d] of Object.entries(DESPIECE) as Array<[ParteId, [number, number, number]]>) {
      const v = new THREE.Vector3(...d)
      salida.set(id, v.lengthSq() ? v.normalize() : new THREE.Vector3(0, 0, 1))
    }
    vistas = [...delAuto, ...delMotor]
  }

  const armar = (s: Silueta) => {
    for (const v of delAuto) {
      v.malla.geometry.dispose()
      v.malla.material.dispose()
    }
    auto.clear()
    // La pickup es más larga: se achica apenas para que entre igual.
    auto.scale.setScalar(s === 'pickup' ? 0.88 : 1)
    for (const v of delAuto) if (v.parte) salida.delete(v.parte)
    const cajas = new Map<ParteId, THREE.Box3>()
    rutas = []
    delAuto = construir(s).map((p) => {
      p.geo.computeBoundingBox()
      const v = crear(p, auto)
      v.malla.updateMatrix()
      if (p.parte) cajas.set(p.parte, (cajas.get(p.parte) ?? new THREE.Box3()).union(p.geo.boundingBox!.clone().applyMatrix4(v.malla.matrix)))
      if (p.ruta) rutas.push(new THREE.CatmullRomCurve3(p.ruta.map((q) => new THREE.Vector3(...q))))
      return v
    })
    largoRutas = rutas.map((q) => q.getLength())
    auto.add(chispas)
    vistas = [...delAuto, ...delMotor]
    for (const [id, caja] of cajas) {
      const c = caja.getCenter(new THREE.Vector3())
      salida.set(id, new THREE.Vector3(c.x * 0.45, (c.y - 0.72) * 1.5, c.z * 1.25).normalize())
    }
  }

  const desvio = new THREE.Vector3()
  const matriz = new THREE.Matrix4()
  let pedido = 0
  let previo = 0
  let vivo = true
  const pedir = () => {
    if (!pedido && vivo) pedido = requestAnimationFrame(cuadro)
  }
  function cuadro(ahora: number) {
    pedido = 0
    const dt = Math.min(0.05, previo ? (ahora - previo) / 1000 : 0.016)
    const k = quieto ? 1 : 1 - Math.exp(-dt * 9)
    let sigue = false
    if (armado < 1) {
      armado = quieto ? 1 : Math.min(1, armado + dt / 1.15)
      sigue = true
    }
    const separado = (1 - armado) ** 3
    const acercar = (x: number, fin: number, paso: number) => {
      const y = quieto || Math.abs(fin - x) < 0.002 ? fin : x + (fin - x) * paso
      if (y !== x) sigue = true
      return y
    }
    if (capa === 'motor' || desarmado || encendido || separacion || regimen) {
      separacion = acercar(separacion, desarmado ? 1 : 0, k * 0.55)
      regimen = acercar(regimen, encendido ? 1 : 0, k * 0.3)
      if (regimen) {
        if (capa === 'electricidad') flujo += dt * regimen
        else giro = (giro + dt * 7.5 * regimen) % (Math.PI * 400)
        sigue = true
      }
      // Desarmado ocupa más alto: se achica y se centra para que entre completo.
      const escala = THREE.MathUtils.lerp(1.6, lienzo.clientHeight < 420 ? 0.8 : 1, separacion)
      motor.scale.setScalar(escala)
      motor.position.set(0.1 * escala, control.target.y - THREE.MathUtils.lerp(0.3, 0.72, separacion) * escala, 0)
      // La vibración de un motor en marcha, apenas.
      if (regimen && !quieto) motor.position.y += Math.sin(ahora * 0.06) * 0.0025 * regimen
    }
    chispas.visible = capa === 'electricidad' && regimen > 0.02
    if (chispas.visible) {
      let n = 0
      rutas.forEach((q, i) => {
        const cuantas = Math.max(1, Math.round(largoRutas[i] / 0.28))
        for (let j = 0; j < cuantas && n < 160; j++) {
          q.getPoint((flujo * 0.9 / largoRutas[i] + j / cuantas) % 1, desvio)
          chispas.setMatrixAt(n++, matriz.makeScale(regimen, regimen, regimen).setPosition(desvio))
        }
      })
      chispas.count = n
      chispas.instanceMatrix.needsUpdate = true
    }
    // Separada ocupa más: se achica para que entre completa.
    auto.scale.setScalar(1 - 0.2 * separacion)
    const bajo = capa === 'motor' ? -0.62 - 0.75 * separacion : -0.5 * separacion
    sombra.position.y = bajo + 0.003
    aro.position.y = bajo
    for (const id of salida.keys()) {
      const fin = id === elegida ? 1 : 0
      const x = avance.get(id) ?? 0
      const y = Math.abs(fin - x) < 0.004 ? fin : x + (fin - x) * k
      if (y !== x) sigue = true
      avance.set(id, y)
    }
    for (const v of vistas) {
      const { color, op, brillo, tono } = meta(v)
      const mat = v.malla.material
      const primera = v.op < 0
      v.op = primera || Math.abs(op - v.op) < 0.004 ? op : v.op + (op - v.op) * k
      if (v.op !== op) sigue = true
      mat.opacity = v.op
      mat.depthWrite = v.op > 0.6
      v.malla.visible = v.op > 0.01
      v.malla.renderOrder = v.op > 0.95 ? 0 : v.capa !== 'fuera' ? 1 : 2
      const falta = Math.abs(mat.color.r - color.r) + Math.abs(mat.color.g - color.g) + Math.abs(mat.color.b - color.b)
      if (primera || falta < 0.01) mat.color.copy(color)
      else {
        mat.color.lerp(color, k)
        sigue = true
      }
      if (v.acabado === 'faro' || v.acabado === 'piloto' || v.acabado === 'pantalla' || v.acabado === 'cable') {
        mat.emissive.set(brillo ? tono : (MATERIALES[v.acabado].emissive as string))
        mat.emissiveIntensity = (brillo ? 0.9 : MATERIALES[v.acabado].emissiveIntensity!) * (v.capa === 'electricidad' ? 1 + 2.2 * regimen : 1)
      } else {
        mat.emissive.set(tono)
        mat.emissiveIntensity = brillo
      }
      if (v.mov) v.mov(giro, v.malla)
      else v.malla.position.set(0, 0, 0)
      if (v.parte) {
        v.malla.position.addScaledVector(salida.get(v.parte)!, (v.capa === 'fuera' ? separado * 1.5 : 0) + (avance.get(v.parte) ?? 0) * 0.09)
        if (v.capa === 'mecanica' && separacion) v.malla.position.addScaledVector(salida.get(v.parte)!, separacion * 0.55)
        const d = v.capa === 'motor' && DESPIECE[v.parte]
        if (d && separacion) v.malla.position.add(desvio.set(...d).multiplyScalar(separacion))
      }
    }
    if (viaje) {
      viaje.t = quieto ? 1 : Math.min(1, viaje.t + dt / 0.75)
      const e = 1 - (1 - viaje.t) ** 3
      const s = new THREE.Spherical(
        THREE.MathUtils.lerp(viaje.de.radius, viaje.a.radius, e), THREE.MathUtils.lerp(viaje.de.phi, viaje.a.phi, e), THREE.MathUtils.lerp(viaje.de.theta, viaje.a.theta, e)
      )
      camara.position.setFromSpherical(s).add(control.target)
      if (viaje.t >= 1) viaje = null
      sigue = true
    }
    // update() avisa con «change», que pide otro cuadro mientras dure la inercia.
    control.update()
    render.render(escena, camara)
    previo = sigue ? ahora : 0
    if (sigue) pedir()
  }
  control.addEventListener('change', pedir)
  control.addEventListener('start', () => { viaje = null })

  const volar = (theta: number, phi: number, radio: number) => {
    const de = new THREE.Spherical().setFromVector3(camara.position.clone().sub(control.target))
    // Por el camino más corto.
    const giro = ((theta - de.theta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
    viaje = { t: 0, de, a: new THREE.Spherical(radio, phi, de.theta + giro) }
    pedir()
  }

  const medir = () => {
    const w = lienzo.clientWidth
    const h = lienzo.clientHeight
    if (!w || !h) return
    render.setSize(w, h, false)
    camara.aspect = w / h
    camara.updateProjectionMatrix()
    const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2))
    const antes = distancia
    // Entra el largo del auto de costado, y el alto cuando la pantalla es apaisada.
    distancia = Math.max(2.45 / (tan * camara.aspect) + 0.7, 1.15 / tan + 1.9)
    control.minDistance = distancia * 0.45
    control.maxDistance = distancia * 1.25
    if (viaje) viaje.a.radius *= distancia / antes
    camara.position.sub(control.target).multiplyScalar(distancia / antes).add(control.target)
    pedir()
  }

  // ---- Tocar: un toque corto y quieto. Arrastrar gira. ----
  const rayo = new THREE.Raycaster()
  const buscar = (x: number, y: number): ParteId | null => {
    const c = lienzo.getBoundingClientRect()
    rayo.setFromCamera(new THREE.Vector2(((x - c.left) / c.width) * 2 - 1, -((y - c.top) / c.height) * 2 + 1), camara)
    const golpes = rayo.intersectObjects(vistas.filter((v) => v.capa === capa && (v.parte || capa === 'fuera')).map((v) => v.malla), false)
      .map((g) => vistas.find((v) => v.malla === g.object)!.parte)
    // Con el motor en corte se toca lo de adentro a través de la envoltura.
    if (corte()) return golpes.find((p) => p && !ENVOLTURA.test(p)) ?? golpes[0] ?? null
    return golpes[0] ?? null
  }
  const parteEn = (x: number, y: number, margen: number): ParteId | null => {
    const centro = buscar(x, y)
    if (centro && CHICAS.test(centro)) return centro
    let cerca: ParteId | null = null
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const id = buscar(x + Math.cos(a) * margen, y + Math.sin(a) * margen)
      if (id && CHICAS.test(id)) return id
      cerca ??= id
    }
    return centro ?? cerca
  }
  let toque: { x: number; y: number; t: number; id: number } | null = null
  const dedos = new Set<number>()
  const bajar = (e: PointerEvent) => {
    dedos.add(e.pointerId)
    toque = dedos.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null
  }
  const subir = (e: PointerEvent) => {
    dedos.delete(e.pointerId)
    const t = toque
    toque = null
    if (!t || t.id !== e.pointerId || e.type === 'pointercancel') return
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 9 || performance.now() - t.t > 600) return
    const id = parteEn(e.clientX, e.clientY, e.pointerType === 'mouse' ? 4 : MARGEN_DEDO)
    if (id) alTocar(id)
  }
  const apuntar = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !e.buttons) lienzo.style.cursor = buscar(e.clientX, e.clientY) ? 'pointer' : 'grab'
  }
  const perdido = (e: Event) => {
    e.preventDefault()
    alFallar()
  }
  lienzo.addEventListener('pointerdown', bajar)
  lienzo.addEventListener('pointermove', apuntar)
  window.addEventListener('pointerup', subir)
  window.addEventListener('pointercancel', subir)
  lienzo.addEventListener('webglcontextlost', perdido)

  armar('auto')
  camara.position.setFromSpherical(new THREE.Spherical(distancia, 1.2, quieto ? 0.75 : -0.5)).add(control.target)
  armado = quieto ? 1 : 0
  medir()
  if (!quieto) volar(0.75, 1.2, distancia)
  const observador = new ResizeObserver(medir)
  observador.observe(lienzo)

  return {
    silueta: (s) => { armar(s); armado = quieto ? 1 : 0.25; pedir() },
    color: (hex) => { pintura = new THREE.Color(hex); pedir() },
    capa: (c) => {
      const cambia = c !== capa
      capa = c
      if (c === 'motor') armarMotor()
      control.maxPolarAngle = c === 'motor' || c === 'mecanica' ? 2.1 : Math.PI / 2 - 0.03
      if (cambia && !elegida) volar(0.75, c === 'fuera' || c === 'motor' ? 1.2 : 0.95, distancia * (c === 'fuera' || c === 'motor' ? 1 : 0.9))
      pedir()
    },
    desarmar: (si) => { desarmado = si; pedir() },
    encender: (si) => { encendido = si; pedir() },
    marcas: (m) => { marcas = m; pedir() },
    elegir: (id, girar) => {
      elegida = id
      const s = id && salida.get(id)
      if (!id && girar) volar(0.75, 1.2, distancia)
      if (s && girar && DESDE_ATRAS.test(id)) volar(-1.95, 0.85, distancia * 0.68)
      else if (s && girar) {
        const plano = Math.hypot(s.x, s.z)
        volar(plano > 0.15 ? Math.atan2(s.x, s.z) + (Math.abs(s.x) < 0.3 ? 0.35 : 0) : 0.75, capa === 'motor' ? (s.y < -0.7 ? 1.75 : 1.15) : capa !== 'fuera' ? 0.98 : id === 'techo' ? 0.8 : s.y > 0.6 ? 1.02 : 1.22, distancia * (capa !== 'fuera' || s.y > 0.6 ? 1 : 0.88))
      }
      pedir()
    },
    patente: (t) => { dibujarPatente(cvPatente, t); texPatente.needsUpdate = true; pedir() },
    destruir: () => {
      vivo = false
      cancelAnimationFrame(pedido)
      observador.disconnect()
      control.dispose()
      lienzo.removeEventListener('pointerdown', bajar)
      lienzo.removeEventListener('pointermove', apuntar)
      window.removeEventListener('pointerup', subir)
      window.removeEventListener('pointercancel', subir)
      lienzo.removeEventListener('webglcontextlost', perdido)
      for (const v of vistas) {
        v.malla.geometry.dispose()
        v.malla.material.dispose()
      }
      chispas.dispose()
      for (const x of [sombra, aro, chispas]) {
        x.geometry.dispose()
        ;(x.material as THREE.Material).dispose()
      }
      texSombra.dispose()
      texPatente.dispose()
      entorno.dispose()
      render.dispose()
    }
  }
}
