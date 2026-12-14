import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { StaffJwtPayload } from '../staffJwt'
import { getAgentSupabase, getTableColumns } from './supabase'

export type AgentContext = {
  /** null en agentes públicos (tótem / chat web). */
  user: StaffJwtPayload | null
  agentId: string
}

export type AgentTool = {
  def: BetaTool
  /** Si es true, no se ejecuta directo: se propone y el usuario confirma en la UI. */
  confirm?: boolean
  /**
   * Si está, la tool no guarda nada: run() arma los datos y el usuario los registra desde la
   * tarjeta del chat (venta, presupuesto) o los abre en el formulario real del sistema.
   */
  abre?: 'op' | 'venta' | 'presupuesto'
  /** Texto corto para la tarjeta de confirmación. */
  describe?: (input: Record<string, unknown>) => string
  run: (input: Record<string, unknown>, ctx: AgentContext) => Promise<unknown>
}

/** Tablas que un agente puede leer, con una descripción para el modelo. */
export type TableCatalog = Record<string, string>

const IDENT = /^[a-z_][a-z0-9_]*$/
/** Columnas que nunca se devuelven al modelo, en ninguna tabla. */
const HIDDEN_COLUMN = /pass|contras|token|secret|clave|hash|descriptor|^pin$|_pin$|api_key/i
const MAX_ROWS = 100
const MAX_SCAN_ROWS = 10000

const OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'in', 'is'] as const
type Op = (typeof OPS)[number]
type Filtro = { columna: string; op: Op; valor: unknown }

class ToolInputError extends Error {}

function assertTable(catalog: TableCatalog, tabla: unknown): string {
  if (typeof tabla !== 'string' || !Object.prototype.hasOwnProperty.call(catalog, tabla)) {
    throw new ToolInputError(`Tabla no permitida para este agente: ${String(tabla)}. Permitidas: ${Object.keys(catalog).join(', ')}`)
  }
  return tabla
}

function assertColumn(col: unknown): string {
  if (typeof col !== 'string' || !IDENT.test(col)) throw new ToolInputError(`Nombre de columna inválido: ${String(col)}`)
  if (HIDDEN_COLUMN.test(col)) throw new ToolInputError(`La columna ${col} es privada.`)
  return col
}

async function visibleColumns(tabla: string): Promise<string[]> {
  const cols = await getTableColumns(tabla)
  if (!cols) throw new ToolInputError(`La tabla ${tabla} no existe en Supabase (¿falta aplicar un patch?).`)
  return cols.map((c) => c.name).filter((c) => !HIDDEN_COLUMN.test(c))
}

function parseFiltros(raw: unknown): Filtro[] {
  if (raw == null) return []
  if (!Array.isArray(raw)) throw new ToolInputError('filtros debe ser una lista.')
  return raw.map((f) => {
    const o = (f || {}) as Record<string, unknown>
    const op = o.op as Op
    if (!OPS.includes(op)) throw new ToolInputError(`Operador inválido: ${String(o.op)}`)
    return { columna: assertColumn(o.columna), op, valor: o.valor }
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyFiltros(q: any, filtros: Filtro[]): any {
  for (const f of filtros) {
    switch (f.op) {
      case 'in':
        q = q.in(f.columna, Array.isArray(f.valor) ? f.valor : [f.valor])
        break
      case 'is':
        q = q.is(f.columna, f.valor === 'null' ? null : f.valor)
        break
      case 'ilike':
        q = q.ilike(f.columna, String(f.valor ?? '').includes('%') ? String(f.valor) : `%${String(f.valor ?? '')}%`)
        break
      default:
        q = q[f.op](f.columna, f.valor)
    }
  }
  return q
}

const filtrosSchema = {
  type: 'array',
  description:
    'Filtros AND. op: eq, neq, gt, gte, lt, lte, ilike (texto parcial, sin distinguir mayúsculas), in (valor = lista), is (valor = null/true/false). Fechas en formato ISO YYYY-MM-DD.',
  items: {
    type: 'object',
    properties: {
      columna: { type: 'string' },
      op: { type: 'string', enum: [...OPS] },
      valor: { description: 'Valor a comparar (texto, número, booleano, null o lista para in).' }
    },
    required: ['columna', 'op', 'valor']
  }
}

/**
 * Herramientas genéricas de lectura sobre Supabase, limitadas a las tablas del
 * catálogo del agente. No hay SQL libre: todo pasa por PostgREST con columnas validadas.
 */
export function buildSupabaseReadTools(catalog: TableCatalog): AgentTool[] {
  const tablas = Object.keys(catalog)
  const listado = tablas.map((t) => `- ${t}: ${catalog[t]}`).join('\n')

  const describir: AgentTool = {
    def: {
      name: 'describir_tabla',
      description: `Devuelve las columnas reales (nombre y tipo) de una tabla de Supabase. Usala antes de filtrar por una columna que no conocés.\nTablas disponibles:\n${listado}`,
      input_schema: {
        type: 'object',
        properties: { tabla: { type: 'string', enum: tablas } },
        required: ['tabla']
      }
    },
    async run(input) {
      const tabla = assertTable(catalog, input.tabla)
      const cols = await getTableColumns(tabla)
      if (!cols) throw new ToolInputError(`La tabla ${tabla} no existe en Supabase.`)
      return { tabla, columnas: cols.filter((c) => !HIDDEN_COLUMN.test(c.name)) }
    }
  }

  const consultar: AgentTool = {
    def: {
      name: 'consultar_tabla',
      description:
        'Lee filas de una tabla de Supabase con filtros, orden y límite (máx. 100). Pedí solo las columnas que necesitás. Para totales o conteos usá resumir_tabla.',
      input_schema: {
        type: 'object',
        properties: {
          tabla: { type: 'string', enum: tablas },
          columnas: { type: 'array', items: { type: 'string' }, description: 'Columnas a traer. Vacío = todas las visibles.' },
          filtros: filtrosSchema,
          orden: {
            type: 'object',
            properties: { columna: { type: 'string' }, descendente: { type: 'boolean' } },
            required: ['columna']
          },
          limite: { type: 'integer', minimum: 1, maximum: MAX_ROWS }
        },
        required: ['tabla']
      }
    },
    async run(input) {
      const tabla = assertTable(catalog, input.tabla)
      const visibles = await visibleColumns(tabla)
      const pedidas = Array.isArray(input.columnas) && input.columnas.length ? input.columnas.map(assertColumn) : visibles
      const desconocidas = pedidas.filter((c) => !visibles.includes(c))
      if (desconocidas.length) throw new ToolInputError(`Columnas inexistentes en ${tabla}: ${desconocidas.join(', ')}`)
      const filtros = parseFiltros(input.filtros)
      const limite = Math.min(Math.max(Number(input.limite) || 30, 1), MAX_ROWS)

      let q = getAgentSupabase().from(tabla).select(pedidas.join(','), { count: 'exact' })
      q = applyFiltros(q, filtros)
      const orden = input.orden as { columna?: unknown; descendente?: unknown } | undefined
      if (orden?.columna) q = q.order(assertColumn(orden.columna), { ascending: !orden.descendente })
      const { data, error, count } = await q.limit(limite)
      if (error) throw new ToolInputError(`Supabase: ${error.message}`)
      return { tabla, total_coincidencias: count, devueltas: data?.length || 0, filas: data }
    }
  }

  const resumir: AgentTool = {
    def: {
      name: 'resumir_tabla',
      description:
        'Cuenta filas y opcionalmente suma una columna numérica, agrupando por una columna. Ej.: órdenes por estado, gastos por categoría del mes, importes pendientes por banco.',
      input_schema: {
        type: 'object',
        properties: {
          tabla: { type: 'string', enum: tablas },
          filtros: filtrosSchema,
          agrupar_por: { type: 'string', description: 'Columna para agrupar (opcional).' },
          sumar: { type: 'string', description: 'Columna numérica a sumar (opcional).' }
        },
        required: ['tabla']
      }
    },
    async run(input) {
      const tabla = assertTable(catalog, input.tabla)
      const visibles = await visibleColumns(tabla)
      const grupo = input.agrupar_por ? assertColumn(input.agrupar_por) : null
      const suma = input.sumar ? assertColumn(input.sumar) : null
      for (const c of [grupo, suma]) {
        if (c && !visibles.includes(c)) throw new ToolInputError(`Columna inexistente en ${tabla}: ${c}`)
      }
      const filtros = parseFiltros(input.filtros)
      const cols = [grupo, suma].filter(Boolean) as string[]
      let q = getAgentSupabase().from(tabla).select(cols.length ? cols.join(',') : visibles[0], { count: 'exact' })
      q = applyFiltros(q, filtros)
      const { data, error, count } = await q.limit(MAX_SCAN_ROWS)
      if (error) throw new ToolInputError(`Supabase: ${error.message}`)
      const rows = (data || []) as unknown as Record<string, unknown>[]
      const grupos = new Map<string, { cantidad: number; suma: number }>()
      let sumaTotal = 0
      for (const r of rows) {
        const k = grupo ? String(r[grupo] ?? '(vacío)') : 'total'
        const g = grupos.get(k) || { cantidad: 0, suma: 0 }
        g.cantidad += 1
        if (suma) {
          const v = Number(r[suma]) || 0
          g.suma += v
          sumaTotal += v
        }
        grupos.set(k, g)
      }
      return {
        tabla,
        total_filas: count,
        filas_analizadas: rows.length,
        truncado: (count || 0) > rows.length,
        ...(suma ? { suma_total: Math.round(sumaTotal * 100) / 100 } : {}),
        grupos: [...grupos.entries()]
          .map(([clave, g]) => ({ clave, cantidad: g.cantidad, ...(suma ? { suma: Math.round(g.suma * 100) / 100 } : {}) }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 50)
      }
    }
  }

  return [describir, consultar, resumir]
}

/** Ejecuta una tool y la convierte en tool_result. Errores de input vuelven al modelo con is_error. */
export async function runToolSafely(
  tool: AgentTool,
  input: Record<string, unknown>,
  ctx: AgentContext
): Promise<{ content: string; isError: boolean }> {
  try {
    const out = await tool.run(input, ctx)
    const text = typeof out === 'string' ? out : JSON.stringify(out)
    // Evita resultados gigantes que inflen el contexto.
    return { content: text.length > 60000 ? `${text.slice(0, 60000)}… [recortado]` : text, isError: false }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { content: msg, isError: true }
  }
}
