/**
 * Catálogo de configuraciones del sistema (Administración → Configuraciones).
 * Fuente única de verdad: qué se puede configurar, de qué tipo es, su valor por defecto y dónde impacta.
 * El valor guardado vive en public.configuracion_sistema; si no hay, rige el «defecto».
 * Regla: solo se agrega acá lo que el código realmente lee (nada de ajustes decorativos).
 */

export type TipoConfig = 'numero' | 'texto' | 'texto_largo' | 'booleano' | 'opcion' | 'lista' | 'hora'

export type ItemConfig = {
  clave: string
  grupo: string
  titulo: string
  descripcion: string
  tipo: TipoConfig
  defecto: unknown
  unidad?: string
  min?: number
  max?: number
  paso?: number
  opciones?: Array<{ valor: string; label: string }>
  /** Dónde impacta, para que quien lo cambia sepa qué va a pasar. */
  aplica: string
}

export type GrupoConfig = { id: string; titulo: string; descripcion: string; icono: string }

export const GRUPOS_CONFIG: GrupoConfig[] = [
  { id: 'empresa', titulo: 'Empresa y atención', descripcion: 'Datos de contacto y horario de atención al público.', icono: 'building' },
  { id: 'ventas', titulo: 'Ventas y CRM', descripcion: 'Pipeline de presupuestos, motivos de pérdida y campañas.', icono: 'cart' },
  { id: 'bandeja', titulo: 'Bandeja de RubiaAI', descripcion: 'Qué tareas arma RubiaAI cada mañana para los vendedores.', icono: 'inbox' },
  { id: 'advertencias', titulo: 'Advertencias de RubiaAI', descripcion: 'Cuándo RubiaAI avisa sobre precios, descuentos y clientes.', icono: 'alert' },
  { id: 'plotai', titulo: 'RubiaAI (agentes)', descripcion: 'Modelo de IA y límites de gasto diario.', icono: 'spark' },
  { id: 'tesoreria', titulo: 'Tesorería y AFIP', descripcion: 'Avisos de vencimientos, cheques y certificado.', icono: 'wallet' },
  { id: 'rrhh', titulo: 'Recursos humanos', descripcion: 'Asistencia y fichaje.', icono: 'users' }
]

const DIAS_SEMANA = 'días'

export const CATALOGO_CONFIG: ItemConfig[] = [
  // ------------------------------------------------------------ Empresa
  {
    clave: 'empresa.telefono',
    grupo: 'empresa',
    titulo: 'Teléfono',
    descripcion: 'Teléfono fijo que figura en las facturas impresas.',
    tipo: 'texto',
    defecto: '264 548-8440',
    aplica: 'PDF de facturas'
  },
  {
    clave: 'empresa.whatsapp',
    grupo: 'empresa',
    titulo: 'WhatsApp de atención',
    descripcion: 'Número de WhatsApp para clientes, con código de país (ej. 5492645488440).',
    tipo: 'texto',
    defecto: '5492645488440',
    aplica: 'Tótem de autogestión'
  },
  {
    clave: 'empresa.email_totem',
    grupo: 'empresa',
    titulo: 'Email para envío de archivos',
    descripcion: 'Dirección a la que los clientes mandan archivos para imprimir.',
    tipo: 'texto',
    defecto: 'rubiamotors.ventas@gmail.com',
    aplica: 'Tótem de autogestión'
  },
  {
    clave: 'empresa.horario_semana_desde',
    grupo: 'empresa',
    titulo: 'Lunes a viernes: abre',
    descripcion: 'Hora de apertura de lunes a viernes.',
    tipo: 'hora',
    defecto: '06:00',
    aplica: 'Estado «en línea» del chat web y respuestas de RubiaAI sobre el horario'
  },
  {
    clave: 'empresa.horario_semana_hasta',
    grupo: 'empresa',
    titulo: 'Lunes a viernes: cierra',
    descripcion: 'Hora de cierre de lunes a viernes.',
    tipo: 'hora',
    defecto: '22:00',
    aplica: 'Estado «en línea» del chat web y respuestas de RubiaAI sobre el horario'
  },
  {
    clave: 'empresa.horario_sabado_desde',
    grupo: 'empresa',
    titulo: 'Sábado: abre',
    descripcion: 'Hora de apertura los sábados. Dejá vacío si no abre.',
    tipo: 'hora',
    defecto: '09:00',
    aplica: 'Estado «en línea» del chat web y respuestas de RubiaAI sobre el horario'
  },
  {
    clave: 'empresa.horario_sabado_hasta',
    grupo: 'empresa',
    titulo: 'Sábado: cierra',
    descripcion: 'Hora de cierre los sábados.',
    tipo: 'hora',
    defecto: '18:00',
    aplica: 'Estado «en línea» del chat web y respuestas de RubiaAI sobre el horario'
  },

  // ------------------------------------------------------------ Ventas y CRM
  {
    clave: 'ventas.motivos_perdida',
    grupo: 'ventas',
    titulo: 'Motivos de pérdida',
    descripcion: 'Opciones al marcar un presupuesto como rechazado o cancelado (una por línea).',
    tipo: 'lista',
    defecto: ['Precio', 'Plazo de entrega', 'Eligió otro proveedor', 'No respondió', 'Se cayó el proyecto', 'Lo resolvió por su cuenta', 'Otro'],
    aplica: 'Pipeline de presupuestos y Rendimiento'
  },
  {
    clave: 'ventas.dias_presupuesto_tibio',
    grupo: 'ventas',
    titulo: 'Presupuesto «tibio» desde',
    descripcion: 'Días sin respuesta a partir de los cuales la tarjeta se pinta de amarillo.',
    tipo: 'numero',
    defecto: 7,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 120,
    aplica: 'Pipeline de presupuestos'
  },
  {
    clave: 'ventas.dias_presupuesto_frio',
    grupo: 'ventas',
    titulo: 'Presupuesto «frío» desde',
    descripcion: 'Días sin respuesta a partir de los cuales la tarjeta se pinta de rojo.',
    tipo: 'numero',
    defecto: 21,
    unidad: DIAS_SEMANA,
    min: 2,
    max: 365,
    aplica: 'Pipeline de presupuestos'
  },
  {
    clave: 'ventas.campana_excluir_dias',
    grupo: 'ventas',
    titulo: 'No repetir campaña antes de',
    descripcion: 'Valor sugerido para no volver a escribirle a quien recibió una campaña hace poco.',
    tipo: 'numero',
    defecto: 30,
    unidad: DIAS_SEMANA,
    min: 0,
    max: 365,
    aplica: 'Campañas por WhatsApp'
  },

  // ------------------------------------------------------------ Bandeja de RubiaAI
  {
    clave: 'bandeja.activa',
    grupo: 'bandeja',
    titulo: 'Revisión automática de cada mañana',
    descripcion: 'Si está apagada, la bandeja solo se arma cuando alguien toca «Revisar ahora».',
    tipo: 'booleano',
    defecto: true,
    aplica: 'Cron de la bandeja (lunes a sábado, 7:00)'
  },
  {
    clave: 'bandeja.seguimiento_desde_dias',
    grupo: 'bandeja',
    titulo: 'Primer seguimiento de un presupuesto',
    descripcion: 'Días después de enviado en que RubiaAI propone el primer toque.',
    tipo: 'numero',
    defecto: 2,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 30,
    aplica: 'Tareas «Seguir presupuesto»'
  },
  {
    clave: 'bandeja.presupuestos_ventana_dias',
    grupo: 'bandeja',
    titulo: 'Seguir presupuestos hasta',
    descripcion: 'Antigüedad máxima de un presupuesto para que siga generando tareas.',
    tipo: 'numero',
    defecto: 45,
    unidad: DIAS_SEMANA,
    min: 7,
    max: 365,
    aplica: 'Tareas «Seguir presupuesto» y «Pasar a venta»'
  },
  {
    clave: 'bandeja.retiro_desde_dias',
    grupo: 'bandeja',
    titulo: 'Avisar retiro pendiente desde',
    descripcion: 'Días que un trabajo terminado puede estar en Almacén de Entrega antes de avisar.',
    tipo: 'numero',
    defecto: 3,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 60,
    aplica: 'Tareas «Retiro pendiente»'
  },
  {
    clave: 'bandeja.retiro_hasta_dias',
    grupo: 'bandeja',
    titulo: 'Dejar de avisar retiro después de',
    descripcion: 'Pasado este plazo se asume que la OP ya se entregó y nadie la marcó.',
    tipo: 'numero',
    defecto: 60,
    unidad: DIAS_SEMANA,
    min: 7,
    max: 365,
    aplica: 'Tareas «Retiro pendiente»'
  },
  {
    clave: 'bandeja.cobranza_desde_dias',
    grupo: 'bandeja',
    titulo: 'Cobranza desde',
    descripcion: 'Días de una venta de mostrador impaga para proponer cobrarla.',
    tipo: 'numero',
    defecto: 7,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 90,
    aplica: 'Tareas «Cobrar»'
  },
  {
    clave: 'bandeja.cobranza_hasta_dias',
    grupo: 'bandeja',
    titulo: 'Cobranza hasta',
    descripcion: 'Antigüedad máxima de la venta impaga para seguir proponiéndola.',
    tipo: 'numero',
    defecto: 180,
    unidad: DIAS_SEMANA,
    min: 14,
    max: 730,
    aplica: 'Tareas «Cobrar»'
  },
  {
    clave: 'bandeja.reactivar_min_trabajos',
    grupo: 'bandeja',
    titulo: 'Reactivar: trabajos mínimos',
    descripcion: 'Cuántos trabajos tuvo que hacer un cliente para considerarlo frecuente.',
    tipo: 'numero',
    defecto: 3,
    min: 1,
    max: 50,
    aplica: 'Tareas «Reactivar cliente»'
  },
  {
    clave: 'bandeja.reactivar_desde_dias',
    grupo: 'bandeja',
    titulo: 'Reactivar: sin venir desde',
    descripcion: 'Días sin comprar para proponer volver a contactarlo.',
    tipo: 'numero',
    defecto: 90,
    unidad: DIAS_SEMANA,
    min: 15,
    max: 365,
    aplica: 'Tareas «Reactivar cliente»'
  },
  {
    clave: 'bandeja.reactivar_hasta_dias',
    grupo: 'bandeja',
    titulo: 'Reactivar: sin venir hasta',
    descripcion: 'Pasado este plazo se lo considera perdido y no se propone.',
    tipo: 'numero',
    defecto: 365,
    unidad: DIAS_SEMANA,
    min: 30,
    max: 730,
    aplica: 'Tareas «Reactivar cliente»'
  },
  {
    clave: 'bandeja.reactivar_max',
    grupo: 'bandeja',
    titulo: 'Reactivar: máximo por mes',
    descripcion: 'Cuántos clientes dormidos propone por mes como máximo.',
    tipo: 'numero',
    defecto: 12,
    min: 0,
    max: 100,
    aplica: 'Tareas «Reactivar cliente»'
  },
  {
    clave: 'bandeja.redactar_max',
    grupo: 'bandeja',
    titulo: 'Mensajes redactados por revisión',
    descripcion: 'Cuántas tareas redacta RubiaAI en cada revisión (las demás con un clic). Más mensajes, más gasto de IA.',
    tipo: 'numero',
    defecto: 60,
    min: 0,
    max: 300,
    aplica: 'Revisión de la bandeja'
  },

  // ------------------------------------------------------------ Advertencias de RubiaAI
  {
    clave: 'advertencias.precio_bajo_lista_pct',
    grupo: 'advertencias',
    titulo: 'Precio debajo de la lista',
    descripcion: 'Avisa cuando una línea va más de este porcentaje por debajo del precio de lista.',
    tipo: 'numero',
    defecto: 10,
    unidad: '%',
    min: 1,
    max: 90,
    aplica: 'Ventas, presupuestos y OP que prepara RubiaAI'
  },
  {
    clave: 'advertencias.precio_bajo_habitual_pct',
    grupo: 'advertencias',
    titulo: 'Precio debajo de lo habitual',
    descripcion: 'Avisa cuando el precio está este porcentaje por debajo de lo cobrado en los últimos 90 días.',
    tipo: 'numero',
    defecto: 15,
    unidad: '%',
    min: 1,
    max: 90,
    aplica: 'Ventas, presupuestos y OP que prepara RubiaAI'
  },
  {
    clave: 'advertencias.precio_sobre_habitual_pct',
    grupo: 'advertencias',
    titulo: 'Precio muy por encima de lo habitual',
    descripcion: 'Avisa (posible error de unidades) cuando supera lo habitual en este porcentaje.',
    tipo: 'numero',
    defecto: 50,
    unidad: '%',
    min: 5,
    max: 1000,
    aplica: 'Ventas, presupuestos y OP que prepara RubiaAI'
  },
  {
    clave: 'advertencias.descuento_max_pct',
    grupo: 'advertencias',
    titulo: 'Descuento alto',
    descripcion: 'Avisa cuando una línea tiene un descuento mayor a este porcentaje.',
    tipo: 'numero',
    defecto: 20,
    unidad: '%',
    min: 1,
    max: 100,
    aplica: 'Ventas, presupuestos y OP que prepara RubiaAI'
  },
  {
    clave: 'advertencias.cc_cerca_limite_pct',
    grupo: 'advertencias',
    titulo: 'Cuenta corriente cerca del límite',
    descripcion: 'Avisa cuando el saldo del cliente supera este porcentaje de su límite de crédito.',
    tipo: 'numero',
    defecto: 85,
    unidad: '%',
    min: 10,
    max: 100,
    aplica: 'Ficha del cliente y búsquedas de RubiaAI'
  },
  {
    clave: 'advertencias.sin_retirar_dias',
    grupo: 'advertencias',
    titulo: 'Trabajo sin retirar',
    descripcion: 'Días en Almacén de Entrega para avisar que el cliente tiene algo para retirar.',
    tipo: 'numero',
    defecto: 7,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 120,
    aplica: 'Ficha del cliente y búsquedas de RubiaAI'
  },
  {
    clave: 'advertencias.op_almacen_alerta_dias',
    grupo: 'advertencias',
    titulo: 'Alerta diaria: OP olvidadas en almacén',
    descripcion: 'Días sin movimiento en Almacén de Entrega para listarlas en las alertas del día.',
    tipo: 'numero',
    defecto: 15,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 120,
    aplica: '«¿Qué tengo que atender hoy?» de RubiaAI'
  },

  // ------------------------------------------------------------ RubiaAI
  {
    clave: 'plotai.modelo',
    grupo: 'plotai',
    titulo: 'Modelo de los agentes',
    descripcion: 'Modelo de Claude que usan los agentes del equipo. Opus es más capaz y más caro.',
    tipo: 'opcion',
    defecto: 'claude-sonnet-5-5',
    opciones: [
      { valor: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (recomendado)' },
      { valor: 'claude-opus-5-5', label: 'Opus 5.5 (más capaz, ~5× el costo)' },
      { valor: 'claude-haiku-5-5', label: 'Haiku 5.5 (más rápido y barato)' }
    ],
    aplica: 'Todos los agentes de RubiaAI del equipo'
  },
  {
    clave: 'plotai.limite_diario_usd',
    grupo: 'plotai',
    titulo: 'Gasto máximo por persona y día',
    descripcion: 'Tope de gasto de IA por usuario por día. Gerencia tiene 4 veces este valor.',
    tipo: 'numero',
    defecto: 5,
    unidad: 'USD',
    min: 0,
    max: 500,
    paso: 0.5,
    aplica: 'Chat de RubiaAI'
  },
  {
    clave: 'plotai.limite_publico_usd',
    grupo: 'plotai',
    titulo: 'Gasto máximo diario de clientes',
    descripcion: 'Tope diario total para el asistente que atiende a clientes (chat web).',
    tipo: 'numero',
    defecto: 10,
    unidad: 'USD',
    min: 0,
    max: 500,
    paso: 0.5,
    aplica: 'Chat web para clientes'
  },

  // ------------------------------------------------------------ Tesorería y AFIP
  {
    clave: 'tesoreria.dias_urgente',
    grupo: 'tesoreria',
    titulo: 'Compromiso urgente',
    descripcion: 'Días antes del vencimiento en que un compromiso de pago se marca como urgente.',
    tipo: 'numero',
    defecto: 3,
    unidad: DIAS_SEMANA,
    min: 0,
    max: 60,
    aplica: 'Compromisos y tablero de Tesorería'
  },
  {
    clave: 'tesoreria.dias_aviso_cheques',
    grupo: 'tesoreria',
    titulo: 'Aviso de cheques por Telegram',
    descripcion: 'Con cuántos días de anticipación entran los cheques por cobrar o pagar en el aviso diario.',
    tipo: 'numero',
    defecto: 7,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 60,
    aplica: 'Aviso diario de vencimientos por Telegram'
  },
  {
    clave: 'afip.aviso_certificado_dias',
    grupo: 'tesoreria',
    titulo: 'Aviso de vencimiento del certificado AFIP',
    descripcion: 'Días antes de que venza el certificado de facturación electrónica para empezar a avisar.',
    tipo: 'numero',
    defecto: 30,
    unidad: DIAS_SEMANA,
    min: 1,
    max: 180,
    aplica: 'Estado del certificado en Configuración AFIP'
  },

  // ------------------------------------------------------------ RRHH
  {
    clave: 'rrhh.tolerancia_tarde_min',
    grupo: 'rrhh',
    titulo: 'Tolerancia de llegada tarde',
    descripcion: 'Minutos de gracia antes de contar una llegada tarde.',
    tipo: 'numero',
    defecto: 15,
    unidad: 'min',
    min: 0,
    max: 120,
    aplica: 'Estadísticas de asistencia'
  }
]

export const CLAVES_CONFIG = new Set(CATALOGO_CONFIG.map((i) => i.clave))
export const ITEM_POR_CLAVE = new Map(CATALOGO_CONFIG.map((i) => [i.clave, i]))

/** Valida y normaliza un valor según el tipo del ítem. Lanza un Error con mensaje claro si no sirve. */
export function normalizarValor(item: ItemConfig, valor: unknown): unknown {
  switch (item.tipo) {
    case 'numero': {
      const n = typeof valor === 'number' ? valor : Number(String(valor ?? '').replace(',', '.'))
      if (!Number.isFinite(n)) throw new Error(`«${item.titulo}» tiene que ser un número.`)
      if (item.min != null && n < item.min) throw new Error(`«${item.titulo}» no puede ser menor a ${item.min}.`)
      if (item.max != null && n > item.max) throw new Error(`«${item.titulo}» no puede ser mayor a ${item.max}.`)
      return n
    }
    case 'booleano':
      return valor === true || valor === 'true' || valor === 1
    case 'opcion': {
      const v = String(valor ?? '')
      if (!item.opciones?.some((o) => o.valor === v)) throw new Error(`«${item.titulo}»: opción inválida.`)
      return v
    }
    case 'lista': {
      const xs = (Array.isArray(valor) ? valor : String(valor ?? '').split('\n')).map((x) => String(x).trim()).filter(Boolean)
      if (!xs.length) throw new Error(`«${item.titulo}» necesita al menos un elemento.`)
      return [...new Set(xs)].slice(0, 50).map((x) => x.slice(0, 80))
    }
    case 'hora': {
      const v = String(valor ?? '').trim()
      if (v === '') return ''
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error(`«${item.titulo}» tiene que ser una hora (HH:MM).`)
      return v
    }
    case 'texto':
      return String(valor ?? '').trim().slice(0, 300)
    case 'texto_largo':
      return String(valor ?? '').trim().slice(0, 4000)
  }
}
