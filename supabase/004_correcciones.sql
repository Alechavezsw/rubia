-- Rubia Motors: correcciones de errores heredados. Se aplica después de 003. Se puede volver a ejecutar sin problema.

begin;

-- Pedidos de compra: faltaba el vínculo con proveedores y la lista no cargaba.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_compras_id_proveedor_fkey') then
    alter table public.pedidos_compras add constraint pedidos_compras_id_proveedor_fkey
      foreign key (id_proveedor) references public.proveedores (id) on delete set null;
  end if;
end $$;
create index if not exists idx_pedidos_compras_id_proveedor on public.pedidos_compras (id_proveedor);

-- Comisiones: el resumen por mes agrupaba mal y la consulta fallaba siempre.
CREATE OR REPLACE FUNCTION public.comisiones_listar(p_actor_id integer, p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_out jsonb;
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para ver comisiones';
  END IF;

  SELECT jsonb_build_object(
    'por_vendedor', COALESCE((
      SELECT jsonb_agg(x ORDER BY x->>'nombre_vendedor')
      FROM (
        SELECT jsonb_build_object(
          'id_vendedor', cv.id_vendedor,
          'nombre_vendedor', COALESCE(cv.nombre_vendedor, 'Sin vendedor'),
          'ventas', count(*),
          'monto_venta', round(sum(cv.monto_venta), 2),
          'monto_cobrado', round(sum(cv.monto_cobrado), 2),
          'base_monto', round(sum(cv.base_monto), 2),
          'devengado', round(sum(cv.monto_devengado), 2),
          'liquidado', round(sum(cv.monto_liquidado), 2),
          'pendiente', round(sum(cv.monto_devengado - cv.monto_liquidado), 2)
        ) AS x
        FROM public.comisiones_ventas cv
        WHERE cv.fecha_venta BETWEEN p_desde AND p_hasta
        GROUP BY cv.id_vendedor, cv.nombre_vendedor
      ) s
    ), '[]'::jsonb),
    'por_mes', COALESCE((
      SELECT jsonb_agg(bloque ORDER BY bloque->>'mes' DESC)
      FROM (
        SELECT jsonb_build_object(
          'mes', to_char(cv.mes_inicio, 'YYYY-MM'),
          'ventas', count(*),
          'monto_venta', round(sum(cv.monto_venta), 2),
          'monto_cobrado', round(sum(cv.monto_cobrado), 2),
          'base_monto', round(sum(cv.base_monto), 2),
          'devengado', round(sum(cv.monto_devengado), 2),
          'liquidado', round(sum(cv.monto_liquidado), 2),
          'pendiente', round(sum(cv.monto_devengado - cv.monto_liquidado), 2),
          'vendedores', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id_vendedor', s.id_vendedor,
              'nombre_vendedor', COALESCE(s.nombre_vendedor, 'Sin vendedor'),
              'ventas', s.ventas,
              'monto_venta', s.monto_venta,
              'monto_cobrado', s.monto_cobrado,
              'base_monto', s.base_monto,
              'devengado', s.devengado,
              'liquidado', s.liquidado,
              'pendiente', s.pendiente
            ) ORDER BY s.nombre_vendedor)
            FROM (
              SELECT x.id_vendedor, x.nombre_vendedor,
                count(*) AS ventas,
                round(sum(x.monto_venta), 2) AS monto_venta,
                round(sum(x.monto_cobrado), 2) AS monto_cobrado,
                round(sum(x.base_monto), 2) AS base_monto,
                round(sum(x.monto_devengado), 2) AS devengado,
                round(sum(x.monto_liquidado), 2) AS liquidado,
                round(sum(x.monto_devengado - x.monto_liquidado), 2) AS pendiente
              FROM public.comisiones_ventas x
              WHERE x.fecha_venta >= cv.mes_inicio
                AND x.fecha_venta < (cv.mes_inicio + interval '1 month')::date
                AND x.fecha_venta BETWEEN p_desde AND p_hasta
              GROUP BY x.id_vendedor, x.nombre_vendedor
            ) s
          ), '[]'::jsonb)
        ) AS bloque
        FROM (
          SELECT *, date_trunc('month', fecha_venta)::date AS mes_inicio
          FROM public.comisiones_ventas
          WHERE fecha_venta BETWEEN p_desde AND p_hasta
        ) cv
        GROUP BY cv.mes_inicio
      ) meses
    ), '[]'::jsonb),
    'ventas', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(c2) || jsonb_build_object(
          'nombre_cliente', NULLIF(TRIM(CONCAT_WS(' ', cl.nombre, cl.apellido)), ''),
          'estado_pago', v.estado_pago,
          'metodo_pago', v.metodo_pago,
          'monto_pagado', COALESCE(v.monto_pagado, 0)
        )
        ORDER BY c2.fecha_venta DESC, c2.id DESC
      )
      FROM (
        SELECT * FROM public.comisiones_ventas
        WHERE fecha_venta BETWEEN p_desde AND p_hasta
        ORDER BY fecha_venta DESC, id DESC
        LIMIT 4000
      ) c2
      LEFT JOIN public.ventas v ON v.id = c2.id_venta
      LEFT JOIN public.clientes cl ON cl.id = v.id_cliente
    ), '[]'::jsonb),
    'pendiente_total', COALESCE((
      SELECT round(sum(monto_devengado - monto_liquidado), 2)
      FROM public.comisiones_ventas
      WHERE estado <> 'anulada'
    ), 0)
  ) INTO v_out;

  RETURN v_out;
END;
$function$;

-- Estadísticas por usuario: devolvía un tipo de dato distinto del declarado. Sin órdenes, ahora da 0 en vez de vacío.
CREATE OR REPLACE FUNCTION public.obtener_estadisticas_usuario(p_id_usuario integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id_usuario integer, nombre_usuario character varying, total_ordenes integer, ordenes_completadas integer, ordenes_en_proceso integer, ordenes_pendientes integer, movimientos_realizados bigint, ultima_actividad timestamp with time zone, promedio_dias_completar numeric, sector_principal character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  WITH ordenes_usuario AS (
    SELECT 
      o.id,
      o.estado,
      o.fecha_creacion,
      o.fecha_entrega,
      o.sector,
      CASE 
        WHEN o.estado = 'Finalizado en Taller' OR o.estado = 'Almacén de Entrega' THEN 1
        ELSE 0
      END as completada,
      CASE 
        WHEN o.estado NOT IN ('Claude', 'Diseño Gráfico', 'Finalizado en Taller', 'Almacén de Entrega') THEN 1
        ELSE 0
      END as en_proceso,
      CASE 
        WHEN o.estado IN ('Claude', 'Diseño Gráfico') THEN 1
        ELSE 0
      END as pendiente
    FROM public.ordenes_trabajo o
    WHERE (
      (p_fecha_desde IS NULL OR o.fecha_creacion::date >= p_fecha_desde) AND
      (p_fecha_hasta IS NULL OR o.fecha_creacion::date <= p_fecha_hasta)
    )
    AND (
      o.usuario_trabajando_nombre = (SELECT nombre FROM public.usuarios WHERE id = p_id_usuario LIMIT 1)
      OR o.operario_asignado = (SELECT nombre FROM public.usuarios WHERE id = p_id_usuario LIMIT 1)
      OR o.nombre_creador = (SELECT nombre FROM public.usuarios WHERE id = p_id_usuario LIMIT 1)
    )
  ),
  movimientos_usuario AS (
    SELECT COUNT(*) as total
    FROM public.historial_movimientos hm
    WHERE hm.id_usuario = p_id_usuario
      AND (p_fecha_desde IS NULL OR hm.timestamp::date >= p_fecha_desde)
      AND (p_fecha_hasta IS NULL OR hm.timestamp::date <= p_fecha_hasta)
  ),
  ultima_actividad_usuario AS (
    SELECT MAX(hm.timestamp) as ultima_fecha
    FROM public.historial_movimientos hm
    WHERE hm.id_usuario = p_id_usuario
  ),
  sector_principal_usuario AS (
    SELECT sector, COUNT(*) as cantidad
    FROM ordenes_usuario
    WHERE sector IS NOT NULL
    GROUP BY sector
    ORDER BY cantidad DESC
    LIMIT 1
  )
  SELECT
    p_id_usuario AS id_usuario,
    (SELECT nombre FROM public.usuarios WHERE id = p_id_usuario LIMIT 1)::varchar AS nombre_usuario,
    COUNT(*)::integer AS total_ordenes,
    COALESCE(SUM(completada), 0)::integer AS ordenes_completadas,
    COALESCE(SUM(en_proceso), 0)::integer AS ordenes_en_proceso,
    COALESCE(SUM(pendiente), 0)::integer AS ordenes_pendientes,
    (SELECT total FROM movimientos_usuario) AS movimientos_realizados,
    (SELECT ultima_fecha FROM ultima_actividad_usuario) AS ultima_actividad,
    CASE 
      WHEN SUM(completada) > 0 THEN
        AVG(
          CASE 
            WHEN fecha_entrega IS NOT NULL AND fecha_creacion IS NOT NULL THEN
              EXTRACT(EPOCH FROM (fecha_entrega - fecha_creacion)) / 86400
            ELSE NULL
          END
        )
      ELSE NULL
    END AS promedio_dias_completar,
    (SELECT sp.sector FROM sector_principal_usuario sp)::varchar AS sector_principal
  FROM ordenes_usuario;
END;
$function$;

-- Ventas: la lista de oportunidades ordenaba fuera del agrupado y fallaba siempre.
CREATE OR REPLACE FUNCTION public.obtener_oportunidades_venta(p_id_vendedor integer DEFAULT NULL::integer, p_etapa character varying DEFAULT NULL::character varying, p_activo boolean DEFAULT true)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result json;
BEGIN
  SELECT json_agg(
    json_build_object(
      'id', o.id,
      'numero_oportunidad', o.numero_oportunidad,
      'cliente_nombre', o.cliente_nombre,
      'cliente_telefono', o.cliente_telefono,
      'cliente_email', o.cliente_email,
      'cliente_dni_cuit', o.cliente_dni_cuit,
      'cliente_empresa', o.cliente_empresa,
      'cliente_direccion', o.cliente_direccion,
      'descripcion', o.descripcion,
      'valor_estimado', o.valor_estimado,
      'probabilidad_cierre', o.probabilidad_cierre,
      'etapa', o.etapa,
      'fecha_cierre_estimada', o.fecha_cierre_estimada,
      'id_vendedor', o.id_vendedor,
      'nombre_vendedor', o.nombre_vendedor,
      'id_op', o.id_op,
      'numero_op', o.numero_op,
      'observaciones', o.observaciones,
      'activo', o.activo,
      'created_at', o.created_at,
      'updated_at', o.updated_at,
      'seguimientos', (
        SELECT json_agg(
          json_build_object(
            'id', s.id,
            'tipo_seguimiento', s.tipo_seguimiento,
            'descripcion', s.descripcion,
            'fecha_seguimiento', s.fecha_seguimiento,
            'proxima_accion', s.proxima_accion,
            'fecha_proxima_accion', s.fecha_proxima_accion,
            'nombre_usuario', s.nombre_usuario,
            'created_at', s.created_at
          ) ORDER BY s.fecha_seguimiento DESC
        )
        FROM public.seguimientos_venta s
        WHERE s.id_oportunidad = o.id
      )
    ) ORDER BY o.created_at DESC
  ) INTO v_result
  FROM public.oportunidades_venta o
  WHERE (p_id_vendedor IS NULL OR o.id_vendedor = p_id_vendedor)
    AND (p_etapa IS NULL OR o.etapa = p_etapa)
    AND (p_activo IS NULL OR o.activo = p_activo);

  RETURN COALESCE(v_result, '[]'::json);
END;
$function$;

notify pgrst, 'reload schema';

commit;
