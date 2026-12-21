-- Rubia Motors: deshace 005_identidad_funciones.sql. Solo si algo falla; deja las funciones y sus permisos como estaban.
-- Después de correrlo, cualquiera con la clave pública vuelve a poder ejecutar las funciones.

begin;

-- 1. Saca el control de las funciones.
do $$
declare f record;
begin
  for f in select p.oid, p.prosrc from pg_proc p join pg_language l on l.oid = p.prolang
           where p.pronamespace = 'public'::regnamespace and l.lanname = 'plpgsql' and p.prosrc like '%-- control de acceso%' loop
    execute replace(pg_get_functiondef(f.oid), f.prosrc, regexp_replace(f.prosrc, E'[^\n]*-- control de acceso\r?\n', '', 'g'));
  end loop;
end $$;

-- 2. Las que eran una sola consulta vuelven a su forma original.
CREATE OR REPLACE FUNCTION public.chat_contar_no_leidos_por_rooms(p_user_id integer, p_room_ids integer[])
 RETURNS TABLE(room_id integer, unread_count integer)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH target_rooms AS (
    SELECT unnest(COALESCE(p_room_ids, ARRAY[]::integer[])) AS room_id
  ),
  last_seen AS (
    SELECT
      tr.room_id,
      COALESCE(cls.last_seen_at, 'epoch'::timestamptz) AS last_seen_at
    FROM target_rooms tr
    LEFT JOIN public.chat_last_seen cls
      ON cls.user_id = p_user_id AND cls.room_id = tr.room_id
  )
  SELECT
    ls.room_id,
    COUNT(cm.*)::int AS unread_count
  FROM last_seen ls
  LEFT JOIN public.chat_messages cm
    ON cm.room_id = ls.room_id
   AND cm.id_usuario <> p_user_id
   AND cm."timestamp" > ls.last_seen_at
  GROUP BY ls.room_id
  ORDER BY ls.room_id;
$function$;

CREATE OR REPLACE FUNCTION public.cliente_habilitado_cuenta_corriente(p_id_cliente integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.clientes_cuenta_corriente cc
    WHERE cc.id_cliente = p_id_cliente
      AND COALESCE(
        cc.estado,
        CASE WHEN cc.alta_completa THEN 'aprobada' ELSE 'pendiente' END
      ) = 'aprobada'
      AND (
        (coalesce(trim(cc.cuit), '') = '' AND coalesce(trim(cc.razon_social), '') = '')
        OR (
          cc.alta_completa = true
          AND coalesce(trim(cc.cuit), '') <> ''
          AND coalesce(trim(cc.razon_social), '') <> ''
          AND public._cc_validar_condicion_iva(cc.condicion_iva)
          AND coalesce(trim(cc.email), '') <> ''
          AND coalesce(trim(cc.whatsapp), '') <> ''
          AND coalesce(trim(cc.domicilio), '') <> ''
          AND coalesce(trim(cc.localidad), '') <> ''
          AND coalesce(trim(cc.provincia), '') <> ''
          AND coalesce(trim(cc.codigo_postal), '') <> ''
          AND coalesce(trim(cc.url_constancia_afip), '') <> ''
          AND coalesce(trim(cc.url_comprobante_domicilio), '') <> ''
          AND (
            COALESCE(cc.tipo_cliente, 'empresa') = 'persona_fisica'
            OR coalesce(trim(cc.url_estatuto), '') <> ''
          )
          AND (
            COALESCE(cc.tipo_cliente, 'empresa') = 'empresa'
            OR coalesce(trim(cc.url_documento_dni), '') <> ''
          )
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_configuracion_afip_facturacion()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'id', c.id,
    'punto_venta', c.punto_venta,
    'ultimo_numero_factura_a', c.ultimo_numero_factura_a,
    'ultimo_numero_factura_b', c.ultimo_numero_factura_b,
    'ultimo_numero_factura_c', c.ultimo_numero_factura_c,
    'ambiente', c.ambiente
  )
  FROM public.configuracion_afip c
  WHERE c.activo = true
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.get_configuracion_afip_resumen()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(r)
  FROM public.configuracion_afip_resumen r
  WHERE r.activo = true
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.get_configuracion_condiciones_venta()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(c)
  FROM public.configuracion_condiciones_venta c
  WHERE c.id = 1;
$function$;

CREATE OR REPLACE FUNCTION public.get_configuracion_precios_ventas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(c)
  FROM public.configuracion_precios_ventas c
  WHERE c.id = 1;
$function$;

CREATE OR REPLACE FUNCTION public.listar_notificaciones_usuario(p_user_id integer, p_limit integer DEFAULT 50, p_origen text DEFAULT NULL::text)
 RETURNS SETOF user_notifications
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT n.*
  FROM public.user_notifications n
  WHERE n.user_id = p_user_id
    AND (p_origen IS NULL OR n.origen = p_origen)
  ORDER BY n."timestamp" DESC NULLS LAST
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
$function$;

CREATE OR REPLACE FUNCTION public.listar_usuarios()
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id, u.nombre, u.rol
  FROM public.usuarios u
  WHERE COALESCE(u.activo, true) = true
  ORDER BY u.nombre;
$function$;

CREATE OR REPLACE FUNCTION public.next_numero_ficha_no_op()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT 'FICHA-' || (
    COALESCE(
      (
        SELECT MAX(
          CAST((regexp_match(trim(ot.numero_op), '^FICHA-([0-9]+)$'))[1] AS bigint)
        )
        FROM public.ordenes_trabajo ot
        WHERE trim(ot.numero_op) ~ '^FICHA-[0-9]+$'
      ),
      0
    ) + 1
  )::text;
$function$;

CREATE OR REPLACE FUNCTION public.notif_existe_reciente(p_type text, p_related_id text, p_hours integer DEFAULT 24)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_notifications n
    WHERE n.type = p_type
      AND n.related_id = p_related_id
      AND n."timestamp" >= now() - make_interval(hours => GREATEST(COALESCE(p_hours, 24), 1))
    LIMIT 1
  );
$function$;

CREATE OR REPLACE FUNCTION public.obtener_articulos_mas_vendidos_portal(p_limite integer DEFAULT 24)
 RETURNS TABLE(id_articulo integer, total_vendido bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    i.id_articulo,
    SUM(i.cantidad)::bigint AS total_vendido
  FROM public.pedidos_clientes_items i
  INNER JOIN public.pedidos_clientes p ON p.id = i.id_pedido
  INNER JOIN public.articulos_empresa ae ON ae.id = i.id_articulo
  WHERE ae.activo = true
    AND COALESCE(ae.visible_portal, ae.visible_clientes, false) = true
    AND p.estado NOT IN ('cancelado', 'rechazado')
  GROUP BY i.id_articulo
  ORDER BY total_vendido DESC, i.id_articulo ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 24), 100));
$function$;

CREATE OR REPLACE FUNCTION public.obtener_sabados_medio()
 RETURNS TABLE(id_usuario integer, modo text, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.id_usuario, s.modo, s.updated_at
  FROM public.rrhh_sabado_medio s
  ORDER BY s.id_usuario;
$function$;

CREATE OR REPLACE FUNCTION public.obtener_usuarios_por_ids(p_ids integer[])
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id, u.nombre, u.rol
  FROM public.usuarios u
  WHERE u.id = ANY(COALESCE(p_ids, ARRAY[]::integer[]))
  ORDER BY u.nombre;
$function$;

CREATE OR REPLACE FUNCTION public.remitos_pendientes(p_id_venta integer, p_id_op integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'venta_items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id_venta_item', vi.id,
        'codigo_articulo', vi.codigo_articulo,
        'descripcion', vi.descripcion,
        'pedida', vi.cantidad,
        'entregada', COALESCE(e.cant, 0),
        'pendiente', GREATEST(vi.cantidad - COALESCE(e.cant, 0), 0)
      ) ORDER BY vi.id)
      FROM public.ventas_items vi
      LEFT JOIN LATERAL (
        SELECT SUM(CASE WHEN r.clase = 'Devolucion' THEN -ri.cantidad ELSE ri.cantidad END) AS cant
        FROM public.remitos_items ri
        JOIN public.remitos r ON r.id = ri.id_remito
        WHERE ri.id_venta_item = vi.id AND r.estado = 'Emitido'
      ) e ON true
      WHERE vi.id_venta = p_id_venta
    ), '[]'::jsonb),
    'op_lineas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id_op_linea', l.id,
        'descripcion', l.tipo,
        'unidad', 'm²',
        'pedida', l.metros_cuadrados,
        'entregada', COALESCE(e.cant, 0),
        'pendiente', GREATEST(l.metros_cuadrados - COALESCE(e.cant, 0), 0)
      ) ORDER BY l.sort_order, l.id)
      FROM public.orden_lineas_m2 l
      LEFT JOIN LATERAL (
        SELECT SUM(CASE WHEN r.clase = 'Devolucion' THEN -ri.cantidad ELSE ri.cantidad END) AS cant
        FROM public.remitos_items ri
        JOIN public.remitos r ON r.id = ri.id_remito
        WHERE ri.id_op_linea = l.id AND r.estado = 'Emitido'
      ) e ON true
      WHERE l.id_orden = p_id_op
    ), '[]'::jsonb)
  );
$function$;

CREATE OR REPLACE FUNCTION public.usuarios_ids_por_roles(p_roles text[])
 RETURNS TABLE(id integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id FROM public.usuarios u WHERE u.rol = ANY(p_roles);
$function$;

CREATE OR REPLACE FUNCTION public.work_pool_filter_usuarios_activos(p_ids integer[])
 RETURNS integer[]
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(array_agg(u.id ORDER BY u.id), ARRAY[]::integer[])
  FROM public.usuarios u
  WHERE u.id = ANY(COALESCE(p_ids, ARRAY[]::integer[]))
    AND COALESCE(u.activo, true) = true;
$function$;

CREATE OR REPLACE FUNCTION public.work_pool_resumen_plot()
 RETURNS TABLE(sector text, trabajos_abiertos bigint, trabajos_aprobados bigint, deuda_operarios numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH saldos AS (
    SELECT l.sector, l.id_usuario,
      SUM(CASE WHEN l.estado = 'confirmado' THEN
        CASE l.tipo WHEN 'acreditacion' THEN l.monto WHEN 'pago' THEN l.monto WHEN 'ajuste' THEN l.monto ELSE 0 END
      ELSE 0 END) AS saldo
    FROM public.work_pool_ledger l
    WHERE l.sector IS NOT NULL
    GROUP BY l.sector, l.id_usuario
    HAVING SUM(CASE WHEN l.estado = 'confirmado' THEN
      CASE l.tipo WHEN 'acreditacion' THEN l.monto WHEN 'pago' THEN l.monto WHEN 'ajuste' THEN l.monto ELSE 0 END
    ELSE 0 END) > 0
  )
  SELECT
    s.sector,
    (SELECT COUNT(*) FROM public.work_pool_jobs j
     WHERE j.sector = s.sector AND j.estado NOT IN ('aprobado', 'cancelado'))::bigint,
    (SELECT COUNT(*) FROM public.work_pool_jobs j
     WHERE j.sector = s.sector AND j.estado = 'aprobado')::bigint,
    COALESCE(SUM(s.saldo), 0)
  FROM saldos s
  GROUP BY s.sector
  UNION ALL
  SELECT
    j.sector,
    COUNT(*) FILTER (WHERE j.estado NOT IN ('aprobado', 'cancelado')),
    COUNT(*) FILTER (WHERE j.estado = 'aprobado'),
    0::numeric
  FROM public.work_pool_jobs j
  WHERE NOT EXISTS (SELECT 1 FROM saldos s WHERE s.sector = j.sector)
  GROUP BY j.sector;
$function$;

CREATE OR REPLACE FUNCTION public.work_pool_saldo_operario(p_id_usuario integer)
 RETURNS TABLE(acreditado numeric, pagado numeric, saldo_pendiente numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE(SUM(CASE WHEN l.tipo = 'acreditacion' AND l.estado = 'confirmado' THEN l.monto ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN l.tipo = 'pago' AND l.estado = 'confirmado' THEN ABS(l.monto) ELSE 0 END), 0),
    COALESCE(SUM(
      CASE WHEN l.estado = 'confirmado' THEN
        CASE l.tipo
          WHEN 'acreditacion' THEN l.monto
          WHEN 'pago' THEN l.monto
          WHEN 'ajuste' THEN l.monto
          WHEN 'reverso' THEN l.monto
          ELSE 0
        END
      ELSE 0 END
    ), 0)
  FROM public.work_pool_ledger l
  WHERE l.id_usuario = p_id_usuario;
$function$;

-- 3. Permisos de ejecución.
do $$
declare
  f record;
  -- Solo las ejecutaba el servidor.
  cerradas constant text[] := array[
    '_fusionar_try_update_id_cliente(text,integer,integer)',
    '_saldo_favor_tomar(bigint,numeric)',
    'actor_es_admin_caja(integer)',
    'actor_es_admin_cc(integer)',
    'actor_puede_asignar_rol(integer,text)',
    'actor_puede_comisiones(integer)',
    'actor_puede_cuenta_proveedor(integer)',
    'actor_puede_escribir_comercial(integer)',
    'actor_puede_gestionar_clientes(integer)',
    'actor_puede_gestionar_usuarios(integer)',
    'actor_puede_grabar_movimiento_caja(integer,text,text)',
    'actor_puede_operar_caja_slug(integer,text)',
    'aplicar_efectos_factura(integer)',
    'autenticar_cliente(character varying,text)',
    'calcular_scoring_cuenta_corriente(integer,integer,text)',
    'cc_recalcular_scoring_diario()',
    'cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer)',
    'cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer,jsonb,jsonb)',
    'clasificacion_ia_contar_pendientes()',
    'clasificacion_ia_pendientes(text,integer)',
    'clasificacion_ia_rubros_catalogo()',
    'contar_mensajes_cliente_no_leidos(integer)',
    'contar_notificaciones_cliente_no_leidas(integer)',
    'crear_asiento_cobro_en_venta(integer)',
    'crear_asiento_desde_factura(integer)',
    'crear_pedido_cliente(integer,date,text,jsonb)',
    'crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text)',
    'crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text,text)',
    'crear_presupuesto_cliente(integer,jsonb,date,text,character varying)',
    'crear_venta_desde_pedido_cliente(integer,integer,character varying)',
    'crear_venta_directa(character varying,numeric,integer,character varying,character varying,character varying,character varying,character varying,text,character varying,character varying,date,text,integer)',
    'eliminar_item_venta(integer)',
    'enviar_presupuesto_cliente(integer)',
    'kpi_fallas_entrega(date,date)',
    'kpi_ventas_por_rubro(date,date)',
    'listar_mensajes_pedido_no_leidos_cliente(integer)',
    'listar_notificaciones_cliente(integer)',
    'marcar_mensajes_pedido_leidos_cliente(integer,integer)',
    'marcar_notificaciones_cliente_leidas(integer)',
    'obtener_presupuestos_cliente(integer)',
    'pedidos_crear_venta_portal(integer)',
    'proveedor_actor_nombre(integer)',
    'proveedor_registrar_en_cuenta_core(integer,text,numeric,date,text,text,text,jsonb,date)',
    'quitar_cliente_cuenta_corriente(integer)'
  ];
  -- Sin permiso general, pero sí para anon y authenticated.
  sin_general constant text[] := array[
    'actualizar_condiciones_credito_cc(integer,integer,numeric,numeric,integer,numeric,integer,text)',
    'actualizar_pedido_cliente(integer,integer,date,text,boolean,boolean,text,text,text,text,text,text)',
    'actualizar_scoring_cc(integer,integer,integer,numeric,text,boolean)',
    'agregar_cliente_cuenta_corriente(integer)',
    'cancelar_pedido_cliente(integer,integer)',
    'cc_estado_efectivo(integer)',
    'cc_registrar_intereses_devengados(integer,integer)',
    'erp_crear_asiento_factura(integer,integer)',
    'listar_briefs_por_cliente(integer)',
    'listar_envios_archivos_qr(integer,text)',
    'listar_marcaciones_tablet_rango(date,date)',
    'marcar_envio_archivos_qr(bigint,integer,text)',
    'obtener_hora_entrada_fijo_vigente(integer,date)',
    'obtener_op_por_id_cliente(integer,integer)',
    'obtener_op_por_numero_cliente(character varying,integer)',
    'propagar_ficha_cliente(integer,text,text,text,text)',
    'proveedor_adjuntar_comprobante(integer,integer,text,jsonb)',
    'proveedor_registrar_en_cuenta(integer,integer,text,numeric,date,text,text,jsonb,date)',
    'proveedor_reset_cuenta(integer,integer)',
    'recalcular_scoring_cc_todos(integer)',
    'registrar_alta_cuenta_corriente(text,text,text,text,text,text,text,text,text,text,text,text,text,integer,integer,text,text,text,text,text)',
    'registrar_encuesta_satisfaccion_public(smallint,text,text,smallint,text,double precision,double precision,text)',
    'registrar_envio_archivos_qr(jsonb,text)',
    'registrar_satisfaccion_entrega_public(text,smallint,text,text,bigint)',
    'resolver_solicitud_cuenta_corriente(integer,text,integer,text)',
    'saldo_favor_a_cuenta_corriente(integer,bigint,numeric)',
    'saldo_favor_aplicar(integer,bigint,integer,numeric)',
    'saldo_favor_devolver(integer,bigint,numeric,text,date,text)',
    'ventas_crear_con_items(integer,jsonb,jsonb)'
  ];
begin
  for f in select p.oid::regprocedure::text as firma from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prosecdef
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    if f.firma = any (cerradas) then
      execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    else
      execute format('grant execute on function %s to anon, authenticated', f.firma);
      if not f.firma = any (sin_general) then
        execute format('grant execute on function %s to public', f.firma);
      end if;
    end if;
  end loop;
end $$;

-- 4. Controles.
drop function privado.exigir_rol(text, text), privado.exigir_yo(text, integer), privado.exigir_propio(text, integer, text),
  privado.mi_nombre(text, text), privado.exigir_jerarquia(text, integer), privado.exigir_externo(text, integer), privado.exigir_acta(text, integer), privado.hay_que_controlar(text);

notify pgrst, 'reload schema';

commit;
