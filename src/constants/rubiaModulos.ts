/**
 * Pantallas heredadas de la imprenta que una concesionaria no usa. El código sigue ahí
 * (varias comparten piezas con Ventas y Caja), pero no aparecen en ningún menú.
 * Para recuperar una, sacá su id de la lista.
 */
const OCULTOS = new Set([
  // Panel de módulos
  'plot-design', 'phi-landing', 'bolsa-plot', 'diseno', 'plot-ai-studio', 'galeria', 'briefs',
  'taller-grafico', 'taller-imprenta-panol', 'metalurgica', 'impresoras',
  // Menú del header
  'plot-design-admin', 'bolsa-plot-admin', 'bolsa-plot-inst', 'bolsa-plot-metal', 'plotbolsa',
  'dashboard-diseno', 'dashboard-taller', 'dashboard-imprenta', 'dashboard-metalurgica', 'dashboard-campo-inst',
  'panol-taller-imprenta', 'panol-taller-imprenta-admin', 'panol-taller-imprenta-gerencia', 'app-campo',
  'impresoras-totem', 'inventario-tg', 'inventario-taller', 'via-publica', 'actividades-operarios',
  'inventario-metal', 'inventario-ti', 'kanban-tg', 'galeria-trabajos', 'briefs-pendientes', 'kanban-taller', 'impresion-totem',
  // Sacados de toda la app (22/12/2026): QR, Brief, AFIP, Panel de módulos, Menú diario y DT
  'codigo-barras-afip', 'lector-barras-afip', 'menu-diario', 'dashboard-dt', 'panel-admin'
])

export const moduloVisible = (item: { id: string }): boolean => !OCULTOS.has(item.id)
