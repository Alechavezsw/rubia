-- Deshace 008_correcciones_ventas.sql.
-- Si ya hay clientes cargados sin usuario, la primera parte falla: es a propósito, para no inventarles datos.

begin;

alter table public.clientes alter column usuario set not null;
alter table public.clientes alter column password_hash set not null;

drop function if exists public.ventas_crear_oportunidad(integer,character varying,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,text,integer,integer,character varying);
CREATE OR REPLACE FUNCTION public.ventas_crear_oportunidad(p_actor_id integer, p_cliente_nombre character varying, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT 50, p_etapa character varying DEFAULT 'Prospecto'::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM privado.exigir_rol('ventas_crear_oportunidad', 'mostrador,caja,presupuestos,diseno'); -- control de acceso
  p_actor_id := privado.exigir_yo('ventas_crear_oportunidad', p_actor_id); -- control de acceso
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para crear oportunidades';
  END IF;

  RETURN public.crear_oportunidad_venta(
    p_cliente_nombre => p_cliente_nombre,
    p_id_vendedor => p_id_vendedor,
    p_nombre_vendedor => p_nombre_vendedor,
    p_cliente_telefono => p_cliente_telefono,
    p_cliente_email => p_cliente_email,
    p_cliente_dni_cuit => p_cliente_dni_cuit,
    p_cliente_empresa => p_cliente_empresa,
    p_cliente_direccion => p_cliente_direccion,
    p_descripcion => p_descripcion,
    p_valor_estimado => p_valor_estimado,
    p_probabilidad_cierre => p_probabilidad_cierre,
    p_etapa => p_etapa,
    p_fecha_cierre_estimada => p_fecha_cierre_estimada,
    p_observaciones => p_observaciones
  );
END;
$function$;
revoke all on function public.ventas_crear_oportunidad(integer,character varying,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,text) from public, anon;
grant execute on function public.ventas_crear_oportunidad(integer,character varying,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,text) to authenticated, service_role;

drop function if exists public.ventas_actualizar_oportunidad(integer,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,integer,character varying,text,boolean,integer);
CREATE OR REPLACE FUNCTION public.ventas_actualizar_oportunidad(p_actor_id integer, p_id integer, p_cliente_nombre character varying DEFAULT NULL::character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT NULL::integer, p_etapa character varying DEFAULT NULL::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_id_op integer DEFAULT NULL::integer, p_numero_op character varying DEFAULT NULL::character varying, p_observaciones text DEFAULT NULL::text, p_activo boolean DEFAULT NULL::boolean)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM privado.exigir_rol('ventas_actualizar_oportunidad', 'mostrador,caja,presupuestos,diseno'); -- control de acceso
  p_actor_id := privado.exigir_yo('ventas_actualizar_oportunidad', p_actor_id); -- control de acceso
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para modificar oportunidades';
  END IF;

  RETURN public.actualizar_oportunidad_venta(
    p_id => p_id,
    p_cliente_nombre => p_cliente_nombre,
    p_cliente_telefono => p_cliente_telefono,
    p_cliente_email => p_cliente_email,
    p_cliente_dni_cuit => p_cliente_dni_cuit,
    p_cliente_empresa => p_cliente_empresa,
    p_cliente_direccion => p_cliente_direccion,
    p_descripcion => p_descripcion,
    p_valor_estimado => p_valor_estimado,
    p_probabilidad_cierre => p_probabilidad_cierre,
    p_etapa => p_etapa,
    p_fecha_cierre_estimada => p_fecha_cierre_estimada,
    p_id_op => p_id_op,
    p_numero_op => p_numero_op,
    p_observaciones => p_observaciones,
    p_activo => p_activo
  );
END;
$function$;
revoke all on function public.ventas_actualizar_oportunidad(integer,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,integer,character varying,text,boolean) from public, anon;
grant execute on function public.ventas_actualizar_oportunidad(integer,integer,character varying,character varying,character varying,character varying,character varying,text,text,numeric,integer,character varying,date,integer,character varying,text,boolean) to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
