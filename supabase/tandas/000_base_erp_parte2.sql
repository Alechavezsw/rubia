-- 000_base_erp.sql, parte 2 de 2. Aplicar en orden.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
set check_function_bodies = off;
set search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.plotlab_sync_venta_caja_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_monto numeric;
  v_slug text;
  v_ref text;
  v_mov uuid;
  v_ef numeric := 0;
  v_tj numeric := 0;
  v_tr numeric := 0;
  v_cc numeric := 0;
  v_ot numeric := 0;
  v_met text;
BEGIN
  v_ref := 'PL-VENTA-' || NEW.id::text;
  v_met := COALESCE(NULLIF(trim(NEW.metodo_pago), ''), 'Otro');

  IF NEW.estado_pago = 'Cancelado'
     OR (NEW.estado_pago = 'Pendiente' AND v_met <> 'Cuenta Corriente') THEN
    UPDATE public.control_caja_movimientos
    SET anulado = true, updated_at = now()
    WHERE origen_importacion = 'plotlab_venta'
      AND anulado = false
      AND observacion LIKE '%' || v_ref || '%';
    RETURN NEW;
  END IF;

  IF NEW.estado_pago NOT IN ('Pagado', 'Parcial', 'Pendiente') THEN
    RETURN NEW;
  END IF;

  v_monto := public.plotlab_monto_cobrado_venta(NEW.id);
  IF NEW.estado_pago = 'Parcial' AND v_monto <= 0 THEN
    RETURN NEW;
  END IF;
  IF NEW.estado_pago = 'Pendiente' AND v_met = 'Cuenta Corriente' THEN
    v_monto := COALESCE(NEW.valor_total, 0);
  ELSIF v_monto <= 0 THEN
    v_monto := COALESCE(NEW.valor_total, 0);
  END IF;
  IF v_monto <= 0 THEN RETURN NEW; END IF;

  v_slug := public.plotlab_caja_slug_venta(NEW);
  IF v_slug IS NULL THEN RETURN NEW; END IF;

  IF v_met = 'Efectivo' THEN v_ef := v_monto;
  ELSIF v_met IN ('Tarjeta') OR v_met ILIKE '%mercado%pago%' THEN v_tj := v_monto;
  ELSIF v_met IN ('Transferencia', 'Depósito') THEN v_tr := v_monto;
  ELSIF v_met = 'Cuenta Corriente' THEN v_cc := v_monto;
  ELSIF v_met = 'Cheque' THEN v_ot := v_monto;
  ELSE v_ot := v_monto;
  END IF;

  SELECT id INTO v_mov
  FROM public.control_caja_movimientos
  WHERE origen_importacion = 'plotlab_venta'
    AND observacion LIKE '%' || v_ref || '%'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_mov IS NULL THEN
    INSERT INTO public.control_caja_movimientos (
      fecha, hora, concepto, tipo_movimiento, categoria, tercero_nombre,
      origen_slug, destino_slug, efectivo, otros, monto_total,
      tarjeta, transferencia_bancaria, cuenta_corriente, cheque_tercero,
      nro_comprobante, observacion, id_usuario, usuario_nombre,
      origen_importacion, anulado, medios
    ) VALUES (
      COALESCE(NEW.fecha_venta, CURRENT_DATE),
      LOCALTIME,
      left('Venta ' || NEW.cliente_nombre, 120),
      'ingreso', 'Venta', NEW.cliente_nombre,
      'admin', v_slug,
      v_ef, v_tj + v_tr + v_cc + v_ot, v_monto,
      v_tj, v_tr, v_cc, CASE WHEN v_met = 'Cheque' THEN v_ot ELSE 0 END,
      NEW.numero_venta,
      'Venta (' || v_ref || ') — ' || v_met,
      NEW.id_vendedor, NEW.nombre_vendedor,
      'plotlab_venta', false,
      jsonb_build_object(
        'total', v_monto, 'efectivo', v_ef, 'tarjetas', v_tj,
        'trans_b', v_tr, 'cta_cte', v_cc, 'otros', CASE WHEN v_met NOT IN ('Efectivo','Tarjeta','Transferencia','Depósito','Cuenta Corriente','Cheque') THEN v_ot ELSE 0 END
      )
    );
  ELSE
    UPDATE public.control_caja_movimientos SET
      fecha = COALESCE(NEW.fecha_venta, fecha),
      destino_slug = v_slug,
      efectivo = v_ef,
      tarjeta = v_tj,
      transferencia_bancaria = v_tr,
      cuenta_corriente = v_cc,
      cheque_tercero = CASE WHEN v_met = 'Cheque' THEN v_ot ELSE 0 END,
      otros = v_tj + v_tr + v_cc + v_ot,
      monto_total = v_monto,
      observacion = 'Venta (' || v_ref || ') — ' || v_met,
      anulado = false,
      medios = jsonb_build_object(
        'total', v_monto, 'efectivo', v_ef, 'tarjetas', v_tj,
        'trans_b', v_tr, 'cta_cte', v_cc
      ),
      updated_at = now()
    WHERE id = v_mov;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.portal_aviso_mensaje_staff()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_numero text;
BEGIN
  IF COALESCE(NEW.es_del_cliente, false) OR NEW.id_cliente IS NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notificaciones_clientes n
    WHERE n.id_cliente = NEW.id_cliente
      AND n.id_pedido = NEW.id_pedido_cliente
      AND n.tipo = 'mensaje_pedido'
      AND COALESCE(n.leida, false) = false
  ) THEN
    RETURN NULL;
  END IF;

  SELECT pc.numero_pedido INTO v_numero FROM public.pedidos_clientes pc WHERE pc.id = NEW.id_pedido_cliente;

  PERFORM public.crear_notificacion_cliente(
    NEW.id_cliente,
    'mensaje_pedido',
    'Te respondimos',
    'Tenés un mensaje nuevo en el pedido ' || COALESCE(v_numero, '#' || NEW.id_pedido_cliente::text),
    NEW.id_pedido_cliente
  );
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.portal_aviso_pedido_estado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_texto text;
BEGIN
  IF NEW.estado IS NOT DISTINCT FROM OLD.estado OR NEW.id_cliente IS NULL THEN
    RETURN NULL;
  END IF;

  v_texto := CASE NEW.estado
    WHEN 'en_revision' THEN 'Estamos revisando tu pedido '
    WHEN 'aprobado'    THEN 'Aprobamos tu pedido '
    WHEN 'rechazado'   THEN 'No pudimos tomar tu pedido '
    ELSE NULL
  END;
  IF v_texto IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM public.crear_notificacion_cliente(
    NEW.id_cliente,
    'pedido_estado',
    'Novedades de tu pedido',
    v_texto || COALESCE(NEW.numero_pedido, '#' || NEW.id::text) ||
      CASE WHEN NEW.estado = 'rechazado' THEN '. Escribinos en el pedido si querés más detalles.' ELSE '.' END,
    NEW.id
  );
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.portal_aviso_presupuesto_estado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_texto text;
BEGIN
  IF NEW.estado IS NOT DISTINCT FROM OLD.estado OR NEW.id_cliente IS NULL THEN
    RETURN NULL;
  END IF;

  v_texto := CASE NEW.estado
    WHEN 'aceptado'   THEN 'Aceptamos tu presupuesto '
    WHEN 'rechazado'  THEN 'No pudimos tomar tu presupuesto '
    WHEN 'convertido' THEN 'Tu presupuesto ya es un pedido: '
    ELSE NULL
  END;
  IF v_texto IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM public.crear_notificacion_cliente(
    NEW.id_cliente,
    'presupuesto_estado',
    'Novedades de tu presupuesto',
    v_texto || COALESCE(NEW.numero_presupuesto, '#' || NEW.id::text) || '.',
    NEW.id_pedido_asociado
  );
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.procesar_pago_mp_checkout(p_checkout_id uuid, p_mp_payment_id character varying DEFAULT NULL::character varying, p_mp_preference_id character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_chk public.mp_checkouts%ROWTYPE;
  v_mp_pay text;
  v_mp_pref text;
  v_venta_id integer;
  v_pedido_id integer;
  v_venta_new_id integer;
  v_numero_venta varchar(50);
  v_pedido_row record;
  v_venta_result json;
  v_obs text;
BEGIN
  SELECT * INTO v_chk FROM public.mp_checkouts WHERE id = p_checkout_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado');
  END IF;

  IF v_chk.estado = 'procesado' AND v_chk.resultado_id IS NOT NULL THEN
    RETURN json_build_object(
      'ok', true,
      'already_processed', true,
      'tipo', v_chk.tipo,
      'resultado_id', v_chk.resultado_id,
      'resultado_extra', v_chk.resultado_extra,
      'mp_payment_id', v_chk.mp_payment_id
    );
  END IF;

  IF v_chk.expires_at < now() AND v_chk.estado = 'pendiente' THEN
    UPDATE public.mp_checkouts SET estado = 'expirado' WHERE id = p_checkout_id;
    RETURN json_build_object('ok', false, 'error', 'Checkout vencido');
  END IF;

  v_mp_pay := coalesce(NULLIF(trim(p_mp_payment_id), ''), NULLIF(trim(v_chk.mp_payment_id), ''));
  v_mp_pref := coalesce(NULLIF(trim(p_mp_preference_id), ''), NULLIF(trim(v_chk.mp_preference_id), ''));

  IF v_mp_pay IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Falta id de pago MP');
  END IF;

  IF v_chk.tipo = 'venta' THEN
    v_venta_id := (v_chk.payload ->> 'venta_id')::integer;
    IF v_venta_id IS NULL THEN
      RETURN json_build_object('ok', false, 'error', 'Payload de venta inválido');
    END IF;

    UPDATE public.ventas v
    SET
      estado_pago = 'Pagado',
      metodo_pago = 'Mercado Pago',
      monto_pagado = coalesce(v.valor_total, v_chk.amount),
      mp_payment_id = v_mp_pay,
      mp_preference_id = coalesce(v_mp_pref, v.mp_preference_id),
      observaciones = left(
        coalesce(v.observaciones, '') || E'\nMP Pago: ' || v_mp_pay,
        2000
      ),
      updated_at = now()
    WHERE v.id = v_venta_id
      AND v.estado_pago IN ('Pendiente', 'Parcial');

    IF NOT FOUND THEN
      RETURN json_build_object('ok', false, 'error', 'Venta no encontrada o ya cobrada');
    END IF;

    UPDATE public.control_caja_movimientos m
    SET
      nro_comprobante = v_mp_pay,
      observacion = left(
        coalesce(m.observacion, '') || ' — MP Pago: ' || v_mp_pay,
        500
      ),
      updated_at = now()
    WHERE m.origen_importacion = 'plotlab_venta'
      AND m.anulado = false
      AND m.observacion LIKE '%PL-VENTA-' || v_venta_id::text || '%';

    UPDATE public.mp_checkouts
    SET
      estado = 'procesado',
      mp_payment_id = v_mp_pay,
      mp_preference_id = coalesce(v_mp_pref, mp_preference_id),
      resultado_id = v_venta_id,
      resultado_extra = jsonb_build_object('venta_id', v_venta_id)
    WHERE id = p_checkout_id;

    RETURN json_build_object(
      'ok', true,
      'tipo', 'venta',
      'venta_id', v_venta_id,
      'mp_payment_id', v_mp_pay,
      'mp_preference_id', v_mp_pref
    );
  END IF;

  -- pedido_portal
  SELECT p.id, p.numero_pedido
  INTO v_pedido_row
  FROM public.crear_pedido_cliente(
    (v_chk.payload ->> 'id_cliente')::integer,
    NULLIF(v_chk.payload ->> 'fecha_limite_deseada', '')::date,
    NULLIF(v_chk.payload ->> 'observaciones_cliente', ''),
    coalesce(v_chk.payload -> 'items', '[]'::jsonb),
    coalesce((v_chk.payload ->> 'es_urgente')::boolean, false),
    coalesce((v_chk.payload ->> 'requiere_delivery')::boolean, false),
    NULLIF(v_chk.payload ->> 'direccion_delivery', ''),
    NULL,
    NULL,
    false,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    false,
    NULL,
    NULL,
    NULL,
    NULL,
    'compra'
  ) p
  LIMIT 1;

  v_pedido_id := v_pedido_row.id;

  v_venta_result := public.crear_venta_desde_pedido_cliente(v_pedido_id);
  IF coalesce((v_venta_result ->> 'success')::boolean, false) IS NOT TRUE THEN
    RETURN json_build_object(
      'ok', false,
      'error', coalesce(v_venta_result ->> 'error', 'No se pudo crear la venta del pedido')
    );
  END IF;

  v_venta_new_id := ((v_venta_result -> 'data') ->> 'id')::integer;
  v_numero_venta := (v_venta_result -> 'data') ->> 'numero_venta';

  UPDATE public.ventas v
  SET
    estado_pago = 'Pagado',
    metodo_pago = 'Mercado Pago',
    monto_pagado = coalesce(v.valor_total, v_chk.amount),
    mp_payment_id = v_mp_pay,
    mp_preference_id = coalesce(v_mp_pref, v.mp_preference_id),
    observaciones = left(
      coalesce(v.observaciones, '') || E'\nMP Pago: ' || v_mp_pay,
      2000
    ),
    updated_at = now()
  WHERE v.id = v_venta_new_id;

  UPDATE public.control_caja_movimientos m
  SET
    nro_comprobante = v_mp_pay,
    observacion = left(
      coalesce(m.observacion, '') || ' — MP Pago: ' || v_mp_pay,
      500
    ),
    updated_at = now()
  WHERE m.origen_importacion = 'plotlab_venta'
    AND m.anulado = false
    AND m.observacion LIKE '%PL-VENTA-' || v_venta_new_id::text || '%';

  UPDATE public.mp_checkouts
  SET
    estado = 'procesado',
    mp_payment_id = v_mp_pay,
    mp_preference_id = coalesce(v_mp_pref, mp_preference_id),
    resultado_id = v_pedido_id,
    resultado_extra = jsonb_build_object(
      'pedido_id', v_pedido_id,
      'venta_id', v_venta_new_id,
      'numero_venta', v_numero_venta,
      'id_cliente', (v_chk.payload ->> 'id_cliente')::integer
    )
  WHERE id = p_checkout_id;

  RETURN json_build_object(
    'ok', true,
    'tipo', 'pedido_portal',
    'pedido_id', v_pedido_id,
    'venta_id', v_venta_new_id,
    'numero_venta', v_numero_venta,
    'id_cliente', (v_chk.payload ->> 'id_cliente')::integer,
    'mp_payment_id', v_mp_pay,
    'mp_preference_id', v_mp_pref
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.procesar_pago_totem_checkout_mp(p_checkout_id uuid, p_mp_payment_id character varying DEFAULT NULL::character varying, p_mp_preference_id character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_chk public.totem_impresion_checkouts%ROWTYPE;
  v_payload jsonb;
  v_id bigint;
  v_id_venta integer;
  v_numero_venta varchar(50);
  v_valor numeric(10, 2);
  v_titulo text := 'Tótem: impresión pagada (Mercado Pago)';
  v_desc text;
  v_user record;
  v_obs_venta text;
  v_mp_pay text;
  v_mp_pref text;
BEGIN
  SELECT * INTO v_chk
  FROM public.totem_impresion_checkouts c
  WHERE c.id = p_checkout_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado');
  END IF;

  IF v_chk.estado = 'procesado' AND v_chk.solicitud_id IS NOT NULL THEN
    RETURN json_build_object(
      'ok', true,
      'already_processed', true,
      'solicitud_id', v_chk.solicitud_id,
      'mp_payment_id', v_chk.mp_payment_id
    );
  END IF;

  IF v_chk.expires_at < now() AND v_chk.estado = 'pendiente' THEN
    UPDATE public.totem_impresion_checkouts SET estado = 'expirado' WHERE id = p_checkout_id;
    RETURN json_build_object('ok', false, 'error', 'Checkout vencido');
  END IF;

  v_payload := v_chk.payload;
  v_valor := v_chk.amount;
  v_mp_pay := coalesce(NULLIF(trim(p_mp_payment_id), ''), NULLIF(trim(v_chk.mp_payment_id), ''));
  v_mp_pref := coalesce(NULLIF(trim(p_mp_preference_id), ''), NULLIF(trim(v_chk.mp_preference_id), ''));

  IF v_mp_pay IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Falta id de pago MP');
  END IF;

  v_numero_venta := 'VENT-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(
    (coalesce((SELECT max(id) FROM public.ventas), 0) + 1)::text,
    4,
    '0'
  );

  v_obs_venta :=
    'Venta tótem impresión (MP confirmado).' || E'\n' ||
    'MP Pago: ' || v_mp_pay ||
    coalesce(E'\nMP Checkout: ' || v_mp_pref, '') || E'\n' ||
    'Hojas: ' || coalesce(v_payload ->> 'cantidad_hojas', '?') || ' | Tipo: ' || coalesce(v_payload ->> 'tipo_impresion', '') || E'\n' ||
    'Archivo: ' || coalesce(v_payload ->> 'archivo_nombre', '');

  INSERT INTO public.ventas (
    numero_venta,
    cliente_nombre,
    cliente_telefono,
    cliente_dni_cuit,
    valor_total,
    monto_pagado,
    metodo_pago,
    estado_pago,
    fecha_venta,
    id_vendedor,
    nombre_vendedor,
    observaciones
  )
  VALUES (
    v_numero_venta,
    trim(v_payload ->> 'cliente_nombre'),
    trim(coalesce(v_payload ->> 'cliente_telefono', '')),
    trim(coalesce(v_payload ->> 'cliente_dni', '')),
    v_valor,
    v_valor,
    'Mercado Pago',
    'Pagado',
    CURRENT_DATE,
    1,
    'Totem autoservicio',
    v_obs_venta
  )
  RETURNING id INTO v_id_venta;

  INSERT INTO public.ventas_items (
    id_venta,
    codigo_articulo,
    descripcion,
    cantidad,
    precio_unitario,
    precio_total,
    descuento,
    observaciones
  ) VALUES (
    v_id_venta,
    'TOTEM-IMP',
    'Impresión tótem — ' || coalesce(v_payload ->> 'tipo_impresion', '') || ' (' || coalesce(v_payload ->> 'cantidad_hojas', '1') || ' hojas)',
    1,
    v_valor,
    v_valor,
    0,
    'MP Pago: ' || v_mp_pay
  );

  INSERT INTO public.totem_impresion_solicitudes (
    cliente_nombre,
    cliente_dni,
    cliente_telefono,
    cantidad_hojas,
    tipo_impresion,
    origen_archivo,
    archivo_url,
    archivo_nombre,
    id_venta,
    estado_pago,
    pagado_at,
    mp_preference_id,
    mp_payment_id,
    mp_init_point
  )
  VALUES (
    trim(v_payload ->> 'cliente_nombre'),
    trim(coalesce(v_payload ->> 'cliente_dni', '')),
    trim(coalesce(v_payload ->> 'cliente_telefono', '')),
    greatest(1, coalesce((v_payload ->> 'cantidad_hojas')::integer, 1)),
    trim(coalesce(v_payload ->> 'tipo_impresion', 'A4')),
    trim(coalesce(v_payload ->> 'origen_archivo', 'Totem')),
    trim(v_payload ->> 'archivo_url'),
    trim(coalesce(v_payload ->> 'archivo_nombre', 'archivo')),
    v_id_venta,
    'pagado',
    now(),
    v_mp_pref,
    v_mp_pay,
    v_chk.mp_init_point
  )
  RETURNING id INTO v_id;

  UPDATE public.totem_impresion_checkouts
  SET
    estado = 'procesado',
    mp_payment_id = v_mp_pay,
    mp_preference_id = coalesce(v_mp_pref, mp_preference_id),
    solicitud_id = v_id
  WHERE id = p_checkout_id;

  UPDATE public.control_caja_movimientos m
  SET
    nro_comprobante = v_mp_pay,
    observacion = left(
      coalesce(m.observacion, '') || ' — MP Pago: ' || v_mp_pay,
      500
    ),
    updated_at = now()
  WHERE m.origen_importacion = 'plotlab_venta'
    AND m.anulado = false
    AND m.observacion LIKE '%PL-VENTA-' || v_id_venta::text || '%';

  v_desc :=
    'Solicitud #' || v_id::text || ' — Cliente: ' || trim(v_payload ->> 'cliente_nombre') || E'\n' ||
    'Archivo: ' || coalesce(v_payload ->> 'archivo_nombre', '') || E'\n' ||
    'Descargar: ' || coalesce(v_payload ->> 'archivo_url', '') || E'\n' ||
    'MP Pago: ' || v_mp_pay || E'\n' ||
    'Venta CRM: ' || v_numero_venta || ' (id ' || v_id_venta::text || ') — $' || trim(to_char(v_valor, 'FM999999990.00')) || E'\n' ||
    'Pago confirmado. Podés imprimir.';

  FOR v_user IN
    SELECT id FROM public.usuarios
    WHERE rol IN ('imprenta', 'mostrador', 'caja')
  LOOP
    INSERT INTO public.user_notifications (
      user_id, title, description, type, is_read, orden_id
    ) VALUES (
      v_user.id, v_titulo, v_desc, 'success', false, NULL
    );
  END LOOP;

  RETURN json_build_object(
    'ok', true,
    'solicitud_id', v_id,
    'id_venta', v_id_venta,
    'numero_venta', v_numero_venta,
    'mp_payment_id', v_mp_pay,
    'mp_preference_id', v_mp_pref,
    'estado_pago', 'pagado'
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.propagar_ficha_cliente(p_id integer, p_nombre_anterior text, p_visible_anterior text, p_empresa_anterior text, p_dni_anterior text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c public.clientes%ROWTYPE;
  v_visible text;
  v_old_names text[];
  v_dni text;
BEGIN
  SELECT * INTO c FROM public.clientes WHERE id = p_id;
  IF c.id IS NULL THEN
    RETURN;
  END IF;

  v_visible := public.nombre_visible_cliente(c.nombre, c.apellido);
  IF v_visible IS NULL OR btrim(v_visible) = '' THEN
    RETURN;
  END IF;

  v_dni := NULLIF(regexp_replace(COALESCE(c.dni_cuit, ''), '\D', '', 'g'), '');

  SELECT COALESCE(array_agg(DISTINCT n), ARRAY[]::text[])
    INTO v_old_names
  FROM (
    SELECT lower(btrim(x)) AS n
    FROM unnest(ARRAY[p_nombre_anterior, p_visible_anterior, p_empresa_anterior]) AS x
    WHERE x IS NOT NULL AND btrim(x) <> ''
  ) s;

  UPDATE public.ventas
  SET
    cliente_nombre = left(v_visible, 255),
    cliente_empresa = c.empresa,
    cliente_telefono = c.telefono,
    cliente_email = c.email,
    cliente_dni_cuit = c.dni_cuit,
    cliente_direccion = c.direccion
  WHERE id_cliente = p_id;

  UPDATE public.presupuestos_ventas
  SET
    cliente_nombre = left(v_visible, 255),
    cliente_empresa = c.empresa,
    cliente_telefono = c.telefono,
    cliente_email = c.email,
    cliente_dni_cuit = c.dni_cuit,
    cliente_direccion = c.direccion
  WHERE id_cliente = p_id;

  UPDATE public.oportunidades_venta
  SET
    cliente_nombre = left(v_visible, 255),
    cliente_empresa = c.empresa,
    cliente_telefono = c.telefono,
    cliente_email = c.email,
    cliente_dni_cuit = c.dni_cuit,
    cliente_direccion = c.direccion
  WHERE id_cliente = p_id;

  UPDATE public.facturas_venta
  SET
    cliente_nombre = left(v_visible, 255),
    cliente_dni_cuit = c.dni_cuit,
    cliente_direccion = c.direccion,
    cliente_condicion_iva = c.condicion_iva
  WHERE id_cliente = p_id;

  UPDATE public.cuentas_por_cobrar
  SET cliente_nombre = left(v_visible, 255)
  WHERE id_cliente = p_id;

  UPDATE public.atenciones_mostrador
  SET cliente_nombre = left(v_visible, 255)
  WHERE cliente_id = p_id;

  UPDATE public.briefs_publicos
  SET
    cliente_nombre_completo = v_visible,
    cliente_empresa = c.empresa,
    email_cliente = c.email,
    telefono_cliente = c.telefono
  WHERE id_cliente = p_id;

  UPDATE public.clientes_cuenta_corriente
  SET
    nombre = c.nombre,
    apellido = c.apellido,
    email = COALESCE(c.email, email),
    whatsapp = COALESCE(c.telefono, whatsapp),
    domicilio = COALESCE(c.direccion, domicilio),
    condicion_iva = COALESCE(c.condicion_iva, condicion_iva),
    cuit = CASE
      WHEN cuit IS NULL OR btrim(cuit) = '' THEN c.dni_cuit
      WHEN p_dni_anterior IS NOT NULL
        AND regexp_replace(cuit, '\D', '', 'g') = regexp_replace(p_dni_anterior, '\D', '', 'g')
        THEN c.dni_cuit
      ELSE cuit
    END,
    razon_social = CASE
      WHEN razon_social IS NULL OR btrim(razon_social) = '' THEN COALESCE(c.empresa, v_visible)
      WHEN lower(btrim(razon_social)) = ANY (v_old_names) THEN COALESCE(c.empresa, v_visible)
      ELSE razon_social
    END,
    updated_at = now()
  WHERE id_cliente = p_id;

  IF cardinality(v_old_names) > 0 THEN
    UPDATE public.ordenes_trabajo
    SET
      cliente = left(v_visible, 255),
      cliente_nombre_completo = CASE
        WHEN cliente_nombre_completo IS NULL OR btrim(cliente_nombre_completo) = '' THEN cliente_nombre_completo
        ELSE v_visible
      END,
      cliente_empresa = CASE
        WHEN cliente_empresa IS NULL OR btrim(cliente_empresa) = '' THEN cliente_empresa
        WHEN lower(btrim(cliente_empresa)) = ANY (v_old_names) THEN c.empresa
        ELSE cliente_empresa
      END,
      telefono_cliente = COALESCE(c.telefono, telefono_cliente),
      email_cliente = COALESCE(c.email, email_cliente),
      direccion_cliente = COALESCE(c.direccion, direccion_cliente),
      dni_cuit = COALESCE(c.dni_cuit, dni_cuit)
    WHERE lower(btrim(COALESCE(cliente, ''))) = ANY (v_old_names)
       OR lower(btrim(COALESCE(cliente_nombre_completo, ''))) = ANY (v_old_names)
       OR id_pedido_cliente IN (
         SELECT pc.id FROM public.pedidos_clientes pc WHERE pc.id_cliente = p_id
       );

    UPDATE public.totem_impresion_solicitudes
    SET
      cliente_nombre = left(v_visible, 255),
      cliente_telefono = COALESCE(c.telefono, cliente_telefono),
      cliente_dni = COALESCE(c.dni_cuit, cliente_dni)
    WHERE lower(btrim(COALESCE(cliente_nombre, ''))) = ANY (v_old_names)
       OR (
         v_dni IS NOT NULL
         AND regexp_replace(COALESCE(cliente_dni, ''), '\D', '', 'g') = v_dni
       );
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.proveedor_actor_nombre(p_actor_id integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(NULLIF(trim(u.nombre), ''), 'Usuario #' || p_actor_id::text)
  FROM public.usuarios u
  WHERE u.id = p_actor_id;
$function$
;

CREATE OR REPLACE FUNCTION public.proveedor_adjuntar_comprobante(p_actor_id integer, p_id_movimiento integer, p_url_adjunto text DEFAULT ''::text, p_url_adjuntos jsonb DEFAULT '[]'::jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_url text;
  v_urls jsonb;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_cuenta_proveedor(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado: solo administración, gerencia o el usuario autorizado pueden adjuntar comprobantes';
  END IF;
  IF p_id_movimiento IS NULL OR p_id_movimiento <= 0 THEN
    RAISE EXCEPTION 'Movimiento inválido';
  END IF;

  v_url := NULLIF(trim(COALESCE(p_url_adjunto, '')), '');
  v_urls := COALESCE(p_url_adjuntos, '[]'::jsonb);

  UPDATE public.movimientos_proveedores
  SET
    url_adjunto = COALESCE(v_url, url_adjunto),
    url_adjuntos = CASE
      WHEN v_urls IS NULL OR v_urls = '[]'::jsonb THEN url_adjuntos
      ELSE COALESCE(url_adjuntos, '[]'::jsonb) || v_urls
    END,
    updated_at = now()
  WHERE id = p_id_movimiento;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Movimiento no encontrado';
  END IF;

  RETURN json_build_object('success', true, 'id', p_id_movimiento);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.proveedor_registrar_en_cuenta(p_actor_id integer, p_id_proveedor integer, p_tipo text, p_monto numeric, p_fecha date, p_comprobante text DEFAULT ''::text, p_url_adjunto text DEFAULT NULL::text, p_url_adjuntos jsonb DEFAULT '[]'::jsonb, p_fecha_vencimiento date DEFAULT NULL::date)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_usuario text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_cuenta_proveedor(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado: solo administración, gerencia o el usuario autorizado pueden escribir la cuenta del proveedor';
  END IF;
  v_usuario := COALESCE(public.proveedor_actor_nombre(p_actor_id), 'Usuario #' || p_actor_id::text);
  RETURN public.proveedor_registrar_en_cuenta_core(
    p_id_proveedor,
    p_tipo,
    p_monto,
    p_fecha,
    p_comprobante,
    v_usuario,
    p_url_adjunto,
    p_url_adjuntos,
    p_fecha_vencimiento
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.proveedor_registrar_en_cuenta_core(p_id_proveedor integer, p_tipo text, p_monto numeric, p_fecha date, p_comprobante text DEFAULT ''::text, p_usuario text DEFAULT NULL::text, p_url_adjunto text DEFAULT NULL::text, p_url_adjuntos jsonb DEFAULT '[]'::jsonb, p_fecha_vencimiento date DEFAULT NULL::date)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_nombre text;
  v_tel text;
  v_saldo numeric;
  v_debe numeric := 0;
  v_haber numeric := 0;
  v_tipo text;
  v_comp text;
  v_id integer;
  v_fecha_hora timestamptz;
  v_vto date;
BEGIN
  IF p_id_proveedor IS NULL OR p_monto IS NULL OR p_monto <= 0 THEN
    RAISE EXCEPTION 'El proveedor y un importe mayor a 0 son obligatorios';
  END IF;
  IF lower(p_tipo) NOT IN ('factura', 'pago') THEN
    RAISE EXCEPTION 'Solo se puede cargar factura o pago';
  END IF;

  SELECT COALESCE(NULLIF(trim(razon_social), ''), nombre), COALESCE(NULLIF(trim(telefono), ''), '-')
    INTO v_nombre, v_tel
  FROM public.proveedores
  WHERE id = p_id_proveedor;
  IF v_nombre IS NULL THEN
    RAISE EXCEPTION 'Proveedor no encontrado';
  END IF;

  SELECT COALESCE(
    (
      SELECT m.saldo FROM public.movimientos_proveedores m
      WHERE m.id_proveedor = p_id_proveedor
      ORDER BY m.fecha_hora DESC, m.id DESC LIMIT 1
    ),
    (
      SELECT d.saldo FROM public.deudas_proveedores d
      WHERE d.id_proveedor = p_id_proveedor
      ORDER BY d.fecha_corte DESC, d.id DESC LIMIT 1
    ),
    0
  ) INTO v_saldo;

  v_fecha_hora := clock_timestamp();
  v_vto := CASE WHEN lower(p_tipo) = 'factura' THEN p_fecha_vencimiento ELSE NULL END;

  IF lower(p_tipo) = 'factura' THEN
    v_debe := p_monto;
    v_saldo := v_saldo + p_monto;
    v_tipo := 'FACTURA';
    v_comp := NULLIF(trim(p_comprobante), '');
    IF v_comp IS NULL THEN
      v_comp := 'FAC-' || to_char(p_fecha, 'YYYYMMDD') || '-' || p_id_proveedor::text;
    END IF;
  ELSE
    v_haber := p_monto;
    v_saldo := v_saldo - p_monto;
    v_tipo := 'PAGO';
    v_comp := NULLIF(trim(p_comprobante), '');
    IF v_comp IS NULL THEN
      v_comp := 'PA-' || to_char(now(), 'YYYYMMDDHH24MISS');
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.movimientos_proveedores m
    WHERE m.proveedor_nombre = v_nombre
      AND m.fecha_hora = v_fecha_hora
      AND m.comprobante = v_comp
  ) THEN
    v_comp := v_comp || '-' || to_char(clock_timestamp(), 'HH24MISSMS');
  END IF;

  INSERT INTO public.movimientos_proveedores (
    proveedor_nombre, moneda, fecha_hora, fecha_comprobante, fecha_vencimiento, tipo_movimiento,
    comprobante, debe, haber, saldo, es_saldo_inicial, id_proveedor,
    url_adjunto, url_adjuntos
  ) VALUES (
    v_nombre, 'PESOS', v_fecha_hora,
    p_fecha, v_vto, v_tipo, v_comp, v_debe, v_haber, v_saldo, false, p_id_proveedor,
    NULLIF(trim(COALESCE(p_url_adjunto, '')), ''),
    COALESCE(p_url_adjuntos, '[]'::jsonb)
  )
  RETURNING id INTO v_id;

  IF lower(p_tipo) = 'pago' THEN
    INSERT INTO public.pagos_proveedores (
      fecha, numero_pago, numero_recibo, proveedor_nombre, usuario, monto, id_proveedor
    ) VALUES (
      p_fecha, v_comp, '', v_nombre, p_usuario, p_monto, p_id_proveedor
    );
  END IF;

  IF EXISTS (SELECT 1 FROM public.deudas_proveedores WHERE id_proveedor = p_id_proveedor) THEN
    UPDATE public.deudas_proveedores
    SET saldo = v_saldo, fecha_corte = p_fecha, updated_at = now(), razon_social = v_nombre
    WHERE id_proveedor = p_id_proveedor;
  ELSE
    INSERT INTO public.deudas_proveedores (codigo, razon_social, telefono, saldo, id_proveedor, fecha_corte)
    VALUES ('P' || p_id_proveedor::text, v_nombre, v_tel, v_saldo, p_id_proveedor, p_fecha);
  END IF;

  RETURN json_build_object('success', true, 'saldo', v_saldo, 'tipo', v_tipo, 'id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.proveedor_reset_cuenta(p_actor_id integer, p_id_proveedor integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_nombre text;
  v_tel text;
  v_usuario text;
  v_at timestamptz := now();
  v_mov_del integer := 0;
  v_pag_del integer := 0;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_cuenta_proveedor(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado: solo administración, gerencia o el usuario autorizado pueden resetear la cuenta del proveedor';
  END IF;
  IF p_id_proveedor IS NULL OR p_id_proveedor <= 0 THEN
    RAISE EXCEPTION 'Proveedor inválido';
  END IF;

  SELECT COALESCE(NULLIF(trim(razon_social), ''), nombre), COALESCE(NULLIF(trim(telefono), ''), '-')
    INTO v_nombre, v_tel
  FROM public.proveedores
  WHERE id = p_id_proveedor;

  IF v_nombre IS NULL THEN
    RAISE EXCEPTION 'Proveedor no encontrado';
  END IF;

  v_usuario := COALESCE(public.proveedor_actor_nombre(p_actor_id), 'Usuario #' || p_actor_id::text);

  DELETE FROM public.movimientos_proveedores
  WHERE id_proveedor = p_id_proveedor;
  GET DIAGNOSTICS v_mov_del = ROW_COUNT;

  DELETE FROM public.pagos_proveedores
  WHERE id_proveedor = p_id_proveedor;
  GET DIAGNOSTICS v_pag_del = ROW_COUNT;

  IF EXISTS (SELECT 1 FROM public.deudas_proveedores WHERE id_proveedor = p_id_proveedor) THEN
    UPDATE public.deudas_proveedores
    SET
      saldo = 0,
      fecha_corte = (v_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date,
      cuenta_reset_at = v_at,
      cuenta_reset_por = v_usuario,
      razon_social = v_nombre,
      updated_at = v_at
    WHERE id_proveedor = p_id_proveedor;
  ELSE
    INSERT INTO public.deudas_proveedores (
      codigo, razon_social, telefono, saldo, id_proveedor, fecha_corte,
      cuenta_reset_at, cuenta_reset_por
    ) VALUES (
      'P' || p_id_proveedor::text, v_nombre, v_tel, 0, p_id_proveedor,
      (v_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date,
      v_at, v_usuario
    );
  END IF;

  RETURN json_build_object(
    'success', true,
    'saldo', 0,
    'reset_por', v_usuario,
    'reset_at', v_at,
    'movimientos_borrados', v_mov_del,
    'pagos_borrados', v_pag_del
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.quitar_acceso_cliente(p_id integer, p_actor_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;

  UPDATE public.clientes
  SET usuario = NULL, password_hash = NULL, es_cliente_web = false, updated_at = now()
  WHERE clientes.id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.quitar_cliente_cuenta_corriente(p_id_cliente integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_id_cliente IS NULL OR p_id_cliente <= 0 THEN
    RAISE EXCEPTION 'id_cliente inválido';
  END IF;

  DELETE FROM public.cc_cuenta_movimientos WHERE id_cliente = p_id_cliente;

  DELETE FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El cliente no está registrado en cuenta corriente';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reactivar_usuario(p_id integer, p_registrado_por integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  usuario_existente record;
BEGIN
  IF p_id IS NULL OR p_id <= 0 THEN
    RAISE EXCEPTION 'ID de usuario inválido';
  END IF;

  SELECT * INTO usuario_existente
  FROM public.usuarios
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario con ID % no encontrado', p_id;
  END IF;

  IF COALESCE(usuario_existente.activo, true) = true THEN
    RAISE EXCEPTION 'El colaborador ya está activo';
  END IF;

  UPDATE public.usuarios
  SET activo = true
  WHERE id = p_id;

  INSERT INTO public.rrhh_eventos_laborales (
    id_usuario,
    tipo,
    fecha,
    titulo,
    descripcion,
    registrado_por
  ) VALUES (
    p_id,
    'reactivacion',
    CURRENT_DATE,
    'Reactivación laboral',
    'El colaborador volvió a figurar como personal activo.',
    p_registrado_por
  );

  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.recalcular_calificacion_general_evaluacion(p_id_evaluacion integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tipo varchar(50);
  v_val numeric;
BEGIN
  SELECT tipo_evaluacion INTO v_tipo FROM public.evaluaciones WHERE id = p_id_evaluacion;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_tipo = 'prueba' THEN
    SELECT
      CASE
        WHEN COALESCE(SUM(peso), 0) = 0 THEN NULL::numeric
        ELSE ROUND((100.0 * SUM(calificacion)) / SUM(peso), 2)
      END INTO v_val
    FROM public.evaluaciones_criterios
    WHERE id_evaluacion = p_id_evaluacion;
  ELSE
    SELECT COALESCE(SUM(calificacion * peso) / NULLIF(SUM(peso), 0), 0) INTO v_val
    FROM public.evaluaciones_criterios
    WHERE id_evaluacion = p_id_evaluacion;
  END IF;

  UPDATE public.evaluaciones
  SET calificacion_general = v_val,
      updated_at = now()
  WHERE id = p_id_evaluacion;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.recalcular_scoring_cc_todos(p_id_usuario integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row record;
  v_count integer := 0;
BEGIN
  IF NOT public._cc_usuario_es_admin(p_id_usuario) THEN
    RAISE EXCEPTION 'Solo administración' USING ERRCODE = 'P0001';
  END IF;
  FOR v_row IN SELECT id_cliente FROM public.clientes_cuenta_corriente LOOP
    PERFORM public.cc_sincronizar_ventas_cliente(v_row.id_cliente);
    v_count := v_count + 1;
  END LOOP;
  RETURN jsonb_build_object('recalculados', v_count);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rechazar_revision_orden(p_id_revision integer, p_comentarios text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id_orden integer;
  v_revision_data record;
  v_orden_data record;
  v_usuario_notificar_id integer;
BEGIN
  IF p_comentarios IS NULL OR trim(p_comentarios) = '' THEN
    RAISE EXCEPTION 'Los comentarios son requeridos al rechazar una revisión';
  END IF;

  -- Obtener datos de la revisión
  SELECT id_orden, usuario_revisor_id, usuario_revisor_nombre
  INTO v_revision_data
  FROM public.revisiones_orden
  WHERE id = p_id_revision;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Revisión no encontrada: %', p_id_revision;
  END IF;
  
  v_id_orden := v_revision_data.id_orden;

  -- Obtener datos de la orden (sin restricciones de sector - funciona en todos los sectores)
  SELECT numero_op, cliente, operario_asignado, nombre_creador, sector
  INTO v_orden_data
  FROM public.ordenes_trabajo
  WHERE id = v_id_orden;

  -- Actualizar revisión
  UPDATE public.revisiones_orden
  SET estado_revision = 'requiere_cambios',
      comentarios = p_comentarios
  WHERE id = p_id_revision;

  -- Actualizar estado de revisión en la orden
  UPDATE public.ordenes_trabajo
  SET estado_revision = 'requiere_cambios'
  WHERE id = v_id_orden;

  -- 🔔 NOTIFICAR AL OPERARIO/CREADOR DE LA ORDEN (la otra parte - requiere cambios)
  -- Priorizar operario, si no existe, notificar al creador
  IF v_orden_data.operario_asignado IS NOT NULL AND trim(v_orden_data.operario_asignado) != '' THEN
    v_usuario_notificar_id := public.get_user_id_from_nombre(v_orden_data.operario_asignado);
  ELSIF v_orden_data.nombre_creador IS NOT NULL AND trim(v_orden_data.nombre_creador) != '' THEN
    v_usuario_notificar_id := public.get_user_id_from_nombre(v_orden_data.nombre_creador);
  END IF;

  -- Notificar al operario/creador (si existe y es diferente del revisor)
  IF v_usuario_notificar_id IS NOT NULL AND v_usuario_notificar_id != v_revision_data.usuario_revisor_id THEN
    BEGIN
      INSERT INTO public.user_notifications (
        user_id, title, description, type, orden_id, is_read
      ) VALUES (
        v_usuario_notificar_id,
        '⚠️ Revisión requiere cambios',
        format('La orden #%s (%s) del sector %s requiere cambios según %s\n\nCambios solicitados:\n%s', 
          v_orden_data.numero_op, 
          v_orden_data.cliente,
          COALESCE(v_orden_data.sector, 'Sin sector'),
          v_revision_data.usuario_revisor_nombre,
          p_comentarios),
        'warning',
        v_id_orden,
        false
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación de rechazo: %', SQLERRM;
    END;
  END IF;

  -- 🔔 NOTIFICAR AL REVISOR (confirmación)
  BEGIN
    INSERT INTO public.user_notifications (
      user_id, title, description, type, orden_id, is_read
    ) VALUES (
      v_revision_data.usuario_revisor_id,
      '⚠️ Revisión rechazada',
      format('Rechazaste la revisión de la orden #%s (%s) del sector %s solicitando cambios', 
        v_orden_data.numero_op, 
        v_orden_data.cliente,
        COALESCE(v_orden_data.sector, 'Sin sector')),
      'warning',
      v_id_orden,
      false
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error creando notificación de confirmación para revisor: %', SQLERRM;
  END;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rechazar_solicitud_alta_cliente(p_id bigint, p_actor_id integer, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;
  UPDATE public.solicitudes_alta_cliente SET
    estado = 'rechazada',
    motivo_rechazo = NULLIF(trim(COALESCE(p_motivo, '')), ''),
    revisado_por = p_actor_id,
    revisado_at = now()
  WHERE id = p_id AND estado = 'pendiente';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La solicitud no está pendiente';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_alta_cuenta_corriente(p_cuit text, p_razon_social text, p_condicion_iva text, p_email text, p_whatsapp text, p_persona_contacto text, p_domicilio text, p_localidad text, p_provincia text, p_codigo_postal text, p_url_constancia_afip text, p_url_estatuto text, p_url_comprobante_domicilio text, p_id_cliente integer DEFAULT NULL::integer, p_id_usuario_solicita integer DEFAULT NULL::integer, p_tipo_cliente text DEFAULT 'empresa'::text, p_nombre text DEFAULT NULL::text, p_apellido text DEFAULT NULL::text, p_url_documento_dni text DEFAULT NULL::text, p_url_pagare text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id_cliente integer;
  v_row public.clientes_cuenta_corriente%ROWTYPE;
  v_es_admin boolean;
  v_estado text;
  v_tipo text;
  v_nombre_cliente text;
  v_solicitante_nombre text;
BEGIN
  IF p_id_usuario_solicita IS NULL THEN
    RAISE EXCEPTION 'Usuario solicitante requerido' USING ERRCODE = 'P0001';
  END IF;

  v_tipo := CASE WHEN lower(trim(coalesce(p_tipo_cliente, 'empresa'))) = 'persona_fisica' THEN 'persona_fisica' ELSE 'empresa' END;
  v_es_admin := public._cc_usuario_es_admin(p_id_usuario_solicita);
  v_estado := CASE WHEN v_es_admin THEN 'aprobada' ELSE 'pendiente' END;

  IF coalesce(trim(p_cuit), '') = '' THEN RAISE EXCEPTION 'CUIT/DNI es obligatorio' USING ERRCODE = 'P0001'; END IF;

  IF v_tipo = 'persona_fisica' THEN
    IF coalesce(trim(p_nombre), '') = '' AND coalesce(trim(p_razon_social), '') = '' THEN
      RAISE EXCEPTION 'Nombre es obligatorio' USING ERRCODE = 'P0001';
    END IF;
    v_nombre_cliente := trim(concat_ws(' ', nullif(trim(p_nombre), ''), nullif(trim(p_apellido), '')));
    IF v_nombre_cliente = '' THEN v_nombre_cliente := trim(p_razon_social); END IF;
    IF coalesce(trim(p_url_pagare), '') = '' THEN
      RAISE EXCEPTION 'Genera y guarda el pagare antes de enviar la solicitud' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF coalesce(trim(p_razon_social), '') = '' THEN RAISE EXCEPTION 'Razon social es obligatoria' USING ERRCODE = 'P0001'; END IF;
    v_nombre_cliente := trim(p_razon_social);
  END IF;

  IF NOT public._cc_validar_condicion_iva(trim(p_condicion_iva)) THEN RAISE EXCEPTION 'Condicion de IVA invalida' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_email), '') = '' THEN RAISE EXCEPTION 'Email es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_whatsapp), '') = '' THEN RAISE EXCEPTION 'WhatsApp es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF v_tipo = 'empresa' AND coalesce(trim(p_persona_contacto), '') = '' THEN RAISE EXCEPTION 'Persona de contacto es obligatoria' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_domicilio), '') = '' THEN RAISE EXCEPTION 'Domicilio es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_localidad), '') = '' THEN RAISE EXCEPTION 'Localidad es obligatoria' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_provincia), '') = '' THEN RAISE EXCEPTION 'Provincia es obligatoria' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_codigo_postal), '') = '' THEN RAISE EXCEPTION 'Codigo postal es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_url_constancia_afip), '') = '' THEN RAISE EXCEPTION 'Constancia AFIP es obligatoria' USING ERRCODE = 'P0001'; END IF;
  IF v_tipo = 'empresa' AND coalesce(trim(p_url_estatuto), '') = '' THEN RAISE EXCEPTION 'Estatuto es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF v_tipo = 'persona_fisica' AND coalesce(trim(p_url_documento_dni), '') = '' THEN RAISE EXCEPTION 'Documento DNI es obligatorio' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_url_comprobante_domicilio), '') = '' THEN RAISE EXCEPTION 'Comprobante de domicilio es obligatorio' USING ERRCODE = 'P0001'; END IF;

  v_id_cliente := p_id_cliente;
  IF v_id_cliente IS NULL THEN
    INSERT INTO public.clientes (nombre, dni_cuit, telefono, email, direccion, empresa, activo)
    VALUES (
      v_nombre_cliente, trim(p_cuit), trim(p_whatsapp), trim(p_email),
      trim(p_domicilio) || ', ' || trim(p_localidad) || ', ' || trim(p_provincia) || ' (' || trim(p_codigo_postal) || ')',
      CASE WHEN v_tipo = 'empresa' THEN v_nombre_cliente ELSE NULL END,
      true
    )
    RETURNING id INTO v_id_cliente;
  ELSE
    UPDATE public.clientes SET
      nombre = v_nombre_cliente, dni_cuit = trim(p_cuit), telefono = trim(p_whatsapp),
      email = trim(p_email),
      direccion = trim(p_domicilio) || ', ' || trim(p_localidad) || ', ' || trim(p_provincia) || ' (' || trim(p_codigo_postal) || ')',
      empresa = CASE WHEN v_tipo = 'empresa' THEN v_nombre_cliente ELSE empresa END,
      updated_at = now()
    WHERE id = v_id_cliente;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cliente no encontrado' USING ERRCODE = 'P0001'; END IF;
  END IF;

  INSERT INTO public.clientes_cuenta_corriente (
    id_cliente, tipo_cliente, cuit, razon_social, nombre, apellido, condicion_iva, email, whatsapp, persona_contacto,
    domicilio, localidad, provincia, codigo_postal,
    url_constancia_afip, url_estatuto, url_comprobante_domicilio, url_documento_dni, url_pagare,
    alta_completa, estado, id_usuario_solicita, id_usuario_revisor, revisado_at, motivo_rechazo, updated_at
  ) VALUES (
    v_id_cliente, v_tipo, trim(p_cuit), v_nombre_cliente,
    nullif(trim(coalesce(p_nombre, '')), ''), nullif(trim(coalesce(p_apellido, '')), ''),
    trim(p_condicion_iva), trim(p_email), trim(p_whatsapp),
    nullif(trim(coalesce(p_persona_contacto, '')), ''),
    trim(p_domicilio), trim(p_localidad), trim(p_provincia), trim(p_codigo_postal),
    trim(p_url_constancia_afip), nullif(trim(coalesce(p_url_estatuto, '')), ''), trim(p_url_comprobante_domicilio),
    nullif(trim(coalesce(p_url_documento_dni, '')), ''), nullif(trim(coalesce(p_url_pagare, '')), ''),
    true, v_estado, p_id_usuario_solicita,
    CASE WHEN v_es_admin THEN p_id_usuario_solicita ELSE NULL END,
    CASE WHEN v_es_admin THEN now() ELSE NULL END,
    NULL, now()
  )
  ON CONFLICT (id_cliente) DO UPDATE SET
    tipo_cliente = EXCLUDED.tipo_cliente, cuit = EXCLUDED.cuit, razon_social = EXCLUDED.razon_social,
    nombre = EXCLUDED.nombre, apellido = EXCLUDED.apellido,
    condicion_iva = EXCLUDED.condicion_iva, email = EXCLUDED.email, whatsapp = EXCLUDED.whatsapp,
    persona_contacto = EXCLUDED.persona_contacto,
    domicilio = EXCLUDED.domicilio, localidad = EXCLUDED.localidad, provincia = EXCLUDED.provincia,
    codigo_postal = EXCLUDED.codigo_postal,
    url_constancia_afip = EXCLUDED.url_constancia_afip, url_estatuto = EXCLUDED.url_estatuto,
    url_comprobante_domicilio = EXCLUDED.url_comprobante_domicilio,
    url_documento_dni = EXCLUDED.url_documento_dni,
    url_pagare = COALESCE(EXCLUDED.url_pagare, public.clientes_cuenta_corriente.url_pagare),
    alta_completa = true,
    estado = CASE
      WHEN public._cc_usuario_es_admin(p_id_usuario_solicita) THEN 'aprobada'
      WHEN public.clientes_cuenta_corriente.estado = 'aprobada' THEN 'aprobada'
      ELSE 'pendiente'
    END,
    id_usuario_solicita = EXCLUDED.id_usuario_solicita,
    id_usuario_revisor = CASE WHEN public._cc_usuario_es_admin(p_id_usuario_solicita) THEN p_id_usuario_solicita ELSE public.clientes_cuenta_corriente.id_usuario_revisor END,
    revisado_at = CASE WHEN public._cc_usuario_es_admin(p_id_usuario_solicita) THEN now() ELSE public.clientes_cuenta_corriente.revisado_at END,
    motivo_rechazo = CASE WHEN public._cc_usuario_es_admin(p_id_usuario_solicita) THEN NULL WHEN public.clientes_cuenta_corriente.estado = 'rechazada' THEN NULL ELSE public.clientes_cuenta_corriente.motivo_rechazo END,
    updated_at = now();

  SELECT * INTO v_row FROM public.clientes_cuenta_corriente WHERE id_cliente = v_id_cliente;

  IF v_row.estado = 'pendiente' THEN
    SELECT nombre INTO v_solicitante_nombre FROM public.usuarios WHERE id = p_id_usuario_solicita;
    PERFORM public._cc_notificar_admins_cc(
      'Solicitud de cuenta corriente',
      COALESCE(trim(v_solicitante_nombre), 'Mostrador') ||
        ' solicito alta (' || CASE WHEN v_tipo = 'persona_fisica' THEN 'persona fisica' ELSE 'empresa' END ||
        ') para ' || COALESCE(trim(v_row.razon_social), 'cliente') ||
        ' (CUIT/DNI ' || COALESCE(trim(v_row.cuit), '') || '). Revisa en Cuenta corriente.'
    );
  END IF;

  RETURN jsonb_build_object(
    'id_cliente', v_id_cliente,
    'alta_completa', v_row.alta_completa,
    'razon_social', v_row.razon_social,
    'estado', v_row.estado,
    'tipo_cliente', v_row.tipo_cliente,
    'url_pagare', v_row.url_pagare
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_archivo_sesion_qr_totem(p_session_id uuid, p_archivo_url text, p_archivo_nombre character varying, p_archivo_bytes bigint DEFAULT NULL::bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated integer;
BEGIN
  IF p_archivo_url IS NULL OR trim(p_archivo_url) = '' THEN
    RETURN json_build_object('ok', false, 'error', 'URL de archivo inválida');
  END IF;

  IF p_archivo_nombre IS NULL OR trim(p_archivo_nombre) = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Nombre de archivo inválido');
  END IF;

  UPDATE public.totem_qr_upload_sessions s
  SET
    archivo_url = trim(p_archivo_url),
    archivo_nombre = trim(p_archivo_nombre),
    archivo_bytes = p_archivo_bytes,
    estado = 'completada'
  WHERE s.id = p_session_id
    AND s.expires_at >= now()
    AND s.estado = 'abierta'
    AND s.archivo_url IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RETURN json_build_object(
      'ok', false,
      'error',
      'No se pudo registrar (sesión inexistente, vencida o ya usada)'
    );
  END IF;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_archivo_sesion_qr_totem(p_session_id uuid, p_archivo_url text, p_archivo_nombre character varying, p_archivo_bytes bigint DEFAULT NULL::bigint, p_finalizar boolean DEFAULT true)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.totem_qr_upload_sessions%ROWTYPE;
  v_files jsonb;
  v_manifest text;
  v_nombre varchar(512);
BEGIN
  IF p_archivo_url IS NULL OR trim(p_archivo_url) = '' THEN
    RETURN json_build_object('ok', false, 'error', 'URL de archivo inválida');
  END IF;

  IF p_archivo_nombre IS NULL OR trim(p_archivo_nombre) = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Nombre de archivo inválido');
  END IF;

  SELECT * INTO v_row
  FROM public.totem_qr_upload_sessions s
  WHERE s.id = p_session_id
    AND s.expires_at >= now()
    AND s.estado = 'abierta'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object(
      'ok', false,
      'error',
      'No se pudo registrar (sesión inexistente, vencida o ya cerrada)'
    );
  END IF;

  IF v_row.archivo_url IS NOT NULL AND left(trim(v_row.archivo_url), 1) = '{' THEN
  BEGIN
    v_files := coalesce((v_row.archivo_url::jsonb -> 'files'), '[]'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_files := '[]'::jsonb;
  END;
  ELSE
    IF v_row.archivo_url IS NOT NULL AND trim(v_row.archivo_url) <> '' THEN
      v_files := jsonb_build_array(
        jsonb_build_object(
          'url', trim(v_row.archivo_url),
          'nombre', coalesce(nullif(trim(v_row.archivo_nombre), ''), 'archivo'),
          'bytes', v_row.archivo_bytes
        )
      );
    ELSE
      v_files := '[]'::jsonb;
    END IF;
  END IF;

  v_files := v_files || jsonb_build_array(
    jsonb_build_object(
      'url', trim(p_archivo_url),
      'nombre', trim(p_archivo_nombre),
      'bytes', p_archivo_bytes
    )
  );

  v_manifest := json_build_object('files', v_files)::text;
  v_nombre := jsonb_array_length(v_files)::text || ' archivo(s)';

  UPDATE public.totem_qr_upload_sessions s
  SET
    archivo_url = v_manifest,
    archivo_nombre = v_nombre,
    archivo_bytes = coalesce(s.archivo_bytes, 0) + coalesce(p_archivo_bytes, 0),
    estado = CASE WHEN coalesce(p_finalizar, true) THEN 'completada' ELSE 'abierta' END
  WHERE s.id = p_session_id;

  RETURN json_build_object(
    'ok', true,
    'archivo_count', jsonb_array_length(v_files),
    'estado', CASE WHEN coalesce(p_finalizar, true) THEN 'completada' ELSE 'abierta' END
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_asistencia_capacitacion(p_id_inscripcion integer, p_asistio boolean, p_calificacion numeric DEFAULT NULL::numeric, p_comentarios text DEFAULT NULL::text)
 RETURNS capacitaciones_inscripciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.capacitaciones_inscripciones;
BEGIN
  UPDATE public.capacitaciones_inscripciones
  SET
    asistio = p_asistio,
    calificacion = COALESCE(p_calificacion, calificacion),
    comentarios = COALESCE(p_comentarios, comentarios),
    estado = CASE WHEN p_asistio THEN 'completado' ELSE 'ausente' END,
    updated_at = now()
  WHERE id = p_id_inscripcion;

  SELECT * INTO v_result FROM public.capacitaciones_inscripciones WHERE id = p_id_inscripcion;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_asistencia_reloj(p_registros jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_reg jsonb;
  v_insertados integer := 0;
  v_actualizados integer := 0;
  v_existe boolean;
  v_id_usuario integer;
  v_fecha date;
  v_nombre text;
BEGIN
  IF p_registros IS NULL OR jsonb_typeof(p_registros) <> 'array' THEN
    RAISE EXCEPTION 'p_registros debe ser un arreglo JSON';
  END IF;

  FOR v_reg IN SELECT * FROM jsonb_array_elements(p_registros)
  LOOP
    v_id_usuario := (v_reg->>'id_usuario')::integer;
    v_fecha := (v_reg->>'fecha')::date;

    IF v_id_usuario IS NULL OR v_fecha IS NULL THEN
      CONTINUE;
    END IF;

    SELECT u.nombre INTO v_nombre FROM public.usuarios u WHERE u.id = v_id_usuario;
    IF v_nombre IS NULL OR public.es_usuario_rrhh_generico(v_nombre) THEN
      CONTINUE;
    END IF;

    SELECT EXISTS(
      SELECT 1 FROM public.asistencia
      WHERE id_usuario = v_id_usuario AND fecha = v_fecha
    ) INTO v_existe;

    INSERT INTO public.asistencia (
      id_usuario, fecha, hora_entrada, hora_salida,
      horas_trabajadas, tipo_registro, observaciones, updated_at
    )
    VALUES (
      v_id_usuario,
      v_fecha,
      NULLIF(v_reg->>'hora_entrada', '')::timestamptz,
      NULLIF(v_reg->>'hora_salida', '')::timestamptz,
      NULLIF(v_reg->>'horas_trabajadas', '')::numeric,
      COALESCE(NULLIF(v_reg->>'tipo_registro', ''), 'normal'),
      NULLIF(v_reg->>'observaciones', ''),
      now()
    )
    ON CONFLICT (id_usuario, fecha) DO UPDATE SET
      hora_entrada = EXCLUDED.hora_entrada,
      hora_salida = EXCLUDED.hora_salida,
      horas_trabajadas = EXCLUDED.horas_trabajadas,
      tipo_registro = EXCLUDED.tipo_registro,
      observaciones = EXCLUDED.observaciones,
      updated_at = now();

    IF v_existe THEN
      v_actualizados := v_actualizados + 1;
    ELSE
      v_insertados := v_insertados + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'insertados', v_insertados,
    'actualizados', v_actualizados,
    'total', v_insertados + v_actualizados
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_auditoria_presupuesto_venta(p_id_presupuesto integer, p_accion text, p_actor_id integer DEFAULT NULL::integer, p_actor_nombre text DEFAULT NULL::text, p_motivo text DEFAULT NULL::text, p_detalle jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.presupuestos_ventas_auditoria (
    id_presupuesto, accion, actor_id, actor_nombre, motivo, detalle
  ) VALUES (
    p_id_presupuesto,
    p_accion,
    p_actor_id,
    NULLIF(btrim(COALESCE(p_actor_nombre, '')), ''),
    NULLIF(btrim(COALESCE(p_motivo, '')), ''),
    p_detalle
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_estado_impresora()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- Solo registrar si el estado cambió
  IF OLD.estado IS DISTINCT FROM NEW.estado THEN
    INSERT INTO public.impresora_historial_estado (
      id_impresora,
      estado_anterior,
      estado_nuevo,
      motivo,
      usuario_id,
      usuario_nombre
    ) VALUES (
      NEW.id,
      OLD.estado,
      NEW.estado,
      NULL, -- Se puede agregar desde la aplicación
      NULL, -- Se puede obtener desde el contexto de autenticación
      NULL  -- Se puede obtener desde el contexto de autenticación
    );
  END IF;
  
  -- Actualizar updated_at
  NEW.updated_at = now();
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_etapa_instalaciones()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
  usuario_actual_nombre varchar(255);
BEGIN
  -- Solo procesar si cambió la etapa
  IF OLD.etapa_instalaciones IS DISTINCT FROM NEW.etapa_instalaciones THEN
    
    -- Obtener información del usuario actual (si está disponible)
    -- Intentar obtener desde el contexto de sesión o usar el operario asignado
    -- Manejar el caso donde operario_asignado pueda no existir
    BEGIN
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.operario_asignado), ''),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    EXCEPTION WHEN undefined_column THEN
      -- Si operario_asignado no existe, usar solo usuario_trabajando_nombre
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    END;
    
    -- Intentar obtener ID del usuario
    SELECT id INTO usuario_actual_id
    FROM public.usuarios
    WHERE nombre = usuario_actual_nombre
    LIMIT 1;
    
    -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
    IF OLD.etapa_instalaciones IS NOT NULL AND OLD.etapa_instalaciones != '' THEN
      -- Obtener fecha de inicio de la etapa anterior
      SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
      FROM public.historial_etapas_instalaciones
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_instalaciones
        AND fecha_fin_etapa IS NULL
      ORDER BY fecha_cambio DESC
      LIMIT 1;
      
      -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := COALESCE(
          OLD.etapa_instalaciones_fecha_inicio,
          now()
        );
      END IF;
      
      -- Calcular tiempo en segundos
      tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
      
      -- Cerrar el registro de la etapa anterior
      UPDATE public.historial_etapas_instalaciones
      SET fecha_fin_etapa = now(),
          tiempo_en_etapa_seg = tiempo_segundos
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_instalaciones
        AND fecha_fin_etapa IS NULL;
    END IF;
    
    -- Registrar el nuevo cambio de etapa
    INSERT INTO public.historial_etapas_instalaciones (
      id_orden,
      etapa_anterior,
      etapa_nueva,
      id_usuario,
      nombre_usuario,
      fecha_cambio,
      fecha_inicio_etapa
    ) VALUES (
      NEW.id,
      OLD.etapa_instalaciones,
      NEW.etapa_instalaciones,
      usuario_actual_id,
      usuario_actual_nombre,
      now(),
      now()
    );
    
    -- Actualizar fecha_inicio en ordenes_trabajo
    NEW.etapa_instalaciones_fecha_inicio := now();
    
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_etapa_taller_grafico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
  usuario_actual_nombre varchar(255);
BEGIN
  -- Solo procesar si cambió la etapa
  IF OLD.etapa_taller_grafico IS DISTINCT FROM NEW.etapa_taller_grafico THEN
    
    -- Obtener información del usuario actual (si está disponible)
    -- Intentar obtener desde el contexto de sesión o usar el operario asignado
    -- Manejar el caso donde operario_asignado pueda no existir
    BEGIN
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.operario_asignado), ''),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    EXCEPTION WHEN undefined_column THEN
      -- Si operario_asignado no existe, usar solo usuario_trabajando_nombre
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    END;
    
    -- Intentar obtener ID del usuario
    SELECT id INTO usuario_actual_id
    FROM public.usuarios
    WHERE nombre = usuario_actual_nombre
    LIMIT 1;
    
    -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
    IF OLD.etapa_taller_grafico IS NOT NULL AND OLD.etapa_taller_grafico != '' THEN
      -- Obtener fecha de inicio de la etapa anterior
      SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
      FROM public.historial_etapas_taller_grafico
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_taller_grafico
        AND fecha_fin_etapa IS NULL
      ORDER BY fecha_cambio DESC
      LIMIT 1;
      
      -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := COALESCE(
          OLD.etapa_taller_grafico_fecha_inicio,
          now()
        );
      END IF;
      
      -- Calcular tiempo en segundos
      tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
      
      -- Cerrar el registro de la etapa anterior
      UPDATE public.historial_etapas_taller_grafico
      SET fecha_fin_etapa = now(),
          tiempo_en_etapa_seg = tiempo_segundos
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_taller_grafico
        AND fecha_fin_etapa IS NULL;
    END IF;
    
    -- Registrar el nuevo cambio de etapa
    INSERT INTO public.historial_etapas_taller_grafico (
      id_orden,
      etapa_anterior,
      etapa_nueva,
      id_usuario,
      nombre_usuario,
      fecha_cambio,
      fecha_inicio_etapa
    ) VALUES (
      NEW.id,
      OLD.etapa_taller_grafico,
      NEW.etapa_taller_grafico,
      usuario_actual_id,
      usuario_actual_nombre,
      now(),
      now()
    );
    
    -- Actualizar fecha_inicio en ordenes_trabajo
    NEW.etapa_taller_grafico_fecha_inicio := now();
    
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_etapa_taller_imprenta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
  usuario_actual_nombre varchar(255);
BEGIN
  -- Solo procesar si cambió la etapa
  IF OLD.etapa_taller_imprenta IS DISTINCT FROM NEW.etapa_taller_imprenta THEN
    
    -- Obtener información del usuario actual (si está disponible)
    -- Intentar obtener desde el contexto de sesión o usar el operario asignado
    -- Manejar el caso donde operario_asignado pueda no existir
    BEGIN
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.operario_asignado), ''),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    EXCEPTION WHEN undefined_column THEN
      -- Si operario_asignado no existe, usar solo usuario_trabajando_nombre
      usuario_actual_nombre := COALESCE(
        current_setting('app.current_user_name', true),
        NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
        NULLIF(trim(NEW.nombre_creador), ''),
        'Sistema'
      );
    END;
    
    -- Intentar obtener ID del usuario
    SELECT id INTO usuario_actual_id
    FROM public.usuarios
    WHERE nombre = usuario_actual_nombre
    LIMIT 1;
    
    -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
    IF OLD.etapa_taller_imprenta IS NOT NULL AND OLD.etapa_taller_imprenta != '' THEN
      -- Obtener fecha de inicio de la etapa anterior
      SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
      FROM public.historial_etapas_taller_imprenta
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_taller_imprenta
        AND fecha_fin_etapa IS NULL
      ORDER BY fecha_cambio DESC
      LIMIT 1;
      
      -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := COALESCE(
          OLD.etapa_taller_imprenta_fecha_inicio,
          now()
        );
      END IF;
      
      -- Calcular tiempo en segundos
      tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
      
      -- Cerrar el registro de la etapa anterior
      UPDATE public.historial_etapas_taller_imprenta
      SET fecha_fin_etapa = now(),
          tiempo_en_etapa_seg = tiempo_segundos
      WHERE id_orden = NEW.id
        AND etapa_nueva = OLD.etapa_taller_imprenta
        AND fecha_fin_etapa IS NULL;
    END IF;
    
    -- Registrar el nuevo cambio de etapa
    INSERT INTO public.historial_etapas_taller_imprenta (
      id_orden,
      etapa_anterior,
      etapa_nueva,
      id_usuario,
      nombre_usuario,
      fecha_cambio,
      fecha_inicio_etapa
    ) VALUES (
      NEW.id,
      OLD.etapa_taller_imprenta,
      NEW.etapa_taller_imprenta,
      usuario_actual_id,
      usuario_actual_nombre,
      now(),
      now()
    );
    
    -- Actualizar fecha_inicio en ordenes_trabajo
    NEW.etapa_taller_imprenta_fecha_inicio := now();
    
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_manual(p_id_orden integer, p_id_usuario integer, p_nombre_usuario character varying, p_estado_anterior character varying, p_estado_nuevo character varying, p_comentario text, p_accion_tipo character varying DEFAULT 'actualizacion'::character varying, p_cambios_detallados jsonb DEFAULT '{}'::jsonb, p_ip_address character varying DEFAULT NULL::character varying, p_user_agent text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.historial_movimientos (
    id_orden,
    id_usuario,
    nombre_usuario,
    estado_anterior,
    estado_nuevo,
    timestamp,
    comentario,
    accion_tipo,
    cambios_detallados,
    ip_address,
    user_agent,
    metadata
  ) VALUES (
    p_id_orden,
    p_id_usuario,
    p_nombre_usuario,
    p_estado_anterior,
    p_estado_nuevo,
    now(),
    p_comentario,
    p_accion_tipo,
    p_cambios_detallados,
    p_ip_address,
    p_user_agent,
    jsonb_build_object(
      'registrado_manual', true,
      'timestamp_preciso', extract(epoch from now()),
      'version_sistema', '2.0'
    )
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_manual_v2(p_id_orden integer, p_id_usuario integer, p_nombre_usuario text, p_estado_anterior text, p_estado_nuevo text, p_comentario text, p_accion_tipo text DEFAULT 'actualizacion'::text, p_cambios_detallados jsonb DEFAULT '{}'::jsonb, p_ip_address text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.historial_movimientos (
    id_orden,
    id_usuario,
    nombre_usuario,
    estado_anterior,
    estado_nuevo,
    timestamp,
    comentario,
    accion_tipo,
    cambios_detallados,
    ip_address,
    user_agent,
    metadata
  ) VALUES (
    p_id_orden,
    p_id_usuario,
    p_nombre_usuario,
    p_estado_anterior,
    p_estado_nuevo,
    now(),
    p_comentario,
    COALESCE(p_accion_tipo, 'actualizacion'),
    COALESCE(p_cambios_detallados, '{}'::jsonb),
    p_ip_address,
    p_user_agent,
    jsonb_build_object(
      'registrado_manual', true,
      'timestamp_preciso', extract(epoch from now()),
      'version_sistema', '2.1',
      'via', 'registrar_cambio_manual_v2'
    )
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_cambio_precio()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF OLD.precio_unitario IS NOT NULL AND NEW.precio_unitario IS NOT NULL AND OLD.precio_unitario != NEW.precio_unitario THEN
    INSERT INTO public.precios_historial (
      id_proveedor_producto,
      id_proveedor,
      codigo_producto,
      descripcion,
      precio_anterior,
      precio_nuevo
    ) VALUES (
      NEW.id,
      NEW.id_proveedor,
      NEW.codigo_producto,
      NEW.descripcion,
      OLD.precio_unitario,
      NEW.precio_unitario
    );
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_disenador_en_camino(p_atencion_id integer, p_disenador_nombre text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nombre text := nullif(btrim(coalesce(p_disenador_nombre, '')), '');
  v_notas text;
begin
  if p_atencion_id is null or p_atencion_id <= 0 then
    return false;
  end if;
  if v_nombre is null then
    v_nombre := 'Un diseñador';
  end if;

  select notas into v_notas
  from public.atenciones_mostrador
  where id = p_atencion_id;

  if not found then
    return false;
  end if;

  if coalesce(v_notas, '') like '%[DISENADOR_EN_CAMINO]%' then
    update public.atenciones_mostrador
    set notas = regexp_replace(
      coalesce(v_notas, ''),
      '\[DISENADOR_EN_CAMINO\][^\n]*',
      '[DISENADOR_EN_CAMINO] ' || v_nombre || ' ya vendrá a ayudarte.',
      'g'
    )
    where id = p_atencion_id;
  else
    update public.atenciones_mostrador
    set notas = trim(both from coalesce(v_notas, '') || E'\n[DISENADOR_EN_CAMINO] ' || v_nombre || ' ya vendrá a ayudarte.')
    where id = p_atencion_id;
  end if;

  return true;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_encuesta_satisfaccion_public(p_rating smallint, p_departamento text, p_distrito text, p_edad smallint, p_sexo text, p_lat double precision, p_lng double precision, p_comentario text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_dep text;
  v_dis text;
  v_com text;
  v_desc text;
  u record;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'rating inválido';
  END IF;
  IF p_edad IS NULL OR p_edad < 12 OR p_edad > 110 THEN
    RAISE EXCEPTION 'edad inválida';
  END IF;
  IF p_sexo IS NULL OR p_sexo NOT IN ('f', 'm', 'x', 'prefiero_no_decir') THEN
    RAISE EXCEPTION 'sexo inválido';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL THEN
    RAISE EXCEPTION 'ubicación inválida';
  END IF;

  v_dep := trim(both from coalesce(p_departamento, ''));
  v_dis := trim(both from coalesce(p_distrito, ''));
  IF length(v_dep) < 2 OR length(v_dep) > 120 THEN
    RAISE EXCEPTION 'departamento inválido';
  END IF;
  IF length(v_dis) < 2 OR length(v_dis) > 120 THEN
    RAISE EXCEPTION 'distrito inválido';
  END IF;

  v_com := nullif(trim(both from coalesce(p_comentario, '')), '');
  IF v_com IS NOT NULL AND length(v_com) > 600 THEN
    RAISE EXCEPTION 'comentario demasiado largo';
  END IF;

  INSERT INTO public.atencion_satisfaccion_encuestas (
    rating, departamento, distrito, edad, sexo, lat, lng, comentario
  ) VALUES (
    p_rating, v_dep, v_dis, p_edad, p_sexo, p_lat, p_lng, v_com
  )
  RETURNING id INTO v_id;

  v_desc :=
    format(
      'Calificación %s/5 · %s · %s · edad %s · sexo %s.',
      p_rating::text,
      v_dep,
      v_dis,
      p_edad::text,
      p_sexo
    );
  IF v_com IS NOT NULL THEN
    v_desc := v_desc || E'\n\nComentario del cliente:\n' || left(v_com, 2000);
  END IF;

  BEGIN
    FOR u IN
      SELECT id
      FROM public.usuarios
      WHERE rol IN ('administracion', 'gerencia')
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id,
          title,
          description,
          type,
          is_read
        ) VALUES (
          u.id,
          'Encuesta de satisfacción',
          v_desc,
          'info',
          false
        );
      EXCEPTION
        WHEN OTHERS THEN
          RAISE WARNING 'notif satisfacción usuario %: %', u.id, SQLERRM;
      END;
    END LOOP;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'notif satisfacción: %', SQLERRM;
  END;

  RETURN json_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_entrada(p_id_usuario integer, p_fecha date DEFAULT NULL::date, p_hora_entrada timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS asistencia
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_fecha date;
  v_hora_entrada timestamptz;
  v_asistencia_id integer;
  v_result public.asistencia;
BEGIN
  v_fecha := COALESCE(p_fecha, CURRENT_DATE);
  v_hora_entrada := COALESCE(p_hora_entrada, now());

  INSERT INTO public.asistencia (id_usuario, fecha, hora_entrada)
  VALUES (p_id_usuario, v_fecha, v_hora_entrada)
  ON CONFLICT (id_usuario, fecha) DO UPDATE
  SET
    hora_entrada = EXCLUDED.hora_entrada,
    updated_at = now()
  RETURNING id INTO v_asistencia_id;

  SELECT * INTO v_result FROM public.asistencia WHERE id = v_asistencia_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_envio_archivos_qr(p_archivos jsonb, p_honeypot text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item jsonb;
  v_limpios jsonb := '[]'::jsonb;
  v_bytes bigint := 0;
  v_url text;
  v_nombre text;
  v_codigo text;
  v_id bigint;
  v_intentos integer := 0;
  v_resumen text;
BEGIN
  -- Bot: responde "ok" sin guardar nada.
  IF COALESCE(trim(p_honeypot), '') <> '' THEN
    RETURN json_build_object('ok', true, 'codigo', lpad((floor(random() * 10000))::int::text, 4, '0'));
  END IF;

  IF p_archivos IS NULL OR jsonb_typeof(p_archivos) <> 'array'
     OR jsonb_array_length(p_archivos) = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'No llegó ningún archivo');
  END IF;
  IF jsonb_array_length(p_archivos) > 10 THEN
    RETURN json_build_object('ok', false, 'error', 'Máximo 10 archivos por envío');
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_archivos) LOOP
    v_url := trim(COALESCE(v_item ->> 'url', ''));
    v_nombre := left(trim(COALESCE(v_item ->> 'nombre', '')), 300);
    -- Solo URLs del propio bucket, carpeta envios-qr (no se aceptan links externos).
    IF position('/storage/v1/object/public/archivos/envios-qr/' IN v_url) = 0
       OR v_url !~ '^https://' THEN
      RETURN json_build_object('ok', false, 'error', 'Archivo inválido');
    END IF;
    IF v_nombre = '' THEN v_nombre := 'archivo'; END IF;
    v_bytes := v_bytes + GREATEST(COALESCE((v_item ->> 'bytes')::bigint, 0), 0);
    v_limpios := v_limpios || jsonb_build_array(
      jsonb_build_object('url', v_url, 'nombre', v_nombre, 'bytes', (v_item ->> 'bytes')::bigint)
    );
  END LOOP;

  -- Freno anti-abuso: el QR es público y no identifica a nadie.
  IF (SELECT count(*) FROM public.envios_archivos_qr WHERE created_at > now() - interval '10 minutes') >= 40 THEN
    RETURN json_build_object('ok', false, 'error', 'Hay muchos envíos en este momento. Probá en unos minutos o pedí ayuda en el mostrador.');
  END IF;

  -- Código de 4 dígitos sin repetir entre los envíos de las últimas 24 h.
  LOOP
    v_codigo := lpad((floor(random() * 10000))::int::text, 4, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.envios_archivos_qr
      WHERE codigo = v_codigo AND created_at > now() - interval '24 hours'
    );
    v_intentos := v_intentos + 1;
    EXIT WHEN v_intentos > 50;
  END LOOP;

  INSERT INTO public.envios_archivos_qr (codigo, archivos, cantidad, bytes)
  VALUES (v_codigo, v_limpios, jsonb_array_length(v_limpios), v_bytes)
  RETURNING id INTO v_id;

  v_resumen := CASE
    WHEN jsonb_array_length(v_limpios) = 1 THEN (v_limpios -> 0 ->> 'nombre')
    ELSE jsonb_array_length(v_limpios)::text || ' archivos'
  END;

  INSERT INTO public.user_notifications (user_id, title, description, type, is_read, origen, related_id)
  SELECT
    u.id,
    'Archivos recibidos por QR · código ' || v_codigo,
    v_resumen,
    'info',
    false,
    'envio_archivos_qr',
    'envio-archivos-qr:' || v_id
  FROM public.usuarios u
  WHERE COALESCE(u.activo, true) = true
    AND u.rol = ANY (ARRAY[
      'administracion',
      'admin',
      'gerencia',
      'mostrador',
      'caja',
      'presupuestos',
      'diseno',
      'taller-grafico'
    ]);

  RETURN json_build_object('ok', true, 'codigo', v_codigo);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_historial_movimiento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  usuario_actual_id integer;
  usuario_actual_nombre varchar(255);
  estado_anterior_val varchar(50);
  estado_nuevo_val varchar(50);
  operario_anterior_val varchar(255);
  operario_nuevo_val varchar(255);
  sector_anterior_val varchar(100);
  sector_nuevo_val varchar(100);
  comentario_historial text;
  hay_cambio_importante boolean := false;
BEGIN
  BEGIN
    usuario_actual_nombre := current_setting('app.current_user_name', true);
  EXCEPTION WHEN OTHERS THEN
    usuario_actual_nombre := NULL;
  END;

  IF usuario_actual_nombre IS NULL OR usuario_actual_nombre = '' THEN
    usuario_actual_nombre := COALESCE(
      NULLIF(trim(NEW.operario_asignado), ''),
      NULLIF(trim(NEW.usuario_trabajando_nombre), ''),
      NULLIF(trim(NEW.nombre_creador), ''),
      'Sistema'
    );
  END IF;

  IF usuario_actual_nombre IS NOT NULL AND usuario_actual_nombre != 'Sistema' THEN
    SELECT id INTO usuario_actual_id
    FROM public.usuarios
    WHERE nombre = usuario_actual_nombre
    LIMIT 1;
  END IF;

  IF usuario_actual_id IS NULL THEN
    SELECT id INTO usuario_actual_id
    FROM public.usuarios
    ORDER BY id
    LIMIT 1;

    IF usuario_actual_id IS NULL THEN
      RETURN NEW;
    END IF;
  END IF;

  estado_anterior_val := OLD.estado;
  estado_nuevo_val := NEW.estado;
  operario_anterior_val := COALESCE(OLD.operario_asignado, '');
  operario_nuevo_val := COALESCE(NEW.operario_asignado, '');
  sector_anterior_val := COALESCE(OLD.sector, '');
  sector_nuevo_val := COALESCE(NEW.sector, '');

  comentario_historial := '';

  IF OLD.estado IS DISTINCT FROM NEW.estado THEN
    hay_cambio_importante := true;
    IF comentario_historial != '' THEN
      comentario_historial := comentario_historial || ' | ';
    END IF;
    comentario_historial := comentario_historial || 'Estado: ' || COALESCE(OLD.estado, 'N/A') || ' → ' || COALESCE(NEW.estado, 'N/A');
  END IF;

  IF trim(COALESCE(OLD.operario_asignado, '')) IS DISTINCT FROM trim(COALESCE(NEW.operario_asignado, '')) THEN
    hay_cambio_importante := true;
    IF comentario_historial != '' THEN
      comentario_historial := comentario_historial || ' | ';
    END IF;
    IF NEW.operario_asignado IS NULL OR trim(NEW.operario_asignado) = '' THEN
      comentario_historial := comentario_historial || 'Operario desasignado';
    ELSIF OLD.operario_asignado IS NULL OR trim(OLD.operario_asignado) = '' THEN
      comentario_historial := comentario_historial || 'Operario asignado: ' || trim(NEW.operario_asignado);
    ELSE
      comentario_historial := comentario_historial || 'Operario: ' || trim(OLD.operario_asignado) || ' → ' || trim(NEW.operario_asignado);
    END IF;

    IF NEW.operario_asignado IS NOT NULL AND trim(NEW.operario_asignado) != '' THEN
      usuario_actual_nombre := trim(NEW.operario_asignado);
      SELECT id INTO usuario_actual_id
      FROM public.usuarios
      WHERE nombre = usuario_actual_nombre
      LIMIT 1;
      IF usuario_actual_id IS NULL THEN
        SELECT id INTO usuario_actual_id
        FROM public.usuarios
        ORDER BY id
        LIMIT 1;
        IF usuario_actual_id IS NULL THEN
          RETURN NEW;
        END IF;
      END IF;
    END IF;
  END IF;

  IF OLD.sector IS DISTINCT FROM NEW.sector THEN
    hay_cambio_importante := true;
    IF comentario_historial != '' THEN
      comentario_historial := comentario_historial || ' | ';
    END IF;
    comentario_historial := comentario_historial || 'Sector: ' || COALESCE(OLD.sector, 'N/A') || ' → ' || COALESCE(NEW.sector, 'N/A');
  END IF;

  IF OLD.prioridad IS DISTINCT FROM NEW.prioridad THEN
    hay_cambio_importante := true;
    IF comentario_historial != '' THEN
      comentario_historial := comentario_historial || ' | ';
    END IF;
    comentario_historial := comentario_historial || 'Prioridad: ' || COALESCE(OLD.prioridad, 'N/A') || ' → ' || COALESCE(NEW.prioridad, 'N/A');
  END IF;

  IF hay_cambio_importante THEN
    INSERT INTO public.historial_movimientos (
      id_orden,
      id_usuario,
      nombre_usuario,
      estado_anterior,
      estado_nuevo,
      timestamp,
      comentario
    ) VALUES (
      NEW.id,
      usuario_actual_id,
      usuario_actual_nombre,
      estado_anterior_val,
      estado_nuevo_val,
      now(),
      CASE
        WHEN comentario_historial != '' THEN comentario_historial
        ELSE 'Cambio registrado'
      END
    );
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_marcacion_tablet(p_id_usuario integer, p_tipo text DEFAULT NULL::text, p_hora timestamp with time zone DEFAULT now(), p_foto_url text DEFAULT NULL::text, p_confianza numeric DEFAULT NULL::numeric, p_detalle text DEFAULT NULL::text, p_dispositivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_login text;
  v_activo boolean;
  v_nombre text;
  v_apellido text;
  v_fecha date;
  v_tipo text;
  v_entrada timestamptz;
  v_salida timestamptz;
  v_horas numeric(5, 2);
  v_esperada time;
  v_tolerancia integer := 15;
  v_tarde boolean := false;
  v_minutos_tarde integer := 0;
  v_tipo_registro text := 'normal';
  v_obs text;
  v_existe boolean;
  v_hora_argentina text;
BEGIN
  IF p_id_usuario IS NULL THEN
    RAISE EXCEPTION 'id_usuario requerido';
  END IF;

  SELECT u.nombre, COALESCE(u.activo, true)
  INTO v_login, v_activo
  FROM public.usuarios u
  WHERE u.id = p_id_usuario;

  IF v_login IS NULL THEN
    RAISE EXCEPTION 'Usuario no encontrado';
  END IF;
  IF NOT v_activo THEN
    RAISE EXCEPTION 'Usuario dado de baja: no puede marcar en el reloj';
  END IF;
  IF public.es_usuario_rrhh_generico(v_login) THEN
    RAISE EXCEPTION 'Cuenta no habilitada para marcación';
  END IF;

  SELECT l.nombre, l.apellido
  INTO v_nombre, v_apellido
  FROM public.legajos_empleados l
  WHERE l.id_usuario = p_id_usuario;

  v_fecha := (p_hora AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_hora_argentina := to_char(p_hora AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI');

  SELECT a.hora_entrada, a.hora_salida
  INTO v_entrada, v_salida
  FROM public.asistencia a
  WHERE a.id_usuario = p_id_usuario AND a.fecha = v_fecha;

  v_tipo := lower(trim(coalesce(p_tipo, '')));
  IF v_tipo NOT IN ('entrada', 'salida') THEN
    IF v_entrada IS NULL THEN
      v_tipo := 'entrada';
    ELSIF v_salida IS NULL THEN
      v_tipo := 'salida';
    ELSE
      RAISE EXCEPTION 'Ya completaste entrada y salida hoy (% / %).',
        to_char(v_entrada AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI'),
        to_char(v_salida AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI');
    END IF;
  END IF;

  IF v_tipo = 'entrada' AND v_entrada IS NOT NULL THEN
    RAISE EXCEPTION 'Ya registraste entrada hoy (%).', to_char(v_entrada AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI');
  END IF;

  IF v_tipo = 'salida' AND v_salida IS NOT NULL THEN
    RAISE EXCEPTION 'Ya registraste salida hoy (%).', to_char(v_salida AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI');
  END IF;

  v_esperada := public.obtener_hora_entrada_fijo_vigente(p_id_usuario, v_fecha);

  IF v_tipo = 'entrada' THEN
    IF v_esperada IS NOT NULL THEN
      v_minutos_tarde := GREATEST(
        0,
        (
          EXTRACT(EPOCH FROM ((p_hora AT TIME ZONE 'America/Argentina/Buenos_Aires')::time - v_esperada)) / 60
        )::integer - v_tolerancia
      );
      IF v_minutos_tarde > 0 THEN
        v_tarde := true;
        v_tipo_registro := 'tarde';
        v_obs := format('Tardanza %s min (tablet · horario base %s).', v_minutos_tarde, to_char(v_esperada, 'HH24:MI'));
      END IF;
    END IF;

    SELECT EXISTS(
      SELECT 1 FROM public.asistencia a
      WHERE a.id_usuario = p_id_usuario AND a.fecha = v_fecha
    ) INTO v_existe;

    IF v_existe THEN
      UPDATE public.asistencia
      SET
        hora_entrada = p_hora,
        tipo_registro = v_tipo_registro,
        observaciones = COALESCE(v_obs, observaciones),
        updated_at = now()
      WHERE id_usuario = p_id_usuario AND fecha = v_fecha;
    ELSE
      INSERT INTO public.asistencia (
        id_usuario, fecha, hora_entrada, hora_salida, horas_trabajadas,
        tipo_registro, observaciones, updated_at
      )
      VALUES (
        p_id_usuario, v_fecha, p_hora, NULL, NULL,
        v_tipo_registro, v_obs, now()
      );
    END IF;
  ELSE
    IF v_entrada IS NULL THEN
      RAISE EXCEPTION 'No hay entrada registrada hoy. Marcá entrada primero.';
    END IF;

    v_salida := p_hora;
    v_horas := round(
      (EXTRACT(EPOCH FROM (v_salida - v_entrada)) / 3600.0)::numeric,
      2
    );
    IF v_horas < 0 THEN
      v_horas := 0;
    END IF;

    UPDATE public.asistencia
    SET
      hora_salida = v_salida,
      horas_trabajadas = v_horas,
      updated_at = now()
    WHERE id_usuario = p_id_usuario AND fecha = v_fecha;
  END IF;

  INSERT INTO public.rrhh_reloj_tablet_marcaciones (
    id_usuario, tipo, marcado_at, foto_url,
    verificacion_confianza, verificacion_detalle, dispositivo_id
  )
  VALUES (
    p_id_usuario, v_tipo, p_hora, p_foto_url,
    p_confianza, p_detalle, p_dispositivo
  );

  RETURN jsonb_build_object(
    'id_usuario', p_id_usuario,
    'nombre', trim(coalesce(v_nombre, '') || ' ' || coalesce(v_apellido, '')),
    'login', v_login,
    'tipo', v_tipo,
    'fecha', v_fecha,
    'hora', p_hora,
    'hora_argentina', v_hora_argentina,
    'hora_esperada', CASE WHEN v_esperada IS NULL THEN NULL ELSE to_char(v_esperada, 'HH24:MI') END,
    'tarde', v_tarde,
    'minutos_tarde', v_minutos_tarde,
    'horas_trabajadas', v_horas,
    'mensaje', CASE
      WHEN v_tipo = 'entrada' AND v_tarde THEN format('Entrada registrada · %s min de tardanza (base %s)', v_minutos_tarde, to_char(v_esperada, 'HH24:MI'))
      WHEN v_tipo = 'entrada' AND v_esperada IS NOT NULL THEN format('Entrada registrada · a horario (base %s)', to_char(v_esperada, 'HH24:MI'))
      WHEN v_tipo = 'entrada' THEN 'Entrada registrada'
      ELSE format('Salida registrada · %s hs trabajadas', coalesce(v_horas::text, '0'))
    END
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_mp_checkout_preference(p_checkout_id uuid, p_preference_id character varying, p_init_point text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.mp_checkouts c
  SET
    mp_preference_id = NULLIF(trim(p_preference_id), ''),
    mp_init_point = NULLIF(trim(p_init_point), '')
  WHERE c.id = p_checkout_id
    AND c.estado = 'pendiente'
    AND c.expires_at >= now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado o vencido');
  END IF;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_mp_checkout_totem(p_checkout_id uuid, p_preference_id character varying, p_init_point text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.totem_impresion_checkouts c
  SET
    mp_preference_id = NULLIF(trim(p_preference_id), ''),
    mp_init_point = NULLIF(trim(p_init_point), '')
  WHERE c.id = p_checkout_id
    AND c.estado = 'pendiente'
    AND c.expires_at >= now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado o vencido');
  END IF;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_mp_preference_totem_impresion(p_solicitud_id bigint, p_preference_id character varying, p_init_point text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.totem_impresion_solicitudes s
  SET
    mp_preference_id = NULLIF(trim(p_preference_id), ''),
    mp_init_point = NULLIF(trim(p_init_point), '')
  WHERE s.id = p_solicitud_id
    AND s.estado_pago = 'pendiente';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Solicitud no encontrada o ya pagada');
  END IF;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_salida(p_id_usuario integer, p_fecha date DEFAULT NULL::date, p_hora_salida timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS asistencia
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_fecha date;
  v_hora_salida timestamptz;
  v_horas_trabajadas numeric;
  v_asistencia_id integer;
  v_result public.asistencia;
BEGIN
  v_fecha := COALESCE(p_fecha, CURRENT_DATE);
  v_hora_salida := COALESCE(p_hora_salida, now());

  -- Calcular horas trabajadas
  SELECT EXTRACT(EPOCH FROM (v_hora_salida - hora_entrada)) / 3600
  INTO v_horas_trabajadas
  FROM public.asistencia
  WHERE id_usuario = p_id_usuario AND fecha = v_fecha;

  INSERT INTO public.asistencia (id_usuario, fecha, hora_salida, horas_trabajadas)
  VALUES (p_id_usuario, v_fecha, v_hora_salida, v_horas_trabajadas)
  ON CONFLICT (id_usuario, fecha) DO UPDATE
  SET
    hora_salida = EXCLUDED.hora_salida,
    horas_trabajadas = EXCLUDED.horas_trabajadas,
    updated_at = now()
  RETURNING id INTO v_asistencia_id;

  SELECT * INTO v_result FROM public.asistencia WHERE id = v_asistencia_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_satisfaccion_entrega_public(p_numero_op text, p_rating smallint, p_comentario text DEFAULT NULL::text, p_cliente_nombre text DEFAULT NULL::text, p_orden_id bigint DEFAULT NULL::bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_op text;
  v_com text;
  v_cliente text;
BEGIN
  v_op := trim(both from coalesce(p_numero_op, ''));
  IF length(v_op) < 1 OR length(v_op) > 40 THEN
    RAISE EXCEPTION 'numero_op inválido';
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'rating inválido';
  END IF;

  v_com := nullif(trim(both from coalesce(p_comentario, '')), '');
  IF v_com IS NOT NULL AND length(v_com) > 500 THEN
    RAISE EXCEPTION 'comentario demasiado largo';
  END IF;

  v_cliente := nullif(trim(both from coalesce(p_cliente_nombre, '')), '');
  IF v_cliente IS NOT NULL AND length(v_cliente) > 200 THEN
    v_cliente := left(v_cliente, 200);
  END IF;

  INSERT INTO public.atencion_satisfaccion_entrega (
    numero_op, orden_id, cliente_nombre, rating, comentario, updated_at
  ) VALUES (
    v_op, p_orden_id, v_cliente, p_rating, v_com, now()
  )
  ON CONFLICT (numero_op) DO UPDATE SET
    rating = EXCLUDED.rating,
    comentario = EXCLUDED.comentario,
    cliente_nombre = COALESCE(EXCLUDED.cliente_nombre, atencion_satisfaccion_entrega.cliente_nombre),
    orden_id = COALESCE(EXCLUDED.orden_id, atencion_satisfaccion_entrega.orden_id),
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN json_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_tiempo_manual(p_id_orden integer, p_usuario_id integer, p_usuario_nombre character varying, p_hora_inicio time without time zone, p_hora_fin time without time zone, p_fecha date DEFAULT CURRENT_DATE, p_tiempo_minutos integer DEFAULT NULL::integer, p_descripcion text DEFAULT NULL::text, p_tipo_trabajo text DEFAULT 'diseno'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_new_id integer;
  v_tiempo_calculado integer;
BEGIN
  -- Calcular tiempo si no se proporciona
  IF p_tiempo_minutos IS NULL THEN
    v_tiempo_calculado := EXTRACT(EPOCH FROM (p_hora_fin::time - p_hora_inicio::time)) / 60;
  ELSE
    v_tiempo_calculado := p_tiempo_minutos;
  END IF;

  INSERT INTO public.tiempo_trabajo (
    id_orden,
    usuario_id,
    usuario_nombre,
    fecha,
    hora_inicio,
    hora_fin,
    tiempo_minutos,
    descripcion,
    tipo_trabajo
  )
  VALUES (
    p_id_orden,
    p_usuario_id,
    p_usuario_nombre,
    p_fecha,
    p_hora_inicio,
    p_hora_fin,
    v_tiempo_calculado,
    p_descripcion,
    p_tipo_trabajo
  )
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_vista_plataforma(p_usuario_id integer, p_client_session_id text, p_path text, p_title text DEFAULT NULL::text, p_referrer_path text DEFAULT NULL::text, p_visibility text DEFAULT NULL::text, p_viewport_w integer DEFAULT NULL::integer, p_viewport_h integer DEFAULT NULL::integer, p_meta jsonb DEFAULT '{}'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_session_id uuid;
  v_view_id bigint;
BEGIN
  IF p_usuario_id IS NULL OR p_client_session_id IS NULL OR p_path IS NULL THEN
    RAISE EXCEPTION 'parametros incompletos';
  END IF;

  SELECT id INTO v_session_id
  FROM public.platform_sessions
  WHERE usuario_id = p_usuario_id
    AND client_session_id = trim(p_client_session_id)
    AND ended_at IS NULL
  ORDER BY started_at DESC
  LIMIT 1;

  IF v_session_id IS NULL THEN
    v_session_id := public.abrir_sesion_plataforma(
      p_usuario_id, p_client_session_id, p_path, NULL, NULL, '{}'::jsonb, 'staff'
    );
  END IF;

  INSERT INTO public.platform_page_views (
    session_id, usuario_id, path, title, referrer_path, visibility, viewport_w, viewport_h, meta
  )
  VALUES (
    v_session_id, p_usuario_id, left(p_path, 500), left(p_title, 300), left(p_referrer_path, 500),
    p_visibility, p_viewport_w, p_viewport_h, COALESCE(p_meta, '{}'::jsonb)
  )
  RETURNING id INTO v_view_id;

  UPDATE public.platform_sessions
  SET last_seen_at = now(),
      page_view_count = page_view_count + 1
  WHERE id = v_session_id;

  BEGIN
    UPDATE public.usuarios SET last_seen = now() WHERE id = p_usuario_id;
  EXCEPTION WHEN undefined_column THEN
    NULL;
  END;

  RETURN v_view_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registro_salida_respeta_reserva_aprobada()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  d date;
  t time;
  reservante int;
BEGIN
  d := (timezone('America/Argentina/Buenos_Aires', NEW.hora_salida))::date;
  t := (timezone('America/Argentina/Buenos_Aires', NEW.hora_salida))::time;

  SELECT r.id_usuario INTO reservante
  FROM public.reservas_vehiculos_flota r
  WHERE r.id_vehiculo = NEW.id_vehiculo
    AND r.fecha = d
    AND r.estado = 'aprobada'
    AND t >= r.hora_desde
    AND t <= r.hora_hasta
  LIMIT 1;

  IF FOUND AND reservante IS NOT NULL AND reservante IS DISTINCT FROM NEW.id_usuario THEN
    RAISE EXCEPTION 'Reserva aprobada: este vehículo está reservado en ese horario para ese día por otro usuario.';
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registro_salida_solo_vehiculo_disponible()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  ep text;
  act boolean;
BEGIN
  SELECT COALESCE(v.estado_parque, 'disponible'), COALESCE(v.activo, true)
  INTO ep, act
  FROM public.vehiculos v
  WHERE v.id = NEW.id_vehiculo;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vehículo no encontrado';
  END IF;

  IF act = false OR ep <> 'disponible' THEN
    RAISE EXCEPTION 'El vehículo no está disponible para solicitar salida (estado: %)', ep;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remito_anular(p_actor_id integer, p_id_remito bigint, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_remito public.remitos%ROWTYPE;
  v_linea record;
  v_out jsonb;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para anular remitos';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'Indicá el motivo de la anulación';
  END IF;

  SELECT * INTO v_remito FROM public.remitos WHERE id = p_id_remito;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Remito % no encontrado', p_id_remito;
  END IF;
  IF v_remito.estado <> 'Emitido' THEN
    RAISE EXCEPTION 'El remito ya estaba anulado';
  END IF;

  IF v_remito.clase = 'Devolucion' THEN
    IF v_remito.id_venta IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtext('remito_venta:' || v_remito.id_venta));
    END IF;
    IF v_remito.id_op IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtext('remito_op:' || v_remito.id_op));
    END IF;
    FOR v_linea IN
      SELECT ri.descripcion, ri.cantidad, ri.cantidad_pedida,
        (SELECT COALESCE(SUM(CASE WHEN r2.clase = 'Devolucion' THEN -ri2.cantidad ELSE ri2.cantidad END), 0)
         FROM public.remitos_items ri2 JOIN public.remitos r2 ON r2.id = ri2.id_remito
         WHERE r2.estado = 'Emitido'
           AND ((ri.id_venta_item IS NOT NULL AND ri2.id_venta_item = ri.id_venta_item)
             OR (ri.id_op_linea IS NOT NULL AND ri2.id_op_linea = ri.id_op_linea))) AS entregado_neto
      FROM public.remitos_items ri
      WHERE ri.id_remito = p_id_remito AND ri.cantidad_pedida IS NOT NULL
    LOOP
      IF v_linea.entregado_neto + v_linea.cantidad > v_linea.cantidad_pedida THEN
        RAISE EXCEPTION 'No se puede anular la devolución: "%" ya se volvió a entregar. Anulá primero esa entrega.', v_linea.descripcion;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.remitos
  SET estado = 'Anulado', anulado_motivo = btrim(p_motivo), anulado_at = now(),
      anulado_por = p_actor_id, updated_at = now()
  WHERE id = p_id_remito AND estado = 'Emitido'
  RETURNING to_jsonb(remitos.*) INTO v_out;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remito_cai_guardar(p_actor_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint := NULLIF(p_payload->>'id', '')::bigint;
  v_pv integer := NULLIF(p_payload->>'punto_venta', '')::integer;
  v_cai text := regexp_replace(COALESCE(p_payload->>'cai', ''), '\s', '', 'g');
  v_vto date := NULLIF(p_payload->>'fecha_vencimiento', '')::date;
  v_desde integer := NULLIF(p_payload->>'numero_desde', '')::integer;
  v_hasta integer := NULLIF(p_payload->>'numero_hasta', '')::integer;
  v_activo boolean := COALESCE((p_payload->>'activo')::boolean, true);
  v_prev public.remitos_cai%ROWTYPE;
  v_min integer;
  v_max integer;
  v_out jsonb;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para configurar el CAI de remitos';
  END IF;
  IF v_pv IS NULL OR v_pv < 1 OR v_pv > 9999 THEN
    RAISE EXCEPTION 'Punto de venta inválido (1 a 9999)';
  END IF;
  IF v_cai !~ '^\d{14}$' THEN
    RAISE EXCEPTION 'El CAI debe tener 14 dígitos';
  END IF;
  IF v_vto IS NULL THEN
    RAISE EXCEPTION 'Indicá la fecha de vencimiento del CAI';
  END IF;
  IF v_desde IS NULL OR v_hasta IS NULL OR v_desde < 1 OR v_hasta < v_desde THEN
    RAISE EXCEPTION 'Rango de numeración inválido';
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT * INTO v_prev FROM public.remitos_cai WHERE id = v_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'CAI % no encontrado', v_id;
    END IF;
    SELECT MIN(numero), MAX(numero) INTO v_min, v_max
    FROM public.remitos WHERE tipo = 'R' AND cai = v_prev.cai;
    IF v_max IS NOT NULL THEN
      IF v_pv <> v_prev.punto_venta OR v_cai <> v_prev.cai THEN
        RAISE EXCEPTION 'Este CAI ya tiene remitos emitidos: no se puede cambiar el CAI ni el punto de venta';
      END IF;
      IF v_desde > v_min OR v_hasta < v_max THEN
        RAISE EXCEPTION 'El rango tiene que incluir los remitos ya emitidos (% a %)', v_min, v_max;
      END IF;
    END IF;
    UPDATE public.remitos_cai SET
      punto_venta = v_pv, cai = v_cai, fecha_vencimiento = v_vto,
      numero_desde = v_desde, numero_hasta = v_hasta, activo = v_activo,
      observaciones = NULLIF(btrim(p_payload->>'observaciones'), ''), updated_at = now()
    WHERE id = v_id
    RETURNING to_jsonb(remitos_cai.*) INTO v_out;
  ELSE
    INSERT INTO public.remitos_cai (punto_venta, cai, fecha_vencimiento, numero_desde, numero_hasta, activo, observaciones, id_usuario)
    VALUES (v_pv, v_cai, v_vto, v_desde, v_hasta, v_activo, NULLIF(btrim(p_payload->>'observaciones'), ''), p_actor_id)
    RETURNING to_jsonb(remitos_cai.*) INTO v_out;
  END IF;

  -- Dos CAI activos del mismo punto de venta no pueden superponer números.
  IF v_activo AND EXISTS (
    SELECT 1 FROM public.remitos_cai c
    WHERE c.activo AND c.punto_venta = v_pv AND c.id <> (v_out->>'id')::bigint
      AND c.numero_desde <= v_hasta AND c.numero_hasta >= v_desde
  ) THEN
    RAISE EXCEPTION 'El rango % a % se superpone con otro CAI activo del punto de venta %', v_desde, v_hasta, v_pv;
  END IF;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remito_crear(p_actor_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tipo text := upper(COALESCE(NULLIF(btrim(p_payload->>'tipo'), ''), 'X'));
  v_clase text := COALESCE(NULLIF(btrim(p_payload->>'clase'), ''), 'Entrega');
  v_id_venta integer := NULLIF(p_payload->>'id_venta', '')::integer;
  v_id_op integer := NULLIF(p_payload->>'id_op', '')::integer;
  v_pv integer := COALESCE(NULLIF(p_payload->>'punto_venta', '')::integer, 1);
  v_fecha date := COALESCE(NULLIF(p_payload->>'fecha_emision', '')::date, (timezone('America/Argentina/Buenos_Aires', now()))::date);
  v_venta public.ventas%ROWTYPE;
  v_cai public.remitos_cai%ROWTYPE;
  v_numero integer;
  v_ultima_fecha date;
  v_id bigint;
  v_item jsonb;
  v_orden integer := 0;
  v_cant numeric;
  v_pedida numeric;
  v_previa numeric;
  v_desc text;
  v_id_vi integer;
  v_id_ol integer;
  v_cliente text;
  v_documento text;
  v_domicilio text;
  v_out jsonb;
BEGIN
  IF p_actor_id IS NULL OR p_payload IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para emitir remitos';
  END IF;
  IF v_tipo NOT IN ('X', 'R') THEN
    RAISE EXCEPTION 'Tipo de remito inválido: %', v_tipo;
  END IF;
  IF v_clase NOT IN ('Entrega', 'Devolucion', 'Traslado') THEN
    RAISE EXCEPTION 'Clase de remito inválida: %', v_clase;
  END IF;
  IF jsonb_typeof(p_payload->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'items') = 0 THEN
    RAISE EXCEPTION 'El remito necesita al menos una línea';
  END IF;

  IF v_clase = 'Traslado' THEN
    IF v_id_venta IS NOT NULL OR v_id_op IS NOT NULL THEN
      RAISE EXCEPTION 'Un remito de traslado no va asociado a una venta ni a una OP';
    END IF;
    IF NULLIF(btrim(p_payload->>'deposito_origen'), '') IS NULL OR NULLIF(btrim(p_payload->>'deposito_destino'), '') IS NULL THEN
      RAISE EXCEPTION 'El traslado necesita depósito de origen y de destino';
    END IF;
  ELSIF v_clase = 'Devolucion' AND v_id_venta IS NULL AND v_id_op IS NULL THEN
    RAISE EXCEPTION 'La devolución tiene que indicar de qué venta u OP vuelve la mercadería';
  END IF;

  IF v_id_venta IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('remito_venta:' || v_id_venta));
    SELECT * INTO v_venta FROM public.ventas WHERE id = v_id_venta;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Venta % no encontrada', v_id_venta;
    END IF;
    IF v_venta.estado_pago = 'Cancelado' AND v_clase = 'Entrega' THEN
      RAISE EXCEPTION 'La venta % está cancelada: no se puede remitir', v_venta.numero_venta;
    END IF;
    IF v_id_op IS NULL THEN
      v_id_op := v_venta.id_op;
    END IF;
  END IF;
  IF v_id_op IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('remito_op:' || v_id_op));
  END IF;

  v_cliente := COALESCE(NULLIF(btrim(p_payload->>'cliente_nombre'), ''), v_venta.cliente_nombre);
  v_documento := COALESCE(NULLIF(btrim(p_payload->>'cliente_documento'), ''), v_venta.cliente_dni_cuit);
  v_domicilio := COALESCE(NULLIF(btrim(p_payload->>'cliente_domicilio'), ''), v_venta.cliente_direccion);
  IF v_cliente IS NULL OR btrim(v_cliente) = '' THEN
    RAISE EXCEPTION 'El remito necesita el nombre del destinatario';
  END IF;

  -- Numeración: una serie por tipo y punto de venta.
  PERFORM pg_advisory_xact_lock(hashtext('remito_serie:' || v_tipo || ':' || v_pv));

  IF v_tipo = 'R' THEN
    IF v_documento IS NULL OR btrim(v_documento) = '' THEN
      RAISE EXCEPTION 'El Remito R necesita el CUIT / DNI del destinatario';
    END IF;
    IF v_domicilio IS NULL OR btrim(v_domicilio) = '' THEN
      RAISE EXCEPTION 'El Remito R necesita el domicilio del destinatario';
    END IF;

    SELECT MAX(numero), MAX(fecha_emision) INTO v_numero, v_ultima_fecha
    FROM public.remitos WHERE tipo = 'R' AND punto_venta = v_pv;
    IF v_ultima_fecha IS NOT NULL AND v_fecha < v_ultima_fecha THEN
      RAISE EXCEPTION 'La fecha del Remito R no puede ser anterior a la del último emitido (%)', to_char(v_ultima_fecha, 'DD/MM/YYYY');
    END IF;
    v_numero := COALESCE(v_numero, 0) + 1;

    -- CAI activo, vigente a la fecha, cuyo rango contenga el próximo número
    -- (si el último número quedó antes del rango, se arranca en el "desde" del CAI).
    SELECT * INTO v_cai FROM public.remitos_cai c
    WHERE c.activo AND c.punto_venta = v_pv AND c.fecha_vencimiento >= v_fecha
      AND c.numero_hasta >= v_numero
    ORDER BY c.numero_desde
    LIMIT 1;
    IF NOT FOUND THEN
      IF EXISTS (SELECT 1 FROM public.remitos_cai c WHERE c.activo AND c.punto_venta = v_pv) THEN
        RAISE EXCEPTION 'El CAI del punto de venta % está vencido o se agotó su numeración: cargá el CAI nuevo', v_pv;
      END IF;
      RAISE EXCEPTION 'No hay CAI cargado para Remito R en el punto de venta %', v_pv;
    END IF;
    v_numero := GREATEST(v_numero, v_cai.numero_desde);
  ELSE
    SELECT COALESCE(MAX(numero), 0) + 1 INTO v_numero
    FROM public.remitos WHERE tipo = v_tipo AND punto_venta = v_pv;
  END IF;

  INSERT INTO public.remitos (
    tipo, clase, punto_venta, numero, cai, cai_vencimiento,
    id_venta, numero_venta, id_op, numero_op,
    cliente_nombre, cliente_documento, cliente_domicilio, cliente_telefono, cliente_condicion_iva,
    fecha_emision, fecha_entrega, entregado_a, dni_retira, transportista, transportista_cuit,
    domicilio_entrega, deposito_origen, deposito_destino, observaciones,
    id_usuario, usuario_nombre
  ) VALUES (
    v_tipo, v_clase, v_pv, v_numero,
    CASE WHEN v_tipo = 'R' THEN v_cai.cai END,
    CASE WHEN v_tipo = 'R' THEN v_cai.fecha_vencimiento END,
    v_id_venta, v_venta.numero_venta, v_id_op,
    COALESCE(NULLIF(p_payload->>'numero_op', ''), v_venta.numero_op),
    btrim(v_cliente),
    NULLIF(btrim(v_documento), ''),
    NULLIF(btrim(v_domicilio), ''),
    COALESCE(NULLIF(btrim(p_payload->>'cliente_telefono'), ''), v_venta.cliente_telefono),
    NULLIF(btrim(p_payload->>'cliente_condicion_iva'), ''),
    v_fecha,
    NULLIF(p_payload->>'fecha_entrega', '')::date,
    NULLIF(btrim(p_payload->>'entregado_a'), ''),
    NULLIF(btrim(p_payload->>'dni_retira'), ''),
    NULLIF(btrim(p_payload->>'transportista'), ''),
    NULLIF(btrim(p_payload->>'transportista_cuit'), ''),
    NULLIF(btrim(p_payload->>'domicilio_entrega'), ''),
    NULLIF(btrim(p_payload->>'deposito_origen'), ''),
    NULLIF(btrim(p_payload->>'deposito_destino'), ''),
    NULLIF(btrim(p_payload->>'observaciones'), ''),
    p_actor_id,
    NULLIF(btrim(p_payload->>'usuario_nombre'), '')
  ) RETURNING id INTO v_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload->'items') LOOP
    v_orden := v_orden + 1;
    v_cant := NULLIF(v_item->>'cantidad', '')::numeric;
    v_desc := NULLIF(btrim(v_item->>'descripcion'), '');
    v_id_vi := NULLIF(v_item->>'id_venta_item', '')::integer;
    v_id_ol := NULLIF(v_item->>'id_op_linea', '')::integer;
    v_pedida := NULL;
    v_previa := NULL;

    IF v_cant IS NULL OR v_cant <= 0 THEN
      RAISE EXCEPTION 'La línea % tiene una cantidad inválida', v_orden;
    END IF;
    IF v_id_vi IS NOT NULL AND v_id_ol IS NOT NULL THEN
      RAISE EXCEPTION 'La línea % apunta a la venta y a la OP a la vez', v_orden;
    END IF;
    IF v_clase = 'Devolucion' AND v_id_vi IS NULL AND v_id_ol IS NULL THEN
      RAISE EXCEPTION 'En una devolución cada línea tiene que ser de la venta o de la OP (línea %)', v_orden;
    END IF;

    -- "previa" = lo entregado neto (entregas − devoluciones) antes de este remito.
    IF v_id_vi IS NOT NULL THEN
      IF v_id_venta IS NULL THEN
        RAISE EXCEPTION 'La línea % es de una venta pero el remito no tiene venta', v_orden;
      END IF;
      SELECT vi.cantidad, COALESCE(v_desc, vi.descripcion) INTO v_pedida, v_desc
      FROM public.ventas_items vi WHERE vi.id = v_id_vi AND vi.id_venta = v_id_venta;
      IF v_pedida IS NULL THEN
        RAISE EXCEPTION 'La línea % no pertenece a la venta %', v_orden, v_venta.numero_venta;
      END IF;
      SELECT COALESCE(SUM(CASE WHEN r.clase = 'Devolucion' THEN -ri.cantidad ELSE ri.cantidad END), 0) INTO v_previa
      FROM public.remitos_items ri JOIN public.remitos r ON r.id = ri.id_remito
      WHERE ri.id_venta_item = v_id_vi AND r.estado = 'Emitido' AND r.id <> v_id;
    ELSIF v_id_ol IS NOT NULL THEN
      IF v_id_op IS NULL THEN
        RAISE EXCEPTION 'La línea % es de una OP pero el remito no tiene OP', v_orden;
      END IF;
      SELECT l.metros_cuadrados, COALESCE(v_desc, l.tipo) INTO v_pedida, v_desc
      FROM public.orden_lineas_m2 l WHERE l.id = v_id_ol AND l.id_orden = v_id_op;
      IF v_pedida IS NULL THEN
        RAISE EXCEPTION 'La línea % no pertenece a la OP del remito', v_orden;
      END IF;
      SELECT COALESCE(SUM(CASE WHEN r.clase = 'Devolucion' THEN -ri.cantidad ELSE ri.cantidad END), 0) INTO v_previa
      FROM public.remitos_items ri JOIN public.remitos r ON r.id = ri.id_remito
      WHERE ri.id_op_linea = v_id_ol AND r.estado = 'Emitido' AND r.id <> v_id;
    END IF;

    IF v_pedida IS NOT NULL THEN
      IF v_clase = 'Devolucion' THEN
        IF v_cant > v_previa THEN
          RAISE EXCEPTION 'La línea "%" devuelve % pero solo se entregaron %', v_desc, trim_scale(v_cant), trim_scale(GREATEST(v_previa, 0));
        END IF;
      ELSIF v_cant > v_pedida - v_previa THEN
        RAISE EXCEPTION 'La línea "%" supera lo pendiente (pedido %, ya remitido %, pendiente %)',
          v_desc, trim_scale(v_pedida), trim_scale(v_previa), trim_scale(GREATEST(v_pedida - v_previa, 0));
      END IF;
    END IF;
    IF v_desc IS NULL THEN
      RAISE EXCEPTION 'La línea % necesita descripción', v_orden;
    END IF;

    INSERT INTO public.remitos_items (
      id_remito, orden, id_venta_item, id_op_linea, codigo_articulo, descripcion, unidad,
      cantidad, cantidad_pedida, cantidad_previa, observaciones
    ) VALUES (
      v_id, v_orden, v_id_vi, v_id_ol,
      NULLIF(btrim(v_item->>'codigo_articulo'), ''), v_desc, NULLIF(btrim(v_item->>'unidad'), ''),
      v_cant, v_pedida, v_previa, NULLIF(btrim(v_item->>'observaciones'), '')
    );
  END LOOP;

  SELECT to_jsonb(r.*) || jsonb_build_object('items', COALESCE((
    SELECT jsonb_agg(to_jsonb(i.*) ORDER BY i.orden) FROM public.remitos_items i WHERE i.id_remito = r.id
  ), '[]'::jsonb)) INTO v_out
  FROM public.remitos r WHERE r.id = v_id;

  RETURN v_out;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.replicar_enlace_adjunto_a_grupo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  root_id integer;
BEGIN
  -- Evitar recursión: los INSERT generados por esta función vuelven a disparar el trigger.
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Determinar el root del grupo OP.
  SELECT
    CASE
      WHEN ot.es_duplicado = true AND ot.id_orden_original IS NOT NULL THEN ot.id_orden_original
      ELSE ot.id
    END
  INTO root_id
  FROM public.ordenes_trabajo ot
  WHERE ot.id = NEW.id_orden;

  IF root_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Replicar a todas las fichas del grupo (original + duplicadas), excepto la actual.
  INSERT INTO public.enlaces_adjuntos (id_orden, titulo, url, creado_en, es_evidencia_campo, origen_relevamiento)
  SELECT
    ot.id,
    NEW.titulo,
    NEW.url,
    NEW.creado_en,
    NEW.es_evidencia_campo,
    NEW.origen_relevamiento
  FROM public.ordenes_trabajo ot
  WHERE (ot.id = root_id OR ot.id_orden_original = root_id)
    AND ot.id <> NEW.id_orden
  ON CONFLICT (id_orden, url) DO NOTHING;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.resolver_solicitud_cuenta_corriente(p_id_cliente integer, p_accion text, p_id_usuario_revisor integer, p_motivo_rechazo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.clientes_cuenta_corriente%ROWTYPE;
  v_nuevo_estado text;
  v_revisor_nombre text;
  v_estado_efectivo text;
BEGIN
  IF NOT public._cc_usuario_es_admin(p_id_usuario_revisor) THEN
    RAISE EXCEPTION 'Solo administracion o gerencia puede aprobar o rechazar' USING ERRCODE = 'P0001';
  END IF;

  IF lower(trim(p_accion)) NOT IN ('aprobar', 'rechazar') THEN
    RAISE EXCEPTION 'Accion invalida. Use aprobar o rechazar.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_row FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud no encontrada' USING ERRCODE = 'P0001';
  END IF;

  v_estado_efectivo := COALESCE(
    v_row.estado,
    CASE WHEN v_row.alta_completa THEN 'aprobada' ELSE 'pendiente' END
  );

  IF v_estado_efectivo <> 'pendiente' THEN
    RAISE EXCEPTION 'La solicitud ya fue resuelta' USING ERRCODE = 'P0001';
  END IF;

  v_nuevo_estado := CASE WHEN lower(trim(p_accion)) = 'aprobar' THEN 'aprobada' ELSE 'rechazada' END;

  IF v_nuevo_estado = 'rechazada' AND coalesce(trim(p_motivo_rechazo), '') = '' THEN
    RAISE EXCEPTION 'Indique el motivo del rechazo' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.clientes_cuenta_corriente SET
    estado = v_nuevo_estado,
    id_usuario_revisor = p_id_usuario_revisor,
    revisado_at = now(),
    motivo_rechazo = CASE WHEN v_nuevo_estado = 'rechazada' THEN trim(p_motivo_rechazo) ELSE NULL END,
    updated_at = now()
  WHERE id_cliente = p_id_cliente
  RETURNING * INTO v_row;

  IF v_nuevo_estado = 'aprobada' THEN
    BEGIN
      PERFORM public.cc_sincronizar_ventas_cliente(p_id_cliente);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
      PERFORM public.actualizar_scoring_cc(p_id_cliente, p_id_usuario_revisor, NULL, NULL, NULL, true);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;

  IF v_row.id_usuario_solicita IS NOT NULL THEN
    SELECT nombre INTO v_revisor_nombre FROM public.usuarios WHERE id = p_id_usuario_revisor;
    BEGIN
      INSERT INTO public.user_notifications (user_id, type, title, description, is_read)
      VALUES (
        v_row.id_usuario_solicita,
        CASE WHEN v_nuevo_estado = 'aprobada' THEN 'success' ELSE 'warning' END,
        CASE WHEN v_nuevo_estado = 'aprobada' THEN 'Cuenta corriente aprobada' ELSE 'Cuenta corriente rechazada' END,
        CASE WHEN v_nuevo_estado = 'aprobada' THEN
          'Tu solicitud para ' || COALESCE(v_row.razon_social, 'el cliente') || ' fue aprobada por ' || COALESCE(v_revisor_nombre, 'administracion') || '.'
        ELSE
          'Tu solicitud para ' || COALESCE(v_row.razon_social, 'el cliente') || ' fue rechazada. Motivo: ' || COALESCE(trim(p_motivo_rechazo), '-')
        END,
        false
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'id_cliente', v_row.id_cliente,
    'estado', v_row.estado,
    'razon_social', v_row.razon_social
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.responder_intercambio_turno_menu(p_id_intercambio bigint, p_id_usuario integer, p_accion text)
 RETURNS menu_intercambios_turno
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.menu_intercambios_turno%ROWTYPE;
  v_menu public.menus_diarios;
  v_fecha_argentina date;
  t_sol smallint;
  t_dst smallint;
  v_title text;
  v_desc text;
  v_nombre_destino text;
BEGIN
  IF p_accion IS NULL OR trim(p_accion) = '' THEN
    RAISE EXCEPTION 'Acción inválida';
  END IF;
  p_accion := lower(trim(p_accion));
  IF p_accion NOT IN ('aceptar', 'rechazar', 'cancelar') THEN
    RAISE EXCEPTION 'Acción debe ser aceptar, rechazar o cancelar';
  END IF;

  SELECT * INTO v_row FROM public.menu_intercambios_turno WHERE id = p_id_intercambio FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud no encontrada';
  END IF;
  IF v_row.estado <> 'pendiente' THEN
    RAISE EXCEPTION 'Esta solicitud ya fue procesada';
  END IF;

  SELECT * INTO v_menu FROM public.menus_diarios WHERE id = v_row.id_menu;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menú no encontrado';
  END IF;

  v_fecha_argentina := public.get_argentina_date();
  IF v_menu.fecha <> v_fecha_argentina THEN
    RAISE EXCEPTION 'Esta solicitud ya no es válida (no es el día del menú)';
  END IF;

  IF p_accion = 'cancelar' THEN
    IF p_id_usuario <> v_row.id_solicita THEN
      RAISE EXCEPTION 'Solo quien solicitó puede cancelar';
    END IF;
    UPDATE public.menu_intercambios_turno
    SET estado = 'cancelada', updated_at = now()
    WHERE id = p_id_intercambio
    RETURNING * INTO v_row;
    RETURN v_row;
  END IF;

  IF p_accion IN ('aceptar', 'rechazar') THEN
    IF p_id_usuario <> v_row.id_destino THEN
      RAISE EXCEPTION 'Solo quien recibió la solicitud puede aceptar o rechazar';
    END IF;
  END IF;

  IF p_accion = 'rechazar' THEN
    UPDATE public.menu_intercambios_turno
    SET estado = 'rechazada', updated_at = now()
    WHERE id = p_id_intercambio
    RETURNING * INTO v_row;

    BEGIN
      INSERT INTO public.user_notifications (user_id, type, title, description, is_read)
      VALUES (
        v_row.id_solicita,
        'info',
        'Intercambio de turno',
        'Tu solicitud de intercambio de turno de almuerzo fue rechazada.',
        false
      );
    EXCEPTION WHEN undefined_table THEN NULL;
    WHEN OTHERS THEN NULL;
    END;

    RETURN v_row;
  END IF;

  -- aceptar
  SELECT turno_almuerzo INTO t_sol
  FROM public.menu_selecciones
  WHERE id_menu = v_row.id_menu AND id_usuario = v_row.id_solicita;
  SELECT turno_almuerzo INTO t_dst
  FROM public.menu_selecciones
  WHERE id_menu = v_row.id_menu AND id_usuario = v_row.id_destino;

  IF t_sol IS NULL OR t_dst IS NULL THEN
    RAISE EXCEPTION 'Ya no hay selección de menú para uno de los usuarios';
  END IF;

  IF t_sol = t_dst THEN
    UPDATE public.menu_intercambios_turno
    SET estado = 'aceptada', updated_at = now()
    WHERE id = p_id_intercambio
    RETURNING * INTO v_row;
    RETURN v_row;
  END IF;

  -- Intercambio uno a uno: los cupos por turno no cambian (solo se permutan dos personas).

  UPDATE public.menu_selecciones
  SET turno_almuerzo = t_dst, fecha_seleccion = now()
  WHERE id_menu = v_row.id_menu AND id_usuario = v_row.id_solicita;

  UPDATE public.menu_selecciones
  SET turno_almuerzo = t_sol, fecha_seleccion = now()
  WHERE id_menu = v_row.id_menu AND id_usuario = v_row.id_destino;

  UPDATE public.menu_intercambios_turno
  SET estado = 'aceptada', updated_at = now()
  WHERE id = p_id_intercambio
  RETURNING * INTO v_row;

  SELECT nombre INTO v_nombre_destino FROM public.usuarios WHERE id = v_row.id_destino;
  v_title := 'Intercambio de turno confirmado';
  v_desc := COALESCE(trim(v_nombre_destino), 'Tu compañero') ||
    ' aceptó el intercambio. Ya tenés el nuevo turno de almuerzo en el menú del día.';

  BEGIN
    INSERT INTO public.user_notifications (user_id, type, title, description, is_read)
    VALUES (v_row.id_solicita, 'info', v_title, v_desc, false);
  EXCEPTION WHEN undefined_table THEN NULL;
  WHEN OTHERS THEN NULL;
  END;

  RETURN v_row;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_importar_postulaciones_legacy(p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r jsonb;
  n integer := 0;
BEGIN
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RETURN 0;
  END IF;

  FOR r IN SELECT value FROM jsonb_array_elements(p_rows) AS t(value)
  LOOP
    INSERT INTO public.rrhh_postulaciones (
      legacy_id, nombre, email, telefono, puesto, categoria_puesto, mensaje,
      cv_url, cv_nombre, cv_mime, estado, notas_rrhh, metadata_ia, created_at, updated_at
    ) VALUES (
      (r->>'legacy_id')::integer,
      r->>'nombre',
      lower(r->>'email'),
      nullif(r->>'telefono', ''),
      coalesce(nullif(r->>'puesto', ''), 'Otro'),
      nullif(r->>'categoria_puesto', ''),
      nullif(r->>'mensaje', ''),
      r->>'cv_url',
      r->>'cv_nombre',
      r->>'cv_mime',
      coalesce(r->>'estado', 'nuevo'),
      nullif(r->>'notas_rrhh', ''),
      coalesce(r->'metadata_ia', '{}'::jsonb),
      coalesce((r->>'created_at')::timestamptz, now()),
      coalesce((r->>'updated_at')::timestamptz, now())
    )
    ON CONFLICT (legacy_id) DO NOTHING;
    n := n + 1;
  END LOOP;

  RETURN n;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_onboarding_iniciar(p_id_usuario integer, p_id_plantilla bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plantilla bigint;
  v_instancia bigint;
  v_row public.rrhh_onboarding_instancias%ROWTYPE;
BEGIN
  IF p_id_plantilla IS NOT NULL THEN
    v_plantilla := p_id_plantilla;
  ELSE
    SELECT id INTO v_plantilla
    FROM public.rrhh_onboarding_plantillas
    WHERE activo
    ORDER BY id
    LIMIT 1;
  END IF;

  IF v_plantilla IS NULL THEN
    RAISE EXCEPTION 'No hay plantilla de onboarding activa';
  END IF;

  INSERT INTO public.rrhh_onboarding_instancias (id_usuario, id_plantilla, estado)
  VALUES (p_id_usuario, v_plantilla, 'en_curso')
  ON CONFLICT (id_usuario) DO UPDATE
    SET id_plantilla = EXCLUDED.id_plantilla
  RETURNING id INTO v_instancia;

  INSERT INTO public.rrhh_onboarding_progreso (id_instancia, id_item, hecho)
  SELECT v_instancia, i.id, false
  FROM public.rrhh_onboarding_items i
  WHERE i.id_plantilla = v_plantilla
  ON CONFLICT (id_instancia, id_item) DO NOTHING;

  SELECT * INTO v_row FROM public.rrhh_onboarding_instancias WHERE id = v_instancia;
  RETURN to_jsonb(v_row);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulacion_actualizar_estado(p_usuario_id integer, p_id bigint, p_estado text, p_notas_rrhh text DEFAULT NULL::text, p_entrevista_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_id_usuario integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.rrhh_postulaciones%ROWTYPE;
  v_prev_entrevista timestamptz;
BEGIN
  IF NOT public._rrhh_es_gestor_postulaciones(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF p_estado NOT IN ('nuevo', 'en_revision', 'entrevista', 'oferta', 'ingresado', 'descartado') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;

  SELECT entrevista_at INTO v_prev_entrevista
  FROM public.rrhh_postulaciones
  WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Postulación no encontrada';
  END IF;

  IF p_estado = 'entrevista' AND p_entrevista_at IS NULL AND v_prev_entrevista IS NULL THEN
    RAISE EXCEPTION 'Fecha de entrevista requerida';
  END IF;

  UPDATE public.rrhh_postulaciones
     SET estado = p_estado,
         notas_rrhh = coalesce(nullif(trim(p_notas_rrhh), ''), notas_rrhh),
         revisado_por = p_usuario_id,
         revisado_at = now(),
         updated_at = now(),
         entrevista_at = CASE
           WHEN p_estado = 'entrevista' AND p_entrevista_at IS NOT NULL THEN p_entrevista_at
           WHEN p_estado = 'entrevista' THEN entrevista_at
           WHEN p_entrevista_at IS NOT NULL THEN p_entrevista_at
           ELSE entrevista_at
         END,
         oferta_at = CASE
           WHEN p_estado = 'oferta' THEN coalesce(oferta_at, now())
           ELSE oferta_at
         END,
         ingresado_at = CASE
           WHEN p_estado = 'ingresado' THEN coalesce(ingresado_at, now())
           ELSE ingresado_at
         END,
         id_usuario = CASE
           WHEN p_id_usuario IS NOT NULL THEN p_id_usuario
           ELSE id_usuario
         END
   WHERE id = p_id
   RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Postulación no encontrada';
  END IF;

  RETURN to_jsonb(v_row);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulacion_es_diseno(p_puesto text, p_categoria text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT
    lower(coalesce(p_categoria, '')) LIKE '%dise%'
    OR lower(coalesce(p_puesto, '')) LIKE '%diseñ%'
    OR lower(coalesce(p_puesto, '')) LIKE '%disen%'
    OR lower(coalesce(p_puesto, '')) LIKE '%diseñador%'
    OR lower(coalesce(p_puesto, '')) LIKE '%disenador%';
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulacion_set_metadata_ia(p_id bigint, p_metadata jsonb, p_score numeric DEFAULT NULL::numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.rrhh_postulaciones
     SET metadata_ia = coalesce(p_metadata, '{}'::jsonb),
         score_ia = p_score,
         updated_at = now()
   WHERE id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulaciones_contar(p_usuario_id integer, p_busqueda text DEFAULT NULL::text, p_estado text DEFAULT NULL::text, p_puesto text DEFAULT NULL::text, p_tipo text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_busqueda text;
  v_tipo text;
  v_total integer;
BEGIN
  IF NOT public._rrhh_es_gestor_postulaciones(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  v_busqueda := nullif(trim(p_busqueda), '');
  v_tipo := lower(nullif(trim(p_tipo), ''));

  SELECT COUNT(*)::integer INTO v_total
  FROM public.rrhh_postulaciones p
  WHERE (p_estado IS NULL OR p_estado = '' OR p.estado = p_estado)
    AND (p_puesto IS NULL OR p_puesto = '' OR p.puesto = p_puesto)
    AND (
      v_tipo IS NULL
      OR (v_tipo = 'cv' AND coalesce(trim(p.cv_url), '') <> '')
      OR (v_tipo = 'formulario' AND coalesce(p.metadata_ia->>'tipo', '') = 'formulario_externo')
    )
    AND (
      v_busqueda IS NULL
      OR p.nombre ILIKE '%' || v_busqueda || '%'
      OR p.email ILIKE '%' || v_busqueda || '%'
      OR p.puesto ILIKE '%' || v_busqueda || '%'
      OR coalesce(p.mensaje, '') ILIKE '%' || v_busqueda || '%'
      OR coalesce(p.metadata_ia->>'resumen', '') ILIKE '%' || v_busqueda || '%'
    );

  RETURN coalesce(v_total, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulaciones_funnel(p_usuario_id integer, p_tipo text DEFAULT NULL::text, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tipo text;
BEGIN
  IF NOT public._rrhh_es_gestor_postulaciones(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  v_tipo := lower(nullif(trim(p_tipo), ''));

  RETURN (
    SELECT jsonb_build_object(
      'postulan', COUNT(*)::integer,
      'en_revision', COUNT(*) FILTER (WHERE p.estado = 'en_revision' OR p.revisado_at IS NOT NULL)::integer,
      'entrevista', COUNT(*) FILTER (WHERE p.entrevista_at IS NOT NULL OR p.estado IN ('entrevista', 'oferta', 'ingresado'))::integer,
      'oferta', COUNT(*) FILTER (WHERE p.oferta_at IS NOT NULL OR p.estado IN ('oferta', 'ingresado'))::integer,
      'ingresado', COUNT(*) FILTER (WHERE p.ingresado_at IS NOT NULL OR p.estado = 'ingresado')::integer,
      'descartado', COUNT(*) FILTER (WHERE p.estado = 'descartado')::integer
    )
    FROM public.rrhh_postulaciones p
    WHERE (p_fecha_desde IS NULL OR p.created_at::date >= p_fecha_desde)
      AND (p_fecha_hasta IS NULL OR p.created_at::date <= p_fecha_hasta)
      AND (
        v_tipo IS NULL
        OR (v_tipo = 'cv' AND coalesce(trim(p.cv_url), '') <> '')
        OR (v_tipo = 'formulario' AND coalesce(p.metadata_ia->>'tipo', '') = 'formulario_externo')
      )
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_postulaciones_listar(p_usuario_id integer, p_busqueda text DEFAULT NULL::text, p_estado text DEFAULT NULL::text, p_puesto text DEFAULT NULL::text, p_limite integer DEFAULT 50, p_offset integer DEFAULT 0, p_tipo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_busqueda text;
  v_tipo text;
BEGIN
  IF NOT public._rrhh_es_gestor_postulaciones(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  v_busqueda := nullif(trim(p_busqueda), '');
  v_tipo := lower(nullif(trim(p_tipo), ''));

  RETURN coalesce(
    (
      SELECT jsonb_agg(row_to_json(s)::jsonb ORDER BY s.created_at DESC)
      FROM (
        SELECT
          p.id,
          p.legacy_id,
          p.nombre,
          p.email,
          p.telefono,
          p.puesto,
          p.categoria_puesto,
          left(coalesce(p.mensaje, ''), 500) AS mensaje,
          p.cv_url,
          p.cv_nombre,
          p.cv_mime,
          p.estado,
          public._rrhh_metadata_ia_lista(p.metadata_ia) AS metadata_ia,
          p.score_ia,
          p.notas_rrhh,
          p.created_at,
          p.updated_at,
          p.revisado_por,
          p.revisado_at,
          p.entrevista_at,
          p.oferta_at,
          p.ingresado_at,
          p.id_usuario
        FROM public.rrhh_postulaciones p
        WHERE (p_estado IS NULL OR p_estado = '' OR p.estado = p_estado)
          AND (p_puesto IS NULL OR p_puesto = '' OR p.puesto = p_puesto)
          AND (
            v_tipo IS NULL
            OR (v_tipo = 'cv' AND coalesce(trim(p.cv_url), '') <> '')
            OR (v_tipo = 'formulario' AND coalesce(p.metadata_ia->>'tipo', '') = 'formulario_externo')
          )
          AND (
            v_busqueda IS NULL
            OR p.nombre ILIKE '%' || v_busqueda || '%'
            OR p.email ILIKE '%' || v_busqueda || '%'
            OR p.puesto ILIKE '%' || v_busqueda || '%'
            OR coalesce(p.mensaje, '') ILIKE '%' || v_busqueda || '%'
            OR coalesce(p.metadata_ia->>'resumen', '') ILIKE '%' || v_busqueda || '%'
          )
        ORDER BY p.created_at DESC
        LIMIT greatest(1, least(coalesce(p_limite, 50), 100))
        OFFSET greatest(0, coalesce(p_offset, 0))
      ) s
    ),
    '[]'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_asignar(p_usuario_id integer, p_id_prueba uuid, p_ids_usuarios integer[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid integer;
  n integer := 0;
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  IF p_id_prueba IS NULL OR p_ids_usuarios IS NULL THEN
    RAISE EXCEPTION 'Datos inválidos';
  END IF;

  FOREACH uid IN ARRAY p_ids_usuarios
  LOOP
    IF uid IS NULL THEN
      CONTINUE;
    END IF;
    BEGIN
      INSERT INTO public.pruebas_asignaciones (id_prueba, id_usuario, estado)
      VALUES (p_id_prueba, uid, 'pendiente');
      n := n + 1;
    EXCEPTION WHEN unique_violation THEN
      NULL;
    END;
  END LOOP;

  RETURN n;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_calificar_desarrollo(p_usuario_id integer, p_id_asignacion uuid, p_id_pregunta uuid, p_puntos numeric)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tipo text;
  v_max_p numeric;
  v_estado text;
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT a.estado INTO v_estado
  FROM public.pruebas_asignaciones a
  WHERE a.id = p_id_asignacion;

  IF v_estado IS DISTINCT FROM 'finalizada' THEN
    RAISE EXCEPTION 'La prueba debe estar finalizada';
  END IF;

  SELECT pq.tipo, pq.puntos INTO v_tipo, v_max_p
  FROM public.pruebas_respuestas r
  JOIN public.pruebas_preguntas pq ON pq.id = r.id_pregunta
  WHERE r.id_asignacion = p_id_asignacion AND r.id_pregunta = p_id_pregunta;

  IF v_tipo IS DISTINCT FROM 'desarrollo' THEN
    RAISE EXCEPTION 'Solo preguntas de desarrollo';
  END IF;

  IF p_puntos < 0 OR p_puntos > v_max_p THEN
    RAISE EXCEPTION 'Puntos fuera de rango (0 - %)', v_max_p;
  END IF;

  UPDATE public.pruebas_respuestas r
  SET puntos_obtenidos = p_puntos
  WHERE r.id_asignacion = p_id_asignacion AND r.id_pregunta = p_id_pregunta;

  PERFORM public._prueba_recalcular_asignacion(p_id_asignacion);
  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_eliminar(p_usuario_id integer, p_id_prueba uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  IF p_id_prueba IS NULL THEN
    RAISE EXCEPTION 'Prueba requerida';
  END IF;

  DELETE FROM public.pruebas_conocimiento WHERE id = p_id_prueba;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Prueba no encontrada';
  END IF;
  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_guardar(p_usuario_id integer, p_id_prueba uuid, p_titulo text, p_descripcion text, p_tiempo_total_segundos integer, p_porcentaje_aprobacion integer, p_preguntas jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  rec jsonb;
  v_tiene_asignaciones boolean;
  v_porc integer;
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  IF p_titulo IS NULL OR trim(p_titulo) = '' THEN
    RAISE EXCEPTION 'Título requerido';
  END IF;

  v_porc := COALESCE(p_porcentaje_aprobacion, 60);
  IF v_porc < 1 OR v_porc > 100 THEN
    RAISE EXCEPTION 'Porcentaje de aprobación inválido (1-100)';
  END IF;

  IF p_id_prueba IS NULL THEN
    INSERT INTO public.pruebas_conocimiento (titulo, descripcion, tiempo_total_segundos, id_creador, porcentaje_aprobacion)
    VALUES (
      trim(p_titulo),
      NULLIF(trim(COALESCE(p_descripcion, '')), ''),
      p_tiempo_total_segundos,
      p_usuario_id,
      v_porc
    )
    RETURNING id INTO v_id;
  ELSE
    v_id := p_id_prueba;
    SELECT EXISTS (SELECT 1 FROM public.pruebas_asignaciones WHERE id_prueba = v_id)
    INTO v_tiene_asignaciones;

    IF v_tiene_asignaciones THEN
      UPDATE public.pruebas_conocimiento
      SET
        titulo = trim(p_titulo),
        descripcion = NULLIF(trim(COALESCE(p_descripcion, '')), ''),
        tiempo_total_segundos = p_tiempo_total_segundos,
        porcentaje_aprobacion = v_porc,
        updated_at = now()
      WHERE id = v_id;
      RETURN v_id;
    END IF;

    UPDATE public.pruebas_conocimiento
    SET
      titulo = trim(p_titulo),
      descripcion = NULLIF(trim(COALESCE(p_descripcion, '')), ''),
      tiempo_total_segundos = p_tiempo_total_segundos,
      porcentaje_aprobacion = v_porc,
      updated_at = now()
    WHERE id = v_id;

    DELETE FROM public.pruebas_preguntas WHERE id_prueba = v_id;
  END IF;

  IF p_preguntas IS NOT NULL AND jsonb_typeof(p_preguntas) = 'array' THEN
    FOR rec IN SELECT * FROM jsonb_array_elements(p_preguntas)
    LOOP
      INSERT INTO public.pruebas_preguntas (
        id_prueba, orden, texto, tipo, tiempo_segundos, opciones, indice_correcto, puntos
      )
      VALUES (
        v_id,
        COALESCE((rec->>'orden')::integer, 0),
        trim(COALESCE(rec->>'texto', '')),
        COALESCE(rec->>'tipo', 'desarrollo'),
        CASE WHEN rec ? 'tiempo_segundos' AND (rec->>'tiempo_segundos') <> '' THEN (rec->>'tiempo_segundos')::integer ELSE NULL END,
        COALESCE(rec->'opciones', '[]'::jsonb),
        CASE WHEN rec ? 'indice_correcto' AND (rec->>'indice_correcto') <> '' THEN (rec->>'indice_correcto')::integer ELSE NULL END,
        GREATEST(0.01, COALESCE((rec->>'puntos')::numeric, 1))
      );
    END LOOP;
  END IF;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_obtener(p_usuario_id integer, p_id_prueba uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', p.id,
      'titulo', p.titulo,
      'descripcion', p.descripcion,
      'tiempo_total_segundos', p.tiempo_total_segundos,
      'porcentaje_aprobacion', p.porcentaje_aprobacion,
      'preguntas', COALESCE(
        (
          SELECT jsonb_agg(s.row_json)
          FROM (
            SELECT
              jsonb_build_object(
                'id', pp.id,
                'orden', pp.orden,
                'texto', pp.texto,
                'tipo', pp.tipo,
                'tiempo_segundos', pp.tiempo_segundos,
                'puntos', pp.puntos,
                'opciones', pp.opciones,
                'indice_correcto', pp.indice_correcto
              ) AS row_json
            FROM public.pruebas_preguntas pp
            WHERE pp.id_prueba = p.id
            ORDER BY pp.orden, pp.created_at
          ) s
        ),
        '[]'::jsonb
      )
    )
    FROM public.pruebas_conocimiento p
    WHERE p.id = p_id_prueba
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_prueba_resultados(p_usuario_id integer, p_id_prueba uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_prueba jsonb;
  v_asigs jsonb;
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT jsonb_build_object(
    'id', p.id,
    'titulo', p.titulo,
    'descripcion', p.descripcion,
    'tiempo_total_segundos', p.tiempo_total_segundos,
    'porcentaje_aprobacion', p.porcentaje_aprobacion,
    'preguntas', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', pp.id,
            'orden', pp.orden,
            'texto', pp.texto,
            'tipo', pp.tipo,
            'tiempo_segundos', pp.tiempo_segundos,
            'puntos', pp.puntos,
            'opciones', pp.opciones,
            'indice_correcto', pp.indice_correcto
          )
        )
        FROM (
          SELECT * FROM public.pruebas_preguntas pp2
          WHERE pp2.id_prueba = p.id
          ORDER BY pp2.orden, pp2.created_at
        ) pp
      ),
      '[]'::jsonb
    )
  )
  INTO v_prueba
  FROM public.pruebas_conocimiento p
  WHERE p.id = p_id_prueba;

  IF v_prueba IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id_asignacion', x.id,
        'id_usuario', x.id_usuario,
        'nombre_usuario', x.nombre_usuario,
        'estado', x.estado,
        'iniciado_at', x.iniciado_at,
        'finalizado_at', x.finalizado_at,
        'tiempo_limite_fin', x.tiempo_limite_fin,
        'puntaje_obtenido', x.puntaje_obtenido,
        'puntaje_maximo', x.puntaje_maximo,
        'aprobado', x.aprobado,
        'calificacion_pendiente', x.calificacion_pendiente,
        'respuestas_count', x.respuestas_count,
        'respuestas', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id_pregunta', r.id_pregunta,
                'pregunta_texto', pq.texto,
                'tipo', pq.tipo,
                'puntos_pregunta', pq.puntos,
                'puntos_obtenidos', r.puntos_obtenidos,
                'respuesta_texto', r.respuesta_texto,
                'opcion_elegida', r.opcion_elegida,
                'opciones', pq.opciones,
                'indice_correcto', pq.indice_correcto,
                'es_correcta_mc', CASE
                  WHEN pq.tipo = 'multiple_choice' THEN (r.opcion_elegida IS NOT NULL AND r.opcion_elegida = pq.indice_correcto)
                  ELSE NULL
                END,
                'requiere_calificacion', pq.tipo = 'desarrollo'
              )
              ORDER BY pq.orden, pq.created_at
            )
            FROM public.pruebas_respuestas r
            JOIN public.pruebas_preguntas pq ON pq.id = r.id_pregunta
            WHERE r.id_asignacion = x.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY x.nombre_usuario
    ),
    '[]'::jsonb
  )
  INTO v_asigs
  FROM (
    SELECT
      a.id,
      a.id_usuario,
      u.nombre AS nombre_usuario,
      a.estado,
      a.iniciado_at,
      a.finalizado_at,
      a.tiempo_limite_fin,
      a.puntaje_obtenido,
      a.puntaje_maximo,
      a.aprobado,
      a.calificacion_pendiente,
      (SELECT COUNT(*)::int FROM public.pruebas_respuestas r2 WHERE r2.id_asignacion = a.id) AS respuestas_count
    FROM public.pruebas_asignaciones a
    JOIN public.usuarios u ON u.id = a.id_usuario
    WHERE a.id_prueba = p_id_prueba
  ) x;

  RETURN jsonb_build_object('prueba', v_prueba, 'asignaciones', COALESCE(v_asigs, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rrhh_pruebas_listar(p_usuario_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._rrhh_es_gestor_pruebas(p_usuario_id) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'titulo', s.titulo,
          'descripcion', s.descripcion,
          'tiempo_total_segundos', s.tiempo_total_segundos,
          'porcentaje_aprobacion', s.porcentaje_aprobacion,
          'created_at', s.created_at,
          'preguntas_count', (SELECT COUNT(*)::int FROM public.pruebas_preguntas pp WHERE pp.id_prueba = s.id),
          'asignados', (SELECT COUNT(*)::int FROM public.pruebas_asignaciones a WHERE a.id_prueba = s.id),
          'finalizados', (
            SELECT COUNT(*)::int FROM public.pruebas_asignaciones a
            WHERE a.id_prueba = s.id AND a.estado = 'finalizada'
          ),
          'promedio_puntaje', (
            SELECT ROUND(AVG(a.puntaje_obtenido)::numeric, 2)
            FROM public.pruebas_asignaciones a
            WHERE a.id_prueba = s.id
              AND a.estado = 'finalizada'
              AND a.calificacion_pendiente = false
              AND a.puntaje_obtenido IS NOT NULL
          ),
          'tasa_aprobacion_pct', (
            SELECT CASE
              WHEN COUNT(*) FILTER (WHERE a.calificacion_pendiente = false AND a.aprobado IS NOT NULL) = 0 THEN NULL
              ELSE ROUND(
                100.0 * COUNT(*) FILTER (WHERE a.aprobado = true)::numeric
                / NULLIF(COUNT(*) FILTER (WHERE a.calificacion_pendiente = false AND a.aprobado IS NOT NULL), 0),
                1
              )
            END
            FROM public.pruebas_asignaciones a
            WHERE a.id_prueba = s.id AND a.estado = 'finalizada'
          )
        )
      )
      FROM (
        SELECT p.*
        FROM public.pruebas_conocimiento p
        ORDER BY p.created_at DESC
      ) s
    ),
    '[]'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.saldo_favor_a_cuenta_corriente(p_actor_id integer, p_id_saldo bigint, p_monto numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_s public.saldos_favor_clientes%ROWTYPE;
  v_monto numeric := round(p_monto, 2);
  v_nc text;
  v_cc_id bigint;
  v_mov_id bigint;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para mover saldos';
  END IF;

  SELECT * INTO v_s FROM public.saldos_favor_clientes WHERE id = p_id_saldo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Saldo a favor % no encontrado', p_id_saldo; END IF;
  IF v_s.id_cliente IS NULL THEN
    RAISE EXCEPTION 'La nota de crédito no está vinculada a un cliente de la ficha';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes_cuenta_corriente cc
    WHERE cc.id_cliente = v_s.id_cliente
      AND public._cc_estado_efectivo(cc.estado, cc.alta_completa) = 'aprobada'
  ) THEN
    RAISE EXCEPTION 'El cliente no tiene cuenta corriente habilitada';
  END IF;

  v_s := public._saldo_favor_tomar(p_id_saldo, v_monto);
  SELECT tipo_comprobante || ' ' || numero_factura INTO v_nc FROM public.facturas_venta WHERE id = v_s.id_nota_credito;

  INSERT INTO public.cc_cuenta_movimientos (
    id_cliente, tipo, fecha, concepto, debe, haber, id_usuario, metadata
  ) VALUES (
    v_s.id_cliente, 'nota_credito', CURRENT_DATE,
    'Saldo a favor por ' || COALESCE(v_nc, 'nota de crédito'), 0, v_monto, p_actor_id,
    jsonb_build_object('id_saldo_favor', v_s.id, 'id_nota_credito', v_s.id_nota_credito)
  ) RETURNING id INTO v_cc_id;

  PERFORM public.cc_sincronizar_estados_ventas_cc(v_s.id_cliente);
  PERFORM public.cc_actualizar_resumen_saldos(v_s.id_cliente);

  INSERT INTO public.saldos_favor_movimientos (id_saldo, tipo, monto, id_cc_movimiento, id_usuario)
  VALUES (v_s.id, 'cuenta_corriente', v_monto, v_cc_id, p_actor_id)
  RETURNING id INTO v_mov_id;

  RETURN jsonb_build_object('id_movimiento', v_mov_id, 'id_cc_movimiento', v_cc_id, 'disponible', v_s.disponible);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.saldo_favor_aplicar(p_actor_id integer, p_id_saldo bigint, p_id_cuenta_por_cobrar integer, p_monto numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_s public.saldos_favor_clientes%ROWTYPE;
  v_cxc public.cuentas_por_cobrar%ROWTYPE;
  v_monto numeric := round(p_monto, 2);
  v_nc text;
  v_mov_id bigint;
  v_pendiente numeric;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar cobros';
  END IF;

  SELECT * INTO v_cxc FROM public.cuentas_por_cobrar WHERE id = p_id_cuenta_por_cobrar FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cuenta por cobrar % no encontrada', p_id_cuenta_por_cobrar; END IF;
  IF v_monto > COALESCE(v_cxc.monto_pendiente, 0) + 0.005 THEN
    RAISE EXCEPTION 'El monto ($%) supera lo pendiente de la factura ($%)', v_monto, v_cxc.monto_pendiente;
  END IF;

  SELECT * INTO v_s FROM public.saldos_favor_clientes WHERE id = p_id_saldo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Saldo a favor % no encontrado', p_id_saldo; END IF;
  IF v_s.id_cliente IS NOT NULL AND v_cxc.id_cliente IS NOT NULL AND v_s.id_cliente <> v_cxc.id_cliente THEN
    RAISE EXCEPTION 'El saldo a favor es de otro cliente';
  END IF;

  v_s := public._saldo_favor_tomar(p_id_saldo, v_monto);
  SELECT tipo_comprobante || ' ' || numero_factura INTO v_nc FROM public.facturas_venta WHERE id = v_s.id_nota_credito;

  v_pendiente := GREATEST(0, COALESCE(v_cxc.monto_pendiente, 0) - v_monto);
  UPDATE public.cuentas_por_cobrar SET
    monto_pagado = COALESCE(monto_pagado, 0) + v_monto,
    monto_pendiente = v_pendiente,
    estado = CASE WHEN v_pendiente <= 0.005 THEN 'Pagado' ELSE 'Parcial' END,
    observaciones = concat_ws(E'\n', NULLIF(observaciones, ''),
      format('Saldo a favor aplicado (%s): $%s', COALESCE(v_nc, 'NC'), to_char(v_monto, 'FM999999999990.00'))),
    updated_at = now()
  WHERE id = v_cxc.id;

  INSERT INTO public.saldos_favor_movimientos (id_saldo, tipo, monto, id_cuenta_por_cobrar, id_usuario)
  VALUES (v_s.id, 'aplicacion', v_monto, v_cxc.id, p_actor_id)
  RETURNING id INTO v_mov_id;

  RETURN jsonb_build_object('id_movimiento', v_mov_id, 'disponible', v_s.disponible, 'pendiente_factura', v_pendiente);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.saldo_favor_devolver(p_actor_id integer, p_id_saldo bigint, p_monto numeric, p_metodo_pago text, p_fecha date DEFAULT CURRENT_DATE, p_observaciones text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_s public.saldos_favor_clientes%ROWTYPE;
  v_monto numeric := round(p_monto, 2);
  v_fecha date := COALESCE(p_fecha, CURRENT_DATE);
  v_nc text;
  v_cuenta_tesoreria integer;
  v_cuenta_deudores integer;
  v_asiento_id integer;
  v_mov_id bigint;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar devoluciones';
  END IF;
  IF COALESCE(p_metodo_pago, '') NOT IN ('Efectivo', 'Transferencia') THEN
    RAISE EXCEPTION 'La devolución es en Efectivo o Transferencia';
  END IF;

  v_s := public._saldo_favor_tomar(p_id_saldo, v_monto);
  SELECT tipo_comprobante || ' ' || numero_factura INTO v_nc FROM public.facturas_venta WHERE id = v_s.id_nota_credito;

  SELECT id INTO v_cuenta_deudores FROM public.plan_cuentas WHERE clave_sistema = 'deudores_ventas' LIMIT 1;
  SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas
  WHERE clave_sistema = CASE WHEN p_metodo_pago = 'Efectivo' THEN 'caja' ELSE 'bancos' END LIMIT 1;
  IF v_cuenta_deudores IS NULL OR v_cuenta_tesoreria IS NULL THEN
    RAISE EXCEPTION 'Faltan las cuentas con clave_sistema deudores_ventas / caja / bancos en el plan de cuentas';
  END IF;

  INSERT INTO public.asientos_contables (
    numero_asiento, fecha, concepto, tipo_asiento, id_origen, tipo_origen, total_debe, total_haber, estado
  ) VALUES (
    public.generar_numero_asiento(), v_fecha,
    'Devolución saldo a favor ' || COALESCE(v_s.cliente_nombre, '') || ' (' || COALESCE(v_nc, 'NC') || ', ' || p_metodo_pago || ')',
    'Pago', v_s.id::integer, 'saldo_favor', v_monto, v_monto, 'Contabilizado'
  ) RETURNING id INTO v_asiento_id;
  INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
  VALUES (v_asiento_id, v_cuenta_deudores, v_monto, 0, 'Saldo a favor devuelto: ' || COALESCE(v_s.cliente_nombre, ''));
  INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
  VALUES (v_asiento_id, v_cuenta_tesoreria, 0, v_monto, 'Egreso por devolución (' || p_metodo_pago || ')');

  INSERT INTO public.saldos_favor_movimientos (id_saldo, tipo, monto, fecha, metodo_pago, id_asiento, observaciones, id_usuario)
  VALUES (v_s.id, 'devolucion', v_monto, v_fecha, p_metodo_pago, v_asiento_id, NULLIF(btrim(p_observaciones), ''), p_actor_id)
  RETURNING id INTO v_mov_id;

  RETURN jsonb_build_object('id_movimiento', v_mov_id, 'id_asiento', v_asiento_id, 'disponible', v_s.disponible);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.seleccionar_plato_menu(p_id_menu integer, p_id_usuario integer, p_id_plato integer, p_turno_almuerzo smallint, p_emoji_estado text)
 RETURNS menu_selecciones
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_menu public.menus_diarios;
  v_hora_actual time;
  v_fecha_menu date;
  v_fecha_argentina date;
  v_result public.menu_selecciones;
  v_otros_en_turno integer;
  v_emoji_trim text;
BEGIN
  IF p_turno_almuerzo IS NULL OR p_turno_almuerzo NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Turno de almuerzo inválido (debe ser 1, 2 o 3)';
  END IF;

  v_emoji_trim := trim(COALESCE(p_emoji_estado, ''));
  IF v_emoji_trim = '' OR NOT (v_emoji_trim = ANY (ARRAY[
    '😊'::text, '😋'::text, '😐'::text, '😴'::text, '🤩'::text, '🙏'::text
  ])) THEN
    RAISE EXCEPTION 'Elegí cómo te sentís con uno de los emojis permitidos';
  END IF;

  SELECT * INTO v_menu FROM public.menus_diarios WHERE id = p_id_menu;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menú no encontrado';
  END IF;

  v_fecha_argentina := public.get_argentina_date();
  v_fecha_menu := v_menu.fecha;
  IF v_fecha_menu != v_fecha_argentina THEN
    RAISE EXCEPTION 'Solo se puede seleccionar el menú del día actual';
  END IF;

  v_hora_actual := public.get_argentina_time();
  IF v_hora_actual > '10:15:00'::time THEN
    RAISE EXCEPTION 'El plazo para seleccionar el menú ha expirado. Debes hacerlo antes de las 10:15 AM (hora Argentina)';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.menu_platos WHERE id = p_id_plato AND id_menu = p_id_menu) THEN
    RAISE EXCEPTION 'El plato no pertenece a este menú';
  END IF;

  SELECT COUNT(*)::integer INTO v_otros_en_turno
  FROM public.menu_selecciones ms
  WHERE ms.id_menu = p_id_menu
    AND ms.turno_almuerzo = p_turno_almuerzo
    AND ms.id_usuario != p_id_usuario;

  IF v_otros_en_turno >= 10 THEN
    RAISE EXCEPTION 'Ese turno de almuerzo ya está completo (máximo 10 personas)';
  END IF;

  INSERT INTO public.menu_selecciones (id_menu, id_usuario, id_plato, turno_almuerzo, emoji_estado)
  VALUES (p_id_menu, p_id_usuario, p_id_plato, p_turno_almuerzo, v_emoji_trim)
  ON CONFLICT (id_menu, id_usuario) DO UPDATE SET id_plato = EXCLUDED.id_plato, turno_almuerzo = EXCLUDED.turno_almuerzo, emoji_estado = EXCLUDED.emoji_estado, fecha_seleccion = now()
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_audit_context_from_jwt()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  jwt json;
  uid text;
  nombre text;
BEGIN
  BEGIN
    jwt := auth.jwt();
  EXCEPTION WHEN OTHERS THEN
    jwt := NULL;
  END;

  uid := COALESCE(jwt->>'sub', NULL);
  nombre := COALESCE(jwt->>'email', NULL);

  -- Guardar en settings para que el trigger lo use
  PERFORM set_config('app.current_user_id', COALESCE(uid, ''), true);
  PERFORM set_config('app.current_user_name', COALESCE(nombre, ''), true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at_cuentas_bancarias()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at_erp_gastos()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at_protocolos_bases()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sincronizar_etiquetas_existentes()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  orden_record RECORD;
  etiqueta_text TEXT;
BEGIN
  -- Recorrer todas las órdenes que tienen etiquetas
  FOR orden_record IN 
    SELECT DISTINCT UNNEST(etiquetas) as etiqueta
    FROM public.ordenes_trabajo
    WHERE etiquetas IS NOT NULL AND array_length(etiquetas, 1) > 0
  LOOP
    -- Agregar cada etiqueta única encontrada
    IF orden_record.etiqueta IS NOT NULL AND TRIM(orden_record.etiqueta) != '' THEN
      PERFORM public.agregar_etiqueta_disponible(orden_record.etiqueta);
    END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sincronizar_fichas_duplicadas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Si se actualiza una ficha original, sincronizar con duplicados
  IF NEW.es_duplicado = false AND OLD.es_duplicado = false THEN
    UPDATE public.ordenes_trabajo
    SET
      descripcion = NEW.descripcion,
      prioridad = NEW.prioridad,
      fecha_entrega = NEW.fecha_entrega,
      materiales = NEW.materiales,
      telefono_cliente = NEW.telefono_cliente,
      email_cliente = NEW.email_cliente,
      direccion_cliente = NEW.direccion_cliente,
      whatsapp_link = NEW.whatsapp_link,
      ubicacion_link = NEW.ubicacion_link,
      drive_link = NEW.drive_link,
      foto_url = NEW.foto_url,
      dni_cuit = NEW.dni_cuit
    WHERE id_orden_original = NEW.id
      AND es_duplicado = true;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.solicitar_intercambio_turno_menu(p_id_menu integer, p_id_solicita integer, p_id_destino integer)
 RETURNS menu_intercambios_turno
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_menu public.menus_diarios;
  v_fecha_argentina date;
  v_ts_solicita public.menu_selecciones%ROWTYPE;
  v_ts_destino public.menu_selecciones%ROWTYPE;
  v_row public.menu_intercambios_turno%ROWTYPE;
  v_nombre_solicita text;
  v_title text;
  v_desc text;
BEGIN
  IF p_id_solicita IS NULL OR p_id_destino IS NULL OR p_id_menu IS NULL THEN
    RAISE EXCEPTION 'Parámetros inválidos';
  END IF;
  IF p_id_solicita = p_id_destino THEN
    RAISE EXCEPTION 'No podés solicitar intercambio contigo mismo';
  END IF;

  SELECT * INTO v_menu FROM public.menus_diarios WHERE id = p_id_menu;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menú no encontrado';
  END IF;

  v_fecha_argentina := public.get_argentina_date();
  IF v_menu.fecha <> v_fecha_argentina THEN
    RAISE EXCEPTION 'Solo se pueden intercambiar turnos del menú del día actual';
  END IF;

  SELECT * INTO v_ts_solicita
  FROM public.menu_selecciones
  WHERE id_menu = p_id_menu AND id_usuario = p_id_solicita;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Primero debés tener un pedido de menú para solicitar intercambio';
  END IF;

  SELECT * INTO v_ts_destino
  FROM public.menu_selecciones
  WHERE id_menu = p_id_menu AND id_usuario = p_id_destino;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La otra persona no tiene pedido de menú para hoy';
  END IF;

  IF v_ts_solicita.turno_almuerzo = v_ts_destino.turno_almuerzo THEN
    RAISE EXCEPTION 'Ya están en el mismo turno de almuerzo';
  END IF;

  INSERT INTO public.menu_intercambios_turno (id_menu, id_solicita, id_destino, estado)
  VALUES (p_id_menu, p_id_solicita, p_id_destino, 'pendiente')
  RETURNING * INTO v_row;

  SELECT nombre INTO v_nombre_solicita FROM public.usuarios WHERE id = p_id_solicita;
  v_title := 'Intercambio de turno de almuerzo';
  v_desc := COALESCE(trim(v_nombre_solicita), 'Un compañero') ||
    ' te pidió intercambiar el turno de almuerzo del menú de hoy. Revisá Menú diario para aceptar o rechazar.';

  BEGIN
    INSERT INTO public.user_notifications (user_id, type, title, description, is_read)
    VALUES (p_id_destino, 'info', v_title, v_desc, false);
  EXCEPTION WHEN undefined_table THEN
    NULL;
  WHEN OTHERS THEN
    NULL;
  END;

  RETURN v_row;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.solicitar_revision_orden(p_id_orden integer, p_usuario_revisor_id integer, p_usuario_revisor_nombre character varying, p_comentarios text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_new_id integer;
  v_orden_data record;
  v_usuario_solicitante_id integer;
  v_usuario_solicitante_nombre text;
BEGIN
  -- Obtener datos de la orden (sin restricciones de sector - funciona en todos los sectores)
  SELECT numero_op, cliente, operario_asignado, nombre_creador, sector
  INTO v_orden_data
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orden no encontrada: %', p_id_orden;
  END IF;
  
  -- Obtener usuario que solicita (desde el contexto de la sesión o parámetro)
  -- Por ahora, intentamos obtenerlo del operario o creador de la orden
  IF v_orden_data.operario_asignado IS NOT NULL THEN
    v_usuario_solicitante_id := public.get_user_id_from_nombre(v_orden_data.operario_asignado);
    v_usuario_solicitante_nombre := v_orden_data.operario_asignado;
  ELSIF v_orden_data.nombre_creador IS NOT NULL THEN
    v_usuario_solicitante_id := public.get_user_id_from_nombre(v_orden_data.nombre_creador);
    v_usuario_solicitante_nombre := v_orden_data.nombre_creador;
  END IF;

  -- Crear registro de revisión
  INSERT INTO public.revisiones_orden (
    id_orden,
    usuario_revisor_id,
    usuario_revisor_nombre,
    estado_revision,
    comentarios
  )
  VALUES (
    p_id_orden,
    p_usuario_revisor_id,
    p_usuario_revisor_nombre,
    'en_revision',
    p_comentarios
  )
  RETURNING id INTO v_new_id;

  -- Actualizar estado de revisión en la orden
  UPDATE public.ordenes_trabajo
  SET estado_revision = 'en_revision'
  WHERE id = p_id_orden;

  -- 🔔 NOTIFICAR AL REVISOR
  BEGIN
    INSERT INTO public.user_notifications (
      user_id, title, description, type, orden_id, is_read
    ) VALUES (
      p_usuario_revisor_id,
      '📋 Nueva revisión solicitada',
      format('Se solicitó tu revisión para la orden #%s (%s) del sector %s%s', 
        v_orden_data.numero_op, 
        v_orden_data.cliente,
        COALESCE(v_orden_data.sector, 'Sin sector'),
        CASE WHEN p_comentarios IS NOT NULL AND trim(p_comentarios) != '' 
          THEN format(E'\n\nComentarios: %s', p_comentarios)
          ELSE ''
        END),
      'info',
      p_id_orden,
      false
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error creando notificación para revisor: %', SQLERRM;
  END;

  -- 🔔 NOTIFICAR AL OPERARIO/CREADOR (si es diferente del revisor)
  IF v_usuario_solicitante_id IS NOT NULL AND v_usuario_solicitante_id != p_usuario_revisor_id THEN
    BEGIN
      INSERT INTO public.user_notifications (
        user_id, title, description, type, orden_id, is_read
      ) VALUES (
        v_usuario_solicitante_id,
        '✅ Revisión solicitada',
        format('Solicitaste revisión de la orden #%s (%s) a %s', 
          v_orden_data.numero_op, 
          v_orden_data.cliente,
          p_usuario_revisor_nombre),
        'success',
        p_id_orden,
        false
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación para solicitante: %', SQLERRM;
    END;
  END IF;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.solo_digitos(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ SELECT regexp_replace(COALESCE(p, ''), '\D', '', 'g') $function$
;

CREATE OR REPLACE FUNCTION public.subir_foto_legajo(p_id_usuario integer, p_file_name text, p_file_data bytea)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_file_path text;
  v_url text;
BEGIN
  -- Verificar que el usuario existe
  IF NOT EXISTS (SELECT 1 FROM public.usuarios WHERE id = p_id_usuario) THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Usuario no encontrado'
    );
  END IF;

  -- Construir la ruta del archivo
  v_file_path := 'empleados/' || p_id_usuario::text || '_' || extract(epoch from now())::text || '_' || p_file_name;

  -- Insertar el archivo en storage.objects directamente
  -- Nota: Esto requiere permisos especiales, por lo que usamos SECURITY DEFINER
  INSERT INTO storage.objects (
    bucket_id,
    name,
    owner,
    metadata,
    created_at,
    updated_at
  ) VALUES (
    'legajos',
    v_file_path,
    auth.uid(), -- Usar el usuario autenticado de Supabase Auth si existe
    jsonb_build_object(
      'size', length(p_file_data),
      'mimetype', 'image/jpeg',
      'cacheControl', '3600'
    ),
    now(),
    now()
  );

  -- Construir la URL pública
  v_url := 'https://' || current_setting('app.settings.supabase_url', true) || '/storage/v1/object/public/legajos/' || v_file_path;

  RETURN json_build_object(
    'success', true,
    'url', v_url,
    'path', v_file_path
  );

EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', SQLERRM
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sugerir_oportunidades_venta(p_dias_dormido integer DEFAULT 90, p_limit integer DEFAULT 25)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result json;
BEGIN
  WITH ultimas AS (
    SELECT
      c.id AS id_cliente,
      trim(both FROM concat_ws(' ', c.nombre, c.apellido)) AS cliente_nombre,
      c.telefono AS cliente_telefono,
      c.email AS cliente_email,
      c.dni_cuit AS cliente_dni_cuit,
      c.empresa AS cliente_empresa,
      max(v.fecha_venta) AS ultima_venta_fecha,
      (array_agg(v.valor_total ORDER BY v.fecha_venta DESC NULLS LAST))[1] AS ultima_venta_monto,
      (array_agg(v.numero_op ORDER BY v.fecha_venta DESC NULLS LAST)
        FILTER (WHERE v.numero_op IS NOT NULL))[1] AS ultima_op_numero
    FROM public.clientes c
    JOIN public.ventas v ON v.id_cliente = c.id
    WHERE COALESCE(c.activo, true) = true
    GROUP BY c.id
  ),
  recompra AS (
    SELECT
      'recompra'::text AS tipo,
      u.id_cliente,
      u.cliente_nombre,
      u.cliente_telefono,
      u.cliente_email,
      u.cliente_dni_cuit,
      u.cliente_empresa,
      u.ultima_venta_fecha,
      u.ultima_venta_monto,
      u.ultima_op_numero,
      (CURRENT_DATE - u.ultima_venta_fecha::date) AS dias_sin_compra,
      NULL::integer AS id_atencion_conversacion,
      format(
        'Cliente sin compra hace %s días. Última venta %s%s. Sugerir recontacto / recompra.',
        (CURRENT_DATE - u.ultima_venta_fecha::date),
        to_char(u.ultima_venta_fecha, 'DD/MM/YYYY'),
        CASE WHEN u.ultima_op_numero IS NOT NULL THEN ' · OP ' || u.ultima_op_numero ELSE '' END
      ) AS motivo,
      COALESCE(u.ultima_venta_monto, 0) AS valor_sugerido,
      55 AS probabilidad_sugerida
    FROM ultimas u
    WHERE u.ultima_venta_fecha IS NOT NULL
      AND (CURRENT_DATE - u.ultima_venta_fecha::date) >= GREATEST(p_dias_dormido, 30)
      AND NOT EXISTS (
        SELECT 1 FROM public.oportunidades_venta o
        WHERE COALESCE(o.activo, true) = true
          AND o.etapa NOT IN ('Cerrado', 'Perdido')
          AND (
            o.id_cliente = u.id_cliente
            OR (
              NULLIF(btrim(COALESCE(u.cliente_telefono, '')), '') IS NOT NULL
              AND regexp_replace(COALESCE(o.cliente_telefono, ''), '\D', '', 'g')
                = regexp_replace(u.cliente_telefono, '\D', '', 'g')
            )
          )
      )
    ORDER BY u.ultima_venta_fecha ASC
    LIMIT GREATEST(p_limit, 1)
  ),
  chats AS (
    SELECT
      'chat'::text AS tipo,
      NULL::integer AS id_cliente,
      COALESCE(NULLIF(ac.cliente_nombre, ''), 'Lead chat') AS cliente_nombre,
      ac.cliente_telefono,
      ac.cliente_email,
      NULL::varchar AS cliente_dni_cuit,
      NULL::varchar AS cliente_empresa,
      NULL::date AS ultima_venta_fecha,
      NULL::numeric AS ultima_venta_monto,
      NULL::varchar AS ultima_op_numero,
      NULL::integer AS dias_sin_compra,
      ac.id AS id_atencion_conversacion,
      format(
        'Lead de chat (%s) sin oportunidad. Preview: %s',
        COALESCE(ac.canal, 'chat'),
        left(COALESCE(ac.ultimo_mensaje_preview, 'Sin mensaje'), 140)
      ) AS motivo,
      NULL::numeric AS valor_sugerido,
      60 AS probabilidad_sugerida
    FROM public.atencion_conversaciones ac
    WHERE COALESCE(ac.estado, '') <> 'cerrado'
      AND ac.visto_por_staff_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.oportunidades_venta o
        WHERE o.id_atencion_conversacion = ac.id
          AND COALESCE(o.activo, true) = true
      )
    ORDER BY ac.updated_at DESC NULLS LAST
    LIMIT GREATEST(p_limit, 1)
  )
  SELECT COALESCE(json_agg(x), '[]'::json)
  INTO v_result
  FROM (
    SELECT * FROM recompra
    UNION ALL
    SELECT * FROM chats
    LIMIT GREATEST(p_limit, 1)
  ) x;

  RETURN COALESCE(v_result, '[]'::json);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_clientes_condicion_iva_desde_cc()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_iva text;
BEGIN
  v_iva := public.normalizar_condicion_iva_cliente(NEW.condicion_iva);
  IF NEW.id_cliente IS NOT NULL AND v_iva IS NOT NULL THEN
    UPDATE public.clientes
    SET condicion_iva = v_iva, updated_at = now()
    WHERE id = NEW.id_cliente
      AND condicion_iva IS DISTINCT FROM v_iva;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_op_grupo_sectores_y_fichas(p_orden_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_src record;
  v_root_id integer;
  v_template record;
  sector_nombre text;
  i integer;
  total integer;
  sector_ya_creado boolean;
  ficha_id integer;
BEGIN
  SELECT * INTO v_src FROM public.ordenes_trabajo WHERE id = p_orden_id;
  IF NOT FOUND THEN
    RAISE NOTICE 'sync_op_grupo: orden % no existe', p_orden_id;
    RETURN;
  END IF;

  IF COALESCE(v_src.es_duplicado, false) THEN
    v_root_id := v_src.id_orden_original;
  ELSE
    v_root_id := v_src.id;
  END IF;

  IF v_root_id IS NULL THEN
    RETURN;
  END IF;

  -- Unificar lista de sectores en todas las filas del grupo
  UPDATE public.ordenes_trabajo
  SET sectores = v_src.sectores
  WHERE id = v_root_id OR id_orden_original = v_root_id;

  IF v_src.sectores IS NULL OR array_length(v_src.sectores, 1) IS NULL OR array_length(v_src.sectores, 1) <= 1 THEN
    RETURN;
  END IF;

  SELECT * INTO v_template FROM public.ordenes_trabajo WHERE id = v_root_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_template.estado = 'Finalizado en Taller' THEN
    RAISE NOTICE 'sync_op_grupo: OP % en Finalizado en Taller — no se crean fichas nuevas por sectores', v_template.numero_op;
    RETURN;
  END IF;

  total := array_length(v_template.sectores, 1);

  FOR i IN 2..total LOOP
    sector_nombre := v_template.sectores[i];

    SELECT EXISTS (
      SELECT 1 FROM public.ordenes_trabajo
      WHERE (
        (id_orden_original = v_root_id AND sector = sector_nombre AND es_duplicado = true)
        OR
        (id_orden_original IS NULL
         AND numero_op = v_template.numero_op
         AND sector = sector_nombre
         AND id <> v_root_id
         AND es_duplicado = true)
      )
    ) INTO sector_ya_creado;

    IF NOT sector_ya_creado THEN
      INSERT INTO public.ordenes_trabajo (
        numero_op, cliente, descripcion, estado, prioridad, fecha_entrega,
        operario_asignado, complejidad, sector, sectores, sector_inicial,
        materiales, nombre_creador, telefono_cliente, email_cliente,
        direccion_cliente, whatsapp_link, ubicacion_link, drive_link,
        foto_url, dni_cuit, es_duplicado, id_orden_original,
        fecha_creacion, fecha_ingreso, id_usuario_creador,
        etiquetas, brief_publico, objetivo_proyecto, publico_objetivo,
        estilo_diseno, referencias, deadline_brief
      ) VALUES (
        v_template.numero_op, v_template.cliente, v_template.descripcion,
        sector_nombre,
        v_template.prioridad, v_template.fecha_entrega, v_template.operario_asignado,
        v_template.complejidad, sector_nombre, v_template.sectores, sector_nombre,
        v_template.materiales, v_template.nombre_creador, v_template.telefono_cliente,
        v_template.email_cliente, v_template.direccion_cliente, v_template.whatsapp_link,
        v_template.ubicacion_link, v_template.drive_link, v_template.foto_url, v_template.dni_cuit,
        true,
        v_root_id,
        v_template.fecha_creacion, v_template.fecha_ingreso,
        v_template.id_usuario_creador,
        v_template.etiquetas, v_template.brief_publico, v_template.objetivo_proyecto,
        v_template.publico_objetivo, v_template.estilo_diseno, v_template.referencias,
        v_template.deadline_brief
      )
      RETURNING id INTO ficha_id;

      RAISE NOTICE 'sync_op_grupo: creada ficha sector % id % (root %)', sector_nombre, ficha_id, v_root_id;
    END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_totem_solicitud_detalle_from_checkout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.solicitud_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.solicitud_id IS NOT DISTINCT FROM NEW.solicitud_id
     AND OLD.payload IS NOT DISTINCT FROM NEW.payload THEN
    RETURN NEW;
  END IF;

  UPDATE public.totem_impresion_solicitudes s
  SET detalle = coalesce(NEW.payload, '{}'::jsonb)
  WHERE s.id = NEW.solicitud_id;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_usuario_notificacion(p_id integer, p_nombre text, p_rol text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_id IS NULL OR trim(coalesce(p_nombre, '')) = '' THEN
    RETURN;
  END IF;
  INSERT INTO public.usuarios (id, nombre, rol, password_hash)
  VALUES (
    p_id,
    trim(p_nombre),
    coalesce(nullif(trim(p_rol), ''), 'mostrador'),
    '$2a$10$placeholder.hash.notif.sync.only'
  )
  ON CONFLICT (id) DO UPDATE
  SET nombre = EXCLUDED.nombre,
      rol = EXCLUDED.rol;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tarea_subitems_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.actualizado_en = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tesoreria_upsert(p_actor_id integer, p_kind text, p_row jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_out jsonb;
  v_item jsonb;
  v_items jsonb;
  v_count integer := 0;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL OR NULLIF(btrim(p_kind), '') IS NULL
     OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para escribir tesoreria (%)', COALESCE(p_kind, '?');
  END IF;

  IF p_kind = 'cxp' THEN
    v_id := NULLIF(p_row->>'id', '')::integer;
    IF v_id IS NULL THEN
      INSERT INTO public.cuentas_por_pagar (
        id_pedido_compra, id_proveedor, proveedor_nombre, numero_documento,
        monto_total, monto_pagado, monto_pendiente, fecha_emision, fecha_vencimiento,
        estado, observaciones
      ) VALUES (
        NULLIF(p_row->>'id_pedido_compra', '')::integer,
        NULLIF(p_row->>'id_proveedor', '')::integer,
        NULLIF(p_row->>'proveedor_nombre', ''),
        NULLIF(p_row->>'numero_documento', ''),
        COALESCE(NULLIF(p_row->>'monto_total', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'monto_pagado', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'monto_pendiente', '')::numeric, 0),
        NULLIF(p_row->>'fecha_emision', '')::date,
        NULLIF(p_row->>'fecha_vencimiento', '')::date,
        COALESCE(NULLIF(p_row->>'estado', ''), 'Pendiente'),
        NULLIF(p_row->>'observaciones', '')
      )
      RETURNING to_jsonb(cuentas_por_pagar.*) INTO v_out;
      RETURN v_out;
    END IF;
    UPDATE public.cuentas_por_pagar AS t SET
      monto_pagado = CASE WHEN p_row ? 'monto_pagado' THEN NULLIF(p_row->>'monto_pagado', '')::numeric ELSE t.monto_pagado END,
      monto_pendiente = CASE WHEN p_row ? 'monto_pendiente' THEN NULLIF(p_row->>'monto_pendiente', '')::numeric ELSE t.monto_pendiente END,
      monto_total = CASE WHEN p_row ? 'monto_total' THEN NULLIF(p_row->>'monto_total', '')::numeric ELSE t.monto_total END,
      estado = CASE WHEN p_row ? 'estado' THEN NULLIF(p_row->>'estado', '') ELSE t.estado END,
      observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE t.observaciones END,
      updated_at = COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    WHERE t.id = v_id
    RETURNING to_jsonb(t.*) INTO v_out;
    IF v_out IS NULL THEN RAISE EXCEPTION 'cxp % no encontrado', v_id; END IF;
    RETURN v_out;
  END IF;

  IF p_kind = 'pago_proveedor' THEN
    INSERT INTO public.pagos_proveedores (
      fecha, numero_pago, numero_recibo, proveedor_nombre, usuario, monto,
      id_proveedor, id_pago_cobro, fecha_desde, fecha_hasta
    ) VALUES (
      NULLIF(p_row->>'fecha', '')::date,
      COALESCE(NULLIF(p_row->>'numero_pago', ''), ''),
      COALESCE(NULLIF(p_row->>'numero_recibo', ''), ''),
      NULLIF(p_row->>'proveedor_nombre', ''),
      NULLIF(p_row->>'usuario', ''),
      COALESCE(NULLIF(p_row->>'monto', '')::numeric, 0),
      NULLIF(p_row->>'id_proveedor', '')::integer,
      NULLIF(p_row->>'id_pago_cobro', '')::integer,
      NULLIF(p_row->>'fecha_desde', '')::date,
      NULLIF(p_row->>'fecha_hasta', '')::date
    )
    ON CONFLICT (numero_pago, numero_recibo) DO UPDATE SET
      fecha = EXCLUDED.fecha,
      proveedor_nombre = EXCLUDED.proveedor_nombre,
      usuario = EXCLUDED.usuario,
      monto = EXCLUDED.monto,
      id_proveedor = COALESCE(EXCLUDED.id_proveedor, public.pagos_proveedores.id_proveedor),
      id_pago_cobro = COALESCE(EXCLUDED.id_pago_cobro, public.pagos_proveedores.id_pago_cobro),
      fecha_desde = COALESCE(EXCLUDED.fecha_desde, public.pagos_proveedores.fecha_desde),
      fecha_hasta = COALESCE(EXCLUDED.fecha_hasta, public.pagos_proveedores.fecha_hasta),
      updated_at = now()
    RETURNING to_jsonb(pagos_proveedores.*) INTO v_out;
    RETURN v_out;
  END IF;

  IF p_kind = 'pagos_proveedores' THEN
    v_items := COALESCE(p_row->'items', '[]'::jsonb);
    IF jsonb_typeof(v_items) <> 'array' THEN
      RAISE EXCEPTION 'pagos_proveedores requiere p_row.items array';
    END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_items)
    LOOP
      INSERT INTO public.pagos_proveedores (
        fecha, numero_pago, numero_recibo, proveedor_nombre, usuario, monto,
        id_proveedor, id_pago_cobro, fecha_desde, fecha_hasta
      ) VALUES (
        NULLIF(v_item->>'fecha', '')::date,
        COALESCE(NULLIF(v_item->>'numero_pago', ''), ''),
        COALESCE(NULLIF(v_item->>'numero_recibo', ''), ''),
        NULLIF(v_item->>'proveedor_nombre', ''),
        NULLIF(v_item->>'usuario', ''),
        COALESCE(NULLIF(v_item->>'monto', '')::numeric, 0),
        NULLIF(v_item->>'id_proveedor', '')::integer,
        NULLIF(v_item->>'id_pago_cobro', '')::integer,
        NULLIF(v_item->>'fecha_desde', '')::date,
        NULLIF(v_item->>'fecha_hasta', '')::date
      )
      ON CONFLICT (numero_pago, numero_recibo) DO UPDATE SET
        fecha = EXCLUDED.fecha,
        proveedor_nombre = EXCLUDED.proveedor_nombre,
        usuario = EXCLUDED.usuario,
        monto = EXCLUDED.monto,
        fecha_desde = COALESCE(EXCLUDED.fecha_desde, public.pagos_proveedores.fecha_desde),
        fecha_hasta = COALESCE(EXCLUDED.fecha_hasta, public.pagos_proveedores.fecha_hasta),
        updated_at = now();
      v_count := v_count + 1;
    END LOOP;
    RETURN jsonb_build_object('ok', true, 'count', v_count);
  END IF;

  IF p_kind = 'mov_bancario' THEN
    v_id := NULLIF(p_row->>'id', '')::integer;
    IF v_id IS NULL THEN
      INSERT INTO public.movimientos_bancarios (
        fecha_movimiento, fecha_valor, tipo, concepto, monto, moneda, banco, cuenta_bancaria,
        numero_comprobante, referencia, id_pago_asociado, conciliado, observaciones
      ) VALUES (
        COALESCE(NULLIF(p_row->>'fecha_movimiento', '')::date, CURRENT_DATE),
        NULLIF(p_row->>'fecha_valor', '')::date,
        COALESCE(NULLIF(p_row->>'tipo', ''), 'Egreso'),
        COALESCE(NULLIF(p_row->>'concepto', ''), ''),
        COALESCE(NULLIF(p_row->>'monto', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'moneda', ''), 'ARS'),
        COALESCE(NULLIF(p_row->>'banco', ''), ''),
        COALESCE(NULLIF(p_row->>'cuenta_bancaria', ''), ''),
        NULLIF(p_row->>'numero_comprobante', ''),
        NULLIF(p_row->>'referencia', ''),
        NULLIF(p_row->>'id_pago_asociado', '')::integer,
        COALESCE((p_row->>'conciliado')::boolean, false),
        NULLIF(p_row->>'observaciones', '')
      )
      RETURNING to_jsonb(movimientos_bancarios.*) INTO v_out;
      RETURN v_out;
    END IF;
    UPDATE public.movimientos_bancarios AS t SET
      id_pago_asociado = CASE WHEN p_row ? 'id_pago_asociado' THEN NULLIF(p_row->>'id_pago_asociado', '')::integer ELSE t.id_pago_asociado END,
      conciliado = CASE WHEN p_row ? 'conciliado' THEN COALESCE((p_row->>'conciliado')::boolean, false) ELSE t.conciliado END,
      fecha_conciliacion = CASE WHEN p_row ? 'fecha_conciliacion' THEN NULLIF(p_row->>'fecha_conciliacion', '')::timestamptz ELSE t.fecha_conciliacion END,
      id_usuario_conciliacion = CASE WHEN p_row ? 'id_usuario_conciliacion' THEN NULLIF(p_row->>'id_usuario_conciliacion', '')::integer ELSE t.id_usuario_conciliacion END,
      observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE t.observaciones END,
      updated_at = now()
    WHERE t.id = v_id
    RETURNING to_jsonb(t.*) INTO v_out;
    IF v_out IS NULL THEN RAISE EXCEPTION 'mov_bancario % no encontrado', v_id; END IF;
    RETURN v_out;
  END IF;

  RAISE EXCEPTION 'tesoreria_upsert kind desconocido: %', p_kind;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.transformar_ficha_no_op_a_op(p_id_orden integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_orden record;
  v_nuevo_numero_op text;
  v_ultimo_numero integer;
  v_año text;
  v_pdf_url text;
  v_ids integer[];
BEGIN
  SELECT * INTO v_orden
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orden no encontrada: %', p_id_orden;
  END IF;

  IF v_orden.es_ficha_no_op IS NOT TRUE THEN
    RAISE EXCEPTION 'La orden % no es una ficha No OP', p_id_orden;
  END IF;

  IF v_orden.estado NOT LIKE '%Finalizado%' AND v_orden.estado != 'finalizado-asesor-presupuestos' THEN
    RAISE EXCEPTION 'La orden debe estar en estado "Finalizado" para transformarse en OP. Estado actual: %', v_orden.estado;
  END IF;

  -- IDs a transformar (principal + fichas relacionadas por numero_op original)
  SELECT COALESCE(array_agg(id), ARRAY[p_id_orden]::integer[])
  INTO v_ids
  FROM public.ordenes_trabajo
  WHERE numero_op = v_orden.numero_op
    AND es_ficha_no_op = true;

  -- Preservar PDF de ficha técnica si existe en alguna relacionada
  v_pdf_url := v_orden.ficha_tecnica_pdf_url;
  IF v_pdf_url IS NULL OR v_pdf_url = '' THEN
    SELECT o.ficha_tecnica_pdf_url INTO v_pdf_url
    FROM public.ordenes_trabajo o
    WHERE o.numero_op = v_orden.numero_op
      AND o.es_ficha_no_op = true
      AND o.ficha_tecnica_pdf_url IS NOT NULL
      AND trim(o.ficha_tecnica_pdf_url) != ''
    LIMIT 1;
  END IF;

  -- Generar nuevo número OP
  v_año := TO_CHAR(CURRENT_DATE, 'YY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_op FROM 'OP-' || v_año || '([0-9]+)$') AS integer)), 0)
  INTO v_ultimo_numero
  FROM public.ordenes_trabajo
  WHERE numero_op LIKE 'OP-' || v_año || '%'
    AND numero_op NOT LIKE 'FICHA-%';

  v_ultimo_numero := v_ultimo_numero + 1;
  v_nuevo_numero_op := 'OP-' || v_año || LPAD(v_ultimo_numero::text, 5, '0');

  -- Borrar checklists/subtareas asociadas a la ficha (no deben pasar a la OP)
  DELETE FROM public.tarea_subitems WHERE id_orden = ANY(v_ids);

  -- Transformar + resetear flags de checklist (no traspasar)
  UPDATE public.ordenes_trabajo
  SET
    numero_ficha_original = COALESCE(numero_ficha_original, v_orden.numero_op),
    numero_op = v_nuevo_numero_op,
    es_ficha_no_op = false,
    estado = 'Diseño Gráfico',
    sector = 'Diseño Gráfico',
    sector_inicial = COALESCE(sector_inicial, 'Diseño Gráfico'),
    sectores = ARRAY['Diseño Gráfico']::text[],
    ficha_tecnica_pdf_url = COALESCE(ficha_tecnica_pdf_url, v_pdf_url),
    -- flags/checklists DT
    planilla_preliminar = false,
    ficha_tecnica_cargada = false,
    presupuesto_enviado_cliente = false,
    presupuesto_armado = false,
    presupuesto_en_espera = false
  WHERE id = ANY(v_ids);

  RAISE NOTICE '✅ Ficha No OP % transformada en OP % (checklists reseteados)', v_orden.numero_op, v_nuevo_numero_op;
  RETURN p_id_orden;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_citas_reset_recordatorio_telegram()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.fecha_cita IS DISTINCT FROM OLD.fecha_cita THEN
    NEW.recordatorio_telegram_15m_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_menu_seleccion_sync_descuento_beneficio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_fecha date;
  v_novedad_id bigint;
  v_plato_nombre text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.menu_descuentos_beneficio_comida
    WHERE id_seleccion = OLD.id;
    RETURN OLD;
  END IF;

  SELECT m.fecha INTO v_fecha
  FROM public.menus_diarios m
  WHERE m.id = NEW.id_menu;

  IF v_fecha IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT n.id INTO v_novedad_id
  FROM public.rrhh_novedades n
  WHERE n.id_usuario = NEW.id_usuario
    AND n.grupo = 'beneficio_comida'
    AND n.codigo = 'perdida_beneficio_comida'
    AND n.fecha_desde <= v_fecha
    AND n.fecha_hasta >= v_fecha
  ORDER BY n.fecha_desde DESC
  LIMIT 1;

  IF v_novedad_id IS NULL THEN
    DELETE FROM public.menu_descuentos_beneficio_comida
    WHERE id_seleccion = NEW.id;
    RETURN NEW;
  END IF;

  SELECT mp.nombre_plato INTO v_plato_nombre
  FROM public.menu_platos mp
  WHERE mp.id = NEW.id_plato;

  INSERT INTO public.menu_descuentos_beneficio_comida (
    id_usuario, id_menu, id_seleccion, id_novedad, fecha, monto, nombre_plato
  ) VALUES (
    NEW.id_usuario, NEW.id_menu, NEW.id, v_novedad_id, v_fecha, 7000, v_plato_nombre
  )
  ON CONFLICT (id_seleccion) WHERE id_seleccion IS NOT NULL
  DO UPDATE SET
    id_novedad = EXCLUDED.id_novedad,
    fecha = EXCLUDED.fecha,
    monto = EXCLUDED.monto,
    nombre_plato = EXCLUDED.nombre_plato;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_presupuestos_ventas_auditoria_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.presupuestos_ventas_auditoria (
    id_presupuesto, accion, actor_id, actor_nombre, detalle, created_at
  ) VALUES (
    NEW.id,
    'creado',
    NEW.id_vendedor,
    COALESCE(NULLIF(btrim(COALESCE(NEW.nombre_vendedor, '')), ''), 'Sistema'),
    jsonb_build_object(
      'estado', NEW.estado,
      'precio_total', NEW.precio_total,
      'numero_presupuesto', NEW.numero_presupuesto
    ),
    COALESCE(NEW.fecha_creacion, now())
  );
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_totem_impresion_notify_extra()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user record;
  v_titulo text;
  v_desc text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NOT (
      coalesce(OLD.estado_pago, '') IS DISTINCT FROM 'pagado'
      AND NEW.estado_pago = 'pagado'
    ) THEN
      RETURN NEW;
    END IF;
    v_titulo := 'Tótem: pago confirmado — impresión';
  ELSE
    IF NEW.estado_pago = 'pagado' THEN
      v_titulo := 'Tótem: impresión pagada (Mercado Pago)';
    ELSE
      v_titulo := 'Tótem: nueva solicitud de impresión';
    END IF;
  END IF;

  v_desc :=
    'Solicitud #' || NEW.id::text || ' — Cliente: ' || coalesce(NEW.cliente_nombre, '') || E'\n' ||
    'Archivo: ' || coalesce(NEW.archivo_nombre, '') || E'\n' ||
    'Descargar: ' || coalesce(NEW.archivo_url, '') || E'\n' ||
    CASE
      WHEN NEW.estado_pago = 'pagado' THEN 'Pago confirmado. Podés imprimir.'
      ELSE 'Pendiente de cobro.'
    END;

  FOR v_user IN
    SELECT id
    FROM public.usuarios
    WHERE rol IN ('taller-grafico', 'administracion', 'gerencia')
  LOOP
    INSERT INTO public.user_notifications (
      user_id, title, description, type, is_read, orden_id
    ) VALUES (
      v_user.id, v_titulo, v_desc, 'success', false, NULL
    );
  END LOOP;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_totem_solicitud_sync_venta_caja()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.id_venta IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.ventas v
  SET
    caja_slug_cobro = COALESCE(NULLIF(trim(v.caja_slug_cobro), ''), 'admin'),
    mp_payment_id = COALESCE(v.mp_payment_id, NEW.mp_payment_id),
    monto_pagado = CASE
      WHEN NEW.estado_pago = 'pagado' THEN COALESCE(v.monto_pagado, v.valor_total)
      ELSE v.monto_pagado
    END,
    updated_at = now()
  WHERE v.id = NEW.id_venta;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_venta_totem_caja_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF (NEW.caja_slug_cobro IS NULL OR trim(NEW.caja_slug_cobro) = '')
     AND public.venta_es_autogestion_totem(NEW) THEN
    NEW.caja_slug_cobro := 'admin';
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.unificar_fichas_completadas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  ficha_original_id integer;
  total_fichas integer;
  fichas_completadas integer;
  fichas_a_fusionar integer[];
  numero_op_comun text;
  ubicacion_previa text;
BEGIN
  IF NEW.estado = 'Finalizado en Taller'
     AND (OLD.estado IS NULL OR OLD.estado <> 'Finalizado en Taller') THEN

    ubicacion_previa := COALESCE(OLD.sector, OLD.estado);
    UPDATE public.ordenes_trabajo
    SET ubicacion_final = ubicacion_previa
    WHERE id = NEW.id;

    IF NEW.numero_op IS NULL OR NEW.numero_op = '' THEN
      RETURN NEW;
    END IF;

    IF NEW.sectores IS NULL OR array_length(NEW.sectores, 1) <= 1 THEN
      RETURN NEW;
    END IF;

    IF NEW.es_duplicado = true THEN
      ficha_original_id := NEW.id_orden_original;
    ELSE
      ficha_original_id := NEW.id;
    END IF;

    SELECT numero_op INTO numero_op_comun
    FROM public.ordenes_trabajo
    WHERE id = ficha_original_id;

    SELECT COUNT(*) INTO total_fichas
    FROM public.ordenes_trabajo
    WHERE (
      id = ficha_original_id
      OR id_orden_original = ficha_original_id
      OR (id_orden_original IS NULL AND numero_op = numero_op_comun AND id <> ficha_original_id)
    )
    AND COALESCE(visible_en_tablero, true) = true;

    SELECT COUNT(*) INTO fichas_completadas
    FROM public.ordenes_trabajo
    WHERE (
      id = ficha_original_id
      OR id_orden_original = ficha_original_id
      OR (id_orden_original IS NULL AND numero_op = numero_op_comun AND id <> ficha_original_id)
    )
    AND COALESCE(visible_en_tablero, true) = true
    AND estado = 'Finalizado en Taller';

    IF fichas_completadas = total_fichas AND total_fichas > 1 THEN
      SELECT array_agg(id) INTO fichas_a_fusionar
      FROM public.ordenes_trabajo
      WHERE (
        id_orden_original = ficha_original_id
        OR (id_orden_original IS NULL AND numero_op = numero_op_comun AND id <> ficha_original_id)
      )
      AND id <> ficha_original_id
      AND COALESCE(visible_en_tablero, true) = true;

      IF fichas_a_fusionar IS NOT NULL AND array_length(fichas_a_fusionar, 1) > 0 THEN
        UPDATE public.historial_movimientos
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar);

        UPDATE public.comentarios_orden
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar);

        UPDATE public.tarea_subitems
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar);

        UPDATE public.archivos_adjuntos
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar);

        UPDATE public.enlaces_adjuntos
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar);

        UPDATE public.orden_materiales
        SET id_orden = ficha_original_id
        WHERE id_orden = ANY(fichas_a_fusionar)
          AND NOT EXISTS (
            SELECT 1
            FROM public.orden_materiales om2
            WHERE om2.id_orden = ficha_original_id
              AND om2.id_material = orden_materiales.id_material
          );

        UPDATE public.ordenes_trabajo
        SET visible_en_tablero = false
        WHERE id = ANY(fichas_a_fusionar);
      END IF;

      UPDATE public.ordenes_trabajo
      SET
        estado = 'Finalizado en Taller',
        sector = 'Finalizado en Taller',
        sector_inicial = 'Finalizado en Taller',
        es_duplicado = false,
        visible_en_tablero = true,
        sectores = COALESCE(NEW.sectores, sectores),
        ubicacion_final = COALESCE(NEW.ubicacion_final, ubicacion_previa, ubicacion_final),
        descripcion = COALESCE(NEW.descripcion, descripcion),
        operario_asignado = COALESCE(NEW.operario_asignado, operario_asignado),
        prioridad = COALESCE(NEW.prioridad, prioridad),
        fecha_entrega = COALESCE(NEW.fecha_entrega, fecha_entrega),
        materiales = COALESCE(NEW.materiales, materiales),
        etiquetas = COALESCE(NEW.etiquetas, etiquetas),
        foto_url = COALESCE(NEW.foto_url, foto_url),
        telefono_cliente = COALESCE(NEW.telefono_cliente, telefono_cliente),
        email_cliente = COALESCE(NEW.email_cliente, email_cliente),
        direccion_cliente = COALESCE(NEW.direccion_cliente, direccion_cliente),
        whatsapp_link = COALESCE(NEW.whatsapp_link, whatsapp_link),
        ubicacion_link = COALESCE(NEW.ubicacion_link, ubicacion_link),
        drive_link = COALESCE(NEW.drive_link, drive_link),
        brief_publico = COALESCE(NEW.brief_publico, brief_publico),
        objetivo_proyecto = COALESCE(NEW.objetivo_proyecto, objetivo_proyecto),
        publico_objetivo = COALESCE(NEW.publico_objetivo, publico_objetivo),
        estilo_diseno = COALESCE(NEW.estilo_diseno, estilo_diseno),
        referencias = COALESCE(NEW.referencias, referencias),
        deadline_brief = COALESCE(NEW.deadline_brief, deadline_brief)
      WHERE id = ficha_original_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_articulos_empresa_imagenes_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_clientes_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_libro_actas_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_movimientos_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_orden_with_contact(p_id integer, p_telefono_cliente text DEFAULT NULL::text, p_email_cliente text DEFAULT NULL::text, p_direccion_cliente text DEFAULT NULL::text, p_whatsapp_link text DEFAULT NULL::text, p_ubicacion_link text DEFAULT NULL::text, p_drive_link text DEFAULT NULL::text, p_foto_url text DEFAULT NULL::text, p_otros_campos jsonb DEFAULT NULL::jsonb)
 RETURNS TABLE(id integer, numero_op character varying, cliente character varying, telefono_cliente text, email_cliente text, direccion_cliente text, whatsapp_link text, ubicacion_link text, drive_link text, foto_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  updated_row public.ordenes_trabajo%ROWTYPE;
BEGIN
  UPDATE public.ordenes_trabajo
  SET
    telefono_cliente = COALESCE(p_telefono_cliente, telefono_cliente),
    email_cliente = COALESCE(p_email_cliente, email_cliente),
    direccion_cliente = COALESCE(p_direccion_cliente, direccion_cliente),
    whatsapp_link = COALESCE(p_whatsapp_link, whatsapp_link),
    ubicacion_link = COALESCE(p_ubicacion_link, ubicacion_link),
    drive_link = COALESCE(p_drive_link, drive_link),
    foto_url = COALESCE(p_foto_url, foto_url)
  WHERE id = p_id
  RETURNING * INTO updated_row;

  IF p_otros_campos IS NOT NULL THEN
    NULL;
  END IF;

  RETURN QUERY
  SELECT
    updated_row.id,
    updated_row.numero_op,
    updated_row.cliente,
    updated_row.telefono_cliente,
    updated_row.email_cliente,
    updated_row.direccion_cliente,
    updated_row.whatsapp_link,
    updated_row.ubicacion_link,
    updated_row.drive_link,
    updated_row.foto_url;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_pagos_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_pedido_compra_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_proveedor_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_horario_fijo(p_id_usuario integer, p_hora_entrada time without time zone, p_hora_salida time without time zone, p_horas_semanales numeric DEFAULT NULL::numeric, p_observaciones text DEFAULT NULL::text, p_mes date DEFAULT NULL::date, p_trabaja_sabado boolean DEFAULT true, p_sabado_entrada time without time zone DEFAULT NULL::time without time zone, p_sabado_salida time without time zone DEFAULT NULL::time without time zone)
 RETURNS horarios_empleados
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result public.horarios_empleados;
  v_mes date := COALESCE(date_trunc('month', p_mes)::date, date_trunc('month', now())::date);
  v_prev_sab_e time;
  v_prev_sab_s time;
BEGIN
  SELECT h.sabado_entrada, h.sabado_salida
    INTO v_prev_sab_e, v_prev_sab_s
  FROM public.horarios_empleados h
  WHERE h.id_usuario = p_id_usuario
    AND h.tipo_horario = 'fijo'
    AND h.dia_semana IS NULL
    AND COALESCE(h.activo, true)
  ORDER BY h.fecha_inicio DESC NULLS LAST
  LIMIT 1;

  DELETE FROM public.horarios_empleados
  WHERE id_usuario = p_id_usuario
    AND tipo_horario = 'fijo'
    AND dia_semana IS NULL
    AND fecha_inicio = v_mes;

  INSERT INTO public.horarios_empleados (
    id_usuario, tipo_horario, dia_semana, hora_entrada, hora_salida,
    horas_semanales, observaciones, activo, fecha_inicio, trabaja_sabado,
    sabado_entrada, sabado_salida
  )
  VALUES (
    p_id_usuario, 'fijo', NULL, p_hora_entrada, p_hora_salida,
    p_horas_semanales, p_observaciones, true, v_mes, COALESCE(p_trabaja_sabado, true),
    COALESCE(p_sabado_entrada, v_prev_sab_e),
    COALESCE(p_sabado_salida, v_prev_sab_s)
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_sabado_medio(p_id_usuario integer, p_modo text, p_updated_by integer DEFAULT NULL::integer)
 RETURNS rrhh_sabado_medio
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_modo text := lower(trim(COALESCE(p_modo, 'todos')));
  v_result public.rrhh_sabado_medio;
BEGIN
  IF p_id_usuario IS NULL OR p_id_usuario <= 0 THEN
    RAISE EXCEPTION 'id_usuario inválido';
  END IF;

  IF v_modo NOT IN ('todos', 'par', 'impar') THEN
    RAISE EXCEPTION 'modo inválido: % (usar todos|par|impar)', p_modo;
  END IF;

  INSERT INTO public.rrhh_sabado_medio (id_usuario, modo, updated_at, updated_by)
  VALUES (p_id_usuario, v_modo, now(), p_updated_by)
  ON CONFLICT (id_usuario) DO UPDATE
    SET modo = EXCLUDED.modo,
        updated_at = now(),
        updated_by = COALESCE(EXCLUDED.updated_by, public.rrhh_sabado_medio.updated_by)
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_inactivo_login_hint(p_usuario text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.usuarios u
     WHERE lower(trim(u.nombre)) = lower(trim(p_usuario))
       AND COALESCE(u.activo, true) = false
  );
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_mis_pruebas(p_usuario_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_usuario_id IS NULL THEN
    RAISE EXCEPTION 'Usuario requerido';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id_asignacion', s.id_asignacion,
          'id_prueba', s.id_prueba,
          'titulo', s.titulo,
          'descripcion', s.descripcion,
          'tiempo_total_segundos', s.tiempo_total_segundos,
          'porcentaje_aprobacion', s.porcentaje_aprobacion,
          'estado', s.estado,
          'iniciado_at', s.iniciado_at,
          'finalizado_at', s.finalizado_at,
          'tiempo_limite_fin', s.tiempo_limite_fin,
          'puntaje_obtenido', s.puntaje_obtenido,
          'puntaje_maximo', s.puntaje_maximo,
          'aprobado', s.aprobado,
          'calificacion_pendiente', s.calificacion_pendiente
        )
      )
      FROM (
        SELECT
          a.id AS id_asignacion,
          a.id_prueba,
          p.titulo,
          p.descripcion,
          p.tiempo_total_segundos,
          p.porcentaje_aprobacion,
          a.estado,
          a.iniciado_at,
          a.finalizado_at,
          a.tiempo_limite_fin,
          a.puntaje_obtenido,
          a.puntaje_maximo,
          a.aprobado,
          a.calificacion_pendiente
        FROM public.pruebas_asignaciones a
        JOIN public.pruebas_conocimiento p ON p.id = a.id_prueba
        WHERE a.id_usuario = p_usuario_id
        ORDER BY a.created_at DESC
      ) s
    ),
    '[]'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_participa_room_dm(p_user_id integer, p_room_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_rooms r
    WHERE r.id = p_room_id
      AND r.tipo = 'privado'
      AND r.nombre ~ '^dm:\d+:\d+$'
      AND (
        r.nombre LIKE 'dm:' || p_user_id::text || ':%'
        OR r.nombre LIKE 'dm:%:' || p_user_id::text
      )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_prueba_finalizar(p_usuario_id integer, p_id_asignacion uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.pruebas_asignaciones
  SET
    estado = 'finalizada',
    finalizado_at = now()
  WHERE id = p_id_asignacion
    AND id_usuario = p_usuario_id
    AND estado = 'en_progreso';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se pudo finalizar';
  END IF;

  PERFORM public._prueba_aplicar_autocalificacion_mc(p_id_asignacion);
  PERFORM public._prueba_recalcular_asignacion(p_id_asignacion);

  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_prueba_iniciar(p_usuario_id integer, p_id_prueba uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_aid uuid;
  v_lim timestamptz;
  v_seg integer;
BEGIN
  IF p_usuario_id IS NULL OR p_id_prueba IS NULL THEN
    RAISE EXCEPTION 'Datos inválidos';
  END IF;

  SELECT a.id INTO v_aid
  FROM public.pruebas_asignaciones a
  WHERE a.id_prueba = p_id_prueba AND a.id_usuario = p_usuario_id AND a.estado = 'en_progreso';
  IF v_aid IS NOT NULL THEN
    RETURN v_aid;
  END IF;

  SELECT a.id, p.tiempo_total_segundos
  INTO v_aid, v_seg
  FROM public.pruebas_asignaciones a
  JOIN public.pruebas_conocimiento p ON p.id = a.id_prueba
  WHERE a.id_prueba = p_id_prueba AND a.id_usuario = p_usuario_id AND a.estado = 'pendiente';

  IF v_aid IS NULL THEN
    RAISE EXCEPTION 'No hay prueba pendiente para iniciar';
  END IF;

  v_lim := CASE
    WHEN v_seg IS NOT NULL THEN now() + make_interval(secs => v_seg)
    ELSE NULL
  END;

  UPDATE public.pruebas_asignaciones
  SET
    estado = 'en_progreso',
    iniciado_at = now(),
    tiempo_limite_fin = v_lim
  WHERE id = v_aid;

  RETURN v_aid;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_prueba_pantalla(p_usuario_id integer, p_id_asignacion uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_prueba_id uuid;
  v_estado text;
BEGIN
  SELECT a.id_prueba, a.estado
  INTO v_prueba_id, v_estado
  FROM public.pruebas_asignaciones a
  WHERE a.id = p_id_asignacion AND a.id_usuario = p_usuario_id;

  IF v_prueba_id IS NULL THEN
    RAISE EXCEPTION 'Asignación no encontrada';
  END IF;
  IF v_estado = 'pendiente' THEN
    RAISE EXCEPTION 'Iniciá la prueba antes de abrirla';
  END IF;
  IF v_estado NOT IN ('en_progreso', 'finalizada') THEN
    RAISE EXCEPTION 'Estado de prueba no válido';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id_asignacion', a.id,
      'estado', a.estado,
      'tiempo_limite_fin', a.tiempo_limite_fin,
      'iniciado_at', a.iniciado_at,
      'finalizado_at', a.finalizado_at,
      'puntaje_obtenido', a.puntaje_obtenido,
      'puntaje_maximo', a.puntaje_maximo,
      'aprobado', a.aprobado,
      'calificacion_pendiente', a.calificacion_pendiente,
      'prueba', jsonb_build_object(
        'id', p.id,
        'titulo', p.titulo,
        'descripcion', p.descripcion,
        'tiempo_total_segundos', p.tiempo_total_segundos,
        'porcentaje_aprobacion', p.porcentaje_aprobacion
      ),
      'preguntas', COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', pp.id,
              'orden', pp.orden,
              'texto', pp.texto,
              'tipo', pp.tipo,
              'tiempo_segundos', pp.tiempo_segundos,
              'puntos', pp.puntos,
              'opciones', CASE WHEN pp.tipo = 'multiple_choice' THEN pp.opciones ELSE NULL END
            )
          )
          FROM (
            SELECT * FROM public.pruebas_preguntas pp2
            WHERE pp2.id_prueba = p.id
            ORDER BY pp2.orden, pp2.created_at
          ) pp
        ),
        '[]'::jsonb
      ),
      'mis_respuestas', COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'id_pregunta', r.id_pregunta,
              'respuesta_texto', r.respuesta_texto,
              'opcion_elegida', r.opcion_elegida,
              'puntos_obtenidos', r.puntos_obtenidos
            )
          )
          FROM public.pruebas_respuestas r
          WHERE r.id_asignacion = a.id
        ),
        '[]'::jsonb
      )
    )
    FROM public.pruebas_asignaciones a
    JOIN public.pruebas_conocimiento p ON p.id = a.id_prueba
    WHERE a.id = p_id_asignacion
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuario_prueba_responder(p_usuario_id integer, p_id_asignacion uuid, p_id_pregunta uuid, p_respuesta_texto text, p_opcion_elegida integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ok boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.pruebas_asignaciones a
    WHERE a.id = p_id_asignacion
      AND a.id_usuario = p_usuario_id
      AND a.estado = 'en_progreso'
      AND (a.tiempo_limite_fin IS NULL OR a.tiempo_limite_fin > now())
  )
  INTO v_ok;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'No se puede guardar la respuesta (estado o tiempo)';
  END IF;

  INSERT INTO public.pruebas_respuestas (id_asignacion, id_pregunta, respuesta_texto, opcion_elegida)
  VALUES (p_id_asignacion, p_id_pregunta, p_respuesta_texto, p_opcion_elegida)
  ON CONFLICT (id_asignacion, id_pregunta)
  DO UPDATE SET
    respuesta_texto = EXCLUDED.respuesta_texto,
    opcion_elegida = EXCLUDED.opcion_elegida,
    created_at = now();

  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.usuarios_ids_por_roles(p_roles text[])
 RETURNS TABLE(id integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id FROM public.usuarios u WHERE u.rol = ANY(p_roles);
$function$
;

CREATE OR REPLACE FUNCTION public.validar_mensaje_pedido_sin_pii(p_mensaje text)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  v text := lower(coalesce(trim(p_mensaje), ''));
  v_digits text;
BEGIN
  IF v = '' THEN
    RAISE EXCEPTION 'El mensaje está vacío';
  END IF;

  IF v ~ '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' THEN
    RAISE EXCEPTION 'No podés incluir direcciones de email en el mensaje';
  END IF;

  IF v ~ '(whatsapp|wsp|wa\.me|api\.whatsapp)' THEN
    RAISE EXCEPTION 'No podés compartir enlaces de WhatsApp';
  END IF;

  IF v ~ '(t\.me/|telegram\.me/)' THEN
    RAISE EXCEPTION 'No podés compartir enlaces de Telegram';
  END IF;

  v_digits := regexp_replace(v, '[^0-9]', '', 'g');
  IF v_digits ~ '\d{22}' THEN
    RAISE EXCEPTION 'No podés incluir CBU, CVU u otros datos bancarios';
  END IF;

  IF v ~ '(\+?54\s?)?(9\s?)?(11|[2-9]\d{2})[\s.-]?\d{3,4}[\s.-]?\d{4}' THEN
    RAISE EXCEPTION 'No podés incluir números de teléfono';
  END IF;

  IF v ~ '\b\d{2,4}[\s.-]\d{3,4}[\s.-]?\d{3,4}\b' THEN
    RAISE EXCEPTION 'No podés incluir números de teléfono';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validar_sectores_kanban(p_sectores text[], p_sector_inicial text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  sectores_validos text[] := ARRAY['Claude',
    'Diseño Gráfico',
    'Diseño en Proceso',
    'En Espera',
    'Imprenta (Área de Impresión)',
    'Taller de Imprenta',
    'Taller Gráfico',
    'Instalaciones',
    'Metalúrgica',
    'Finalizado en Taller',
    'Almacén de Entrega',
    'Visitas a coordinar',
    'Asesor Técnico',
    'Presupuestos',
    'Armados/Enviados',
    'No Aprobados',
    'Finalizado'
  ];
  sector_item text;
BEGIN
  IF p_sector_inicial IS NOT NULL AND NOT (p_sector_inicial = ANY(sectores_validos)) THEN
    RETURN false;
  END IF;

  IF p_sectores IS NOT NULL THEN
    FOREACH sector_item IN ARRAY p_sectores
    LOOP
      IF NOT (sector_item = ANY(sectores_validos)) THEN
        RETURN false;
      END IF;
    END LOOP;
  END IF;

  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.venta_actualizar_cobro(p_actor_id integer, p_id_cobro bigint, p_monto numeric DEFAULT NULL::numeric, p_fecha_pago date DEFAULT NULL::date, p_metodo_pago text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text, p_caja_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cobro public.venta_cobros%ROWTYPE;
  v_venta_json jsonb;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para editar cobros';
  END IF;

  UPDATE public.venta_cobros c SET
    monto = CASE WHEN p_monto IS NOT NULL THEN round(p_monto, 2) ELSE c.monto END,
    fecha_pago = COALESCE(p_fecha_pago, c.fecha_pago),
    metodo_pago = CASE WHEN p_metodo_pago IS NOT NULL THEN NULLIF(trim(p_metodo_pago), '') ELSE c.metodo_pago END,
    observaciones = CASE WHEN p_observaciones IS NOT NULL THEN NULLIF(trim(p_observaciones), '') ELSE c.observaciones END,
    caja_slug = CASE WHEN p_caja_slug IS NOT NULL THEN NULLIF(trim(p_caja_slug), '') ELSE c.caja_slug END,
    updated_at = now()
  WHERE c.id = p_id_cobro
  RETURNING * INTO v_cobro;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cobro % no encontrado', p_id_cobro;
  END IF;
  IF v_cobro.monto <= 0 THEN
    RAISE EXCEPTION 'Monto de cobro inválido';
  END IF;

  v_venta_json := public.venta_recalcular_pago_desde_cobros(v_cobro.id_venta);

  RETURN jsonb_build_object(
    'cobro', to_jsonb(v_cobro),
    'venta', v_venta_json,
    'cobros', public.venta_listar_cobros(v_cobro.id_venta)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.venta_es_autogestion_totem(p_venta ventas)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    coalesce(p_venta.nombre_vendedor, '') ILIKE '%totem%'
    OR coalesce(p_venta.observaciones, '') ILIKE '%tótem%'
    OR coalesce(p_venta.observaciones, '') ILIKE '%totem%'
    OR EXISTS (
      SELECT 1
      FROM public.totem_impresion_solicitudes s
      WHERE s.id_venta = p_venta.id
    );
$function$
;

CREATE OR REPLACE FUNCTION public.venta_listar_cobros(p_id_venta integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(to_jsonb(c.*) ORDER BY c.fecha_pago ASC, c.id ASC)
    FROM public.venta_cobros c
    WHERE c.id_venta = p_id_venta
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.venta_recalcular_pago_desde_cobros(p_id_venta integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total numeric;
  v_sum numeric;
  v_estado text;
  v_caja text;
  v_out jsonb;
BEGIN
  SELECT valor_total INTO v_total FROM public.ventas WHERE id = p_id_venta;
  IF v_total IS NULL THEN
    RAISE EXCEPTION 'Venta % no encontrada', p_id_venta;
  END IF;

  SELECT COALESCE(SUM(monto), 0),
         (ARRAY_AGG(caja_slug ORDER BY fecha_pago DESC, id DESC))[1]
    INTO v_sum, v_caja
  FROM public.venta_cobros
  WHERE id_venta = p_id_venta;

  IF v_sum <= 0 THEN
    v_estado := 'Pendiente';
  ELSIF v_sum + 0.009 >= v_total THEN
    v_estado := 'Pagado';
    v_sum := v_total;
  ELSE
    v_estado := 'Parcial';
  END IF;

  UPDATE public.ventas
  SET monto_pagado = CASE WHEN v_estado = 'Pendiente' THEN NULL ELSE round(v_sum, 2) END,
      estado_pago = CASE
        WHEN estado_pago = 'Cancelado' THEN estado_pago
        ELSE v_estado
      END,
      caja_slug_cobro = COALESCE(v_caja, caja_slug_cobro),
      updated_at = now()
  WHERE id = p_id_venta
  RETURNING to_jsonb(ventas.*) INTO v_out;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.venta_registrar_cobro(p_actor_id integer, p_id_venta integer, p_monto numeric, p_fecha_pago date DEFAULT NULL::date, p_metodo_pago text DEFAULT NULL::text, p_caja_slug text DEFAULT NULL::text, p_usuario_nombre text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_venta public.ventas%ROWTYPE;
  v_cobro public.venta_cobros%ROWTYPE;
  v_count integer;
  v_seed numeric;
  v_venta_json jsonb;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar cobros';
  END IF;
  IF p_monto IS NULL OR p_monto <= 0 THEN
    RAISE EXCEPTION 'Monto de cobro inválido';
  END IF;

  SELECT * INTO v_venta FROM public.ventas WHERE id = p_id_venta FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venta % no encontrada', p_id_venta;
  END IF;
  IF v_venta.estado_pago = 'Cancelado' THEN
    RAISE EXCEPTION 'No se puede cobrar una venta cancelada';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.venta_cobros WHERE id_venta = p_id_venta;
  IF v_count = 0 THEN
    v_seed := COALESCE(v_venta.monto_pagado, 0);
    IF v_seed > 0 THEN
      INSERT INTO public.venta_cobros (
        id_venta, monto, fecha_pago, metodo_pago, caja_slug,
        id_usuario, usuario_nombre, observaciones
      ) VALUES (
        p_id_venta,
        round(v_seed, 2),
        COALESCE(v_venta.fecha_venta, (timezone('America/Argentina/Buenos_Aires', now()))::date),
        v_venta.metodo_pago,
        v_venta.caja_slug_cobro,
        v_venta.id_vendedor,
        v_venta.nombre_vendedor,
        'Cobro previo (seed al habilitar historial)'
      );
    END IF;
  END IF;

  INSERT INTO public.venta_cobros (
    id_venta, monto, fecha_pago, metodo_pago, caja_slug,
    id_usuario, usuario_nombre, observaciones
  ) VALUES (
    p_id_venta,
    round(p_monto, 2),
    COALESCE(p_fecha_pago, (timezone('America/Argentina/Buenos_Aires', now()))::date),
    NULLIF(trim(COALESCE(p_metodo_pago, v_venta.metodo_pago, '')), ''),
    NULLIF(trim(COALESCE(p_caja_slug, '')), ''),
    p_actor_id,
    NULLIF(trim(COALESCE(p_usuario_nombre, '')), ''),
    NULLIF(trim(COALESCE(p_observaciones, '')), '')
  )
  RETURNING * INTO v_cobro;

  v_venta_json := public.venta_recalcular_pago_desde_cobros(p_id_venta);

  RETURN jsonb_build_object(
    'cobro', to_jsonb(v_cobro),
    'venta', v_venta_json,
    'cobros', public.venta_listar_cobros(p_id_venta)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_actor_nombre(p_actor_id integer)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(NULLIF(btrim(u.nombre), ''), 'Usuario')
  FROM public.usuarios u
  WHERE u.id = p_actor_id
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_actualizar_oportunidad(p_actor_id integer, p_id integer, p_cliente_nombre character varying DEFAULT NULL::character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT NULL::integer, p_etapa character varying DEFAULT NULL::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_id_op integer DEFAULT NULL::integer, p_numero_op character varying DEFAULT NULL::character varying, p_observaciones text DEFAULT NULL::text, p_activo boolean DEFAULT NULL::boolean)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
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
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_agregar_item(p_actor_id integer, p_id_venta integer, p_descripcion text, p_precio_unitario numeric, p_cantidad numeric DEFAULT 1.000, p_id_articulo_stock integer DEFAULT NULL::integer, p_codigo_articulo character varying DEFAULT NULL::character varying, p_descuento numeric DEFAULT 0, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para modificar ventas';
  END IF;

  RETURN public.agregar_item_venta(
    p_id_venta => p_id_venta,
    p_descripcion => p_descripcion,
    p_precio_unitario => p_precio_unitario,
    p_cantidad => p_cantidad,
    p_id_articulo_stock => p_id_articulo_stock,
    p_codigo_articulo => p_codigo_articulo,
    p_descuento => p_descuento,
    p_observaciones => p_observaciones
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_anular_motivo(p_actor_id integer, p_id_venta integer, p_motivo text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_venta public.ventas;
  v_nota text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para anular ventas';
  END IF;
  IF p_motivo IS NULL OR btrim(p_motivo) = '' THEN
    RAISE EXCEPTION 'Escribí por qué se elimina la venta';
  END IF;

  SELECT * INTO v_venta FROM public.ventas WHERE id = p_id_venta;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venta no encontrada';
  END IF;

  v_nota := '[Eliminada por ' || public.ventas_actor_nombre(p_actor_id) || ': ' || btrim(p_motivo) || ']';

  UPDATE public.ventas
  SET estado_pago = 'Cancelado',
      observaciones = CASE
        WHEN observaciones IS NULL OR btrim(observaciones) = '' THEN v_nota
        ELSE observaciones || E'\n' || v_nota
      END,
      updated_at = now()
  WHERE id = p_id_venta;

  PERFORM public.ventas_registrar_cambio(
    p_actor_id,
    p_id_venta,
    'eliminar_venta',
    btrim(p_motivo),
    NULL,
    jsonb_build_object(
      'estado_anterior', v_venta.estado_pago,
      'valor_total', v_venta.valor_total,
      'metodo_pago', v_venta.metodo_pago
    )
  );

  RETURN json_build_object('success', true, 'estado_pago', 'Cancelado');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_asignar_numero()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.numero_venta := 'VENT-'
    || to_char(COALESCE(NEW.fecha_venta, CURRENT_DATE), 'YYYYMMDD')
    || '-' || lpad(nextval('public.ventas_numero_seq')::text, 4, '0');
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_bloquear_cc_sin_habilitar()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.metodo_pago IS NULL OR NEW.metodo_pago !~* 'cuenta[[:space:]]*corriente' THEN
    RETURN NEW;
  END IF;
  IF NEW.id_cliente IS NULL OR NOT public.cliente_habilitado_cuenta_corriente(NEW.id_cliente) THEN
    RAISE EXCEPTION 'Este cliente no está habilitado para cuenta corriente. Hay que darlo de alta y aprobarlo antes de vender a cuenta.';
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_borrar_item_motivo(p_actor_id integer, p_id_item integer, p_motivo text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item public.ventas_items;
  v_total numeric(15,2);
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para modificar ventas';
  END IF;
  IF p_motivo IS NULL OR btrim(p_motivo) = '' THEN
    RAISE EXCEPTION 'Escribí por qué se elimina el ítem';
  END IF;

  SELECT * INTO v_item FROM public.ventas_items WHERE id = p_id_item;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item de venta no encontrado';
  END IF;

  DELETE FROM public.ventas_items WHERE id = p_id_item;
  v_total := public.ventas_recalc_total(v_item.id_venta);

  PERFORM public.ventas_registrar_cambio(
    p_actor_id,
    v_item.id_venta,
    'eliminar_item',
    btrim(p_motivo),
    p_id_item,
    jsonb_build_object(
      'descripcion', v_item.descripcion,
      'cantidad', v_item.cantidad,
      'precio_unitario', v_item.precio_unitario,
      'precio_total', v_item.precio_total,
      'id_articulo_stock', v_item.id_articulo_stock
    )
  );

  RETURN json_build_object(
    'success', true,
    'id_venta', v_item.id_venta,
    'valor_total', v_total,
    'id_articulo_stock', v_item.id_articulo_stock,
    'cantidad', v_item.cantidad
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_crear_con_items(p_actor_id integer, p_venta jsonb, p_items jsonb DEFAULT '[]'::jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_res json;
  v_id integer;
  v_numero varchar(50);
  v_item jsonb;
  v_items_out json;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para crear ventas';
  END IF;
  IF jsonb_typeof(COALESCE(p_items, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'p_items debe ser un array';
  END IF;

  v_res := public.crear_venta_directa(
    p_cliente_nombre => COALESCE(NULLIF(p_venta->>'cliente_nombre', ''), 'Cliente'),
    p_valor_total => COALESCE(NULLIF(p_venta->>'valor_total', '')::numeric, 0),
    p_id_vendedor => NULLIF(p_venta->>'id_vendedor', '')::integer,
    p_nombre_vendedor => NULLIF(p_venta->>'nombre_vendedor', ''),
    p_cliente_telefono => NULLIF(p_venta->>'cliente_telefono', ''),
    p_cliente_email => NULLIF(p_venta->>'cliente_email', ''),
    p_cliente_dni_cuit => NULLIF(p_venta->>'cliente_dni_cuit', ''),
    p_cliente_empresa => NULLIF(p_venta->>'cliente_empresa', ''),
    p_cliente_direccion => NULLIF(p_venta->>'cliente_direccion', ''),
    p_metodo_pago => NULLIF(p_venta->>'metodo_pago', ''),
    p_estado_pago => COALESCE(NULLIF(p_venta->>'estado_pago', ''), 'Pendiente'),
    p_fecha_venta => COALESCE(NULLIF(p_venta->>'fecha_venta', '')::date, CURRENT_DATE),
    p_observaciones => NULLIF(p_venta->>'observaciones', ''),
    p_id_cliente => NULLIF(p_venta->>'id_cliente', '')::integer
  );

  v_id := NULLIF(v_res->'data'->>'id', '')::integer;
  IF v_id IS NULL THEN
    -- La función original ya explica el error; se devuelve tal cual
    RETURN v_res;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    INSERT INTO public.ventas_items (
      id_venta, id_articulo_stock, codigo_articulo, descripcion,
      cantidad, precio_unitario, precio_total, descuento, observaciones
    ) VALUES (
      v_id,
      NULLIF(v_item->>'id_articulo_stock', '')::integer,
      NULLIF(v_item->>'codigo_articulo', ''),
      COALESCE(NULLIF(v_item->>'descripcion', ''), 'Ítem'),
      COALESCE(NULLIF(v_item->>'cantidad', '')::numeric, 1),
      COALESCE(NULLIF(v_item->>'precio_unitario', '')::numeric, 0),
      COALESCE(NULLIF(v_item->>'cantidad', '')::numeric, 1) * COALESCE(NULLIF(v_item->>'precio_unitario', '')::numeric, 0)
        - COALESCE(NULLIF(v_item->>'descuento', '')::numeric, 0),
      COALESCE(NULLIF(v_item->>'descuento', '')::numeric, 0),
      NULLIF(v_item->>'observaciones', '')
    );
  END LOOP;

  -- Con ítems, el total es la suma de los ítems
  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) > 0 THEN
    UPDATE public.ventas v
    SET valor_total = (SELECT COALESCE(SUM(vi.precio_total), 0) FROM public.ventas_items vi WHERE vi.id_venta = v_id),
        updated_at = now()
    WHERE v.id = v_id;
  END IF;

  SELECT v.numero_venta INTO v_numero FROM public.ventas v WHERE v.id = v_id;

  -- Los ids de los ítems se devuelven para descontar stock sin duplicar
  SELECT COALESCE(json_agg(json_build_object(
           'id', vi.id,
           'id_articulo_stock', vi.id_articulo_stock,
           'cantidad', vi.cantidad
         ) ORDER BY vi.id), '[]'::json)
  INTO v_items_out
  FROM public.ventas_items vi
  WHERE vi.id_venta = v_id;

  RETURN json_build_object(
    'success', true,
    'data', json_build_object('id', v_id, 'numero_venta', v_numero, 'items', v_items_out)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_crear_desde_oportunidad(p_actor_id integer, p_id_oportunidad integer, p_id_op integer, p_numero_op character varying, p_valor_total numeric, p_id_vendedor integer, p_nombre_vendedor character varying, p_metodo_pago character varying DEFAULT NULL::character varying, p_estado_pago character varying DEFAULT 'Pendiente'::character varying, p_fecha_venta date DEFAULT CURRENT_DATE, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para crear ventas';
  END IF;

  RETURN public.crear_venta_desde_oportunidad(
    p_id_oportunidad => p_id_oportunidad,
    p_id_op => p_id_op,
    p_numero_op => p_numero_op,
    p_valor_total => p_valor_total,
    p_id_vendedor => p_id_vendedor,
    p_nombre_vendedor => p_nombre_vendedor,
    p_metodo_pago => p_metodo_pago,
    p_estado_pago => p_estado_pago,
    p_fecha_venta => p_fecha_venta,
    p_observaciones => p_observaciones
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_crear_directa(p_actor_id integer, p_cliente_nombre character varying, p_valor_total numeric, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_metodo_pago character varying DEFAULT NULL::character varying, p_estado_pago character varying DEFAULT 'Pendiente'::character varying, p_fecha_venta date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para crear ventas';
  END IF;

  RETURN public.crear_venta_directa(
    p_cliente_nombre => p_cliente_nombre,
    p_valor_total => p_valor_total,
    p_id_vendedor => p_id_vendedor,
    p_nombre_vendedor => p_nombre_vendedor,
    p_cliente_telefono => p_cliente_telefono,
    p_cliente_email => p_cliente_email,
    p_cliente_dni_cuit => p_cliente_dni_cuit,
    p_cliente_empresa => p_cliente_empresa,
    p_cliente_direccion => p_cliente_direccion,
    p_metodo_pago => p_metodo_pago,
    p_estado_pago => p_estado_pago,
    p_fecha_venta => p_fecha_venta,
    p_observaciones => p_observaciones,
    p_id_cliente => p_id_cliente
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_crear_oportunidad(p_actor_id integer, p_cliente_nombre character varying, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT 50, p_etapa character varying DEFAULT 'Prospecto'::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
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
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_crear_seguimiento(p_actor_id integer, p_id_oportunidad integer, p_tipo_seguimiento character varying, p_descripcion text, p_id_usuario integer, p_nombre_usuario character varying, p_proxima_accion text DEFAULT NULL::text, p_fecha_proxima_accion date DEFAULT NULL::date)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar seguimientos';
  END IF;

  RETURN public.crear_seguimiento_venta(
    p_id_oportunidad => p_id_oportunidad,
    p_tipo_seguimiento => p_tipo_seguimiento,
    p_descripcion => p_descripcion,
    p_id_usuario => p_id_usuario,
    p_nombre_usuario => p_nombre_usuario,
    p_proxima_accion => p_proxima_accion,
    p_fecha_proxima_accion => p_fecha_proxima_accion
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_detectar_origen()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.origen IS NULL
     AND NEW.observaciones ~* '(cargad[oa]|cerrad[oa]|venta)\s+(por\s+)?claude\M' THEN
    NEW.origen := 'claude';
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_editar_item(p_actor_id integer, p_id_item integer, p_descripcion text, p_cantidad numeric, p_precio_unitario numeric, p_descuento numeric DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item public.ventas_items;
  v_total numeric(15,2);
  v_precio_total numeric(15,2);
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para modificar ventas';
  END IF;
  IF p_descripcion IS NULL OR btrim(p_descripcion) = '' THEN
    RAISE EXCEPTION 'La descripción del ítem es obligatoria';
  END IF;
  IF COALESCE(p_cantidad, 0) <= 0 THEN
    RAISE EXCEPTION 'La cantidad debe ser mayor a 0';
  END IF;

  SELECT * INTO v_item FROM public.ventas_items WHERE id = p_id_item;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item de venta no encontrado';
  END IF;

  v_precio_total := (p_precio_unitario * p_cantidad) - COALESCE(p_descuento, 0);

  UPDATE public.ventas_items
  SET descripcion = btrim(p_descripcion),
      cantidad = p_cantidad,
      precio_unitario = p_precio_unitario,
      descuento = COALESCE(p_descuento, 0),
      precio_total = v_precio_total
  WHERE id = p_id_item;

  v_total := public.ventas_recalc_total(v_item.id_venta);

  PERFORM public.ventas_registrar_cambio(
    p_actor_id,
    v_item.id_venta,
    'editar_item',
    NULL,
    p_id_item,
    jsonb_build_object(
      'antes', jsonb_build_object(
        'descripcion', v_item.descripcion,
        'cantidad', v_item.cantidad,
        'precio_unitario', v_item.precio_unitario,
        'descuento', v_item.descuento,
        'precio_total', v_item.precio_total
      ),
      'despues', jsonb_build_object(
        'descripcion', btrim(p_descripcion),
        'cantidad', p_cantidad,
        'precio_unitario', p_precio_unitario,
        'descuento', COALESCE(p_descuento, 0),
        'precio_total', v_precio_total
      )
    )
  );

  RETURN json_build_object('success', true, 'valor_total', v_total);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_eliminar_item(p_actor_id integer, p_id_item integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para modificar ventas';
  END IF;

  RETURN public.eliminar_item_venta(p_id_item => p_id_item);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_recalc_total(p_id_venta integer)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total numeric(15,2);
BEGIN
  SELECT COALESCE(SUM(precio_total), 0) INTO v_total
  FROM public.ventas_items
  WHERE id_venta = p_id_venta;

  UPDATE public.ventas
  SET valor_total = v_total,
      updated_at = now()
  WHERE id = p_id_venta;

  RETURN v_total;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_registrar_cambio(p_actor_id integer, p_id_venta integer, p_accion text, p_motivo text DEFAULT NULL::text, p_id_item integer DEFAULT NULL::integer, p_detalle jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar cambios de venta';
  END IF;

  INSERT INTO public.ventas_auditoria (
    id_venta, id_item, accion, motivo, actor_id, actor_nombre, detalle
  ) VALUES (
    p_id_venta,
    p_id_item,
    p_accion,
    NULLIF(btrim(COALESCE(p_motivo, '')), ''),
    p_actor_id,
    public.ventas_actor_nombre(p_actor_id),
    p_detalle
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ventas_upsert(p_actor_id integer, p_row jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_out jsonb;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para escribir ventas';
  END IF;

  v_id := NULLIF(p_row->>'id', '')::integer;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'ventas_upsert requiere id (altas vía crear_venta_*)';
  END IF;

  UPDATE public.ventas AS v SET
    id_op = CASE WHEN p_row ? 'id_op' THEN NULLIF(p_row->>'id_op', '')::integer ELSE v.id_op END,
    numero_op = CASE WHEN p_row ? 'numero_op' THEN NULLIF(p_row->>'numero_op', '') ELSE v.numero_op END,
    valor_total = CASE WHEN p_row ? 'valor_total' THEN NULLIF(p_row->>'valor_total', '')::numeric ELSE v.valor_total END,
    metodo_pago = CASE WHEN p_row ? 'metodo_pago' THEN NULLIF(p_row->>'metodo_pago', '') ELSE v.metodo_pago END,
    estado_pago = CASE WHEN p_row ? 'estado_pago' THEN NULLIF(p_row->>'estado_pago', '') ELSE v.estado_pago END,
    monto_pagado = CASE WHEN p_row ? 'monto_pagado' THEN NULLIF(p_row->>'monto_pagado', '')::numeric ELSE v.monto_pagado END,
    caja_slug_cobro = CASE WHEN p_row ? 'caja_slug_cobro' THEN NULLIF(p_row->>'caja_slug_cobro', '') ELSE v.caja_slug_cobro END,
    fecha_venta = CASE WHEN p_row ? 'fecha_venta' THEN NULLIF(p_row->>'fecha_venta', '')::date ELSE v.fecha_venta END,
    observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE v.observaciones END,
    comprobante_pago_url = CASE WHEN p_row ? 'comprobante_pago_url' THEN NULLIF(p_row->>'comprobante_pago_url', '') ELSE v.comprobante_pago_url END,
    comprobante_pago_texto = CASE WHEN p_row ? 'comprobante_pago_texto' THEN NULLIF(p_row->>'comprobante_pago_texto', '') ELSE v.comprobante_pago_texto END,
    comprobante_pago_ia = CASE
      WHEN p_row ? 'comprobante_pago_ia' THEN
        CASE WHEN p_row->'comprobante_pago_ia' IS NULL OR p_row->>'comprobante_pago_ia' = 'null'
          THEN NULL ELSE p_row->'comprobante_pago_ia' END
      ELSE v.comprobante_pago_ia
    END,
    detalle_pago = CASE
      WHEN p_row ? 'detalle_pago' THEN
        CASE WHEN p_row->'detalle_pago' IS NULL OR p_row->>'detalle_pago' = 'null'
          THEN NULL ELSE p_row->'detalle_pago' END
      ELSE v.detalle_pago
    END,
    mp_payment_id = CASE WHEN p_row ? 'mp_payment_id' THEN NULLIF(p_row->>'mp_payment_id', '') ELSE v.mp_payment_id END,
    mp_preference_id = CASE WHEN p_row ? 'mp_preference_id' THEN NULLIF(p_row->>'mp_preference_id', '') ELSE v.mp_preference_id END,
    updated_at = COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
  WHERE v.id = v_id
  RETURNING to_jsonb(v.*) INTO v_out;

  IF v_out IS NULL THEN
    RAISE EXCEPTION 'Venta % no encontrada', v_id;
  END IF;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verificar_alertas_vencimiento()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  orden_record record;
  dias_restantes integer;
  tipo_alerta varchar(50);
  titulo_alerta varchar(255);
  descripcion_alerta text;
  tipo_notificacion varchar(50);
  usuario_record record;
  alerta_existente boolean;
BEGIN
  -- Procesar todas las órdenes activas (no finalizadas)
  FOR orden_record IN
    SELECT 
      o.id,
      o.numero_op,
      o.cliente,
      o.fecha_entrega,
      o.estado,
      o.sector,
      o.operario_asignado
    FROM public.ordenes_trabajo o
    WHERE o.fecha_entrega IS NOT NULL
      AND o.estado NOT IN ('Finalizado en Taller', 'Entregado', 'Cancelado')
      AND o.es_duplicado = false
  LOOP
    -- Calcular días restantes
    dias_restantes := orden_record.fecha_entrega - CURRENT_DATE;
    
    -- Determinar tipo de alerta
    IF dias_restantes < 0 THEN
      -- Orden vencida
      tipo_alerta := 'vencida';
      titulo_alerta := '⚠️ Orden vencida';
      descripcion_alerta := format('La orden #%s (%s) está vencida desde hace %s día(s)', 
        orden_record.numero_op, orden_record.cliente, ABS(dias_restantes));
      tipo_notificacion := 'error';
    ELSIF dias_restantes = 0 THEN
      -- Vence hoy
      tipo_alerta := '1_dia';
      titulo_alerta := '🔴 Orden vence hoy';
      descripcion_alerta := format('La orden #%s (%s) vence HOY', 
        orden_record.numero_op, orden_record.cliente);
      tipo_notificacion := 'warning';
    ELSIF dias_restantes = 1 THEN
      -- Vence mañana
      tipo_alerta := '1_dia';
      titulo_alerta := '🟠 Orden vence mañana';
      descripcion_alerta := format('La orden #%s (%s) vence mañana', 
        orden_record.numero_op, orden_record.cliente);
      tipo_notificacion := 'warning';
    ELSIF dias_restantes <= 3 THEN
      -- Vence en 3 días o menos
      tipo_alerta := '3_dias';
      titulo_alerta := '🟡 Orden próxima a vencer';
      descripcion_alerta := format('La orden #%s (%s) vence en %s día(s)', 
        orden_record.numero_op, orden_record.cliente, dias_restantes);
      tipo_notificacion := 'info';
    ELSE
      -- No necesita alerta
      CONTINUE;
    END IF;
    
    -- Verificar si ya se envió esta alerta hoy
    SELECT EXISTS (
      SELECT 1 FROM public.alertas_vencimiento
      WHERE id_orden = orden_record.id
        AND tipo_alerta = tipo_alerta
        AND fecha_alerta = CURRENT_DATE
    ) INTO alerta_existente;
    
    -- Si ya se envió hoy, saltar
    IF alerta_existente THEN
      CONTINUE;
    END IF;
    
    -- Notificar al operario asignado
    IF orden_record.operario_asignado IS NOT NULL THEN
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read
        )
        SELECT 
          CAST(orden_record.operario_asignado AS integer),
          titulo_alerta,
          descripcion_alerta,
          tipo_notificacion,
          orden_record.id,
          false
        WHERE EXISTS (
          SELECT 1 FROM public.usuarios 
          WHERE id = CAST(orden_record.operario_asignado AS integer)
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificando operario %: %', orden_record.operario_asignado, SQLERRM;
      END;
    END IF;
    
    -- Notificar a usuarios del sector (CORREGIDO: usar get_users_by_sector)
    FOR usuario_record IN
      SELECT * FROM public.get_users_by_sector(orden_record.sector)
      WHERE orden_record.operario_asignado IS NULL 
         OR usuario_record.user_nombre != orden_record.operario_asignado
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read
        ) VALUES (
          usuario_record.user_id,
          titulo_alerta,
          descripcion_alerta,
          tipo_notificacion,
          orden_record.id,
          false
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificando usuario % del sector %: %', 
          usuario_record.user_nombre, orden_record.sector, SQLERRM;
      END;
    END LOOP;
    
    -- Registrar que se envió la alerta
    INSERT INTO public.alertas_vencimiento (
      id_orden, tipo_alerta, fecha_alerta, notificaciones_enviadas
    ) VALUES (
      orden_record.id,
      tipo_alerta,
      CURRENT_DATE,
      1
    )
    ON CONFLICT (id_orden, tipo_alerta, fecha_alerta) DO NOTHING;
    
  END LOOP;
  
  RAISE NOTICE '✅ Verificación de alertas de vencimiento completada';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verificar_ocupacion_despues_uso()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  ocupacion_record record;
BEGIN
  BEGIN
    SELECT porcentaje_ocupacion_hoy, estado_impresora
    INTO ocupacion_record
    FROM public.v_impresoras_ocupacion
    WHERE id = NEW.id_impresora;

    IF ocupacion_record.porcentaje_ocupacion_hoy >= 90
       AND ocupacion_record.estado_impresora NOT IN ('Mantenimiento', 'Fuera de Servicio') THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.user_notifications
        WHERE title LIKE format('%%%s%%', (SELECT nombre FROM public.impresoras WHERE id = NEW.id_impresora))
          AND description LIKE '%ocupación%'
          AND timestamp >= CURRENT_DATE
        LIMIT 1
      ) THEN
        PERFORM public.notificar_usuarios_taller_grafico(
          format('🔴 Impresora %s muy ocupada', (SELECT nombre FROM public.impresoras WHERE id = NEW.id_impresora)),
          format(
            'La impresora %s ha alcanzado una ocupación del %s%%.',
            (SELECT nombre FROM public.impresoras WHERE id = NEW.id_impresora),
            round(ocupacion_record.porcentaje_ocupacion_hoy::numeric, 1)::text
          ),
          'error'
        );
      END IF;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'verificar_ocupacion_despues_uso (no bloquea asignación): %', SQLERRM;
  END;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verificar_ocupacion_impresoras()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  impresora_record record;
BEGIN
  FOR impresora_record IN
    SELECT
      id,
      nombre,
      modelo,
      porcentaje_ocupacion_hoy,
      estado_impresora
    FROM public.v_impresoras_ocupacion
    WHERE porcentaje_ocupacion_hoy >= 90
      AND estado_impresora NOT IN ('Mantenimiento', 'Fuera de Servicio')
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.user_notifications
      WHERE title LIKE format('%%%s%%', impresora_record.nombre)
        AND description LIKE '%ocupación%'
        AND timestamp >= CURRENT_DATE
      LIMIT 1
    ) THEN
      PERFORM public.notificar_usuarios_taller_grafico(
        format('🔴 Impresora %s muy ocupada', impresora_record.nombre),
        format(
          'La impresora %s (%s) tiene una ocupación del %s%% hoy. Considera redistribuir trabajos.',
          impresora_record.nombre,
          COALESCE(impresora_record.modelo, 'Sin modelo'),
          round(impresora_record.porcentaje_ocupacion_hoy::numeric, 1)::text
        ),
        'error'
      );
    END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verificar_y_unificar_fichas(numero_op_param text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  ficha_original_id integer;
  total_fichas integer;
  fichas_completadas integer;
  todas_las_fichas_relacionadas integer[];
  sectores_original text[];
  ubicacion_previa text;
BEGIN
  -- Si no hay numero_op, salir
  IF numero_op_param IS NULL OR numero_op_param = '' THEN
    RETURN;
  END IF;

  -- Primero, encontrar la ficha original (la que NO es duplicada)
  SELECT id INTO ficha_original_id
  FROM public.ordenes_trabajo
  WHERE numero_op = numero_op_param
    AND es_duplicado = false
  ORDER BY id ASC
  LIMIT 1;
  
  -- Si no encontramos una ficha original, usar la primera ficha con ese numero_op
  IF ficha_original_id IS NULL THEN
    SELECT id INTO ficha_original_id
    FROM public.ordenes_trabajo
    WHERE numero_op = numero_op_param
    ORDER BY id ASC
    LIMIT 1;
  END IF;
  
  -- Si aún no encontramos nada, salir
  IF ficha_original_id IS NULL THEN
    RETURN;
  END IF;

  -- Verificar si realmente hay múltiples sectores usando la ficha original
  SELECT sectores INTO sectores_original
  FROM public.ordenes_trabajo
  WHERE id = ficha_original_id;
  
  -- Si la OP tiene 0 o 1 sector, NO unificar
  IF sectores_original IS NULL OR array_length(sectores_original, 1) <= 1 THEN
    RETURN;
  END IF;

  -- Contar total de fichas relacionadas
  SELECT COUNT(*) INTO total_fichas
  FROM public.ordenes_trabajo
  WHERE numero_op = numero_op_param;

  -- Contar fichas completadas
  SELECT COUNT(*) INTO fichas_completadas
  FROM public.ordenes_trabajo
  WHERE numero_op = numero_op_param
    AND estado = 'Finalizado en Taller';

  -- Si todas están completadas y hay más de 1, unificar
  IF fichas_completadas = total_fichas AND total_fichas > 1 THEN
    
    -- Obtener ubicación previa de la última ficha que llegó a Finalizado
    SELECT ubicacion_final INTO ubicacion_previa
    FROM public.ordenes_trabajo
    WHERE numero_op = numero_op_param
      AND estado = 'Finalizado en Taller'
      AND ubicacion_final IS NOT NULL
    ORDER BY id DESC
    LIMIT 1;
    
    -- Si no hay ubicacion_final, usar el sector de la ficha original
    IF ubicacion_previa IS NULL THEN
      SELECT sector INTO ubicacion_previa
      FROM public.ordenes_trabajo
      WHERE id = ficha_original_id;
    END IF;
    
    -- Obtener todas las IDs de fichas relacionadas (excepto la original)
    SELECT ARRAY_AGG(id) INTO todas_las_fichas_relacionadas
    FROM public.ordenes_trabajo
    WHERE numero_op = numero_op_param
      AND id != ficha_original_id;

    -- Consolidar trazabilidad
    IF todas_las_fichas_relacionadas IS NOT NULL AND array_length(todas_las_fichas_relacionadas, 1) > 0 THEN
      UPDATE public.historial_movimientos
      SET id_orden = ficha_original_id
      WHERE id_orden = ANY(todas_las_fichas_relacionadas);

      UPDATE public.comentarios_orden
      SET id_orden = ficha_original_id
      WHERE id_orden = ANY(todas_las_fichas_relacionadas);

      UPDATE public.archivos_adjuntos
      SET id_orden = ficha_original_id
      WHERE id_orden = ANY(todas_las_fichas_relacionadas);

      UPDATE public.enlaces_adjuntos
      SET id_orden = ficha_original_id
      WHERE id_orden = ANY(todas_las_fichas_relacionadas);

      -- Materiales: evitar duplicados
      UPDATE public.orden_materiales
      SET id_orden = ficha_original_id
      WHERE id_orden = ANY(todas_las_fichas_relacionadas)
      AND NOT EXISTS (
        SELECT 1 FROM public.orden_materiales om2
        WHERE om2.id_orden = ficha_original_id
          AND om2.id_material = orden_materiales.id_material
      );
    END IF;

    -- Eliminar todas las fichas relacionadas (excepto la original)
    DELETE FROM public.ordenes_trabajo
    WHERE numero_op = numero_op_param
      AND id != ficha_original_id;

    -- Actualizar la ficha original
    UPDATE public.ordenes_trabajo
    SET
      estado = 'Finalizado en Taller',
      sector = 'Finalizado en Taller',
      sector_inicial = 'Finalizado en Taller',
      es_duplicado = false,
      ubicacion_final = COALESCE(ubicacion_previa, sector)
    WHERE id = ficha_original_id;

    RAISE NOTICE '✅ Fichas unificadas para OP: % (Total: %, Completadas: %)', 
      numero_op_param, total_fichas, fichas_completadas;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vincular_deuda_cc_proveedores()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE v_count integer;
BEGIN
  UPDATE public.deuda_cc_proveedores d
  SET id_proveedor = p.id, updated_at = now()
  FROM public.proveedores p
  WHERE d.id_proveedor IS NULL
    AND (
      upper(trim(coalesce(p.razon_social, ''))) = upper(trim(d.proveedor_nombre))
      OR upper(trim(p.nombre)) = upper(trim(d.proveedor_nombre))
      OR upper(trim(p.nombre)) LIKE '%' || upper(trim(split_part(d.proveedor_nombre, ' ', 1))) || '%'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vincular_deudas_proveedores()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE v_count integer;
BEGIN
  UPDATE public.deudas_proveedores d
  SET id_proveedor = p.id, updated_at = now()
  FROM public.proveedores p
  WHERE d.id_proveedor IS NULL
    AND (
      upper(trim(coalesce(p.razon_social, ''))) = upper(trim(d.razon_social))
      OR upper(trim(p.nombre)) = upper(trim(d.razon_social))
      OR upper(trim(p.nombre)) LIKE '%' || upper(trim(split_part(d.razon_social, ',', 1))) || '%'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vincular_movimientos_proveedores()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE v_count integer;
BEGIN
  UPDATE public.movimientos_proveedores m
  SET id_proveedor = p.id, updated_at = now()
  FROM public.proveedores p
  WHERE m.id_proveedor IS NULL
    AND (
      upper(trim(coalesce(p.razon_social, ''))) = upper(trim(m.proveedor_nombre))
      OR upper(trim(p.nombre)) = upper(trim(m.proveedor_nombre))
      OR upper(trim(p.nombre)) LIKE '%' || upper(trim(split_part(m.proveedor_nombre, ' ', 1))) || '%'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vincular_pagos_proveedores()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE v_count integer;
BEGIN
  UPDATE public.pagos_proveedores p
  SET id_proveedor = pr.id, updated_at = now()
  FROM public.proveedores pr
  WHERE p.id_proveedor IS NULL
    AND (
      upper(trim(coalesce(pr.razon_social, ''))) = upper(trim(p.proveedor_nombre))
      OR upper(trim(pr.nombre)) = upper(trim(p.proveedor_nombre))
      OR upper(trim(pr.nombre)) LIKE '%' || upper(trim(split_part(p.proveedor_nombre, ' ', 1))) || '%'
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_actor_puede_ver_actividades_operarios(p_id_usuario integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_id_usuario
      AND COALESCE(u.activo, true) = true
      AND (
        lower(coalesce(u.rol, '')) IN ('administracion', 'administrador', 'admin', 'gerencia')
      )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_actor_puede_ver_notas_operario(p_id_actor integer, p_id_operario integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p_id_actor = p_id_operario
    OR public.work_pool_actor_puede_ver_actividades_operarios(p_id_actor)
    OR EXISTS (
      SELECT 1
      FROM public.usuarios u
      WHERE u.id = p_id_actor
        AND COALESCE(u.activo, true) = true
        AND lower(coalesce(u.rol, '')) IN (
          'recursos-humanos', 'administracion', 'administrador', 'admin', 'gerencia'
        )
    );
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_aprobar_job(p_id_job integer, p_id_usuario_aprobador integer, p_monto_final numeric DEFAULT NULL::numeric)
 RETURNS TABLE(id integer, estado text, monto_final numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_job public.work_pool_jobs%ROWTYPE;
  v_monto numeric(12, 2);
  v_prefijo text;
  v_label text;
BEGIN
  SELECT * INTO v_job FROM public.work_pool_jobs j WHERE j.id = p_id_job FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;
  IF v_job.estado NOT IN ('entregado', 'en_revision') THEN
    RAISE EXCEPTION 'Solo se aprueban trabajos entregados (estado: %)', v_job.estado;
  END IF;
  IF v_job.id_usuario_asignado IS NULL THEN
    RAISE EXCEPTION 'El trabajo no tiene operario asignado';
  END IF;

  v_monto := COALESCE(p_monto_final, v_job.monto_final, v_job.monto_presupuestado, 0);
  IF v_monto <= 0 THEN RAISE EXCEPTION 'Monto final inválido'; END IF;

  UPDATE public.work_pool_jobs j
  SET estado = 'aprobado',
      monto_final = v_monto,
      aprobado_at = now(),
      updated_at = now()
  WHERE j.id = p_id_job;

  INSERT INTO public.work_pool_ledger (
    id_usuario, id_job, sector, tipo, monto, estado, notas, registrado_por
  ) VALUES (
    v_job.id_usuario_asignado, p_id_job, v_job.sector, 'acreditacion', v_monto, 'confirmado',
    'Aprobación trabajo #' || p_id_job, p_id_usuario_aprobador
  );

  PERFORM public.work_pool_log_event(p_id_job, 'aprobado', 'Monto: ' || v_monto::text, p_id_usuario_aprobador);

  v_prefijo := CASE WHEN v_job.sector = 'diseno' THEN '[Plot Design]' ELSE '[Bolsa Plot]' END;
  v_label := public.work_pool_job_label_notif(v_job.titulo, v_job.numero_op, v_job.id);
  PERFORM public.work_pool_notificar_operario(
    v_job.id_usuario_asignado,
    v_prefijo || ' Aprobado · ' || left(v_label, 80),
    'Trabajo: ' || v_label || E'\nSe acreditó $' || trim(to_char(v_monto, 'FM999G999G999')) || ' en tu cuenta.',
    'success',
    v_job.id_pedido_cliente,
    v_job.id_orden
  );

  RETURN QUERY SELECT j.id, j.estado, j.monto_final FROM public.work_pool_jobs j WHERE j.id = p_id_job;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_aprobar_solicitud(p_id_solicitud integer, p_id_admin integer, p_usuario_login text, p_password text, p_notas_admin text DEFAULT NULL::text)
 RETURNS TABLE(id_usuario integer, nombre text, rol text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_sol RECORD;
  v_rol text;
  v_sector text;
  v_rubro text;
  v_uid integer;
  v_nombre text;
  v_identidad text;
  v_existente RECORD;
BEGIN
  SELECT * INTO v_sol FROM public.work_pool_solicitudes WHERE id = p_id_solicitud FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'solicitud no encontrada'; END IF;
  IF v_sol.estado <> 'pendiente' THEN RAISE EXCEPTION 'la solicitud ya fue procesada'; END IF;
  IF NULLIF(trim(p_usuario_login), '') IS NULL OR NULLIF(p_password, '') IS NULL THEN
    RAISE EXCEPTION 'usuario y contraseña obligatorios';
  END IF;
  IF length(trim(p_password)) < 6 THEN
    RAISE EXCEPTION 'la contraseña debe tener al menos 6 caracteres';
  END IF;

  v_rubro := COALESCE(
    v_sol.rubro,
    CASE v_sol.tipo WHEN 'diseno' THEN 'diseno' ELSE 'instalaciones' END
  );

  v_rol := CASE WHEN v_rubro = 'diseno' THEN 'operario-diseno' ELSE 'operario-bolsa' END;
  v_sector := CASE v_rubro
    WHEN 'diseno' THEN 'diseno'
    WHEN 'metalurgica' THEN 'metalurgica'
    ELSE 'instalaciones'
  END;

  v_nombre := lower(trim(p_usuario_login));
  v_identidad := public.work_pool_login_identidad(v_nombre);

  IF v_identidad = '' THEN
    RAISE EXCEPTION 'login inválido';
  END IF;

  SELECT u.id, u.nombre, u.activo, u.rol
    INTO v_existente
  FROM public.usuarios u
  WHERE public.work_pool_login_identidad(u.nombre) = v_identidad
     OR lower(trim(u.nombre)) = v_nombre
  ORDER BY
    CASE WHEN lower(trim(u.nombre)) = v_nombre THEN 0 ELSE 1 END,
    CASE WHEN u.activo THEN 0 ELSE 1 END,
    u.id DESC
  LIMIT 1;

  IF FOUND THEN
    IF v_existente.activo THEN
      RAISE EXCEPTION 'ya existe un usuario con ese login (o el mismo nombre)';
    END IF;
    -- Reactivar inactivo en lugar de duplicar
    IF public.work_pool_password_en_uso(p_password, v_existente.id) THEN
      RAISE EXCEPTION 'esa contraseña ya está en uso; generá otra';
    END IF;
    UPDATE public.usuarios
    SET nombre = v_nombre,
        rol = v_rol,
        password_hash = crypt(p_password, gen_salt('bf')),
        activo = true
    WHERE id = v_existente.id;
    v_uid := v_existente.id;
  ELSE
    IF public.work_pool_password_en_uso(p_password, NULL) THEN
      RAISE EXCEPTION 'esa contraseña ya está en uso; generá otra';
    END IF;
    INSERT INTO public.usuarios (nombre, rol, password_hash, activo)
    VALUES (v_nombre, v_rol, crypt(p_password, gen_salt('bf')), true)
    RETURNING usuarios.id INTO v_uid;
  END IF;

  INSERT INTO public.work_pool_profiles (id_usuario, sector, skills, zona_cobertura, activo, aprobado, notas_admin)
  VALUES (
    v_uid,
    v_sector,
    COALESCE(v_sol.skills, '{}'),
    v_sol.zona_cobertura,
    true,
    true,
    COALESCE(NULLIF(trim(p_notas_admin), ''), v_sol.mensaje)
  )
  ON CONFLICT ON CONSTRAINT work_pool_profiles_id_usuario_sector_key DO UPDATE SET
    skills = EXCLUDED.skills,
    zona_cobertura = EXCLUDED.zona_cobertura,
    aprobado = true,
    activo = true,
    notas_admin = EXCLUDED.notas_admin,
    updated_at = now();

  UPDATE public.work_pool_solicitudes
  SET estado = 'aprobada',
      id_usuario_creado = v_uid,
      revisado_por = p_id_admin,
      notas_admin = NULLIF(trim(p_notas_admin), ''),
      updated_at = now()
  WHERE id = p_id_solicitud;

  RETURN QUERY SELECT v_uid, v_nombre::text, v_rol::text;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_crear_job(p_sector text, p_numero_op text DEFAULT NULL::text, p_id_orden integer DEFAULT NULL::integer, p_titulo text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_modo text DEFAULT 'bolsa'::text, p_monto numeric DEFAULT NULL::numeric, p_codigo_tarifa text DEFAULT NULL::text, p_id_usuario_creador integer DEFAULT NULL::integer, p_id_usuario_asignado integer DEFAULT NULL::integer, p_plazo date DEFAULT NULL::date, p_prioridad text DEFAULT 'normal'::text, p_id_pedido_cliente integer DEFAULT NULL::integer, p_numero_pedido text DEFAULT NULL::text)
 RETURNS TABLE(id integer, sector text, numero_op character varying, estado text, monto_presupuestado numeric, modo text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_orden_id integer;
  v_numero_op varchar(50);
  v_titulo text;
  v_monto numeric(12, 2);
  v_estado text;
  v_job_id integer;
  v_asignado_rol text;
  v_modo text;
  v_prefijo text;
BEGIN
  IF p_sector NOT IN ('diseno', 'instalaciones', 'metalurgica') THEN
    RAISE EXCEPTION 'sector inválido';
  END IF;
  v_modo := COALESCE(p_modo, 'bolsa');
  IF v_modo NOT IN ('bolsa', 'asignado') THEN
    RAISE EXCEPTION 'modo inválido';
  END IF;

  IF p_id_usuario_asignado IS NOT NULL THEN
    SELECT u.rol INTO v_asignado_rol FROM public.usuarios u WHERE u.id = p_id_usuario_asignado;
    IF v_asignado_rol IN ('operario-diseno', 'operario-bolsa') THEN
      v_modo := 'asignado';
    END IF;
  END IF;

  v_orden_id := p_id_orden;
  IF v_orden_id IS NULL AND NULLIF(trim(p_numero_op), '') IS NOT NULL THEN
    SELECT o.id, o.numero_op::varchar
    INTO v_orden_id, v_numero_op
    FROM public.ordenes_trabajo o
    WHERE o.numero_op::text = trim(p_numero_op)
      AND COALESCE(o.eliminada, false) = false
    ORDER BY o.fecha_creacion DESC NULLS LAST, o.id DESC
    LIMIT 1;
  ELSIF v_orden_id IS NOT NULL THEN
    SELECT o.numero_op::varchar INTO v_numero_op
    FROM public.ordenes_trabajo o WHERE o.id = v_orden_id;
  END IF;

  v_titulo := COALESCE(NULLIF(trim(p_titulo), ''),
    CASE
      WHEN NULLIF(trim(p_numero_pedido), '') IS NOT NULL THEN
        'Pedido ' || trim(p_numero_pedido)
      WHEN p_sector = 'diseno' THEN 'Diseño OP ' || COALESCE(v_numero_op, '#' || COALESCE(v_orden_id::text, '?'))
      WHEN p_sector = 'instalaciones' THEN 'Instalación OP ' || COALESCE(v_numero_op, '#' || COALESCE(v_orden_id::text, '?'))
      ELSE 'Metalúrgica OP ' || COALESCE(v_numero_op, '#' || COALESCE(v_orden_id::text, '?'))
    END);

  v_monto := COALESCE(p_monto, 0);
  IF v_monto <= 0 AND NULLIF(trim(p_codigo_tarifa), '') IS NOT NULL THEN
    SELECT pr.monto_base INTO v_monto
    FROM public.work_pool_pricing_rules pr
    WHERE pr.sector = p_sector AND pr.codigo = trim(p_codigo_tarifa) AND pr.activo = true
    LIMIT 1;
    v_monto := COALESCE(v_monto, 0);
  END IF;

  IF v_modo = 'asignado' AND p_id_usuario_asignado IS NOT NULL THEN
    v_estado := 'asignado';
  ELSE
    v_estado := 'disponible';
  END IF;

  INSERT INTO public.work_pool_jobs (
    sector, id_orden, numero_op, titulo, descripcion, modo, estado, prioridad, plazo,
    monto_presupuestado, codigo_tarifa, id_usuario_creador, id_usuario_asignado,
    id_pedido_cliente, numero_pedido, tomado_at
  ) VALUES (
    p_sector, v_orden_id, v_numero_op, v_titulo, p_descripcion, v_modo, v_estado, COALESCE(p_prioridad, 'normal'),
    p_plazo, v_monto, NULLIF(trim(p_codigo_tarifa), ''), p_id_usuario_creador, p_id_usuario_asignado,
    p_id_pedido_cliente, NULLIF(trim(p_numero_pedido), ''),
    CASE WHEN v_estado IN ('asignado', 'en_curso') THEN now() ELSE NULL END
  )
  RETURNING work_pool_jobs.id INTO v_job_id;

  PERFORM public.work_pool_log_event(v_job_id, 'creado', v_estado, p_id_usuario_creador);

  IF p_id_usuario_asignado IS NOT NULL AND v_asignado_rol IN ('operario-diseno', 'operario-bolsa') THEN
    v_prefijo := CASE WHEN p_sector = 'diseno' THEN '[Plot Design]' ELSE '[Bolsa Plot]' END;
    PERFORM public.work_pool_notificar_operario(
      p_id_usuario_asignado,
      v_prefijo || ' Trabajo asignado',
      'Te asignaron: ' || v_titulo,
      'info',
      p_id_pedido_cliente
    );
  END IF;

  RETURN QUERY
  SELECT j.id, j.sector, j.numero_op, j.estado, j.monto_presupuestado, j.modo
  FROM public.work_pool_jobs j WHERE j.id = v_job_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_entregar_job(p_id_job integer, p_id_usuario integer, p_notas text DEFAULT NULL::text)
 RETURNS TABLE(id integer, estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_asignado integer;
  v_estado text;
BEGIN
  SELECT j.estado, j.id_usuario_asignado INTO v_estado, v_asignado
  FROM public.work_pool_jobs j WHERE j.id = p_id_job FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;
  IF v_estado NOT IN ('en_curso', 'asignado', 'cambios') THEN
    RAISE EXCEPTION 'No se puede entregar en estado %', v_estado;
  END IF;
  IF v_asignado IS NOT NULL AND v_asignado <> p_id_usuario THEN
    RAISE EXCEPTION 'Este trabajo está asignado a otro operario';
  END IF;

  UPDATE public.work_pool_jobs j
  SET estado = 'entregado',
      notas_entrega = p_notas,
      entregado_at = now(),
      updated_at = now()
  WHERE j.id = p_id_job;

  PERFORM public.work_pool_log_event(p_id_job, 'entregado', p_notas, p_id_usuario);

  RETURN QUERY SELECT j.id, j.estado FROM public.work_pool_jobs j WHERE j.id = p_id_job;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_entregar_job(p_id_job integer, p_id_usuario integer, p_notas text DEFAULT NULL::text, p_drive_url text DEFAULT NULL::text)
 RETURNS TABLE(id integer, estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_asignado integer;
  v_estado text;
  v_drive text;
BEGIN
  SELECT j.estado, j.id_usuario_asignado INTO v_estado, v_asignado
  FROM public.work_pool_jobs j WHERE j.id = p_id_job FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;
  IF v_estado NOT IN ('en_curso', 'asignado', 'cambios') THEN
    RAISE EXCEPTION 'No se puede entregar en estado %', v_estado;
  END IF;
  IF v_asignado IS NOT NULL AND v_asignado <> p_id_usuario THEN
    RAISE EXCEPTION 'Este trabajo está asignado a otro operario';
  END IF;

  v_drive := nullif(trim(coalesce(p_drive_url, '')), '');
  IF v_drive IS NULL THEN
    RAISE EXCEPTION 'Para entregar necesitás el link de Google Drive con el trabajo';
  END IF;
  IF v_drive !~* '^https?://' THEN
    v_drive := 'https://' || v_drive;
  END IF;
  IF v_drive !~* 'https?://([^/]+\.)?(google\.com|googledrive\.com)/' THEN
    RAISE EXCEPTION 'El link tiene que ser de Google Drive (drive.google.com o docs.google.com)';
  END IF;

  UPDATE public.work_pool_jobs j
  SET estado = 'entregado',
      notas_entrega = nullif(trim(coalesce(p_notas, '')), ''),
      metadata = coalesce(j.metadata, '{}'::jsonb) || jsonb_build_object('entrega_drive_url', v_drive),
      entregado_at = now(),
      updated_at = now()
  WHERE j.id = p_id_job;

  PERFORM public.work_pool_log_event(
    p_id_job,
    'entregado',
    coalesce('Drive: ' || v_drive || coalesce(E'\n' || nullif(trim(coalesce(p_notas, '')), ''), ''), v_drive),
    p_id_usuario
  );

  RETURN QUERY SELECT j.id, j.estado FROM public.work_pool_jobs j WHERE j.id = p_id_job;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_enviar_solicitud(p_rubro text, p_nivel text, p_nombre_completo text, p_email text, p_experiencia text, p_telefono text DEFAULT NULL::text, p_documento text DEFAULT NULL::text, p_titulo_texto text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_portfolio_url text DEFAULT NULL::text, p_mensaje text DEFAULT NULL::text, p_skills text[] DEFAULT '{}'::text[], p_zona_cobertura text DEFAULT NULL::text, p_cv_url text DEFAULT NULL::text, p_cv_nombre text DEFAULT NULL::text, p_titulo_url text DEFAULT NULL::text, p_titulo_nombre text DEFAULT NULL::text, p_titulo_universitario_url text DEFAULT NULL::text, p_titulo_universitario_nombre text DEFAULT NULL::text, p_libreta_url text DEFAULT NULL::text, p_libreta_nombre text DEFAULT NULL::text, p_portfolio_archivo_url text DEFAULT NULL::text, p_portfolio_archivo_nombre text DEFAULT NULL::text)
 RETURNS TABLE(id integer, estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_tipo text;
  v_prefijo text;
BEGIN
  IF p_rubro NOT IN ('diseno', 'instalaciones', 'metalurgica') THEN
    RAISE EXCEPTION 'rubro inválido';
  END IF;
  IF p_nivel NOT IN ('estudiante', 'junior', 'semi_senior', 'titulado', 'experto') THEN
    RAISE EXCEPTION 'nivel inválido';
  END IF;
  IF NULLIF(trim(p_nombre_completo), '') IS NULL OR NULLIF(trim(p_email), '') IS NULL THEN
    RAISE EXCEPTION 'nombre y email son obligatorios';
  END IF;
  IF NULLIF(trim(p_experiencia), '') IS NULL THEN
    RAISE EXCEPTION 'la experiencia es obligatoria';
  END IF;
  IF NULLIF(trim(p_cv_url), '') IS NULL THEN
    RAISE EXCEPTION 'el CV es obligatorio';
  END IF;

  v_tipo := CASE WHEN p_rubro = 'diseno' THEN 'diseno' ELSE 'bolsa' END;

  IF p_nivel IN ('semi_senior', 'titulado', 'experto') AND NULLIF(trim(p_titulo_url), '') IS NULL THEN
    RAISE EXCEPTION 'el título o certificación es obligatorio para este nivel';
  END IF;

  IF p_rubro = 'diseno' THEN
    IF p_nivel = 'estudiante' AND NULLIF(trim(p_libreta_url), '') IS NULL THEN
      RAISE EXCEPTION 'los estudiantes de diseño deben adjuntar la libreta universitaria';
    END IF;
    IF p_nivel IN ('semi_senior', 'titulado', 'experto')
      AND NULLIF(trim(p_titulo_universitario_url), '') IS NULL THEN
      RAISE EXCEPTION 'el título universitario es obligatorio para diseñadores semi-senior, titulados o expertos';
    END IF;
    IF NULLIF(trim(p_portfolio_url), '') IS NULL AND NULLIF(trim(p_portfolio_archivo_url), '') IS NULL THEN
      RAISE EXCEPTION 'el portafolio (archivo o URL) es obligatorio para diseño';
    END IF;
  END IF;

  IF p_nivel IN ('experto', 'titulado') AND NULLIF(trim(p_referencias), '') IS NULL THEN
    RAISE EXCEPTION 'las referencias son obligatorias para nivel titulado o experto';
  END IF;

  IF p_nivel = 'semi_senior' AND p_rubro <> 'diseno' AND NULLIF(trim(p_referencias), '') IS NULL THEN
    RAISE EXCEPTION 'las referencias son obligatorias para semi-senior en instalaciones o metalúrgica';
  END IF;

  INSERT INTO public.work_pool_solicitudes (
    tipo, rubro, nivel, nombre_completo, email, telefono, documento,
    titulo_texto, experiencia, referencias, portfolio_url, mensaje, skills, zona_cobertura,
    cv_url, cv_nombre, titulo_url, titulo_nombre,
    titulo_universitario_url, titulo_universitario_nombre,
    libreta_url, libreta_nombre, portfolio_archivo_url, portfolio_archivo_nombre,
    origen
  ) VALUES (
    v_tipo,
    p_rubro,
    p_nivel,
    trim(p_nombre_completo),
    lower(trim(p_email)),
    NULLIF(trim(p_telefono), ''),
    NULLIF(trim(p_documento), ''),
    NULLIF(trim(p_titulo_texto), ''),
    trim(p_experiencia),
    NULLIF(trim(p_referencias), ''),
    NULLIF(trim(p_portfolio_url), ''),
    NULLIF(trim(p_mensaje), ''),
    COALESCE(p_skills, '{}'),
    NULLIF(trim(p_zona_cobertura), ''),
    NULLIF(trim(p_cv_url), ''),
    NULLIF(trim(p_cv_nombre), ''),
    NULLIF(trim(p_titulo_url), ''),
    NULLIF(trim(p_titulo_nombre), ''),
    NULLIF(trim(p_titulo_universitario_url), ''),
    NULLIF(trim(p_titulo_universitario_nombre), ''),
    NULLIF(trim(p_libreta_url), ''),
    NULLIF(trim(p_libreta_nombre), ''),
    NULLIF(trim(p_portfolio_archivo_url), ''),
    NULLIF(trim(p_portfolio_archivo_nombre), ''),
    'formulario'
  )
  RETURNING work_pool_solicitudes.id INTO v_id;

  v_prefijo := CASE WHEN p_rubro = 'diseno' THEN '[Plot Design]' ELSE '[Bolsa Plot]' END;
  PERFORM public.work_pool_notificar_admins_postulacion(
    v_prefijo || ' Nueva postulación',
    trim(p_nombre_completo) || ' · ' || p_rubro || ' / ' || p_nivel,
    p_rubro,
    v_id
  );

  RETURN QUERY SELECT v_id, 'pendiente'::text;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_job_detalle_operario(p_id_job integer, p_id_usuario integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_job public.work_pool_jobs%ROWTYPE;
  v_rol text;
  v_orden jsonb := NULL;
  v_adjuntos jsonb := '[]'::jsonb;
  v_pedido_archivos jsonb := '[]'::jsonb;
  v_id_pedido integer;
  v_ok boolean := false;
BEGIN
  IF p_id_job IS NULL OR p_id_usuario IS NULL THEN
    RAISE EXCEPTION 'Parámetros inválidos';
  END IF;

  SELECT * INTO v_job FROM public.work_pool_jobs j WHERE j.id = p_id_job;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trabajo no encontrado';
  END IF;

  SELECT u.rol INTO v_rol FROM public.usuarios u WHERE u.id = p_id_usuario;

  IF v_job.estado = 'disponible' THEN
    v_ok := true;
  ELSIF v_job.id_usuario_asignado = p_id_usuario THEN
    v_ok := true;
  ELSIF coalesce(v_rol, '') IN (
    'admin', 'administrador', 'gerencia', 'supervisor',
    'diseno', 'diseño', 'plot-design', 'bolsa-plot'
  ) THEN
    v_ok := true;
  END IF;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'No tenés acceso a este trabajo';
  END IF;

  IF v_job.id_orden IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', o.id,
      'numero_op', o.numero_op,
      'cliente', o.cliente,
      'cliente_empresa', o.cliente_empresa,
      'cliente_nombre_completo', o.cliente_nombre_completo,
      'sector', o.sector,
      'descripcion', o.descripcion,
      'brief_publico', o.brief_publico,
      'objetivo_proyecto', o.objetivo_proyecto,
      'publico_objetivo', o.publico_objetivo,
      'etiquetas', o.etiquetas,
      'foto_url', o.foto_url,
      'fecha_limite_brief', o.fecha_limite_brief,
      'deadline_brief', o.deadline_brief,
      'id_pedido_cliente', o.id_pedido_cliente,
      'brief_token', o.brief_token
    )
    INTO v_orden
    FROM public.ordenes_trabajo o
    WHERE o.id = v_job.id_orden;

    SELECT coalesce(jsonb_agg(x.obj ORDER BY x.ord DESC), '[]'::jsonb)
    INTO v_adjuntos
    FROM (
      SELECT
        e.creado_en AS ord,
        jsonb_build_object(
          'id', e.id,
          'titulo', e.titulo,
          'url', e.url,
          'creado_en', e.creado_en,
          'es_evidencia_campo', e.es_evidencia_campo
        ) AS obj
      FROM public.enlaces_adjuntos e
      WHERE e.id_orden = v_job.id_orden
        AND e.url IS NOT NULL
        AND trim(e.url) <> ''
    ) x;
  END IF;

  v_id_pedido := coalesce(
    v_job.id_pedido_cliente,
    CASE WHEN v_orden IS NOT NULL THEN NULLIF(v_orden->>'id_pedido_cliente', '')::integer ELSE NULL END
  );

  IF v_id_pedido IS NOT NULL THEN
    SELECT coalesce(jsonb_agg(x.obj ORDER BY x.ord DESC), '[]'::jsonb)
    INTO v_pedido_archivos
    FROM (
      SELECT
        a.uploaded_at AS ord,
        jsonb_build_object(
          'id', a.id,
          'nombre_archivo', a.nombre_archivo,
          'url', a.url,
          'tipo', a.tipo,
          'uploaded_at', a.uploaded_at
        ) AS obj
      FROM public.pedidos_clientes_archivos a
      WHERE a.id_pedido = v_id_pedido
        AND a.url IS NOT NULL
        AND trim(a.url) <> ''
    ) x;
  END IF;

  RETURN jsonb_build_object(
    'job', jsonb_build_object(
      'id', v_job.id,
      'titulo', v_job.titulo,
      'descripcion', v_job.descripcion,
      'sector', v_job.sector,
      'estado', v_job.estado,
      'modo', v_job.modo,
      'prioridad', v_job.prioridad,
      'plazo', v_job.plazo,
      'monto_presupuestado', v_job.monto_presupuestado,
      'monto_final', v_job.monto_final,
      'numero_op', v_job.numero_op,
      'numero_pedido', v_job.numero_pedido,
      'id_orden', v_job.id_orden,
      'id_pedido_cliente', v_job.id_pedido_cliente,
      'metadata', v_job.metadata,
      'notas_entrega', v_job.notas_entrega,
      'motivo_rechazo', v_job.motivo_rechazo,
      'entregado_at', v_job.entregado_at,
      'tomado_at', v_job.tomado_at,
      'aprobado_at', v_job.aprobado_at,
      'created_at', v_job.created_at
    ),
    'orden', v_orden,
    'adjuntos', coalesce(v_adjuntos, '[]'::jsonb),
    'pedido_archivos', coalesce(v_pedido_archivos, '[]'::jsonb),
    'entrega_drive_url', nullif(trim(coalesce(v_job.metadata->>'entrega_drive_url', '')), '')
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_job_label_notif(p_titulo text, p_numero_op text, p_id_job integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN nullif(trim(coalesce(p_titulo, '')), '') IS NOT NULL
      AND nullif(trim(coalesce(p_numero_op, '')), '') IS NOT NULL
      AND position(upper(trim(p_numero_op)) in upper(p_titulo)) = 0
      THEN trim(p_titulo) || ' · OP ' || trim(p_numero_op)
    WHEN nullif(trim(coalesce(p_titulo, '')), '') IS NOT NULL
      THEN trim(p_titulo)
    WHEN nullif(trim(coalesce(p_numero_op, '')), '') IS NOT NULL
      THEN 'OP ' || trim(p_numero_op)
    ELSE 'Trabajo #' || coalesce(p_id_job, 0)::text
  END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_log_event(p_id_job integer, p_tipo text, p_detalle text DEFAULT NULL::text, p_id_usuario integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.work_pool_job_events (id_job, tipo, detalle, id_usuario)
  VALUES (p_id_job, p_tipo, p_detalle, p_id_usuario);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_login_identidad(p_login text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT lower(
    regexp_replace(
      split_part(trim(COALESCE(p_login, '')), '@', 1),
      '[^a-z0-9]',
      '',
      'g'
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_mirror_rrhh_postulacion(p_id_rrhh bigint, p_notify boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.rrhh_postulaciones%ROWTYPE;
  v_id integer;
  v_nivel text;
  v_exp text;
BEGIN
  SELECT * INTO r FROM public.rrhh_postulaciones WHERE id = p_id_rrhh;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Postulación RRHH no encontrada';
  END IF;

  IF NOT public.rrhh_postulacion_es_diseno(r.puesto, r.categoria_puesto) THEN
    RAISE EXCEPTION 'La postulación no es de diseño; no se envía a Plot Design';
  END IF;

  SELECT s.id INTO v_id
  FROM public.work_pool_solicitudes s
  WHERE s.id_rrhh_postulacion = p_id_rrhh
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  -- Evitar duplicar por mismo email pendiente en diseño
  SELECT s.id INTO v_id
  FROM public.work_pool_solicitudes s
  WHERE s.estado = 'pendiente'
    AND (s.rubro = 'diseno' OR s.tipo = 'diseno')
    AND lower(s.email) = lower(r.email)
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    UPDATE public.work_pool_solicitudes
    SET id_rrhh_postulacion = p_id_rrhh,
        origen = 'rrhh',
        updated_at = now()
    WHERE id = v_id
      AND id_rrhh_postulacion IS NULL;
    RETURN v_id;
  END IF;

  v_nivel := public.work_pool_nivel_desde_puesto_rrhh(r.puesto);
  v_exp := COALESCE(
    NULLIF(trim(r.mensaje), ''),
    'Postulación vía RRHH · ' || COALESCE(NULLIF(trim(r.puesto), ''), 'Diseño')
  );

  INSERT INTO public.work_pool_solicitudes (
    tipo, rubro, nivel, nombre_completo, email, telefono,
    experiencia, mensaje, skills, cv_url, cv_nombre,
    estado, origen, id_rrhh_postulacion, notas_admin
  ) VALUES (
    'diseno',
    'diseno',
    v_nivel,
    trim(r.nombre),
    lower(trim(r.email)),
    NULLIF(trim(r.telefono), ''),
    v_exp,
    NULLIF(trim(r.mensaje), ''),
    ARRAY[]::text[],
    NULLIF(trim(r.cv_url), ''),
    NULLIF(trim(r.cv_nombre), ''),
    'pendiente',
    'rrhh',
    p_id_rrhh,
    'Importado desde RRHH /postulaciones #' || p_id_rrhh::text
  )
  RETURNING id INTO v_id;

  IF p_notify THEN
    PERFORM public.work_pool_notificar_admins_postulacion(
      '[Plot Design] Nueva postulación',
      trim(r.nombre) || ' · ' || COALESCE(NULLIF(trim(r.puesto), ''), 'Diseño') || ' (desde RRHH)',
      'diseno',
      v_id
    );
  END IF;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_nivel_desde_puesto_rrhh(p_puesto text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN lower(coalesce(p_puesto, '')) LIKE '%senior%' THEN 'semi_senior'
    WHEN lower(coalesce(p_puesto, '')) LIKE '%junior%' THEN 'junior'
    WHEN lower(coalesce(p_puesto, '')) LIKE '%ux%' OR lower(coalesce(p_puesto, '')) LIKE '%ui%' THEN 'junior'
    ELSE 'junior'
  END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_notificar_admins_postulacion(p_titulo text, p_descripcion text, p_rubro text DEFAULT 'diseno'::text, p_related_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_roles text[];
BEGIN
  IF p_rubro = 'diseno' THEN
    v_roles := ARRAY['admin', 'gerencia', 'presupuestos', 'diseno'];
  ELSE
    v_roles := ARRAY['admin', 'gerencia', 'presupuestos', 'instalaciones', 'metalurgica'];
  END IF;

  INSERT INTO public.user_notifications (
    user_id, title, description, type, is_read, origen, related_id
  )
  SELECT
    u.id,
    trim(p_titulo),
    NULLIF(trim(p_descripcion), ''),
    'info',
    false,
    'work_pool_postulacion',
    p_related_id
  FROM public.usuarios u
  WHERE COALESCE(u.activo, true) = true
    AND u.rol = ANY (v_roles);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_notificar_operario(p_id_usuario integer, p_titulo text, p_descripcion text, p_tipo text DEFAULT 'info'::text, p_id_pedido integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_id_usuario IS NULL THEN RETURN; END IF;

  INSERT INTO public.user_notifications (
    user_id, title, description, type, pedido_id, is_read
  ) VALUES (
    p_id_usuario,
    trim(p_titulo),
    NULLIF(trim(p_descripcion), ''),
    COALESCE(NULLIF(trim(p_tipo), ''), 'info'),
    p_id_pedido,
    false
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_notificar_operario(p_id_usuario integer, p_titulo text, p_descripcion text, p_tipo text DEFAULT 'info'::text, p_id_pedido integer DEFAULT NULL::integer, p_orden_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_id_usuario IS NULL THEN RETURN; END IF;

  INSERT INTO public.user_notifications (
    user_id, title, description, type, pedido_id, orden_id, is_read
  ) VALUES (
    p_id_usuario,
    trim(p_titulo),
    NULLIF(trim(p_descripcion), ''),
    COALESCE(NULLIF(trim(p_tipo), ''), 'info'),
    p_id_pedido,
    p_orden_id,
    false
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_asignado_pedido(p_id_pedido integer, p_id_usuario integer DEFAULT NULL::integer)
 RETURNS TABLE(id_job integer, id_usuario_asignado integer, numero_pedido text, id_cliente integer, nombre_operario text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    j.id,
    j.id_usuario_asignado,
    COALESCE(j.numero_pedido, pc.numero_pedido)::text,
    pc.id_cliente,
    u.nombre::text
  FROM public.work_pool_jobs j
  INNER JOIN public.pedidos_clientes pc ON pc.id = j.id_pedido_cliente
  INNER JOIN public.usuarios u ON u.id = j.id_usuario_asignado
  WHERE j.id_pedido_cliente = p_id_pedido
    AND j.id_pedido_cliente IS NOT NULL
    AND j.id_usuario_asignado IS NOT NULL
    AND j.estado NOT IN ('disponible', 'cancelado')
    AND u.rol IN ('operario-diseno', 'operario-bolsa')
    AND (p_id_usuario IS NULL OR j.id_usuario_asignado = p_id_usuario)
  ORDER BY j.updated_at DESC NULLS LAST, j.id DESC
  LIMIT 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_buscar_asociaciones(p_q text, p_limit integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_q text := trim(coalesce(p_q, ''));
  v_lim integer := greatest(1, least(coalesce(p_limit, 12), 30));
  v_ops jsonb := '[]'::jsonb;
  v_ventas jsonb := '[]'::jsonb;
  v_oport jsonb := '[]'::jsonb;
BEGIN
  IF length(v_q) < 2 THEN
    RETURN jsonb_build_object('ops', v_ops, 'ventas', v_ventas, 'oportunidades', v_oport);
  END IF;

  SELECT coalesce(jsonb_agg(x.obj), '[]'::jsonb) INTO v_ops
  FROM (
    SELECT jsonb_build_object(
      'kind', 'op',
      'id', o.id,
      'label', coalesce(o.numero_op, '#' || o.id),
      'sublabel', coalesce(o.cliente, o.cliente_empresa, o.descripcion),
      'numero_op', o.numero_op,
      'id_orden', o.id
    ) AS obj
    FROM public.ordenes_trabajo o
    WHERE (o.eliminada IS DISTINCT FROM true)
      AND (
        o.numero_op ILIKE '%' || v_q || '%'
        OR coalesce(o.cliente, '') ILIKE '%' || v_q || '%'
        OR coalesce(o.cliente_empresa, '') ILIKE '%' || v_q || '%'
      )
    ORDER BY o.id DESC
    LIMIT v_lim
  ) x;

  SELECT coalesce(jsonb_agg(x.obj), '[]'::jsonb) INTO v_ventas
  FROM (
    SELECT jsonb_build_object(
      'kind', 'venta',
      'id', v.id,
      'label', coalesce(v.numero_venta, 'Venta #' || v.id),
      'sublabel', coalesce(v.cliente_empresa, v.cliente_nombre, v.numero_op),
      'numero_venta', v.numero_venta,
      'id_venta', v.id,
      'numero_op', v.numero_op
    ) AS obj
    FROM public.ventas v
    WHERE v.numero_venta ILIKE '%' || v_q || '%'
       OR coalesce(v.cliente_nombre, '') ILIKE '%' || v_q || '%'
       OR coalesce(v.cliente_empresa, '') ILIKE '%' || v_q || '%'
       OR coalesce(v.numero_op, '') ILIKE '%' || v_q || '%'
    ORDER BY v.id DESC
    LIMIT v_lim
  ) x;

  SELECT coalesce(jsonb_agg(x.obj), '[]'::jsonb) INTO v_oport
  FROM (
    SELECT jsonb_build_object(
      'kind', 'oportunidad',
      'id', op.id,
      'label', coalesce(op.numero_oportunidad, 'Opp #' || op.id),
      'sublabel', coalesce(op.cliente_empresa, op.cliente_nombre, op.numero_op),
      'numero_oportunidad', op.numero_oportunidad,
      'id_oportunidad', op.id,
      'numero_op', op.numero_op
    ) AS obj
    FROM public.oportunidades_venta op
    WHERE coalesce(op.activo, true) = true
      AND (
        op.numero_oportunidad ILIKE '%' || v_q || '%'
        OR coalesce(op.cliente_nombre, '') ILIKE '%' || v_q || '%'
        OR coalesce(op.cliente_empresa, '') ILIKE '%' || v_q || '%'
        OR coalesce(op.numero_op, '') ILIKE '%' || v_q || '%'
      )
    ORDER BY op.id DESC
    LIMIT v_lim
  ) x;

  RETURN jsonb_build_object('ops', coalesce(v_ops, '[]'::jsonb), 'ventas', coalesce(v_ventas, '[]'::jsonb), 'oportunidades', coalesce(v_oport, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_nota_crear(p_id_usuario integer, p_tipo text, p_detalle text, p_titulo text DEFAULT NULL::text, p_id_job integer DEFAULT NULL::integer, p_numero_op text DEFAULT NULL::text, p_id_venta integer DEFAULT NULL::integer, p_numero_venta text DEFAULT NULL::text, p_id_oportunidad integer DEFAULT NULL::integer, p_numero_oportunidad text DEFAULT NULL::text, p_adjuntos jsonb DEFAULT '[]'::jsonb, p_hora_inicio time without time zone DEFAULT NULL::time without time zone, p_hora_fin time without time zone DEFAULT NULL::time without time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_job public.work_pool_jobs%ROWTYPE;
  v_id integer;
  v_numero_op text := nullif(trim(coalesce(p_numero_op, '')), '');
  v_id_orden integer := NULL;
  v_adjuntos jsonb := coalesce(p_adjuntos, '[]'::jsonb);
BEGIN
  IF p_id_usuario IS NULL OR coalesce(trim(p_tipo), '') = '' THEN
    RAISE EXCEPTION 'Parámetros inválidos';
  END IF;
  IF p_tipo NOT IN ('bitacora', 'anotador', 'checklist') THEN
    RAISE EXCEPTION 'Tipo inválido';
  END IF;
  IF coalesce(trim(p_detalle), '') = '' AND coalesce(trim(p_titulo), '') = '' THEN
    RAISE EXCEPTION 'Escribí una nota o título';
  END IF;
  IF jsonb_typeof(v_adjuntos) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Adjuntos inválidos';
  END IF;
  IF p_tipo <> 'bitacora' AND v_adjuntos <> '[]'::jsonb THEN
    RAISE EXCEPTION 'Los adjuntos solo aplican a bitácora';
  END IF;
  IF p_hora_fin IS NOT NULL AND p_hora_inicio IS NULL THEN
    RAISE EXCEPTION 'Indicá hora de inicio';
  END IF;
  IF p_hora_inicio IS NOT NULL AND p_hora_fin IS NOT NULL AND p_hora_fin < p_hora_inicio THEN
    RAISE EXCEPTION 'La hora de fin debe ser posterior al inicio';
  END IF;

  IF p_id_job IS NOT NULL THEN
    SELECT * INTO v_job FROM public.work_pool_jobs WHERE id = p_id_job;
    IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;
    IF v_job.id_usuario_asignado IS DISTINCT FROM p_id_usuario
       AND v_job.estado = 'disponible' THEN
      RAISE EXCEPTION 'Tomá el trabajo antes de anotar en la bitácora';
    END IF;
    IF v_job.id_usuario_asignado IS DISTINCT FROM p_id_usuario
       AND v_job.estado <> 'disponible' THEN
      RAISE EXCEPTION 'No sos el asignado de este trabajo';
    END IF;
    IF v_numero_op IS NULL THEN v_numero_op := v_job.numero_op; END IF;
    v_id_orden := v_job.id_orden;
  END IF;

  IF v_numero_op IS NOT NULL AND v_id_orden IS NULL THEN
    SELECT o.id INTO v_id_orden FROM public.ordenes_trabajo o
    WHERE o.numero_op = v_numero_op
    ORDER BY o.id DESC LIMIT 1;
  END IF;

  INSERT INTO public.work_pool_operario_notas (
    id_usuario, tipo, titulo, detalle, hecho,
    id_job, numero_op, id_orden,
    id_venta, numero_venta, id_oportunidad, numero_oportunidad,
    adjuntos, hora_inicio, hora_fin
  ) VALUES (
    p_id_usuario, p_tipo,
    nullif(trim(coalesce(p_titulo, '')), ''),
    trim(coalesce(p_detalle, '')),
    false,
    p_id_job, v_numero_op, v_id_orden,
    p_id_venta, nullif(trim(coalesce(p_numero_venta, '')), ''),
    p_id_oportunidad, nullif(trim(coalesce(p_numero_oportunidad, '')), ''),
    v_adjuntos, p_hora_inicio, p_hora_fin
  )
  RETURNING id INTO v_id;

  IF p_id_job IS NOT NULL AND p_tipo = 'bitacora' THEN
    INSERT INTO public.work_pool_job_events (id_job, tipo, detalle, id_usuario)
    VALUES (p_id_job, 'nota', left(trim(coalesce(p_detalle, p_titulo, '')), 500), p_id_usuario);
  END IF;

  RETURN jsonb_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_nota_eliminar(p_id integer, p_id_usuario integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.work_pool_operario_notas
  WHERE id = p_id AND id_usuario = p_id_usuario;
  IF NOT FOUND THEN RAISE EXCEPTION 'Nota no encontrada'; END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_nota_listar(p_id_usuario integer, p_tipo text DEFAULT NULL::text, p_id_job integer DEFAULT NULL::integer, p_limit integer DEFAULT 80)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT n.id, n.id_usuario, n.tipo, n.titulo, n.detalle, n.hecho,
             n.id_job, n.numero_op, n.id_orden,
             n.id_venta, n.numero_venta, n.id_oportunidad, n.numero_oportunidad,
             n.adjuntos, n.hora_inicio, n.hora_fin,
             n.created_at, n.updated_at
      FROM public.work_pool_operario_notas n
      WHERE n.id_usuario = p_id_usuario
        AND (p_tipo IS NULL OR n.tipo = p_tipo)
        AND (p_id_job IS NULL OR n.id_job = p_id_job)
      ORDER BY n.created_at DESC
      LIMIT greatest(1, least(coalesce(p_limit, 80), 200))
    ) x
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_nota_listar_job(p_id_job integer, p_limit integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT n.id, n.id_usuario, n.tipo, n.titulo, n.detalle, n.hecho,
             n.id_job, n.numero_op, n.id_orden,
             n.id_venta, n.numero_venta, n.id_oportunidad, n.numero_oportunidad,
             n.adjuntos, n.hora_inicio, n.hora_fin,
             n.created_at, n.updated_at,
             u.nombre AS usuario_nombre
      FROM public.work_pool_operario_notas n
      LEFT JOIN public.usuarios u ON u.id = n.id_usuario
      WHERE n.id_job = p_id_job
      ORDER BY n.created_at DESC
      LIMIT greatest(1, least(coalesce(p_limit, 60), 200))
    ) x
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_nota_toggle(p_id integer, p_id_usuario integer, p_hecho boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.work_pool_operario_notas
  SET hecho = coalesce(p_hecho, NOT hecho), updated_at = now()
  WHERE id = p_id AND id_usuario = p_id_usuario AND tipo = 'checklist';
  IF NOT FOUND THEN RAISE EXCEPTION 'Checklist no encontrada'; END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_notas_estadisticas(p_id_actor integer, p_dias integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_dias integer := greatest(1, least(coalesce(p_dias, 30), 365));
  v_desde timestamptz := date_trunc('day', now()) - ((v_dias - 1) || ' days')::interval;
BEGIN
  IF NOT public.work_pool_actor_puede_ver_actividades_operarios(p_id_actor) THEN
    RAISE EXCEPTION 'Sin permiso para ver estadísticas';
  END IF;

  RETURN jsonb_build_object(
    'periodo_dias', v_dias,
    'totales', (
      SELECT jsonb_build_object(
        'total', count(*)::int,
        'bitacora', count(*) FILTER (WHERE n.tipo = 'bitacora')::int,
        'checklist', count(*) FILTER (WHERE n.tipo = 'checklist')::int,
        'anotador', count(*) FILTER (WHERE n.tipo = 'anotador')::int,
        'checklist_hechos', count(*) FILTER (WHERE n.tipo = 'checklist' AND n.hecho)::int,
        'con_adjuntos', count(*) FILTER (WHERE jsonb_array_length(n.adjuntos) > 0)::int,
        'con_horario', count(*) FILTER (WHERE n.hora_inicio IS NOT NULL)::int,
        'minutos_registrados', coalesce(sum(
          CASE
            WHEN n.hora_inicio IS NOT NULL AND n.hora_fin IS NOT NULL
              THEN extract(epoch FROM (n.hora_fin - n.hora_inicio)) / 60
            ELSE 0
          END
        ), 0)::int
      )
      FROM public.work_pool_operario_notas n
      WHERE n.created_at >= v_desde
    ),
    'por_operario', coalesce((
      SELECT jsonb_agg(to_jsonb(x) ORDER BY x.total DESC, x.nombre)
      FROM (
        SELECT
          n.id_usuario,
          coalesce(
            nullif(trim(both from concat_ws(' ', l.nombre, l.apellido)), ''),
            CASE
              WHEN position('@' in coalesce(u.nombre, '')) > 1
                THEN split_part(u.nombre, '@', 1)
              ELSE u.nombre
            END,
            'Usuario #' || n.id_usuario
          ) AS nombre,
          count(*)::int AS total,
          count(*) FILTER (WHERE n.tipo = 'bitacora')::int AS bitacora,
          count(*) FILTER (WHERE n.tipo = 'checklist')::int AS checklist,
          count(*) FILTER (WHERE n.tipo = 'anotador')::int AS anotador,
          count(*) FILTER (WHERE n.tipo = 'checklist' AND n.hecho)::int AS checklist_hechos,
          coalesce(sum(
            CASE
              WHEN n.hora_inicio IS NOT NULL AND n.hora_fin IS NOT NULL
                THEN extract(epoch FROM (n.hora_fin - n.hora_inicio)) / 60
              ELSE 0
            END
          ), 0)::int AS minutos_registrados
        FROM public.work_pool_operario_notas n
        LEFT JOIN public.usuarios u ON u.id = n.id_usuario
        LEFT JOIN public.legajos_empleados l ON l.id_usuario = n.id_usuario
        WHERE n.created_at >= v_desde
        GROUP BY n.id_usuario, u.nombre, l.nombre, l.apellido
      ) x
    ), '[]'::jsonb),
    'por_dia', coalesce((
      SELECT jsonb_agg(to_jsonb(x) ORDER BY x.fecha)
      FROM (
        SELECT
          to_char(date_trunc('day', n.created_at), 'YYYY-MM-DD') AS fecha,
          count(*)::int AS total,
          count(*) FILTER (WHERE n.tipo = 'bitacora')::int AS bitacora,
          count(*) FILTER (WHERE n.tipo = 'checklist')::int AS checklist
        FROM public.work_pool_operario_notas n
        WHERE n.created_at >= v_desde
        GROUP BY date_trunc('day', n.created_at)
      ) x
    ), '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_notas_legajo(p_id_actor integer, p_id_usuario integer, p_fecha date DEFAULT NULL::date, p_limit integer DEFAULT 80)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lim integer := greatest(1, least(coalesce(p_limit, 80), 200));
BEGIN
  IF NOT public.work_pool_actor_puede_ver_notas_operario(p_id_actor, p_id_usuario) THEN
    RAISE EXCEPTION 'Sin permiso para ver actividades del legajo';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT
        n.id,
        n.id_usuario,
        n.tipo,
        n.titulo,
        n.detalle,
        n.hecho,
        n.id_job,
        n.numero_op,
        n.id_orden,
        n.id_venta,
        n.numero_venta,
        n.id_oportunidad,
        n.numero_oportunidad,
        n.adjuntos,
        n.hora_inicio,
        n.hora_fin,
        n.created_at,
        n.updated_at,
        j.titulo AS job_titulo,
        j.estado AS job_estado
      FROM public.work_pool_operario_notas n
      LEFT JOIN public.work_pool_jobs j ON j.id = n.id_job
      WHERE n.id_usuario = p_id_usuario
        AND (
          p_fecha IS NULL
          OR (n.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date = p_fecha
        )
      ORDER BY n.created_at DESC
      LIMIT v_lim
    ) x
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_notas_supervision(p_id_actor integer, p_limit integer DEFAULT 120, p_id_operario integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lim integer := greatest(1, least(coalesce(p_limit, 120), 300));
BEGIN
  IF NOT public.work_pool_actor_puede_ver_actividades_operarios(p_id_actor) THEN
    RAISE EXCEPTION 'Sin permiso para ver actividades de operarios';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT
        n.id,
        n.id_usuario,
        n.tipo,
        n.titulo,
        n.detalle,
        n.hecho,
        n.id_job,
        n.numero_op,
        n.id_orden,
        n.id_venta,
        n.numero_venta,
        n.id_oportunidad,
        n.numero_oportunidad,
        n.created_at,
        n.updated_at,
        coalesce(
          nullif(trim(both from concat_ws(' ', l.nombre, l.apellido)), ''),
          CASE
            WHEN position('@' in coalesce(u.nombre, '')) > 1
              THEN split_part(u.nombre, '@', 1)
            ELSE u.nombre
          END,
          'Usuario #' || n.id_usuario
        ) AS usuario_nombre,
        u.rol AS usuario_rol,
        j.titulo AS job_titulo,
        j.estado AS job_estado
      FROM public.work_pool_operario_notas n
      LEFT JOIN public.usuarios u ON u.id = n.id_usuario
      LEFT JOIN public.legajos_empleados l ON l.id_usuario = n.id_usuario
      LEFT JOIN public.work_pool_jobs j ON j.id = n.id_job
      WHERE (p_id_operario IS NULL OR n.id_usuario = p_id_operario)
      ORDER BY n.created_at DESC
      LIMIT v_lim
    ) x
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_operario_notas_supervision(p_id_actor integer, p_limit integer DEFAULT 120, p_id_operario integer DEFAULT NULL::integer, p_fecha date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lim integer := greatest(1, least(coalesce(p_limit, 120), 500));
BEGIN
  IF NOT public.work_pool_actor_puede_ver_actividades_operarios(p_id_actor) THEN
    RAISE EXCEPTION 'Sin permiso para ver actividades de operarios';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT
        n.id,
        n.id_usuario,
        n.tipo,
        n.titulo,
        n.detalle,
        n.hecho,
        n.id_job,
        n.numero_op,
        n.id_orden,
        n.id_venta,
        n.numero_venta,
        n.id_oportunidad,
        n.numero_oportunidad,
        n.adjuntos,
        n.hora_inicio,
        n.hora_fin,
        n.created_at,
        n.updated_at,
        coalesce(
          nullif(trim(both from concat_ws(' ', l.nombre, l.apellido)), ''),
          CASE
            WHEN position('@' in coalesce(u.nombre, '')) > 1
              THEN split_part(u.nombre, '@', 1)
            ELSE u.nombre
          END,
          'Usuario #' || n.id_usuario
        ) AS usuario_nombre,
        u.rol AS usuario_rol,
        j.titulo AS job_titulo,
        j.estado AS job_estado,
        l.id AS id_legajo
      FROM public.work_pool_operario_notas n
      LEFT JOIN public.usuarios u ON u.id = n.id_usuario
      LEFT JOIN public.legajos_empleados l ON l.id_usuario = n.id_usuario
      LEFT JOIN public.work_pool_jobs j ON j.id = n.id_job
      WHERE (p_id_operario IS NULL OR n.id_usuario = p_id_operario)
        AND (
          p_fecha IS NULL
          OR (n.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date = p_fecha
        )
      ORDER BY n.created_at DESC
      LIMIT v_lim
    ) x
  ), '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_password_en_uso(p_password text, p_except_id integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  r record;
BEGIN
  IF NULLIF(p_password, '') IS NULL THEN
    RETURN false;
  END IF;

  FOR r IN
    SELECT u.id, u.password_hash
    FROM public.usuarios u
    WHERE u.rol IN ('operario-diseno', 'operario-bolsa', 'operario')
      AND (p_except_id IS NULL OR u.id <> p_except_id)
      AND u.password_hash IS NOT NULL
  LOOP
    IF r.password_hash = crypt(p_password, r.password_hash) THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_rechazar_solicitud(p_id_solicitud integer, p_id_admin integer, p_notas_admin text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.work_pool_solicitudes
  SET estado = 'rechazada',
      revisado_por = p_id_admin,
      notas_admin = NULLIF(trim(p_notas_admin), ''),
      updated_at = now()
  WHERE id = p_id_solicitud AND estado = 'pendiente';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_regenerar_credenciales(p_id_usuario integer, p_nuevo_login text DEFAULT NULL::text, p_nueva_password text DEFAULT NULL::text)
 RETURNS TABLE(id_usuario integer, nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_nombre text;
  v_identidad text;
BEGIN
  IF p_id_usuario IS NULL OR p_id_usuario <= 0 THEN
    RAISE EXCEPTION 'usuario inválido';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.usuarios u WHERE u.id = p_id_usuario) THEN
    RAISE EXCEPTION 'usuario no encontrado';
  END IF;

  IF NULLIF(trim(COALESCE(p_nuevo_login, '')), '') IS NULL
     AND NULLIF(COALESCE(p_nueva_password, ''), '') IS NULL THEN
    RAISE EXCEPTION 'indicá login y/o contraseña nueva';
  END IF;

  IF NULLIF(trim(COALESCE(p_nuevo_login, '')), '') IS NOT NULL THEN
    v_nombre := lower(trim(p_nuevo_login));
    v_identidad := public.work_pool_login_identidad(v_nombre);
    IF EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id <> p_id_usuario
        AND COALESCE(u.activo, true) = true
        AND (
          lower(trim(u.nombre)) = v_nombre
          OR public.work_pool_login_identidad(u.nombre) = v_identidad
        )
    ) THEN
      RAISE EXCEPTION 'ya existe un usuario con ese login';
    END IF;
    UPDATE public.usuarios
    SET nombre = v_nombre
    WHERE id = p_id_usuario;
  END IF;

  IF NULLIF(COALESCE(p_nueva_password, ''), '') IS NOT NULL THEN
    IF length(trim(p_nueva_password)) < 6 THEN
      RAISE EXCEPTION 'la contraseña debe tener al menos 6 caracteres';
    END IF;
    IF public.work_pool_password_en_uso(p_nueva_password, p_id_usuario) THEN
      RAISE EXCEPTION 'esa contraseña ya está en uso; generá otra';
    END IF;
    UPDATE public.usuarios
    SET password_hash = crypt(p_nueva_password, gen_salt('bf'))
    WHERE id = p_id_usuario;
  END IF;

  UPDATE public.usuarios
  SET activo = true
  WHERE id = p_id_usuario;

  RETURN QUERY
    SELECT u.id, u.nombre::text
    FROM public.usuarios u
    WHERE u.id = p_id_usuario;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_registrar_pago(p_id_usuario integer, p_monto numeric, p_notas text DEFAULT NULL::text, p_registrado_por integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, monto numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
BEGIN
  IF p_monto IS NULL OR p_monto <= 0 THEN RAISE EXCEPTION 'Monto de pago inválido'; END IF;

  INSERT INTO public.work_pool_ledger (
    id_usuario, sector, tipo, monto, estado, notas, registrado_por
  ) VALUES (
    p_id_usuario, NULL, 'pago', -ABS(p_monto), 'confirmado', p_notas, p_registrado_por
  )
  RETURNING work_pool_ledger.id INTO v_id;

  RETURN QUERY SELECT v_id, -ABS(p_monto);
END;
$function$
;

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
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_solicitar_cambios_job(p_id_job integer, p_id_usuario integer, p_motivo text DEFAULT NULL::text)
 RETURNS TABLE(id integer, estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_job public.work_pool_jobs%ROWTYPE;
  v_prefijo text;
  v_label text;
  v_motivo text;
BEGIN
  SELECT * INTO v_job FROM public.work_pool_jobs j WHERE j.id = p_id_job FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;

  UPDATE public.work_pool_jobs j
  SET estado = 'cambios',
      motivo_rechazo = p_motivo,
      updated_at = now()
  WHERE j.id = p_id_job AND j.estado IN ('entregado', 'en_revision');

  IF NOT FOUND THEN RAISE EXCEPTION 'No se pudo solicitar cambios'; END IF;

  PERFORM public.work_pool_log_event(p_id_job, 'cambios', p_motivo, p_id_usuario);

  IF v_job.id_usuario_asignado IS NOT NULL THEN
    v_prefijo := CASE WHEN v_job.sector = 'diseno' THEN '[Plot Design]' ELSE '[Bolsa Plot]' END;
    v_label := public.work_pool_job_label_notif(v_job.titulo, v_job.numero_op, v_job.id);
    v_motivo := COALESCE(NULLIF(trim(p_motivo), ''), 'Revisá el trabajo y volvé a entregar.');
    PERFORM public.work_pool_notificar_operario(
      v_job.id_usuario_asignado,
      v_prefijo || ' Cambios · ' || left(v_label, 80),
      'Trabajo: ' || v_label || E'\n' || v_motivo,
      'warning',
      v_job.id_pedido_cliente,
      v_job.id_orden
    );
  END IF;

  RETURN QUERY SELECT j.id, j.estado FROM public.work_pool_jobs j WHERE j.id = p_id_job;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.work_pool_tomar_job(p_id_job integer, p_id_usuario integer)
 RETURNS TABLE(id integer, estado text, id_usuario_asignado integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_estado text;
BEGIN
  SELECT j.estado INTO v_estado FROM public.work_pool_jobs j WHERE j.id = p_id_job FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado'; END IF;
  IF v_estado NOT IN ('disponible') THEN RAISE EXCEPTION 'El trabajo no está disponible (estado: %)', v_estado; END IF;

  UPDATE public.work_pool_jobs j
  SET estado = 'en_curso',
      id_usuario_asignado = p_id_usuario,
      tomado_at = now(),
      updated_at = now()
  WHERE j.id = p_id_job;

  PERFORM public.work_pool_log_event(p_id_job, 'tomado', NULL, p_id_usuario);

  RETURN QUERY SELECT j.id, j.estado, j.id_usuario_asignado FROM public.work_pool_jobs j WHERE j.id = p_id_job;
END;
$function$
;

create or replace view public.clientes_publico with (security_invoker=false) as
 SELECT id,
    nombre,
    dni_cuit,
    telefono,
    email,
    direccion,
    ubicacion_link,
    drive_link,
    created_at,
    updated_at,
    usuario,
    apellido,
    empresa,
    activo,
    es_cliente_web,
    condicion_iva
   FROM clientes;

create or replace view public.configuracion_afip_resumen as
 SELECT id,
    cuit,
    punto_venta,
    razon_social,
    domicilio_comercial,
    condicion_iva,
    ingresos_brutos,
    fecha_inicio_actividades,
    actividad_principal,
    webservice,
    ambiente,
    homologacion_aprobada,
    fecha_aprobacion_homologacion,
    numero_expediente_homologacion,
    url_wsaa_testing,
    url_wsaa_produccion,
    url_wsmtxca_testing,
    url_wsmtxca_produccion,
    ultimo_numero_factura_a,
    ultimo_numero_factura_b,
    ultimo_numero_factura_c,
    token_expira_en,
    activo,
    created_at,
    updated_at,
    (certificado_afip IS NOT NULL) AS tiene_certificado
   FROM configuracion_afip;

create or replace view public.usuarios_publico as
 SELECT id,
    nombre,
    rol,
    last_seen
   FROM usuarios;

create or replace view public.v_impresora_trabajos_activos as
 SELECT iu.id AS uso_id,
    iu.id_impresora,
    iu.id_orden,
    iu.fecha_inicio,
    iu.fecha_fin,
    iu.horas_usadas,
    iu.estado AS estado_uso,
    iu.operario,
    iu.created_at,
    i.nombre AS nombre_impresora,
    i.modelo AS modelo_impresora,
    i.estado AS estado_impresora,
    ot.numero_op,
    ot.cliente,
    ot.descripcion,
    ot.sector,
    ot.estado AS estado_orden
   FROM ((impresora_uso iu
     JOIN impresoras i ON ((iu.id_impresora = i.id)))
     LEFT JOIN ordenes_trabajo ot ON ((iu.id_orden = ot.id)))
  WHERE ((iu.estado)::text = 'En Proceso'::text)
  ORDER BY iu.fecha_inicio DESC;

create or replace view public.v_impresoras_ocupacion as
 WITH ordenes_taller_grafico AS (
         SELECT ot.id AS id_orden,
            ot.numero_op,
            ot.cliente,
            ot.sector,
            ot.estado,
            ot.descripcion,
            ot.complejidad,
            COALESCE(( SELECT min(hm."timestamp") AS min
                   FROM historial_movimientos hm
                  WHERE ((hm.id_orden = ot.id) AND (((hm.estado_nuevo)::text = 'Taller Gráfico'::text) OR ((hm.estado_nuevo)::text ~~ '%Taller Gráfico%'::text)))
                 LIMIT 1), ot.fecha_ingreso) AS fecha_entrada_taller,
                CASE
                    WHEN ((ot.sector = 'Taller Gráfico'::text) AND ((ot.estado)::text <> ALL (ARRAY[('Entregado o Instalado'::character varying)::text, ('Finalizado en Taller'::character varying)::text, ('Almacén de Entrega'::character varying)::text])) AND ((ot.estado)::text <> 'Pendiente'::text)) THEN true
                    ELSE false
                END AS en_taller_actualmente,
                CASE
                    WHEN (ot.complejidad = 'Alta'::text) THEN 4.0
                    WHEN (ot.complejidad = 'Media'::text) THEN 2.0
                    ELSE 1.0
                END AS tiempo_estimado_horas
           FROM ordenes_trabajo ot
          WHERE ((ot.sector = 'Taller Gráfico'::text) AND ((ot.estado)::text <> ALL (ARRAY[('Entregado o Instalado'::character varying)::text, ('Finalizado en Taller'::character varying)::text, ('Almacén de Entrega'::character varying)::text])) AND ((ot.estado)::text <> 'Pendiente'::text))
        ), total_impresoras AS (
         SELECT count(*) AS total
           FROM impresoras
          WHERE (impresoras.activa = true)
        ), ordenes_por_impresora AS (
         SELECT otg.id_orden,
            otg.en_taller_actualmente,
            otg.fecha_entrada_taller,
            otg.tiempo_estimado_horas,
            otg.descripcion,
            i_1.id AS id_impresora,
                CASE
                    WHEN otg.en_taller_actualmente THEN
                    CASE
                        WHEN (date(otg.fecha_entrada_taller) = CURRENT_DATE) THEN GREATEST((EXTRACT(epoch FROM (CURRENT_TIMESTAMP - otg.fecha_entrada_taller)) / 3600.0), (otg.tiempo_estimado_horas * 0.1))
                        ELSE GREATEST((EXTRACT(epoch FROM (CURRENT_TIMESTAMP - date_trunc('day'::text, CURRENT_TIMESTAMP))) / 3600.0), (otg.tiempo_estimado_horas * 0.1))
                    END
                    ELSE (0)::numeric
                END AS horas_hoy,
                CASE
                    WHEN otg.en_taller_actualmente THEN
                    CASE
                        WHEN (otg.fecha_entrada_taller >= date_trunc('week'::text, (CURRENT_DATE)::timestamp with time zone)) THEN GREATEST((EXTRACT(epoch FROM (CURRENT_TIMESTAMP - otg.fecha_entrada_taller)) / 3600.0), (otg.tiempo_estimado_horas * 0.1))
                        ELSE GREATEST((EXTRACT(epoch FROM (CURRENT_TIMESTAMP - date_trunc('week'::text, (CURRENT_DATE)::timestamp with time zone))) / 3600.0), (otg.tiempo_estimado_horas * 0.1))
                    END
                    ELSE (0)::numeric
                END AS horas_semana
           FROM ((ordenes_taller_grafico otg
             CROSS JOIN impresoras i_1)
             CROSS JOIN total_impresoras ti)
          WHERE ((i_1.activa = true) AND (((otg.id_orden)::bigint % NULLIF(ti.total, 0)) = (((i_1.id - 1))::bigint % NULLIF(ti.total, 1))))
        )
 SELECT i.id,
    i.nombre,
    i.modelo,
    i.estado AS estado_impresora,
    i.capacidad_maxima_horas_dia,
    i.activa,
    COALESCE(sum(opp.horas_hoy), (0)::numeric) AS horas_usadas_hoy,
    COALESCE(sum(opp.horas_semana), (0)::numeric) AS horas_usadas_semana,
        CASE
            WHEN (i.capacidad_maxima_horas_dia > (0)::numeric) THEN LEAST((100)::numeric, ((COALESCE(sum(opp.horas_hoy), (0)::numeric) / i.capacidad_maxima_horas_dia) * (100)::numeric))
            ELSE (0)::numeric
        END AS porcentaje_ocupacion_hoy,
        CASE
            WHEN (i.capacidad_maxima_horas_dia > (0)::numeric) THEN LEAST((100)::numeric, ((COALESCE(sum(opp.horas_semana), (0)::numeric) / (i.capacidad_maxima_horas_dia * (7)::numeric)) * (100)::numeric))
            ELSE (0)::numeric
        END AS porcentaje_ocupacion_semana,
    count(
        CASE
            WHEN opp.en_taller_actualmente THEN 1
            ELSE NULL::integer
        END) AS trabajos_activos,
    COALESCE(( SELECT sum(iu.metros_cuadrados) AS sum
           FROM impresora_uso iu
          WHERE ((iu.id_impresora = i.id) AND ((iu.estado)::text = 'Completado'::text) AND (date(iu.fecha_fin) = CURRENT_DATE))), (0)::numeric) AS metros_cuadrados_hoy,
    COALESCE(( SELECT sum(iu.metros_cuadrados) AS sum
           FROM impresora_uso iu
          WHERE ((iu.id_impresora = i.id) AND ((iu.estado)::text = 'Completado'::text) AND (iu.fecha_fin >= date_trunc('week'::text, (CURRENT_DATE)::timestamp with time zone)))), (0)::numeric) AS metros_cuadrados_semana,
    COALESCE(( SELECT sum(iu.metros_cuadrados) AS sum
           FROM impresora_uso iu
          WHERE ((iu.id_impresora = i.id) AND ((iu.estado)::text = 'Completado'::text))), (0)::numeric) AS metros_cuadrados_totales
   FROM (impresoras i
     LEFT JOIN ordenes_por_impresora opp ON ((i.id = opp.id_impresora)))
  WHERE (i.activa = true)
  GROUP BY i.id, i.nombre, i.modelo, i.estado, i.capacidad_maxima_horas_dia, i.activa;

create or replace view public.v_ordenes_seguimiento_publico as
 SELECT id,
    numero_op,
    seguimiento_token,
    cliente,
    estado,
    descripcion,
    fecha_entrega,
    visible_en_tablero,
    eliminada
   FROM ordenes_trabajo
  WHERE ((COALESCE(eliminada, false) = false) AND (COALESCE(visible_en_tablero, true) = true));

create or replace view public.v_ordenes_stats as
 SELECT id,
    numero_op,
    cliente,
    sector,
    complejidad,
    operario_asignado,
    estado,
    prioridad,
    fecha_creacion,
    fecha_entrega,
    (EXTRACT(epoch FROM (COALESCE((fecha_entrega)::timestamp with time zone, now()) - fecha_creacion)) / 3600.0) AS horas_transcurridas,
        CASE
            WHEN ((estado)::text = 'Entregado o Instalado'::text) THEN (EXTRACT(epoch FROM (COALESCE((fecha_entrega)::timestamp with time zone, now()) - fecha_creacion)) / 3600.0)
            ELSE NULL::numeric
        END AS horas_completado,
    (EXTRACT(week FROM fecha_creacion))::integer AS semana_creacion,
    (EXTRACT(year FROM fecha_creacion))::integer AS anio_creacion,
    (EXTRACT(month FROM fecha_creacion))::integer AS mes_creacion,
    ((EXTRACT(dow FROM fecha_creacion))::integer + 1) AS dia_semana_creacion
   FROM ordenes_trabajo ot;

create or replace view public.v_plotai_sprint_snapshots_latest as
 SELECT id,
    created_at,
    source,
    sprint_key,
    task_count,
    completed_count,
    remaining_count
   FROM plotai_sprint_snapshots
  ORDER BY created_at DESC;

create or replace view public.vista_auditoria_completa as
 SELECT h.id,
    h.id_orden,
    o.numero_op,
    o.cliente,
    h.id_usuario,
    h.nombre_usuario,
    u.rol AS rol_usuario,
    h.estado_anterior,
    h.estado_nuevo,
    h.comentario,
    h.accion_tipo,
    h.cambios_detallados,
    h.ip_address,
    h.user_agent,
    h."timestamp",
    h.metadata,
    EXTRACT(epoch FROM (now() - h."timestamp")) AS segundos_desde_cambio,
    o.motivo_eliminacion
   FROM ((historial_movimientos h
     LEFT JOIN ordenes_trabajo o ON ((h.id_orden = o.id)))
     LEFT JOIN usuarios u ON ((h.id_usuario = u.id)))
  ORDER BY h."timestamp" DESC;

alter table public.alertas_enviadas alter column "timestamp" set default now();

alter table public.alertas_vencimiento alter column notificaciones_enviadas set default 0;

alter table public.alertas_vencimiento alter column created_at set default now();

alter table public.archivos_adjuntos alter column fecha_subida set default now();

alter table public.articulos_empresa alter column activo set default true;

alter table public.articulos_empresa alter column requiere_archivos set default false;

alter table public.articulos_empresa alter column visible_clientes set default true;

alter table public.articulos_empresa alter column created_at set default now();

alter table public.articulos_empresa alter column updated_at set default now();

alter table public.articulos_empresa alter column modo_venta set default 'ambos'::text;

alter table public.articulos_empresa alter column controla_stock set default false;

alter table public.articulos_empresa alter column unidades_por_venta set default 1;

alter table public.articulos_empresa alter column visible_portal set default true;

alter table public.articulos_empresa alter column visible_web_publica set default false;

alter table public.articulos_empresa alter column visible_totem set default false;

alter table public.articulos_empresa alter column visible_stickers set default false;

alter table public.articulos_empresa alter column unidad_medida set default 'm2'::text;

alter table public.articulos_empresa_composicion alter column cantidad set default 1;

alter table public.articulos_empresa_composicion alter column created_at set default now();

alter table public.articulos_empresa_imagenes alter column id set default nextval('articulos_empresa_imagenes_id_seq'::regclass);

alter table public.articulos_empresa_imagenes alter column orden set default 0;

alter table public.articulos_empresa_imagenes alter column created_at set default now();

alter table public.articulos_empresa_imagenes alter column updated_at set default now();

alter table public.asientos_contables alter column fecha set default CURRENT_DATE;

alter table public.asientos_contables alter column tipo_asiento set default 'Manual'::character varying;

alter table public.asientos_contables alter column total_debe set default 0;

alter table public.asientos_contables alter column total_haber set default 0;

alter table public.asientos_contables alter column estado set default 'Borrador'::character varying;

alter table public.asientos_contables alter column created_at set default now();

alter table public.asientos_contables alter column updated_at set default now();

alter table public.asientos_detalle alter column debe set default 0;

alter table public.asientos_detalle alter column haber set default 0;

alter table public.asientos_detalle alter column created_at set default now();

alter table public.asistencia alter column tipo_registro set default 'normal'::character varying;

alter table public.asistencia alter column created_at set default now();

alter table public.asistencia alter column updated_at set default now();

alter table public.atencion_conversaciones alter column canal set default 'web'::text;

alter table public.atencion_conversaciones alter column estado set default 'abierto'::text;

alter table public.atencion_conversaciones alter column created_at set default now();

alter table public.atencion_conversaciones alter column updated_at set default now();

alter table public.atencion_conversaciones alter column historial_mensajes set default '[]'::jsonb;

alter table public.atencion_conversaciones alter column respuestas_staff set default '[]'::jsonb;

alter table public.atencion_reclamos alter column estado set default 'nuevo'::text;

alter table public.atencion_reclamos alter column prioridad set default 'media'::text;

alter table public.atencion_reclamos alter column created_at set default now();

alter table public.atencion_reclamos alter column updated_at set default now();

alter table public.atencion_satisfaccion_encuestas alter column created_at set default now();

alter table public.atencion_satisfaccion_entrega alter column created_at set default now();

alter table public.atencion_satisfaccion_entrega alter column updated_at set default now();

alter table public.atencion_staff_presence alter column user_nombre set default ''::text;

alter table public.atencion_staff_presence alter column last_seen set default now();

alter table public.atenciones_mostrador alter column fecha_atencion set default now();

alter table public.atenciones_mostrador alter column created_at set default now();

alter table public.ausencias alter column estado set default 'pendiente'::character varying;

alter table public.ausencias alter column created_at set default now();

alter table public.ausencias alter column updated_at set default now();

alter table public.briefs_publicos alter column id set default nextval('briefs_publicos_id_seq'::regclass);

alter table public.briefs_publicos alter column necesita_asesoramiento set default false;

alter table public.briefs_publicos alter column tiene_referencias set default false;

alter table public.briefs_publicos alter column es_urgencia set default false;

alter table public.briefs_publicos alter column completado set default false;

alter table public.briefs_publicos alter column fecha_creacion set default now();

alter table public.briefs_publicos alter column fecha_actualizacion set default now();

alter table public.briefs_publicos_archivos alter column id set default nextval('briefs_publicos_archivos_id_seq'::regclass);

alter table public.briefs_publicos_archivos alter column uploaded_at set default now();

alter table public.briefs_tokens_pendientes alter column id set default nextval('briefs_tokens_pendientes_id_seq'::regclass);

alter table public.briefs_tokens_pendientes alter column fecha_creacion set default now();

alter table public.cafes_registros alter column created_at set default now();

alter table public.capacitaciones alter column tipo_capacitacion set default 'presencial'::character varying;

alter table public.capacitaciones alter column estado set default 'planificada'::character varying;

alter table public.capacitaciones alter column es_obligatoria set default false;

alter table public.capacitaciones alter column requiere_aprobacion set default true;

alter table public.capacitaciones alter column created_at set default now();

alter table public.capacitaciones alter column updated_at set default now();

alter table public.capacitaciones_inscripciones alter column fecha_inscripcion set default now();

alter table public.capacitaciones_inscripciones alter column estado set default 'pendiente'::character varying;

alter table public.capacitaciones_inscripciones alter column asistio set default false;

alter table public.capacitaciones_inscripciones alter column created_at set default now();

alter table public.capacitaciones_inscripciones alter column updated_at set default now();

alter table public.carritos_clientes alter column created_at set default now();

alter table public.carritos_clientes alter column updated_at set default now();

alter table public.carritos_clientes_items alter column cantidad set default 1;

alter table public.carritos_clientes_items alter column precio_unitario set default 0;

alter table public.carritos_clientes_items alter column created_at set default now();

alter table public.carritos_clientes_items alter column updated_at set default now();

alter table public.categorias_articulos alter column id set default nextval('categorias_articulos_id_seq'::regclass);

alter table public.categorias_articulos alter column created_at set default now();

alter table public.cc_config alter column updated_at set default now();

alter table public.cc_cuenta_movimientos alter column fecha set default CURRENT_DATE;

alter table public.cc_cuenta_movimientos alter column debe set default 0;

alter table public.cc_cuenta_movimientos alter column haber set default 0;

alter table public.cc_cuenta_movimientos alter column metadata set default '{}'::jsonb;

alter table public.cc_cuenta_movimientos alter column created_at set default now();

alter table public.cc_scoring_historial alter column origen set default 'automatico'::text;

alter table public.cc_scoring_historial alter column created_at set default now();

alter table public.chat_last_seen alter column last_seen_at set default now();

alter table public.chat_message_proof_tokens alter column proof_token set default gen_random_uuid();

alter table public.chat_message_proof_tokens alter column created_at set default now();

alter table public.chat_message_proof_tokens alter column download_count set default 0;

alter table public.chat_messages alter column "timestamp" set default now();

alter table public.chat_messages alter column archivos_urls set default '[]'::jsonb;

alter table public.chat_messages alter column reacciones set default '{}'::jsonb;

alter table public.chat_messages alter column estado_entrega set default 'sent'::text;

alter table public.chat_rooms alter column tipo set default 'publico'::text;

alter table public.chat_rooms alter column created_at set default now();

alter table public.citas_asesor_tecnico alter column duracion_minutos set default 60;

alter table public.citas_asesor_tecnico alter column estado set default 'programada'::character varying;

alter table public.citas_asesor_tecnico alter column created_at set default now();

alter table public.citas_asesor_tecnico alter column updated_at set default now();

alter table public.clasificaciones_ia alter column revisar set default false;

alter table public.clasificaciones_ia alter column created_at set default now();

alter table public.clasificaciones_ia alter column updated_at set default now();

alter table public.cliente_solicitudes_registro alter column id set default nextval('cliente_solicitudes_registro_id_seq'::regclass);

alter table public.cliente_solicitudes_registro alter column es_cliente_existente set default false;

alter table public.cliente_solicitudes_registro alter column estado set default 'pendiente'::text;

alter table public.cliente_solicitudes_registro alter column created_at set default now();

alter table public.clientes alter column activo set default true;

alter table public.clientes alter column created_at set default now();

alter table public.clientes alter column updated_at set default now();

alter table public.clientes alter column es_cliente_web set default false;

alter table public.clientes_cuenta_corriente alter column created_at set default now();

alter table public.clientes_cuenta_corriente alter column tipo_cliente set default 'empresa'::text;

alter table public.clientes_cuenta_corriente alter column updated_at set default now();

alter table public.clientes_cuenta_corriente alter column alta_completa set default false;

alter table public.clientes_cuenta_corriente alter column estado set default 'pendiente'::text;

alter table public.clientes_cuenta_corriente alter column score_ajuste_manual set default 0;

alter table public.clientes_cuenta_corriente alter column saldo_actual set default 0;

alter table public.clientes_cuenta_corriente alter column total_cargos set default 0;

alter table public.clientes_cuenta_corriente alter column total_pagos set default 0;

alter table public.clientes_cuenta_corriente alter column dias_gracia set default 0;

alter table public.clientes_notificaciones alter column id set default nextval('clientes_notificaciones_id_seq'::regclass);

alter table public.clientes_notificaciones alter column leida set default false;

alter table public.clientes_notificaciones alter column created_at set default now();

alter table public.clientes_web alter column activo set default true;

alter table public.clientes_web alter column created_at set default now();

alter table public.clientes_web alter column updated_at set default now();

alter table public.comentarios_orden alter column "timestamp" set default now();

alter table public.comisiones_config alter column id set default 1;

alter table public.comisiones_config alter column base set default 'neto'::text;

alter table public.comisiones_config alter column momento set default 'cobro'::text;

alter table public.comisiones_config alter column porcentaje_default set default 0;

alter table public.comisiones_config alter column alicuota_iva set default 21;

alter table public.comisiones_config alter column updated_at set default now();

alter table public.comisiones_liquidacion_items alter column base_monto set default 0;

alter table public.comisiones_liquidacion_items alter column porcentaje set default 0;

alter table public.comisiones_liquidacion_items alter column monto set default 0;

alter table public.comisiones_liquidacion_items alter column created_at set default now();

alter table public.comisiones_liquidaciones alter column total set default 0;

alter table public.comisiones_liquidaciones alter column estado set default 'borrador'::text;

alter table public.comisiones_liquidaciones alter column created_at set default now();

alter table public.comisiones_liquidaciones alter column updated_at set default now();

alter table public.comisiones_vendedores alter column activo set default true;

alter table public.comisiones_vendedores alter column updated_at set default now();

alter table public.comisiones_ventas alter column monto_venta set default 0;

alter table public.comisiones_ventas alter column monto_cobrado set default 0;

alter table public.comisiones_ventas alter column base_monto set default 0;

alter table public.comisiones_ventas alter column porcentaje set default 0;

alter table public.comisiones_ventas alter column monto_devengado set default 0;

alter table public.comisiones_ventas alter column monto_liquidado set default 0;

alter table public.comisiones_ventas alter column estado set default 'pendiente'::text;

alter table public.comisiones_ventas alter column updated_at set default now();

alter table public.comparacion_presupuestos alter column fecha_comparacion set default now();

alter table public.comparacion_presupuestos alter column created_at set default now();

alter table public.conciliacion_mp_ai_runs alter column id set default gen_random_uuid();

alter table public.conciliacion_mp_ai_runs alter column created_at set default now();

alter table public.conciliacion_mp_ai_runs alter column scope set default 'unmatched'::text;

alter table public.conciliacion_mp_ai_runs alter column input_payload set default '{}'::jsonb;

alter table public.conciliacion_mp_ai_runs alter column output_payload set default '{}'::jsonb;

alter table public.conciliacion_mp_ai_runs alter column provider set default 'gemini'::text;

alter table public.conciliacion_mp_sessions alter column id set default gen_random_uuid();

alter table public.conciliacion_mp_sessions alter column created_at set default now();

alter table public.conciliacion_mp_sessions alter column updated_at set default now();

alter table public.conciliacion_mp_sessions alter column bank_file_name set default ''::text;

alter table public.conciliacion_mp_sessions alter column mp_file_name set default ''::text;

alter table public.conciliacion_mp_sessions alter column rules_snapshot set default '{}'::jsonb;

alter table public.conciliacion_mp_sessions alter column bank_movements set default '[]'::jsonb;

alter table public.conciliacion_mp_sessions alter column mp_movements set default '[]'::jsonb;

alter table public.conciliacion_mp_sessions alter column heuristic_matches set default '[]'::jsonb;

alter table public.conciliacion_mp_sessions alter column metrics set default '{}'::jsonb;

alter table public.conciliacion_mp_sessions alter column status set default 'draft'::text;

alter table public.conciliacion_plotai_reportes alter column id set default gen_random_uuid();

alter table public.conciliacion_plotai_reportes alter column created_at set default now();

alter table public.conciliacion_plotai_reportes alter column resumen set default '{}'::jsonb;

alter table public.conciliacion_plotai_reportes alter column incongruencias set default '[]'::jsonb;

alter table public.conciliaciones_bancarias alter column fecha_conciliacion set default now();

alter table public.conciliaciones_bancarias alter column saldo_inicial set default 0;

alter table public.conciliaciones_bancarias alter column saldo_final set default 0;

alter table public.conciliaciones_bancarias alter column total_ingresos set default 0;

alter table public.conciliaciones_bancarias alter column total_egresos set default 0;

alter table public.conciliaciones_bancarias alter column movimientos_conciliados set default 0;

alter table public.conciliaciones_bancarias alter column movimientos_pendientes set default 0;

alter table public.conciliaciones_bancarias alter column created_at set default now();

alter table public.configuracion_afip alter column punto_venta set default 1;

alter table public.configuracion_afip alter column webservice set default 'wsmtxca'::character varying;

alter table public.configuracion_afip alter column ambiente set default 'Testing'::character varying;

alter table public.configuracion_afip alter column homologacion_aprobada set default false;

alter table public.configuracion_afip alter column url_wsaa_testing set default 'https://wsaahomo.afip.gov.ar/ws/services/LoginCms'::character varying;

alter table public.configuracion_afip alter column url_wsaa_produccion set default 'https://wsaa.afip.gov.ar/ws/services/LoginCms'::character varying;

alter table public.configuracion_afip alter column url_wsmtxca_testing set default 'https://wswhomo.afip.gov.ar/wsfev1/service.asmx'::character varying;

alter table public.configuracion_afip alter column url_wsmtxca_produccion set default 'https://servicios1.afip.gov.ar/wsmtxca/services/MTXCAService'::character varying;

alter table public.configuracion_afip alter column ultimo_numero_factura_a set default 0;

alter table public.configuracion_afip alter column ultimo_numero_factura_b set default 0;

alter table public.configuracion_afip alter column ultimo_numero_factura_c set default 0;

alter table public.configuracion_afip alter column activo set default true;

alter table public.configuracion_afip alter column created_at set default now();

alter table public.configuracion_afip alter column updated_at set default now();

alter table public.configuracion_condiciones_venta alter column id set default 1;

alter table public.configuracion_condiciones_venta alter column medios set default '[]'::jsonb;

alter table public.configuracion_condiciones_venta alter column cuentas_transferencia_ids set default '[]'::jsonb;

alter table public.configuracion_condiciones_venta alter column tipos_cheque set default '[]'::jsonb;

alter table public.configuracion_condiciones_venta alter column plazos_cheque set default '[]'::jsonb;

alter table public.configuracion_condiciones_venta alter column bancos_cheque set default '[]'::jsonb;

alter table public.configuracion_condiciones_venta alter column transferencia_requiere_comprobante set default true;

alter table public.configuracion_condiciones_venta alter column updated_at set default now();

alter table public.configuracion_precios_ventas alter column id set default 1;

alter table public.configuracion_precios_ventas alter column iva_porcentaje set default 21;

alter table public.configuracion_precios_ventas alter column iva_activo set default true;

alter table public.configuracion_precios_ventas alter column recargos set default '[]'::jsonb;

alter table public.configuracion_precios_ventas alter column updated_at set default now();

alter table public.configuracion_sistema alter column actualizado_at set default now();

alter table public.configuracion_sistema_historial alter column created_at set default now();

alter table public.control_caja_arqueos alter column id set default gen_random_uuid();

alter table public.control_caja_arqueos alter column turno set default 'Único'::text;

alter table public.control_caja_arqueos alter column billetes set default '{}'::jsonb;

alter table public.control_caja_arqueos alter column total set default 0;

alter table public.control_caja_arqueos alter column created_at set default now();

alter table public.control_caja_cajas alter column fondo_fijo set default 0;

alter table public.control_caja_cajas alter column activa set default true;

alter table public.control_caja_cajas alter column created_at set default now();

alter table public.control_caja_cajas alter column updated_at set default now();

alter table public.control_caja_cierres alter column id set default gen_random_uuid();

alter table public.control_caja_cierres alter column turno set default 'Único'::text;

alter table public.control_caja_cierres alter column fondo_fijo set default 0;

alter table public.control_caja_cierres alter column ing_ef set default 0;

alter table public.control_caja_cierres alter column egr_ef set default 0;

alter table public.control_caja_cierres alter column ef_teorico set default 0;

alter table public.control_caja_cierres alter column ef_contado set default 0;

alter table public.control_caja_cierres alter column dif_ef set default 0;

alter table public.control_caja_cierres alter column tarj_sist set default 0;

alter table public.control_caja_cierres alter column tarj_fis set default 0;

alter table public.control_caja_cierres alter column dif_tarj set default 0;

alter table public.control_caja_cierres alter column mp_qr set default 0;

alter table public.control_caja_cierres alter column trans set default 0;

alter table public.control_caja_cierres alter column cta_cte set default 0;

alter table public.control_caja_cierres alter column total_ventas set default 0;

alter table public.control_caja_cierres alter column dif_total set default 0;

alter table public.control_caja_cierres alter column estado set default 'REVISAR'::text;

alter table public.control_caja_cierres alter column created_at set default now();

alter table public.control_caja_cierres alter column estado_cierre set default 'abierto'::text;

alter table public.control_caja_cierres alter column updated_at set default now();

alter table public.control_caja_concil_banco alter column id set default gen_random_uuid();

alter table public.control_caja_concil_banco alter column sistema set default 0;

alter table public.control_caja_concil_banco alter column extracto set default 0;

alter table public.control_caja_concil_banco alter column diferencia set default 0;

alter table public.control_caja_concil_banco alter column estado set default 'REVISAR'::text;

alter table public.control_caja_concil_banco alter column created_at set default now();

alter table public.control_caja_concil_mp alter column id set default gen_random_uuid();

alter table public.control_caja_concil_mp alter column sistema set default 0;

alter table public.control_caja_concil_mp alter column dashboard set default 0;

alter table public.control_caja_concil_mp alter column diferencia set default 0;

alter table public.control_caja_concil_mp alter column estado set default 'REVISAR'::text;

alter table public.control_caja_concil_mp alter column created_at set default now();

alter table public.control_caja_diferencias alter column id set default gen_random_uuid();

alter table public.control_caja_diferencias alter column estado set default 'Pendiente'::text;

alter table public.control_caja_diferencias alter column created_at set default now();

alter table public.control_caja_egreso_solicitudes alter column id set default gen_random_uuid();

alter table public.control_caja_egreso_solicitudes alter column monto_efectivo set default 0;

alter table public.control_caja_egreso_solicitudes alter column monto_otros set default 0;

alter table public.control_caja_egreso_solicitudes alter column estado set default 'pendiente'::text;

alter table public.control_caja_egreso_solicitudes alter column created_at set default now();

alter table public.control_caja_egreso_solicitudes alter column updated_at set default now();

alter table public.control_caja_movimientos alter column id set default gen_random_uuid();

alter table public.control_caja_movimientos alter column efectivo set default 0;

alter table public.control_caja_movimientos alter column otros set default 0;

alter table public.control_caja_movimientos alter column origen_importacion set default 'manual'::text;

alter table public.control_caja_movimientos alter column created_at set default now();

alter table public.control_caja_movimientos alter column tipo_movimiento set default 'egreso'::text;

alter table public.control_caja_movimientos alter column monto_total set default 0;

alter table public.control_caja_movimientos alter column cuenta_corriente set default 0;

alter table public.control_caja_movimientos alter column cheque_propio set default 0;

alter table public.control_caja_movimientos alter column cheque_tercero set default 0;

alter table public.control_caja_movimientos alter column tarjeta set default 0;

alter table public.control_caja_movimientos alter column documento set default 0;

alter table public.control_caja_movimientos alter column cuenta_contable set default 0;

alter table public.control_caja_movimientos alter column transferencia_bancaria set default 0;

alter table public.control_caja_movimientos alter column anulado set default false;

alter table public.control_caja_movimientos alter column updated_at set default now();

alter table public.control_caja_planillas alter column id set default gen_random_uuid();

alter table public.control_caja_planillas alter column datos set default '{}'::jsonb;

alter table public.control_caja_planillas alter column created_at set default now();

alter table public.control_caja_transferencia_lotes alter column id set default gen_random_uuid();

alter table public.control_caja_transferencia_lotes alter column arqueo_efectivo set default 0;

alter table public.control_caja_transferencia_lotes alter column arqueo_otros set default 0;

alter table public.control_caja_transferencia_lotes alter column fondo_monto set default 0;

alter table public.control_caja_transferencia_lotes alter column resto_efectivo set default 0;

alter table public.control_caja_transferencia_lotes alter column resto_otros set default 0;

alter table public.control_caja_transferencia_lotes alter column egresos_aprobados_ef set default 0;

alter table public.control_caja_transferencia_lotes alter column created_at set default now();

alter table public.control_caja_traspasos alter column id set default gen_random_uuid();

alter table public.control_caja_traspasos alter column monto_total set default 0;

alter table public.control_caja_traspasos alter column efectivo set default 0;

alter table public.control_caja_traspasos alter column tarjeta set default 0;

alter table public.control_caja_traspasos alter column transferencia_bancaria set default 0;

alter table public.control_caja_traspasos alter column cheque set default 0;

alter table public.control_caja_traspasos alter column documento set default 0;

alter table public.control_caja_traspasos alter column otros set default 0;

alter table public.control_caja_traspasos alter column estado set default 'pendiente'::text;

alter table public.control_caja_traspasos alter column created_at set default now();

alter table public.control_caja_traspasos alter column updated_at set default now();

alter table public.costos_op alter column cantidad set default 1;

alter table public.costos_op alter column fecha_costo set default CURRENT_DATE;

alter table public.costos_op alter column created_at set default now();

alter table public.costos_op alter column updated_at set default now();

alter table public.cuentas_bancarias alter column moneda set default 'ARS'::text;

alter table public.cuentas_bancarias alter column activa set default true;

alter table public.cuentas_bancarias alter column saldo_inicial set default 0;

alter table public.cuentas_bancarias alter column created_at set default now();

alter table public.cuentas_bancarias alter column updated_at set default now();

alter table public.cuentas_bancarias alter column visible_venta_rapida set default false;

alter table public.cuentas_por_cobrar alter column monto_pagado set default 0;

alter table public.cuentas_por_cobrar alter column estado set default 'Pendiente'::character varying;

alter table public.cuentas_por_cobrar alter column created_at set default now();

alter table public.cuentas_por_cobrar alter column updated_at set default now();

alter table public.cuentas_por_pagar alter column monto_pagado set default 0;

alter table public.cuentas_por_pagar alter column estado set default 'Pendiente'::character varying;

alter table public.cuentas_por_pagar alter column created_at set default now();

alter table public.cuentas_por_pagar alter column updated_at set default now();

alter table public.deuda_cc_proveedores alter column proveedor_codigo set default ''::character varying;

alter table public.deuda_cc_proveedores alter column total set default 0;

alter table public.deuda_cc_proveedores alter column pagado set default 0;

alter table public.deuda_cc_proveedores alter column deuda set default 0;

alter table public.deuda_cc_proveedores alter column total_actualizado set default 0;

alter table public.deuda_cc_proveedores alter column created_at set default now();

alter table public.deuda_cc_proveedores alter column updated_at set default now();

alter table public.deudas_proveedores alter column telefono set default '-'::character varying;

alter table public.deudas_proveedores alter column saldo set default 0;

alter table public.deudas_proveedores alter column fecha_corte set default CURRENT_DATE;

alter table public.deudas_proveedores alter column created_at set default now();

alter table public.deudas_proveedores alter column updated_at set default now();

alter table public.enlaces_adjuntos alter column creado_en set default now();

alter table public.enlaces_adjuntos alter column es_evidencia_campo set default false;

alter table public.enlaces_adjuntos alter column origen_relevamiento set default false;

alter table public.envios_archivos_qr alter column id set default nextval('envios_archivos_qr_id_seq'::regclass);

alter table public.envios_archivos_qr alter column bytes set default 0;

alter table public.envios_archivos_qr alter column estado set default 'nuevo'::text;

alter table public.envios_archivos_qr alter column created_at set default now();

alter table public.erp_alertas_cxp alter column leida set default false;

alter table public.erp_alertas_cxp alter column created_at set default now();

alter table public.erp_alertas_cxp alter column updated_at set default now();

alter table public.erp_asientos_modelo alter column tipo_asiento set default 'Manual'::text;

alter table public.erp_asientos_modelo alter column activo set default true;

alter table public.erp_asientos_modelo alter column created_at set default now();

alter table public.erp_asientos_modelo alter column updated_at set default now();

alter table public.erp_asientos_modelo_detalle alter column porcentaje set default 100;

alter table public.erp_asientos_modelo_detalle alter column orden set default 0;

alter table public.erp_cheques alter column es_echeq set default false;

alter table public.erp_cheques alter column fecha_emision set default CURRENT_DATE;

alter table public.erp_cheques alter column fecha_pago set default CURRENT_DATE;

alter table public.erp_cheques alter column estado set default 'En cartera'::text;

alter table public.erp_cheques alter column created_at set default now();

alter table public.erp_cheques alter column updated_at set default now();

alter table public.erp_cheques_historial alter column fecha set default CURRENT_DATE;

alter table public.erp_cheques_historial alter column created_at set default now();

alter table public.erp_clientes_relacionados alter column created_at set default now();

alter table public.erp_cobrador_clientes alter column created_at set default now();

alter table public.erp_cobradores alter column comision_pct set default 0;

alter table public.erp_cobradores alter column activo set default true;

alter table public.erp_cobradores alter column created_at set default now();

alter table public.erp_cobradores alter column updated_at set default now();

alter table public.erp_compromisos alter column tipo set default 'Cheque'::text;

alter table public.erp_compromisos alter column contraparte_tipo set default 'otro'::text;

alter table public.erp_compromisos alter column dias_aviso set default 7;

alter table public.erp_compromisos alter column created_at set default now();

alter table public.erp_compromisos alter column updated_at set default now();

alter table public.erp_compromisos_vencimientos alter column nro_cuota set default 1;

alter table public.erp_compromisos_vencimientos alter column estado set default 'Pendiente'::text;

alter table public.erp_compromisos_vencimientos alter column created_at set default now();

alter table public.erp_compromisos_vencimientos alter column updated_at set default now();

alter table public.erp_gastos alter column id set default nextval('erp_gastos_id_seq'::regclass);

alter table public.erp_gastos alter column created_at set default now();

alter table public.erp_gastos alter column updated_at set default now();

alter table public.erp_gastos alter column moneda set default 'ARS'::text;

alter table public.erp_gastos alter column origen set default 'manual'::text;

alter table public.erp_gastos alter column anulado set default false;

alter table public.erp_gastos_categorias alter column id set default nextval('erp_gastos_categorias_id_seq'::regclass);

alter table public.erp_gastos_categorias alter column created_at set default now();

alter table public.erp_gastos_fijos alter column monto set default 0;

alter table public.erp_gastos_fijos alter column moneda set default 'ARS'::text;

alter table public.erp_gastos_fijos alter column frecuencia set default 'mensual'::text;

alter table public.erp_gastos_fijos alter column dia_vencimiento set default 10;

alter table public.erp_gastos_fijos alter column activo set default true;

alter table public.erp_gastos_fijos alter column created_at set default now();

alter table public.erp_gastos_fijos alter column updated_at set default now();

alter table public.erp_gastos_movimientos alter column id set default nextval('erp_gastos_movimientos_id_seq'::regclass);

alter table public.erp_gastos_movimientos alter column created_at set default now();

alter table public.erp_indices_inflacion alter column updated_at set default now();

alter table public.erp_liquidaciones_iva alter column estado set default 'Abierta'::text;

alter table public.erp_liquidaciones_iva alter column debito_fiscal set default 0;

alter table public.erp_liquidaciones_iva alter column credito_fiscal set default 0;

alter table public.erp_liquidaciones_iva alter column saldo_tecnico_anterior set default 0;

alter table public.erp_liquidaciones_iva alter column saldo_libre_disp_anterior set default 0;

alter table public.erp_liquidaciones_iva alter column retenciones_sufridas set default 0;

alter table public.erp_liquidaciones_iva alter column percepciones_sufridas set default 0;

alter table public.erp_liquidaciones_iva alter column saldo_tecnico_resultante set default 0;

alter table public.erp_liquidaciones_iva alter column saldo_libre_disp_resultante set default 0;

alter table public.erp_liquidaciones_iva alter column saldo_a_pagar set default 0;

alter table public.erp_liquidaciones_iva alter column created_at set default now();

alter table public.erp_liquidaciones_iva alter column updated_at set default now();

alter table public.erp_periodos_contables alter column estado set default 'Cerrado'::text;

alter table public.erp_periodos_contables alter column updated_at set default now();

alter table public.erp_presupuestos alter column monto set default 0;

alter table public.erp_presupuestos alter column created_at set default now();

alter table public.erp_presupuestos alter column updated_at set default now();

alter table public.erp_retenciones alter column naturaleza set default 'Retención'::text;

alter table public.erp_retenciones alter column fecha set default CURRENT_DATE;

alter table public.erp_retenciones alter column tercero_tipo set default 'Proveedor'::text;

alter table public.erp_retenciones alter column base_imponible set default 0;

alter table public.erp_retenciones alter column alicuota set default 0;

alter table public.erp_retenciones alter column estado set default 'Vigente'::text;

alter table public.erp_retenciones alter column created_at set default now();

alter table public.erp_retenciones alter column updated_at set default now();

alter table public.etiquetas_disponibles alter column veces_usada set default 0;

alter table public.etiquetas_disponibles alter column created_at set default now();

alter table public.evaluaciones alter column tipo_evaluacion set default 'anual'::character varying;

alter table public.evaluaciones alter column fecha_evaluacion set default CURRENT_DATE;

alter table public.evaluaciones alter column estado set default 'borrador'::character varying;

alter table public.evaluaciones alter column created_at set default now();

alter table public.evaluaciones alter column updated_at set default now();

alter table public.evaluaciones_criterios alter column peso set default 1.0;

alter table public.evaluaciones_criterios alter column created_at set default now();

alter table public.facturas_compra alter column tipo_comprobante set default 'Factura'::character varying;

alter table public.facturas_compra alter column letra set default 'A'::character varying;

alter table public.facturas_compra alter column punto_venta set default 1;

alter table public.facturas_compra alter column fecha_emision set default CURRENT_DATE;

alter table public.facturas_compra alter column subtotal set default 0;

alter table public.facturas_compra alter column iva set default 0;

alter table public.facturas_compra alter column total set default 0;

alter table public.facturas_compra alter column created_at set default now();

alter table public.facturas_compra alter column updated_at set default now();

alter table public.facturas_compra alter column no_gravado set default 0;

alter table public.facturas_compra alter column exento set default 0;

alter table public.facturas_compra alter column percepcion_iva set default 0;

alter table public.facturas_compra alter column percepcion_otros_nac set default 0;

alter table public.facturas_compra alter column percepcion_iibb set default 0;

alter table public.facturas_compra alter column percepcion_municipal set default 0;

alter table public.facturas_compra alter column impuestos_internos set default 0;

alter table public.facturas_compra alter column otros_tributos set default 0;

alter table public.facturas_compra_items alter column cantidad set default 1;

alter table public.facturas_compra_items alter column precio_unitario set default 0;

alter table public.facturas_compra_items alter column descuento set default 0;

alter table public.facturas_compra_items alter column iva_porcentaje set default 21.00;

alter table public.facturas_compra_items alter column iva_monto set default 0;

alter table public.facturas_compra_items alter column subtotal set default 0;

alter table public.facturas_compra_items alter column total set default 0;

alter table public.facturas_compra_items alter column created_at set default now();

alter table public.facturas_items alter column cantidad set default 1;

alter table public.facturas_items alter column unidad_medida set default 'UN'::character varying;

alter table public.facturas_items alter column descuento set default 0;

alter table public.facturas_items alter column iva_porcentaje set default 21.00;

alter table public.facturas_items alter column iva_monto set default 0;

alter table public.facturas_items alter column created_at set default now();

alter table public.facturas_venta alter column punto_venta set default 1;

alter table public.facturas_venta alter column tipo_comprobante set default 'Factura A'::character varying;

alter table public.facturas_venta alter column fecha_emision set default CURRENT_DATE;

alter table public.facturas_venta alter column subtotal set default 0;

alter table public.facturas_venta alter column descuento set default 0;

alter table public.facturas_venta alter column iva set default 0;

alter table public.facturas_venta alter column total set default 0;

alter table public.facturas_venta alter column estado set default 'Borrador'::character varying;

alter table public.facturas_venta alter column created_at set default now();

alter table public.facturas_venta alter column updated_at set default now();

alter table public.facturas_venta alter column concepto set default 1;

alter table public.firmas_entrega_cliente alter column created_at set default now();

alter table public.firmas_entrega_cliente alter column updated_at set default now();

alter table public.galeria_trabajos alter column visible_publico set default true;

alter table public.galeria_trabajos alter column destacado set default false;

alter table public.galeria_trabajos alter column created_at set default now();

alter table public.historial_etapas_instalaciones alter column fecha_cambio set default now();

alter table public.historial_etapas_instalaciones alter column fecha_inicio_etapa set default now();

alter table public.historial_etapas_metalurgica alter column fecha_cambio set default now();

alter table public.historial_etapas_metalurgica alter column fecha_inicio_etapa set default now();

alter table public.historial_etapas_taller_grafico alter column fecha_cambio set default now();

alter table public.historial_etapas_taller_grafico alter column fecha_inicio_etapa set default now();

alter table public.historial_etapas_taller_imprenta alter column fecha_cambio set default now();

alter table public.historial_etapas_taller_imprenta alter column fecha_inicio_etapa set default now();

alter table public.historial_movimientos alter column "timestamp" set default now();

alter table public.historial_movimientos alter column accion_tipo set default 'actualizacion'::character varying;

alter table public.horarios_empleados alter column tipo_horario set default 'fijo'::character varying;

alter table public.horarios_empleados alter column activo set default true;

alter table public.horarios_empleados alter column created_at set default now();

alter table public.horarios_empleados alter column updated_at set default now();

alter table public.horarios_empleados alter column trabaja_sabado set default true;

alter table public.ia_acciones_confirmadas alter column created_at set default now();

alter table public.ia_uso alter column created_at set default now();

alter table public.ia_uso alter column input_tokens set default 0;

alter table public.ia_uso alter column output_tokens set default 0;

alter table public.ia_uso alter column cache_read_tokens set default 0;

alter table public.ia_uso alter column cache_write_tokens set default 0;

alter table public.ia_uso alter column costo_usd set default 0;

alter table public.impresora_historial_estado alter column created_at set default now();

alter table public.impresora_uso alter column fecha_inicio set default now();

alter table public.impresora_uso alter column estado set default 'En Proceso'::character varying;

alter table public.impresora_uso alter column created_at set default now();

alter table public.impresoras alter column estado set default 'Disponible'::character varying;

alter table public.impresoras alter column capacidad_maxima_horas_dia set default 24.00;

alter table public.impresoras alter column activa set default true;

alter table public.impresoras alter column created_at set default now();

alter table public.impresoras alter column updated_at set default now();

alter table public.inventario_sector alter column created_at set default now();

alter table public.inventario_sector alter column updated_at set default now();

alter table public.inventario_taller_grafico alter column id set default nextval('inventario_taller_grafico_id_seq'::regclass);

alter table public.inventario_taller_grafico alter column created_at set default now();

alter table public.legajos_empleados alter column created_at set default now();

alter table public.legajos_empleados alter column updated_at set default now();

alter table public.legajos_empleados alter column conyuge set default false;

alter table public.legajos_empleados alter column hijos set default 0;

alter table public.legajos_empleados alter column personas_a_cargo set default '[]'::jsonb;

alter table public.libro_actas_sectores alter column fecha set default now();

alter table public.libro_actas_sectores alter column tipo_novedad set default 'general'::text;

alter table public.libro_actas_sectores alter column created_at set default now();

alter table public.libro_actas_sectores alter column updated_at set default now();

alter table public.mensajes_pedidos_clientes alter column id set default nextval('mensajes_pedidos_clientes_id_seq'::regclass);

alter table public.mensajes_pedidos_clientes alter column es_del_cliente set default true;

alter table public.mensajes_pedidos_clientes alter column leido set default false;

alter table public.mensajes_pedidos_clientes alter column fecha_creacion set default now();

alter table public.menu_descuentos_beneficio_comida alter column monto set default 7000;

alter table public.menu_descuentos_beneficio_comida alter column created_at set default now();

alter table public.menu_intercambios_turno alter column estado set default 'pendiente'::text;

alter table public.menu_intercambios_turno alter column created_at set default now();

alter table public.menu_intercambios_turno alter column updated_at set default now();

alter table public.menu_platos alter column orden set default 0;

alter table public.menu_platos alter column created_at set default now();

alter table public.menu_platos alter column activo set default true;

alter table public.menu_selecciones alter column fecha_seleccion set default now();

alter table public.menu_selecciones alter column created_at set default now();

alter table public.menu_selecciones alter column turno_almuerzo set default 1;

alter table public.menu_selecciones alter column emoji_estado set default '😊'::text;

alter table public.menus_diarios alter column fecha set default CURRENT_DATE;

alter table public.menus_diarios alter column created_at set default now();

alter table public.menus_diarios alter column updated_at set default now();

alter table public.metalurgica_inventario_herramientas alter column cantidad set default 0;

alter table public.metalurgica_inventario_herramientas alter column umbral_minimo set default 2;

alter table public.metalurgica_inventario_herramientas alter column created_at set default now();

alter table public.metalurgica_inventario_herramientas alter column updated_at set default now();

alter table public.metalurgica_inventario_herramientas alter column estado set default 'ok'::text;

alter table public.metalurgica_inventario_herramientas alter column fotos_urls set default '[]'::jsonb;

alter table public.metalurgica_inventario_movimientos alter column created_at set default now();

alter table public.metalurgica_inventario_movimientos alter column metadata set default '{}'::jsonb;

alter table public.movimientos_bancarios alter column moneda set default 'ARS'::character varying;

alter table public.movimientos_bancarios alter column conciliado set default false;

alter table public.movimientos_bancarios alter column created_at set default now();

alter table public.movimientos_bancarios alter column updated_at set default now();

alter table public.movimientos_proveedores alter column moneda set default 'PESOS'::character varying;

alter table public.movimientos_proveedores alter column comprobante set default ''::character varying;

alter table public.movimientos_proveedores alter column debe set default 0;

alter table public.movimientos_proveedores alter column haber set default 0;

alter table public.movimientos_proveedores alter column saldo set default 0;

alter table public.movimientos_proveedores alter column es_saldo_inicial set default false;

alter table public.movimientos_proveedores alter column created_at set default now();

alter table public.movimientos_proveedores alter column updated_at set default now();

alter table public.movimientos_proveedores alter column url_adjuntos set default '[]'::jsonb;

alter table public.mp_checkouts alter column id set default gen_random_uuid();

alter table public.mp_checkouts alter column created_at set default now();

alter table public.mp_checkouts alter column expires_at set default (now() + '00:45:00'::interval);

alter table public.mp_checkouts alter column estado set default 'pendiente'::text;

alter table public.notificaciones alter column tipo set default 'mencion'::character varying;

alter table public.notificaciones alter column leida set default false;

alter table public.notificaciones alter column "timestamp" set default now();

alter table public.notificaciones_clientes alter column id set default nextval('notificaciones_clientes_id_seq'::regclass);

alter table public.notificaciones_clientes alter column leida set default false;

alter table public.notificaciones_clientes alter column created_at set default now();

alter table public.notificaciones_vistas alter column "timestamp" set default now();

alter table public.online_users alter column last_seen set default now();

alter table public.oportunidades_venta alter column probabilidad_cierre set default 50;

alter table public.oportunidades_venta alter column etapa set default 'Prospecto'::character varying;

alter table public.oportunidades_venta alter column activo set default true;

alter table public.oportunidades_venta alter column created_at set default now();

alter table public.oportunidades_venta alter column updated_at set default now();

alter table public.oportunidades_venta alter column origen set default 'manual'::character varying;

alter table public.orden_lineas_m2 alter column tipo set default ''::character varying;

alter table public.orden_lineas_m2 alter column metros_cuadrados set default 0;

alter table public.orden_lineas_m2 alter column sort_order set default 0;

alter table public.orden_lineas_m2 alter column created_at set default now();

alter table public.orden_materiales alter column cantidad set default 1.000;

alter table public.orden_relevamiento alter column notas set default ''::text;

alter table public.orden_relevamiento alter column actualizado_en set default now();

alter table public.orden_sectores alter column fecha_asignacion set default now();

alter table public.ordenes_trabajo alter column estado set default 'Pendiente'::character varying;

alter table public.ordenes_trabajo alter column prioridad set default 'Normal'::character varying;

alter table public.ordenes_trabajo alter column fecha_creacion set default now();

alter table public.ordenes_trabajo alter column fecha_ingreso set default now();

alter table public.ordenes_trabajo alter column complejidad set default 'Media'::text;

alter table public.ordenes_trabajo alter column sector set default 'Diseño Gráfico'::text;

alter table public.ordenes_trabajo alter column sectores set default ARRAY[]::text[];

alter table public.ordenes_trabajo alter column es_duplicado set default false;

alter table public.ordenes_trabajo alter column entregado set default false;

alter table public.ordenes_trabajo alter column etiquetas set default '{}'::text[];

alter table public.ordenes_trabajo alter column necesita_asesoramiento set default false;

alter table public.ordenes_trabajo alter column tiene_referencias set default false;

alter table public.ordenes_trabajo alter column es_urgencia set default false;

alter table public.ordenes_trabajo alter column origen_pedido_web set default false;

alter table public.ordenes_trabajo alter column visible_en_tablero set default true;

alter table public.ordenes_trabajo alter column ficha_tecnica_incompleta set default false;

alter table public.ordenes_trabajo alter column presupuesto_armado set default false;

alter table public.ordenes_trabajo alter column presupuesto_en_espera set default false;

alter table public.ordenes_trabajo alter column op_bloqueada set default false;

alter table public.ordenes_trabajo alter column en_reclamo set default false;

alter table public.ordenes_trabajo alter column galeria_carrusel set default '[]'::jsonb;

alter table public.ordenes_trabajo alter column reclamo_etiquetas set default '{}'::text[];

alter table public.ordenes_trabajo alter column eliminada set default false;

alter table public.ordenes_trabajo alter column espejo_sectores_op set default false;

alter table public.ordenes_trabajo alter column seguimiento_token set default gen_random_uuid();

alter table public.ordenes_trabajo alter column marcada_pagada set default false;

alter table public.ordenes_trabajo alter column sin_pago set default false;

alter table public.ordenes_trabajo alter column pago_cuenta_corriente set default false;

alter table public.ordenes_trabajo alter column ficha_tecnica_cargada set default false;

alter table public.ordenes_trabajo alter column presupuesto_enviado_cliente set default false;

alter table public.ordenes_trabajo alter column planilla_preliminar set default false;

alter table public.pagos alter column monto_pagado set default 0;

alter table public.pagos alter column moneda set default 'ARS'::character varying;

alter table public.pagos alter column estado set default 'Pendiente'::character varying;

alter table public.pagos alter column created_at set default now();

alter table public.pagos alter column updated_at set default now();

alter table public.pagos_cobros alter column fecha_pago set default CURRENT_DATE;

alter table public.pagos_cobros alter column created_at set default now();

alter table public.pagos_proveedores alter column numero_recibo set default ''::character varying;

alter table public.pagos_proveedores alter column monto set default 0;

alter table public.pagos_proveedores alter column created_at set default now();

alter table public.pagos_proveedores alter column updated_at set default now();

alter table public.pedidos_clientes alter column estado set default 'pendiente'::character varying;

alter table public.pedidos_clientes alter column fecha_pedido set default now();

alter table public.pedidos_clientes alter column precio_total set default 0;

alter table public.pedidos_clientes alter column created_at set default now();

alter table public.pedidos_clientes alter column updated_at set default now();

alter table public.pedidos_clientes alter column tipo_intencion set default 'compra'::text;

alter table public.pedidos_clientes alter column es_urgente set default false;

alter table public.pedidos_clientes alter column requiere_delivery set default false;

alter table public.pedidos_clientes alter column necesita_asesoramiento set default false;

alter table public.pedidos_clientes alter column tiene_referencias set default false;

alter table public.pedidos_clientes_archivos alter column uploaded_at set default now();

alter table public.pedidos_clientes_items alter column cantidad set default 1;

alter table public.pedidos_clientes_items alter column created_at set default now();

alter table public.pedidos_clientes_items alter column updated_at set default now();

alter table public.pedidos_compras alter column estado set default 'Pendiente'::character varying;

alter table public.pedidos_compras alter column prioridad set default 'Normal'::character varying;

alter table public.pedidos_compras alter column fecha_solicitud set default now();

alter table public.pedidos_compras alter column created_at set default now();

alter table public.pedidos_compras alter column updated_at set default now();

alter table public.pedidos_compras_comentarios alter column es_interno set default false;

alter table public.pedidos_compras_comentarios alter column created_at set default now();

alter table public.pedidos_compras_items alter column cantidad_solicitada set default 1.000;

alter table public.pedidos_compras_items alter column unidad set default 'unidad'::character varying;

alter table public.pedidos_compras_items alter column created_at set default now();

alter table public.plan_cuentas alter column nivel set default 1;

alter table public.plan_cuentas alter column activa set default true;

alter table public.plan_cuentas alter column created_at set default now();

alter table public.plan_cuentas alter column updated_at set default now();

alter table public.platform_page_views alter column viewed_at set default now();

alter table public.platform_page_views alter column meta set default '{}'::jsonb;

alter table public.platform_sessions alter column id set default gen_random_uuid();

alter table public.platform_sessions alter column started_at set default now();

alter table public.platform_sessions alter column last_seen_at set default now();

alter table public.platform_sessions alter column device_info set default '{}'::jsonb;

alter table public.platform_sessions alter column kind set default 'staff'::text;

alter table public.platform_sessions alter column page_view_count set default 0;

alter table public.platform_sessions alter column created_at set default now();

alter table public.plotai_memoria alter column importancia set default 5;

alter table public.plotai_memoria alter column fecha_creacion set default now();

alter table public.plotai_memoria alter column fecha_actualizacion set default now();

alter table public.plotai_memoria alter column veces_usado set default 1;

alter table public.plotai_sprint_snapshots alter column created_at set default now();

alter table public.plotai_sprint_snapshots alter column source set default 'sprint-optimizer'::character varying;

alter table public.plotai_sprint_snapshots alter column task_count set default 0;

alter table public.plotai_sprint_snapshots alter column completed_count set default 0;

alter table public.plotai_sprint_snapshots alter column remaining_count set default 0;

alter table public.plotai_sprint_snapshots alter column payload set default '{}'::jsonb;

alter table public.precios_historial alter column fecha_cambio set default now();

alter table public.precios_historial alter column created_at set default now();

alter table public.prediction_metrics alter column fecha_prediccion set default now();

alter table public.preferencias_clientes alter column es_vip set default false;

alter table public.preferencias_clientes alter column created_at set default now();

alter table public.preferencias_clientes alter column updated_at set default now();

alter table public.presupuestos alter column estado set default 'Pendiente'::character varying;

alter table public.presupuestos alter column fecha_solicitud set default now();

alter table public.presupuestos alter column moneda set default 'ARS'::character varying;

alter table public.presupuestos alter column created_at set default now();

alter table public.presupuestos alter column updated_at set default now();

alter table public.presupuestos_clientes alter column estado set default 'borrador'::character varying;

alter table public.presupuestos_clientes alter column fecha_creacion set default now();

alter table public.presupuestos_clientes alter column precio_total set default 0;

alter table public.presupuestos_clientes alter column created_at set default now();

alter table public.presupuestos_clientes alter column updated_at set default now();

alter table public.presupuestos_clientes_items alter column cantidad set default 1;

alter table public.presupuestos_clientes_items alter column created_at set default now();

alter table public.presupuestos_clientes_items alter column updated_at set default now();

alter table public.presupuestos_items alter column unidad set default 'unidad'::character varying;

alter table public.presupuestos_items alter column created_at set default now();

alter table public.presupuestos_ventas alter column estado set default 'borrador'::character varying;

alter table public.presupuestos_ventas alter column fecha_creacion set default now();

alter table public.presupuestos_ventas alter column precio_total set default 0;

alter table public.presupuestos_ventas alter column created_at set default now();

alter table public.presupuestos_ventas alter column updated_at set default now();

alter table public.presupuestos_ventas alter column formas_pago set default '{}'::text[];

alter table public.presupuestos_ventas_auditoria alter column id set default nextval('presupuestos_ventas_auditoria_id_seq'::regclass);

alter table public.presupuestos_ventas_auditoria alter column created_at set default now();

alter table public.presupuestos_ventas_items alter column descuento set default 0;

alter table public.presupuestos_ventas_items alter column created_at set default now();

alter table public.protocolos_bases alter column id set default gen_random_uuid();

alter table public.protocolos_bases alter column tipo set default 'protocolo'::text;

alter table public.protocolos_bases alter column tags set default '{}'::text[];

alter table public.protocolos_bases alter column created_at set default now();

alter table public.protocolos_bases alter column updated_at set default now();

alter table public.proveedores alter column activo set default true;

alter table public.proveedores alter column calificacion set default 0;

alter table public.proveedores alter column total_compras set default 0;

alter table public.proveedores alter column monto_total_compras set default 0;

alter table public.proveedores alter column created_at set default now();

alter table public.proveedores alter column updated_at set default now();

alter table public.proveedores_productos alter column unidad set default 'unidad'::character varying;

alter table public.proveedores_productos alter column moneda set default 'ARS'::character varying;

alter table public.proveedores_productos alter column activo set default true;

alter table public.proveedores_productos alter column created_at set default now();

alter table public.proveedores_productos alter column updated_at set default now();

alter table public.pruebas_asignaciones alter column id set default gen_random_uuid();

alter table public.pruebas_asignaciones alter column estado set default 'pendiente'::text;

alter table public.pruebas_asignaciones alter column created_at set default now();

alter table public.pruebas_asignaciones alter column calificacion_pendiente set default false;

alter table public.pruebas_conocimiento alter column id set default gen_random_uuid();

alter table public.pruebas_conocimiento alter column created_at set default now();

alter table public.pruebas_conocimiento alter column updated_at set default now();

alter table public.pruebas_conocimiento alter column porcentaje_aprobacion set default 60;

alter table public.pruebas_preguntas alter column id set default gen_random_uuid();

alter table public.pruebas_preguntas alter column orden set default 0;

alter table public.pruebas_preguntas alter column opciones set default '[]'::jsonb;

alter table public.pruebas_preguntas alter column created_at set default now();

alter table public.pruebas_preguntas alter column puntos set default 1;

alter table public.pruebas_respuestas alter column id set default gen_random_uuid();

alter table public.pruebas_respuestas alter column created_at set default now();

alter table public.registros_salidas_vehiculos alter column id set default nextval('registros_salidas_vehiculos_id_seq'::regclass);

alter table public.registros_salidas_vehiculos alter column hora_salida set default now();

alter table public.registros_salidas_vehiculos alter column estado set default 'en_uso'::character varying;

alter table public.registros_salidas_vehiculos alter column llave_entregada set default false;

alter table public.registros_salidas_vehiculos alter column created_at set default now();

alter table public.registros_salidas_vehiculos alter column updated_at set default now();

alter table public.registros_salidas_vehiculos alter column acompanantes set default '[]'::jsonb;

alter table public.relevamiento_subitems alter column done set default false;

alter table public.relevamiento_subitems alter column creado_en set default now();

alter table public.relevamiento_subitems alter column actualizado_en set default now();

alter table public.remitos alter column id set default nextval('remitos_id_seq'::regclass);

alter table public.remitos alter column tipo set default 'X'::text;

alter table public.remitos alter column punto_venta set default 1;

alter table public.remitos alter column estado set default 'Emitido'::text;

alter table public.remitos alter column fecha_emision set default (timezone('America/Argentina/Buenos_Aires'::text, now()))::date;

alter table public.remitos alter column created_at set default now();

alter table public.remitos alter column updated_at set default now();

alter table public.remitos alter column clase set default 'Entrega'::text;

alter table public.remitos_cai alter column id set default nextval('remitos_cai_id_seq'::regclass);

alter table public.remitos_cai alter column activo set default true;

alter table public.remitos_cai alter column created_at set default now();

alter table public.remitos_cai alter column updated_at set default now();

alter table public.remitos_items alter column id set default nextval('remitos_items_id_seq'::regclass);

alter table public.remitos_items alter column orden set default 1;

alter table public.reservas_vehiculos_flota alter column id set default nextval('reservas_vehiculos_flota_id_seq'::regclass);

alter table public.reservas_vehiculos_flota alter column estado set default 'pendiente_aprobacion'::text;

alter table public.reservas_vehiculos_flota alter column created_at set default now();

alter table public.reservas_vehiculos_flota alter column updated_at set default now();

alter table public.reservas_vehiculos_flota alter column hora_desde set default '00:00:00'::time without time zone;

alter table public.reservas_vehiculos_flota alter column hora_hasta set default '23:59:59'::time without time zone;

alter table public.revisiones_orden alter column fecha_revision set default now();

alter table public.revisiones_orden alter column created_at set default now();

alter table public.rrhh_clima_encuestas alter column id set default nextval('rrhh_clima_encuestas_id_seq'::regclass);

alter table public.rrhh_clima_encuestas alter column estado set default 'borrador'::text;

alter table public.rrhh_clima_encuestas alter column anonima set default true;

alter table public.rrhh_clima_encuestas alter column created_at set default now();

alter table public.rrhh_clima_encuestas alter column updated_at set default now();

alter table public.rrhh_clima_preguntas alter column id set default nextval('rrhh_clima_preguntas_id_seq'::regclass);

alter table public.rrhh_clima_preguntas alter column tipo set default 'likert_1_5'::text;

alter table public.rrhh_clima_preguntas alter column orden set default 0;

alter table public.rrhh_clima_respuestas alter column id set default nextval('rrhh_clima_respuestas_id_seq'::regclass);

alter table public.rrhh_clima_respuestas alter column created_at set default now();

alter table public.rrhh_doc_items alter column id set default nextval('rrhh_doc_items_id_seq'::regclass);

alter table public.rrhh_doc_items alter column estado set default 'pendiente'::text;

alter table public.rrhh_doc_items alter column created_at set default now();

alter table public.rrhh_doc_lotes alter column id set default nextval('rrhh_doc_lotes_id_seq'::regclass);

alter table public.rrhh_doc_lotes alter column tipo set default 'recibo_sueldo'::text;

alter table public.rrhh_doc_lotes alter column estado set default 'borrador'::text;

alter table public.rrhh_doc_lotes alter column created_at set default now();

alter table public.rrhh_doc_lotes alter column updated_at set default now();

alter table public.rrhh_eventos_laborales alter column id set default nextval('rrhh_eventos_laborales_id_seq'::regclass);

alter table public.rrhh_eventos_laborales alter column created_at set default now();

alter table public.rrhh_facial_descriptores alter column nombre set default ''::text;

alter table public.rrhh_facial_descriptores alter column indexed_at set default now();

alter table public.rrhh_facial_descriptores alter column id set default nextval('rrhh_facial_descriptores_id_seq'::regclass);

alter table public.rrhh_facial_fotos_extra alter column id set default nextval('rrhh_facial_fotos_extra_id_seq'::regclass);

alter table public.rrhh_facial_fotos_extra alter column created_at set default now();

alter table public.rrhh_facial_indice_meta alter column id set default 1;

alter table public.rrhh_facial_indice_meta alter column signature set default ''::text;

alter table public.rrhh_facial_indice_meta alter column indexed_count set default 0;

alter table public.rrhh_facial_indice_meta alter column failed_count set default 0;

alter table public.rrhh_facial_indice_meta alter column total_fotos set default 0;

alter table public.rrhh_libro_sueldos alter column id set default nextval('rrhh_libro_sueldos_id_seq'::regclass);

alter table public.rrhh_libro_sueldos alter column estado set default 'borrador'::text;

alter table public.rrhh_libro_sueldos alter column empresa_nombre set default 'RUBIA MOTORS'::text;

alter table public.rrhh_libro_sueldos alter column empresa_domicilio set default 'Avenida Libertador Este 580, San Juan'::text;

alter table public.rrhh_libro_sueldos alter column empresa_cuit set default ''::text;

alter table public.rrhh_libro_sueldos alter column jurisdiccion set default 'SAN JUAN'::text;

alter table public.rrhh_libro_sueldos alter column cct_default set default '0409/05'::text;

alter table public.rrhh_libro_sueldos alter column art_codigo set default '00000'::text;

alter table public.rrhh_libro_sueldos alter column scvo_cia set default 'S880 EXPERTA SEGUROS'::text;

alter table public.rrhh_libro_sueldos alter column scvo_default set default 0;

alter table public.rrhh_libro_sueldos alter column os_base_mult set default 2;

alter table public.rrhh_libro_sueldos alter column nro_liquidacion set default 1;

alter table public.rrhh_libro_sueldos alter column dias_base set default 30;

alter table public.rrhh_libro_sueldos alter column tipo_empleador set default '1'::text;

alter table public.rrhh_libro_sueldos alter column codigo_actividad set default '049'::text;

alter table public.rrhh_libro_sueldos alter column codigo_localidad set default '00'::text;

alter table public.rrhh_libro_sueldos alter column importe_detraer set default 0;

alter table public.rrhh_libro_sueldos alter column alicuotas set default '{}'::jsonb;

alter table public.rrhh_libro_sueldos alter column created_at set default now();

alter table public.rrhh_libro_sueldos alter column updated_at set default now();

alter table public.rrhh_libro_sueldos_items alter column id set default nextval('rrhh_libro_sueldos_items_id_seq'::regclass);

alter table public.rrhh_libro_sueldos_items alter column incluido set default true;

alter table public.rrhh_libro_sueldos_items alter column n_legajo set default 0;

alter table public.rrhh_libro_sueldos_items alter column apellido_nombre set default ''::text;

alter table public.rrhh_libro_sueldos_items alter column cuil set default ''::text;

alter table public.rrhh_libro_sueldos_items alter column antiguedad_reconocida set default 0;

alter table public.rrhh_libro_sueldos_items alter column anios_antiguedad set default 0;

alter table public.rrhh_libro_sueldos_items alter column dias set default 30;

alter table public.rrhh_libro_sueldos_items alter column etiqueta_basico set default 'Sueldo básico'::text;

alter table public.rrhh_libro_sueldos_items alter column sueldo_basico set default 0;

alter table public.rrhh_libro_sueldos_items alter column adicional_antiguedad set default 0;

alter table public.rrhh_libro_sueldos_items alter column scvo set default 0;

alter table public.rrhh_libro_sueldos_items alter column forma_pago set default '1'::text;

alter table public.rrhh_libro_sueldos_items alter column conyuge set default false;

alter table public.rrhh_libro_sueldos_items alter column hijos set default 0;

alter table public.rrhh_libro_sueldos_items alter column cct set default true;

alter table public.rrhh_libro_sueldos_items alter column cct_codigo set default '0409/05'::text;

alter table public.rrhh_libro_sueldos_items alter column cobertura_scvo set default true;

alter table public.rrhh_libro_sueldos_items alter column situacion_revista set default '01'::text;

alter table public.rrhh_libro_sueldos_items alter column condicion set default '01'::text;

alter table public.rrhh_libro_sueldos_items alter column modalidad set default '001'::text;

alter table public.rrhh_libro_sueldos_items alter column horas_trabajadas set default 0;

alter table public.rrhh_libro_sueldos_items alter column extras set default '[]'::jsonb;

alter table public.rrhh_libro_sueldos_items alter column updated_at set default now();

alter table public.rrhh_liquidacion_deudas alter column id set default nextval('rrhh_liquidacion_deudas_id_seq'::regclass);

alter table public.rrhh_liquidacion_deudas alter column activa set default true;

alter table public.rrhh_liquidacion_deudas alter column created_at set default now();

alter table public.rrhh_liquidacion_deudas alter column updated_at set default now();

alter table public.rrhh_liquidacion_lineas alter column id set default nextval('rrhh_liquidacion_lineas_id_seq'::regclass);

alter table public.rrhh_liquidacion_lineas alter column nombre set default ''::text;

alter table public.rrhh_liquidacion_lineas alter column dias_trabajados set default 0;

alter table public.rrhh_liquidacion_lineas alter column tardanzas set default 0;

alter table public.rrhh_liquidacion_lineas alter column minutos_tarde set default 0;

alter table public.rrhh_liquidacion_lineas alter column ausencias set default 0;

alter table public.rrhh_liquidacion_lineas alter column he50 set default 0;

alter table public.rrhh_liquidacion_lineas alter column he100 set default 0;

alter table public.rrhh_liquidacion_lineas alter column costo_he set default 0;

alter table public.rrhh_liquidacion_lineas alter column faltas_injustificadas set default 0;

alter table public.rrhh_liquidacion_lineas alter column anticipacion_sueldo set default 0;

alter table public.rrhh_liquidacion_lineas alter column descuento_comida set default 0;

alter table public.rrhh_liquidacion_lineas alter column detalle_json set default '{}'::jsonb;

alter table public.rrhh_liquidacion_lineas alter column created_at set default now();

alter table public.rrhh_liquidacion_pagos alter column id set default nextval('rrhh_liquidacion_pagos_id_seq'::regclass);

alter table public.rrhh_liquidacion_pagos alter column created_at set default now();

alter table public.rrhh_liquidacion_pagos alter column updated_at set default now();

alter table public.rrhh_liquidacion_periodos alter column id set default nextval('rrhh_liquidacion_periodos_id_seq'::regclass);

alter table public.rrhh_liquidacion_periodos alter column estado set default 'borrador'::text;

alter table public.rrhh_liquidacion_periodos alter column valor_hora_default set default 0;

alter table public.rrhh_liquidacion_periodos alter column created_at set default now();

alter table public.rrhh_liquidacion_periodos alter column updated_at set default now();

alter table public.rrhh_liquidacion_periodos alter column config_json set default '{}'::jsonb;

alter table public.rrhh_medicina_registros alter column id set default nextval('rrhh_medicina_registros_id_seq'::regclass);

alter table public.rrhh_medicina_registros alter column resultado set default 'pendiente'::text;

alter table public.rrhh_medicina_registros alter column adjuntos set default '[]'::jsonb;

alter table public.rrhh_medicina_registros alter column created_at set default now();

alter table public.rrhh_medicina_registros alter column updated_at set default now();

alter table public.rrhh_novedades alter column adjuntos set default '[]'::jsonb;

alter table public.rrhh_novedades alter column created_at set default now();

alter table public.rrhh_novedades alter column updated_at set default now();

alter table public.rrhh_onboarding_instancias alter column id set default nextval('rrhh_onboarding_instancias_id_seq'::regclass);

alter table public.rrhh_onboarding_instancias alter column estado set default 'en_curso'::text;

alter table public.rrhh_onboarding_instancias alter column started_at set default now();

alter table public.rrhh_onboarding_instancias alter column created_at set default now();

alter table public.rrhh_onboarding_items alter column id set default nextval('rrhh_onboarding_items_id_seq'::regclass);

alter table public.rrhh_onboarding_items alter column orden set default 0;

alter table public.rrhh_onboarding_items alter column obligatorio set default true;

alter table public.rrhh_onboarding_items alter column created_at set default now();

alter table public.rrhh_onboarding_plantillas alter column id set default nextval('rrhh_onboarding_plantillas_id_seq'::regclass);

alter table public.rrhh_onboarding_plantillas alter column activo set default true;

alter table public.rrhh_onboarding_plantillas alter column created_at set default now();

alter table public.rrhh_onboarding_progreso alter column id set default nextval('rrhh_onboarding_progreso_id_seq'::regclass);

alter table public.rrhh_onboarding_progreso alter column hecho set default false;

alter table public.rrhh_postulaciones alter column estado set default 'nuevo'::text;

alter table public.rrhh_postulaciones alter column metadata_ia set default '{}'::jsonb;

alter table public.rrhh_postulaciones alter column created_at set default now();

alter table public.rrhh_postulaciones alter column updated_at set default now();

alter table public.rrhh_puestos alter column id set default nextval('rrhh_puestos_id_seq'::regclass);

alter table public.rrhh_puestos alter column activo set default true;

alter table public.rrhh_puestos alter column created_at set default now();

alter table public.rrhh_reloj_reportes_semanales alter column id set default nextval('rrhh_reloj_reportes_semanales_id_seq'::regclass);

alter table public.rrhh_reloj_reportes_semanales alter column payload set default '{}'::jsonb;

alter table public.rrhh_reloj_reportes_semanales alter column created_at set default now();

alter table public.rrhh_reloj_reportes_semanales alter column updated_at set default now();

alter table public.rrhh_reloj_tablet_marcaciones alter column marcado_at set default now();

alter table public.rrhh_reloj_tablet_marcaciones alter column created_at set default now();

alter table public.rrhh_sabado_medio alter column modo set default 'todos'::text;

alter table public.rrhh_sabado_medio alter column updated_at set default now();

alter table public.rrhh_solicitudes_he alter column adjuntos set default '[]'::jsonb;

alter table public.rrhh_solicitudes_he alter column estado set default 'pendiente'::text;

alter table public.rrhh_solicitudes_he alter column created_at set default now();

alter table public.rrhh_solicitudes_he alter column updated_at set default now();

alter table public.rrhh_sueldo_fichas alter column updated_at set default now();

alter table public.rrhh_turnos_rotacion alter column id set default nextval('rrhh_turnos_rotacion_id_seq'::regclass);

alter table public.rrhh_turnos_rotacion alter column color set default '#6366f1'::text;

alter table public.rrhh_turnos_rotacion alter column activo set default true;

alter table public.rrhh_turnos_rotacion alter column created_at set default now();

alter table public.rrhh_turnos_rotacion alter column updated_at set default now();

alter table public.rrhh_turnos_rotacion_asignados alter column id set default nextval('rrhh_turnos_rotacion_asignados_id_seq'::regclass);

alter table public.rrhh_turnos_rotacion_asignados alter column fase_offset set default 0;

alter table public.rrhh_turnos_rotacion_asignados alter column activo set default true;

alter table public.rrhh_turnos_rotacion_asignados alter column created_at set default now();

alter table public.rrhh_turnos_rotacion_asignados alter column updated_at set default now();

alter table public.rrhh_turnos_rotacion_slots alter column id set default nextval('rrhh_turnos_rotacion_slots_id_seq'::regclass);

alter table public.rrhh_turnos_rotacion_slots alter column etiqueta set default 'Turno'::text;

alter table public.rrhh_turnos_rotacion_slots alter column es_franco set default false;

alter table public.rrhh_vacaciones_ajustes alter column id set default nextval('rrhh_vacaciones_ajustes_id_seq'::regclass);

alter table public.rrhh_vacaciones_ajustes alter column created_at set default now();

alter table public.saldos_favor_clientes alter column created_at set default now();

alter table public.saldos_favor_clientes alter column updated_at set default now();

alter table public.saldos_favor_movimientos alter column fecha set default CURRENT_DATE;

alter table public.saldos_favor_movimientos alter column created_at set default now();

alter table public.sectores alter column color set default '#6B7280'::character varying;

alter table public.sectores alter column activo set default true;

alter table public.sectores alter column orden_visualizacion set default 0;

alter table public.sectores alter column created_at set default now();

alter table public.seguimientos_venta alter column fecha_seguimiento set default now();

alter table public.seguimientos_venta alter column created_at set default now();

alter table public.smart_alerts alter column fecha_creacion set default now();

alter table public.smart_alerts alter column resuelto set default false;

alter table public.solicitudes_alta_cliente alter column id set default nextval('solicitudes_alta_cliente_id_seq'::regclass);

alter table public.solicitudes_alta_cliente alter column estado set default 'pendiente'::text;

alter table public.solicitudes_alta_cliente alter column cliente_existente set default false;

alter table public.solicitudes_alta_cliente alter column created_at set default now();

alter table public.solicitudes_atencion_chat alter column estado set default 'pendiente'::text;

alter table public.solicitudes_atencion_chat alter column created_at set default now();

alter table public.solicitudes_atencion_chat alter column historial_mensajes set default '[]'::jsonb;

alter table public.solicitudes_atencion_chat alter column respuestas_staff set default '[]'::jsonb;

alter table public.solicitudes_permisos alter column fecha_solicitud set default CURRENT_DATE;

alter table public.solicitudes_permisos alter column estado set default 'pendiente'::character varying;

alter table public.solicitudes_permisos alter column created_at set default now();

alter table public.solicitudes_permisos alter column updated_at set default now();

alter table public.stats_cache alter column created_at set default now();

alter table public.stock_depositos alter column activo set default true;

alter table public.stock_depositos alter column created_at set default now();

alter table public.stock_depositos alter column updated_at set default now();

alter table public.stock_movimientos alter column created_at set default now();

alter table public.stock_saldo_deposito alter column cantidad set default 0;

alter table public.stock_saldo_deposito alter column updated_at set default now();

alter table public.subcategorias_articulos alter column id set default nextval('subcategorias_articulos_id_seq'::regclass);

alter table public.subcategorias_articulos alter column created_at set default now();

alter table public.tarea_subitems alter column done set default false;

alter table public.tarea_subitems alter column duracion_estimada_min set default 15;

alter table public.tarea_subitems alter column tiempo_invertido_seg set default 0;

alter table public.tarea_subitems alter column creado_en set default now();

alter table public.tarea_subitems alter column actualizado_en set default now();

alter table public.tareas alter column estado_kanban set default 'Pendiente'::text;

alter table public.tareas alter column es_sub_tarea set default false;

alter table public.tiempo_trabajo alter column fecha set default CURRENT_DATE;

alter table public.tiempo_trabajo alter column created_at set default now();

alter table public.tiempo_trabajo alter column updated_at set default now();

alter table public.totem_impresion_checkouts alter column id set default gen_random_uuid();

alter table public.totem_impresion_checkouts alter column created_at set default now();

alter table public.totem_impresion_checkouts alter column expires_at set default (now() + '00:40:00'::interval);

alter table public.totem_impresion_checkouts alter column estado set default 'pendiente'::text;

alter table public.totem_impresion_solicitudes alter column estado_pago set default 'pendiente'::text;

alter table public.totem_impresion_solicitudes alter column created_at set default now();

alter table public.totem_qr_upload_sessions alter column id set default gen_random_uuid();

alter table public.totem_qr_upload_sessions alter column created_at set default now();

alter table public.totem_qr_upload_sessions alter column estado set default 'abierta'::text;

alter table public.trending_metrics alter column created_at set default now();

alter table public.turnos alter column tipo_turno set default 'normal'::character varying;

alter table public.turnos alter column created_at set default now();

alter table public.turnos alter column updated_at set default now();

alter table public.user_notifications alter column type set default 'info'::character varying;

alter table public.user_notifications alter column is_read set default false;

alter table public.user_notifications alter column "timestamp" set default now();

alter table public.user_notifications alter column origen set default 'sistema'::text;

alter table public.user_notifications alter column buzon set default false;

alter table public.usuario_sectores alter column created_at set default now();

alter table public.usuarios alter column last_seen set default now();

alter table public.usuarios alter column activo set default true;

alter table public.usuarios_bajas_log alter column created_at set default now();

alter table public.usuarios_bajas_log alter column adjuntos set default '[]'::jsonb;

alter table public.vehiculos alter column id set default nextval('vehiculos_id_seq'::regclass);

alter table public.vehiculos alter column activo set default true;

alter table public.vehiculos alter column created_at set default now();

alter table public.vehiculos alter column updated_at set default now();

alter table public.vehiculos alter column estado_parque set default 'disponible'::text;

alter table public.venta_cobros alter column id set default nextval('venta_cobros_id_seq'::regclass);

alter table public.venta_cobros alter column fecha_pago set default (timezone('America/Argentina/Buenos_Aires'::text, now()))::date;

alter table public.venta_cobros alter column created_at set default now();

alter table public.venta_cobros alter column updated_at set default now();

alter table public.ventas alter column estado_pago set default 'Pendiente'::character varying;

alter table public.ventas alter column fecha_venta set default CURRENT_DATE;

alter table public.ventas alter column created_at set default now();

alter table public.ventas alter column updated_at set default now();

alter table public.ventas_actividades alter column metadata set default '{}'::jsonb;

alter table public.ventas_actividades alter column created_at set default now();

alter table public.ventas_auditoria alter column id set default nextval('ventas_auditoria_id_seq'::regclass);

alter table public.ventas_auditoria alter column created_at set default now();

alter table public.ventas_campana_destinatarios alter column estado set default 'pendiente'::text;

alter table public.ventas_campanas alter column segmento set default '{}'::jsonb;

alter table public.ventas_campanas alter column created_at set default now();

alter table public.ventas_items alter column cantidad set default 1.000;

alter table public.ventas_items alter column descuento set default 0;

alter table public.ventas_items alter column created_at set default now();

alter table public.ventas_metas alter column actualizada_at set default now();

alter table public.ventas_tareas_ia alter column prioridad set default 50;

alter table public.ventas_tareas_ia alter column estado set default 'pendiente'::text;

alter table public.ventas_tareas_ia alter column metadata set default '{}'::jsonb;

alter table public.ventas_tareas_ia alter column creada_at set default now();

alter table public.ventas_tareas_ia alter column actualizada_at set default now();

alter table public.work_pool_job_events alter column id set default nextval('work_pool_job_events_id_seq'::regclass);

alter table public.work_pool_job_events alter column created_at set default now();

alter table public.work_pool_jobs alter column id set default nextval('work_pool_jobs_id_seq'::regclass);

alter table public.work_pool_jobs alter column modo set default 'bolsa'::text;

alter table public.work_pool_jobs alter column estado set default 'borrador'::text;

alter table public.work_pool_jobs alter column prioridad set default 'normal'::text;

alter table public.work_pool_jobs alter column monto_presupuestado set default 0;

alter table public.work_pool_jobs alter column moneda set default 'ARS'::text;

alter table public.work_pool_jobs alter column metadata set default '{}'::jsonb;

alter table public.work_pool_jobs alter column created_at set default now();

alter table public.work_pool_jobs alter column updated_at set default now();

alter table public.work_pool_ledger alter column id set default nextval('work_pool_ledger_id_seq'::regclass);

alter table public.work_pool_ledger alter column estado set default 'confirmado'::text;

alter table public.work_pool_ledger alter column created_at set default now();

alter table public.work_pool_operario_notas alter column id set default nextval('work_pool_operario_notas_id_seq'::regclass);

alter table public.work_pool_operario_notas alter column detalle set default ''::text;

alter table public.work_pool_operario_notas alter column hecho set default false;

alter table public.work_pool_operario_notas alter column created_at set default now();

alter table public.work_pool_operario_notas alter column updated_at set default now();

alter table public.work_pool_operario_notas alter column adjuntos set default '[]'::jsonb;

alter table public.work_pool_pricing_rules alter column id set default nextval('work_pool_pricing_rules_id_seq'::regclass);

alter table public.work_pool_pricing_rules alter column monto_base set default 0;

alter table public.work_pool_pricing_rules alter column activo set default true;

alter table public.work_pool_pricing_rules alter column metadata set default '{}'::jsonb;

alter table public.work_pool_pricing_rules alter column created_at set default now();

alter table public.work_pool_profiles alter column id set default nextval('work_pool_profiles_id_seq'::regclass);

alter table public.work_pool_profiles alter column skills set default '{}'::text[];

alter table public.work_pool_profiles alter column activo set default true;

alter table public.work_pool_profiles alter column aprobado set default false;

alter table public.work_pool_profiles alter column created_at set default now();

alter table public.work_pool_profiles alter column updated_at set default now();

alter table public.work_pool_solicitudes alter column id set default nextval('work_pool_solicitudes_id_seq'::regclass);

alter table public.work_pool_solicitudes alter column skills set default '{}'::text[];

alter table public.work_pool_solicitudes alter column estado set default 'pendiente'::text;

alter table public.work_pool_solicitudes alter column created_at set default now();

alter table public.work_pool_solicitudes alter column updated_at set default now();

alter table public.work_pool_solicitudes alter column origen set default 'formulario'::text;

alter table public.work_pool_valoraciones alter column created_at set default now();

alter table public.alertas_enviadas add constraint alertas_enviadas_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.alertas_vencimiento add constraint alertas_vencimiento_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.archivos_adjuntos add constraint archivos_adjuntos_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.articulos_empresa_composicion add constraint articulos_empresa_composicion_id_articulo_fkey FOREIGN KEY (id_articulo) REFERENCES articulos_empresa(id) ON DELETE CASCADE;

alter table public.articulos_empresa_imagenes add constraint articulos_empresa_imagenes_id_articulo_fkey FOREIGN KEY (id_articulo) REFERENCES articulos_empresa(id) ON DELETE CASCADE;

alter table public.asientos_contables add constraint asientos_contables_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.asientos_detalle add constraint asientos_detalle_id_asiento_fkey FOREIGN KEY (id_asiento) REFERENCES asientos_contables(id) ON DELETE CASCADE;

alter table public.asientos_detalle add constraint asientos_detalle_id_cuenta_fkey FOREIGN KEY (id_cuenta) REFERENCES plan_cuentas(id) ON DELETE RESTRICT;

alter table public.asistencia add constraint asistencia_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.atencion_conversaciones add constraint atencion_conversaciones_usuario_asignado_id_fkey FOREIGN KEY (usuario_asignado_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.atencion_reclamos add constraint atencion_reclamos_sector_id_fkey FOREIGN KEY (sector_id) REFERENCES sectores(id);

alter table public.atencion_reclamos add constraint atencion_reclamos_usuario_asignado_id_fkey FOREIGN KEY (usuario_asignado_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.atenciones_mostrador add constraint atenciones_mostrador_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.atenciones_mostrador add constraint atenciones_mostrador_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.atenciones_mostrador add constraint atenciones_mostrador_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.ausencias add constraint ausencias_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.ausencias add constraint ausencias_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES usuarios(id);

alter table public.briefs_publicos add constraint briefs_publicos_id_orden_asociada_fkey FOREIGN KEY (id_orden_asociada) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.briefs_publicos add constraint briefs_publicos_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES usuarios(id);

alter table public.briefs_publicos_archivos add constraint briefs_publicos_archivos_id_brief_fkey FOREIGN KEY (id_brief) REFERENCES briefs_publicos(id) ON DELETE CASCADE;

alter table public.briefs_tokens_pendientes add constraint briefs_tokens_pendientes_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES usuarios(id);

alter table public.cafes_registros add constraint cafes_registros_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.cafes_registros add constraint cafes_registros_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.capacitaciones add constraint capacitaciones_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES usuarios(id);

alter table public.capacitaciones_inscripciones add constraint capacitaciones_inscripciones_id_capacitacion_fkey FOREIGN KEY (id_capacitacion) REFERENCES capacitaciones(id) ON DELETE CASCADE;

alter table public.capacitaciones_inscripciones add constraint capacitaciones_inscripciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.capacitaciones_inscripciones add constraint capacitaciones_inscripciones_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES usuarios(id);

alter table public.carritos_clientes add constraint carritos_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.carritos_clientes_items add constraint carritos_clientes_items_id_carrito_fkey FOREIGN KEY (id_carrito) REFERENCES carritos_clientes(id) ON DELETE CASCADE;

alter table public.carritos_clientes_items add constraint carritos_clientes_items_id_articulo_fkey FOREIGN KEY (id_articulo) REFERENCES articulos_empresa(id) ON DELETE CASCADE;

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.cc_scoring_historial add constraint cc_scoring_historial_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.cc_scoring_historial add constraint cc_scoring_historial_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.chat_message_proof_tokens add constraint chat_message_proof_tokens_message_id_fkey FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE;

alter table public.chat_messages add constraint chat_messages_room_id_fkey FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.chat_messages add constraint chat_messages_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.chat_messages add constraint chat_messages_reply_to_id_fkey FOREIGN KEY (reply_to_id) REFERENCES chat_messages(id) ON DELETE SET NULL;

alter table public.citas_asesor_tecnico add constraint citas_asesor_tecnico_id_asesor_fkey FOREIGN KEY (id_asesor) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.citas_asesor_tecnico add constraint citas_asesor_tecnico_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.citas_asesor_tecnico add constraint citas_asesor_tecnico_id_ficha_no_op_fkey FOREIGN KEY (id_ficha_no_op) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.citas_asesor_tecnico add constraint citas_asesor_tecnico_created_by_fkey FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.clientes_cuenta_corriente add constraint clientes_cuenta_corriente_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.comentarios_orden add constraint comentarios_orden_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.comisiones_liquidacion_items add constraint comisiones_liquidacion_items_id_liquidacion_fkey FOREIGN KEY (id_liquidacion) REFERENCES comisiones_liquidaciones(id) ON DELETE CASCADE;

alter table public.comisiones_vendedores add constraint comisiones_vendedores_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.comisiones_ventas add constraint comisiones_ventas_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE CASCADE;

alter table public.comparacion_presupuestos add constraint comparacion_presupuestos_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE CASCADE;

alter table public.comparacion_presupuestos add constraint comparacion_presupuestos_id_presupuesto_seleccionado_fkey FOREIGN KEY (id_presupuesto_seleccionado) REFERENCES presupuestos(id) ON DELETE SET NULL;

alter table public.comparacion_presupuestos add constraint comparacion_presupuestos_id_usuario_comparador_fkey FOREIGN KEY (id_usuario_comparador) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.conciliacion_mp_ai_runs add constraint conciliacion_mp_ai_runs_session_id_fkey FOREIGN KEY (session_id) REFERENCES conciliacion_mp_sessions(id) ON DELETE CASCADE;

alter table public.conciliacion_mp_ai_runs add constraint conciliacion_mp_ai_runs_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.conciliacion_mp_sessions add constraint conciliacion_mp_sessions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.conciliacion_plotai_reportes add constraint conciliacion_plotai_reportes_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.conciliaciones_bancarias add constraint conciliaciones_bancarias_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.configuracion_sistema add constraint configuracion_sistema_actualizado_por_fkey FOREIGN KEY (actualizado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.configuracion_sistema_historial add constraint configuracion_sistema_historial_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.control_caja_arqueos add constraint control_caja_arqueos_caja_slug_fkey FOREIGN KEY (caja_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_cajas add constraint control_caja_cajas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id);

alter table public.control_caja_cierres add constraint control_caja_cierres_caja_slug_fkey FOREIGN KEY (caja_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_cierres add constraint control_caja_cierres_id_planilla_fkey FOREIGN KEY (id_planilla) REFERENCES control_caja_planillas(id) ON DELETE SET NULL;

alter table public.control_caja_diferencias add constraint control_caja_diferencias_caja_slug_fkey FOREIGN KEY (caja_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_diferencias add constraint control_caja_diferencias_id_cierre_fkey FOREIGN KEY (id_cierre) REFERENCES control_caja_cierres(id) ON DELETE SET NULL;

alter table public.control_caja_egreso_solicitudes add constraint control_caja_egreso_solicitudes_caja_slug_fkey FOREIGN KEY (caja_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_movimientos add constraint control_caja_movimientos_origen_slug_fkey FOREIGN KEY (origen_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_movimientos add constraint control_caja_movimientos_destino_slug_fkey FOREIGN KEY (destino_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_movimientos add constraint control_caja_movimientos_id_lote_fkey FOREIGN KEY (id_lote) REFERENCES control_caja_transferencia_lotes(id) ON DELETE SET NULL;

alter table public.control_caja_planillas add constraint control_caja_planillas_caja_slug_fkey FOREIGN KEY (caja_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_transferencia_lotes add constraint control_caja_transferencia_lotes_origen_slug_fkey FOREIGN KEY (origen_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_transferencia_lotes add constraint control_caja_transferencia_lotes_caja_fondo_destino_slug_fkey FOREIGN KEY (caja_fondo_destino_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_transferencia_lotes add constraint control_caja_transferencia_lotes_id_planilla_fkey FOREIGN KEY (id_planilla) REFERENCES control_caja_planillas(id) ON DELETE SET NULL;

alter table public.control_caja_traspasos add constraint control_caja_traspasos_caja_origen_slug_fkey FOREIGN KEY (caja_origen_slug) REFERENCES control_caja_cajas(slug);

alter table public.control_caja_traspasos add constraint control_caja_traspasos_caja_destino_slug_fkey FOREIGN KEY (caja_destino_slug) REFERENCES control_caja_cajas(slug);

alter table public.costos_op add constraint costos_op_id_op_fkey FOREIGN KEY (id_op) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.costos_op add constraint costos_op_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.cuentas_por_cobrar add constraint cuentas_por_cobrar_id_factura_fkey FOREIGN KEY (id_factura) REFERENCES facturas_venta(id) ON DELETE CASCADE;

alter table public.cuentas_por_cobrar add constraint cuentas_por_cobrar_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.cuentas_por_pagar add constraint cuentas_por_pagar_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE SET NULL;

alter table public.cuentas_por_pagar add constraint cuentas_por_pagar_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.deuda_cc_proveedores add constraint deuda_cc_proveedores_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.deudas_proveedores add constraint deudas_proveedores_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.enlaces_adjuntos add constraint enlaces_adjuntos_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.envios_archivos_qr add constraint envios_archivos_qr_atendido_por_fkey FOREIGN KEY (atendido_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_alertas_cxp add constraint erp_alertas_cxp_id_cuenta_por_pagar_fkey FOREIGN KEY (id_cuenta_por_pagar) REFERENCES cuentas_por_pagar(id) ON DELETE CASCADE;

alter table public.erp_asientos_modelo_detalle add constraint erp_asientos_modelo_detalle_id_modelo_fkey FOREIGN KEY (id_modelo) REFERENCES erp_asientos_modelo(id) ON DELETE CASCADE;

alter table public.erp_asientos_modelo_detalle add constraint erp_asientos_modelo_detalle_id_cuenta_fkey FOREIGN KEY (id_cuenta) REFERENCES plan_cuentas(id) ON DELETE RESTRICT;

alter table public.erp_cheques add constraint erp_cheques_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.erp_cheques add constraint erp_cheques_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.erp_cheques add constraint erp_cheques_id_cuenta_bancaria_fkey FOREIGN KEY (id_cuenta_bancaria) REFERENCES cuentas_bancarias(id) ON DELETE SET NULL;

alter table public.erp_cheques add constraint erp_cheques_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_cheques_historial add constraint erp_cheques_historial_id_cheque_fkey FOREIGN KEY (id_cheque) REFERENCES erp_cheques(id) ON DELETE CASCADE;

alter table public.erp_cheques_historial add constraint erp_cheques_historial_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_clientes_relacionados add constraint erp_clientes_relacionados_id_cliente_principal_fkey FOREIGN KEY (id_cliente_principal) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.erp_clientes_relacionados add constraint erp_clientes_relacionados_id_cliente_relacionado_fkey FOREIGN KEY (id_cliente_relacionado) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.erp_cobrador_clientes add constraint erp_cobrador_clientes_id_cobrador_fkey FOREIGN KEY (id_cobrador) REFERENCES erp_cobradores(id) ON DELETE CASCADE;

alter table public.erp_cobrador_clientes add constraint erp_cobrador_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.erp_compromisos add constraint erp_compromisos_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.erp_compromisos add constraint erp_compromisos_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.erp_compromisos add constraint erp_compromisos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_compromisos_vencimientos add constraint erp_compromisos_vencimientos_id_compromiso_fkey FOREIGN KEY (id_compromiso) REFERENCES erp_compromisos(id) ON DELETE CASCADE;

alter table public.erp_gastos add constraint erp_gastos_id_gasto_fijo_fkey FOREIGN KEY (id_gasto_fijo) REFERENCES erp_gastos_fijos(id) ON DELETE SET NULL;

alter table public.erp_gastos_movimientos add constraint erp_gastos_movimientos_id_gasto_fkey FOREIGN KEY (id_gasto) REFERENCES erp_gastos(id) ON DELETE CASCADE;

alter table public.erp_liquidaciones_iva add constraint erp_liquidaciones_iva_id_usuario_cierre_fkey FOREIGN KEY (id_usuario_cierre) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_periodos_contables add constraint erp_periodos_contables_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_factura_compra_fkey FOREIGN KEY (id_factura_compra) REFERENCES facturas_compra(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_factura_venta_fkey FOREIGN KEY (id_factura_venta) REFERENCES facturas_venta(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_asiento_contable_fkey FOREIGN KEY (id_asiento_contable) REFERENCES asientos_contables(id) ON DELETE SET NULL;

alter table public.erp_retenciones add constraint erp_retenciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.evaluaciones add constraint evaluaciones_id_usuario_evaluado_fkey FOREIGN KEY (id_usuario_evaluado) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.evaluaciones add constraint evaluaciones_id_usuario_evaluador_fkey FOREIGN KEY (id_usuario_evaluador) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.evaluaciones add constraint evaluaciones_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES usuarios(id);

alter table public.evaluaciones_criterios add constraint evaluaciones_criterios_id_evaluacion_fkey FOREIGN KEY (id_evaluacion) REFERENCES evaluaciones(id) ON DELETE CASCADE;

alter table public.facturas_compra add constraint facturas_compra_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.facturas_compra add constraint facturas_compra_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.facturas_compra add constraint facturas_compra_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE SET NULL;

alter table public.facturas_compra add constraint facturas_compra_id_cuenta_por_pagar_fkey FOREIGN KEY (id_cuenta_por_pagar) REFERENCES cuentas_por_pagar(id) ON DELETE SET NULL;

alter table public.facturas_compra_items add constraint facturas_compra_items_id_factura_fkey FOREIGN KEY (id_factura) REFERENCES facturas_compra(id) ON DELETE CASCADE;

alter table public.facturas_items add constraint facturas_items_id_factura_fkey FOREIGN KEY (id_factura) REFERENCES facturas_venta(id) ON DELETE CASCADE;

alter table public.facturas_venta add constraint facturas_venta_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.facturas_venta add constraint facturas_venta_id_op_fkey FOREIGN KEY (id_op) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.facturas_venta add constraint facturas_venta_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.facturas_venta add constraint facturas_venta_id_asiento_contable_fkey FOREIGN KEY (id_asiento_contable) REFERENCES asientos_contables(id) ON DELETE SET NULL;

alter table public.facturas_venta add constraint facturas_venta_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.facturas_venta add constraint facturas_venta_id_factura_referencia_fkey FOREIGN KEY (id_factura_referencia) REFERENCES facturas_venta(id) ON DELETE SET NULL;

alter table public.galeria_trabajos add constraint galeria_trabajos_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.galeria_trabajos add constraint galeria_trabajos_usuario_subio_id_fkey FOREIGN KEY (usuario_subio_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.historial_etapas_instalaciones add constraint historial_etapas_instalaciones_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.historial_etapas_instalaciones add constraint historial_etapas_instalaciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id);

alter table public.historial_etapas_metalurgica add constraint historial_etapas_metalurgica_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.historial_etapas_metalurgica add constraint historial_etapas_metalurgica_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id);

alter table public.historial_etapas_taller_grafico add constraint historial_etapas_taller_grafico_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.historial_etapas_taller_grafico add constraint historial_etapas_taller_grafico_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id);

alter table public.historial_etapas_taller_imprenta add constraint historial_etapas_taller_imprenta_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.historial_etapas_taller_imprenta add constraint historial_etapas_taller_imprenta_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id);

alter table public.historial_movimientos add constraint historial_movimientos_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.historial_movimientos add constraint historial_movimientos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.horarios_empleados add constraint horarios_empleados_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.ia_acciones_confirmadas add constraint ia_acciones_confirmadas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ia_uso add constraint ia_uso_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.impresora_historial_estado add constraint impresora_historial_estado_id_impresora_fkey FOREIGN KEY (id_impresora) REFERENCES impresoras(id) ON DELETE CASCADE;

alter table public.impresora_uso add constraint impresora_uso_id_impresora_fkey FOREIGN KEY (id_impresora) REFERENCES impresoras(id) ON DELETE CASCADE;

alter table public.impresora_uso add constraint impresora_uso_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.legajos_empleados add constraint legajos_empleados_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.legajos_empleados add constraint legajos_empleados_id_puesto_fkey FOREIGN KEY (id_puesto) REFERENCES rrhh_puestos(id) ON DELETE SET NULL;

alter table public.legajos_empleados add constraint legajos_empleados_id_jefe_fkey FOREIGN KEY (id_jefe) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.libro_actas_sectores add constraint libro_actas_sectores_id_sector_fkey FOREIGN KEY (id_sector) REFERENCES sectores(id) ON DELETE CASCADE;

alter table public.libro_actas_sectores add constraint libro_actas_sectores_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.mensajes_pedidos_clientes add constraint mensajes_pedidos_clientes_id_pedido_cliente_fkey FOREIGN KEY (id_pedido_cliente) REFERENCES pedidos_clientes(id) ON DELETE CASCADE;

alter table public.mensajes_pedidos_clientes add constraint mensajes_pedidos_clientes_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.mensajes_pedidos_clientes add constraint mensajes_pedidos_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_id_menu_fkey FOREIGN KEY (id_menu) REFERENCES menus_diarios(id) ON DELETE CASCADE;

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_id_seleccion_fkey FOREIGN KEY (id_seleccion) REFERENCES menu_selecciones(id) ON DELETE SET NULL;

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_id_novedad_fkey FOREIGN KEY (id_novedad) REFERENCES rrhh_novedades(id) ON DELETE SET NULL;

alter table public.menu_intercambios_turno add constraint menu_intercambios_turno_id_menu_fkey FOREIGN KEY (id_menu) REFERENCES menus_diarios(id) ON DELETE CASCADE;

alter table public.menu_intercambios_turno add constraint menu_intercambios_turno_id_solicita_fkey FOREIGN KEY (id_solicita) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.menu_intercambios_turno add constraint menu_intercambios_turno_id_destino_fkey FOREIGN KEY (id_destino) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.menu_platos add constraint menu_platos_id_menu_fkey FOREIGN KEY (id_menu) REFERENCES menus_diarios(id) ON DELETE CASCADE;

alter table public.menu_selecciones add constraint menu_selecciones_id_menu_fkey FOREIGN KEY (id_menu) REFERENCES menus_diarios(id) ON DELETE CASCADE;

alter table public.menu_selecciones add constraint menu_selecciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.menu_selecciones add constraint menu_selecciones_id_plato_fkey FOREIGN KEY (id_plato) REFERENCES menu_platos(id) ON DELETE CASCADE;

alter table public.menus_diarios add constraint menus_diarios_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES usuarios(id);

alter table public.metalurgica_inventario_movimientos add constraint metalurgica_inventario_movimientos_herramienta_id_fkey FOREIGN KEY (herramienta_id) REFERENCES metalurgica_inventario_herramientas(id) ON DELETE SET NULL;

alter table public.movimientos_bancarios add constraint movimientos_bancarios_id_pago_asociado_fkey FOREIGN KEY (id_pago_asociado) REFERENCES pagos(id) ON DELETE SET NULL;

alter table public.movimientos_bancarios add constraint movimientos_bancarios_id_usuario_conciliacion_fkey FOREIGN KEY (id_usuario_conciliacion) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.movimientos_proveedores add constraint movimientos_proveedores_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.notificaciones add constraint notificaciones_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.notificaciones_clientes add constraint notificaciones_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.notificaciones_clientes add constraint notificaciones_clientes_id_pedido_fkey FOREIGN KEY (id_pedido) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.notificaciones_clientes add constraint notificaciones_clientes_id_reclamo_fkey FOREIGN KEY (id_reclamo) REFERENCES atencion_reclamos(id) ON DELETE SET NULL;

alter table public.notificaciones_vistas add constraint notificaciones_vistas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.online_users add constraint online_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.oportunidades_venta add constraint oportunidades_venta_id_vendedor_fkey FOREIGN KEY (id_vendedor) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.oportunidades_venta add constraint oportunidades_venta_id_op_fkey FOREIGN KEY (id_op) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.orden_lineas_m2 add constraint orden_lineas_m2_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.orden_materiales add constraint orden_materiales_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.orden_materiales add constraint orden_materiales_id_material_fkey FOREIGN KEY (id_material) REFERENCES materiales(id) ON DELETE CASCADE;

alter table public.orden_relevamiento add constraint orden_relevamiento_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.orden_sectores add constraint orden_sectores_id_sector_fkey FOREIGN KEY (id_sector) REFERENCES sectores(id) ON DELETE CASCADE;

alter table public.orden_sectores add constraint orden_sectores_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.ordenes_trabajo add constraint ordenes_trabajo_id_usuario_creador_fkey FOREIGN KEY (id_usuario_creador) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ordenes_trabajo add constraint ordenes_trabajo_id_orden_original_fkey FOREIGN KEY (id_orden_original) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.ordenes_trabajo add constraint ordenes_trabajo_id_pedido_cliente_fkey FOREIGN KEY (id_pedido_cliente) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.pagos add constraint pagos_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE SET NULL;

alter table public.pagos add constraint pagos_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.pagos add constraint pagos_id_usuario_registro_fkey FOREIGN KEY (id_usuario_registro) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pagos add constraint pagos_id_usuario_conciliacion_fkey FOREIGN KEY (id_usuario_conciliacion) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pagos_cobros add constraint pagos_cobros_id_cuenta_por_cobrar_fkey FOREIGN KEY (id_cuenta_por_cobrar) REFERENCES cuentas_por_cobrar(id) ON DELETE SET NULL;

alter table public.pagos_cobros add constraint pagos_cobros_id_cuenta_por_pagar_fkey FOREIGN KEY (id_cuenta_por_pagar) REFERENCES cuentas_por_pagar(id) ON DELETE SET NULL;

alter table public.pagos_cobros add constraint pagos_cobros_id_asiento_contable_fkey FOREIGN KEY (id_asiento_contable) REFERENCES asientos_contables(id) ON DELETE SET NULL;

alter table public.pagos_cobros add constraint pagos_cobros_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pagos_cobros add constraint pagos_cobros_id_cuenta_bancaria_fkey FOREIGN KEY (id_cuenta_bancaria) REFERENCES cuentas_bancarias(id) ON DELETE SET NULL;

alter table public.pagos_proveedores add constraint pagos_proveedores_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE SET NULL;

alter table public.pagos_proveedores add constraint pagos_proveedores_id_pago_cobro_fkey FOREIGN KEY (id_pago_cobro) REFERENCES pagos_cobros(id) ON DELETE SET NULL;

alter table public.pedidos_clientes add constraint pedidos_clientes_id_op_asociada_fkey FOREIGN KEY (id_op_asociada) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.pedidos_clientes add constraint pedidos_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON UPDATE CASCADE ON DELETE RESTRICT;

alter table public.pedidos_clientes add constraint pedidos_clientes_id_venta_asociada_fkey FOREIGN KEY (id_venta_asociada) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.pedidos_clientes_archivos add constraint pedidos_clientes_archivos_id_pedido_fkey FOREIGN KEY (id_pedido) REFERENCES pedidos_clientes(id) ON DELETE CASCADE;

alter table public.pedidos_clientes_archivos add constraint pedidos_clientes_archivos_id_item_fkey FOREIGN KEY (id_item) REFERENCES pedidos_clientes_items(id) ON DELETE CASCADE;

alter table public.pedidos_clientes_items add constraint pedidos_clientes_items_id_pedido_fkey FOREIGN KEY (id_pedido) REFERENCES pedidos_clientes(id) ON DELETE CASCADE;

alter table public.pedidos_clientes_items add constraint pedidos_clientes_items_id_articulo_fkey FOREIGN KEY (id_articulo) REFERENCES articulos_empresa(id) ON DELETE RESTRICT;

alter table public.pedidos_compras add constraint pedidos_compras_id_solicitante_fkey FOREIGN KEY (id_solicitante) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.pedidos_compras add constraint pedidos_compras_id_aprobador_fkey FOREIGN KEY (id_aprobador) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pedidos_compras add constraint pedidos_compras_visto_por_compras_id_usuario_fkey FOREIGN KEY (visto_por_compras_id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pedidos_compras_comentarios add constraint pedidos_compras_comentarios_id_pedido_fkey FOREIGN KEY (id_pedido) REFERENCES pedidos_compras(id) ON DELETE CASCADE;

alter table public.pedidos_compras_comentarios add constraint pedidos_compras_comentarios_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.pedidos_compras_items add constraint pedidos_compras_items_id_pedido_fkey FOREIGN KEY (id_pedido) REFERENCES pedidos_compras(id) ON DELETE CASCADE;

alter table public.plan_cuentas add constraint plan_cuentas_cuenta_padre_id_fkey FOREIGN KEY (cuenta_padre_id) REFERENCES plan_cuentas(id) ON DELETE SET NULL;

alter table public.platform_page_views add constraint platform_page_views_session_id_fkey FOREIGN KEY (session_id) REFERENCES platform_sessions(id) ON DELETE CASCADE;

alter table public.platform_page_views add constraint platform_page_views_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.platform_sessions add constraint platform_sessions_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.precios_historial add constraint precios_historial_id_proveedor_producto_fkey FOREIGN KEY (id_proveedor_producto) REFERENCES proveedores_productos(id) ON DELETE CASCADE;

alter table public.precios_historial add constraint precios_historial_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE CASCADE;

alter table public.precios_historial add constraint precios_historial_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.prediction_metrics add constraint prediction_metrics_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.presupuestos add constraint presupuestos_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE SET NULL;

alter table public.presupuestos add constraint presupuestos_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE CASCADE;

alter table public.presupuestos add constraint presupuestos_id_usuario_solicitante_fkey FOREIGN KEY (id_usuario_solicitante) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.presupuestos_clientes add constraint presupuestos_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE CASCADE;

alter table public.presupuestos_clientes add constraint presupuestos_clientes_id_pedido_asociado_fkey FOREIGN KEY (id_pedido_asociado) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.presupuestos_clientes add constraint presupuestos_clientes_id_op_asociada_fkey FOREIGN KEY (id_op_asociada) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.presupuestos_clientes_items add constraint presupuestos_clientes_items_id_presupuesto_fkey FOREIGN KEY (id_presupuesto) REFERENCES presupuestos_clientes(id) ON DELETE CASCADE;

alter table public.presupuestos_clientes_items add constraint presupuestos_clientes_items_id_articulo_fkey FOREIGN KEY (id_articulo) REFERENCES articulos_empresa(id) ON DELETE RESTRICT;

alter table public.presupuestos_items add constraint presupuestos_items_id_presupuesto_fkey FOREIGN KEY (id_presupuesto) REFERENCES presupuestos(id) ON DELETE CASCADE;

alter table public.presupuestos_items add constraint presupuestos_items_id_item_pedido_fkey FOREIGN KEY (id_item_pedido) REFERENCES pedidos_compras_items(id) ON DELETE SET NULL;

alter table public.presupuestos_ventas add constraint presupuestos_ventas_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.presupuestos_ventas add constraint presupuestos_ventas_id_op_asociada_fkey FOREIGN KEY (id_op_asociada) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.presupuestos_ventas add constraint presupuestos_ventas_id_venta_asociada_fkey FOREIGN KEY (id_venta_asociada) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.presupuestos_ventas add constraint presupuestos_ventas_id_vendedor_fkey FOREIGN KEY (id_vendedor) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.presupuestos_ventas_auditoria add constraint presupuestos_ventas_auditoria_id_presupuesto_fkey FOREIGN KEY (id_presupuesto) REFERENCES presupuestos_ventas(id) ON DELETE CASCADE;

alter table public.presupuestos_ventas_items add constraint presupuestos_ventas_items_id_presupuesto_fkey FOREIGN KEY (id_presupuesto) REFERENCES presupuestos_ventas(id) ON DELETE CASCADE;

alter table public.protocolos_bases add constraint protocolos_bases_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.proveedores_productos add constraint proveedores_productos_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES proveedores(id) ON DELETE CASCADE;

alter table public.pruebas_asignaciones add constraint pruebas_asignaciones_id_prueba_fkey FOREIGN KEY (id_prueba) REFERENCES pruebas_conocimiento(id) ON DELETE CASCADE;

alter table public.pruebas_asignaciones add constraint pruebas_asignaciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.pruebas_conocimiento add constraint pruebas_conocimiento_id_creador_fkey FOREIGN KEY (id_creador) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.pruebas_preguntas add constraint pruebas_preguntas_id_prueba_fkey FOREIGN KEY (id_prueba) REFERENCES pruebas_conocimiento(id) ON DELETE CASCADE;

alter table public.pruebas_respuestas add constraint pruebas_respuestas_id_asignacion_fkey FOREIGN KEY (id_asignacion) REFERENCES pruebas_asignaciones(id) ON DELETE CASCADE;

alter table public.pruebas_respuestas add constraint pruebas_respuestas_id_pregunta_fkey FOREIGN KEY (id_pregunta) REFERENCES pruebas_preguntas(id) ON DELETE CASCADE;

alter table public.registros_salidas_vehiculos add constraint registros_salidas_vehiculos_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES vehiculos(id) ON DELETE CASCADE;

alter table public.registros_salidas_vehiculos add constraint registros_salidas_vehiculos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.registros_salidas_vehiculos add constraint registros_salidas_vehiculos_id_usuario_caja_entrego_llave_fkey FOREIGN KEY (id_usuario_caja_entrego_llave) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.relevamiento_subitems add constraint relevamiento_subitems_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.remitos add constraint remitos_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.remitos add constraint remitos_id_op_fkey FOREIGN KEY (id_op) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.remitos_items add constraint remitos_items_id_remito_fkey FOREIGN KEY (id_remito) REFERENCES remitos(id) ON DELETE CASCADE;

alter table public.remitos_items add constraint remitos_items_id_venta_item_fkey FOREIGN KEY (id_venta_item) REFERENCES ventas_items(id) ON DELETE SET NULL;

alter table public.remitos_items add constraint remitos_items_id_op_linea_fkey FOREIGN KEY (id_op_linea) REFERENCES orden_lineas_m2(id) ON DELETE SET NULL;

alter table public.reservas_vehiculos_flota add constraint reservas_vehiculos_flota_id_usuario_reviso_fkey FOREIGN KEY (id_usuario_reviso) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.reservas_vehiculos_flota add constraint reservas_vehiculos_flota_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES vehiculos(id) ON DELETE CASCADE;

alter table public.reservas_vehiculos_flota add constraint reservas_vehiculos_flota_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.revisiones_orden add constraint revisiones_orden_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.revisiones_orden add constraint revisiones_orden_usuario_revisor_id_fkey FOREIGN KEY (usuario_revisor_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_clima_encuestas add constraint rrhh_clima_encuestas_created_by_fkey FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_clima_preguntas add constraint rrhh_clima_preguntas_id_encuesta_fkey FOREIGN KEY (id_encuesta) REFERENCES rrhh_clima_encuestas(id) ON DELETE CASCADE;

alter table public.rrhh_clima_respuestas add constraint rrhh_clima_respuestas_id_encuesta_fkey FOREIGN KEY (id_encuesta) REFERENCES rrhh_clima_encuestas(id) ON DELETE CASCADE;

alter table public.rrhh_clima_respuestas add constraint rrhh_clima_respuestas_id_pregunta_fkey FOREIGN KEY (id_pregunta) REFERENCES rrhh_clima_preguntas(id) ON DELETE CASCADE;

alter table public.rrhh_doc_items add constraint rrhh_doc_items_id_lote_fkey FOREIGN KEY (id_lote) REFERENCES rrhh_doc_lotes(id) ON DELETE CASCADE;

alter table public.rrhh_doc_items add constraint rrhh_doc_items_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_doc_lotes add constraint rrhh_doc_lotes_created_by_fkey FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_eventos_laborales add constraint rrhh_eventos_laborales_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_eventos_laborales add constraint rrhh_eventos_laborales_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id);

alter table public.rrhh_facial_descriptores add constraint rrhh_facial_descriptores_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_facial_fotos_extra add constraint rrhh_facial_fotos_extra_created_by_fkey FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_facial_fotos_extra add constraint rrhh_facial_fotos_extra_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_facial_indice_meta add constraint rrhh_facial_indice_meta_built_by_fkey FOREIGN KEY (built_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_id_lote_recibos_fkey FOREIGN KEY (id_lote_recibos) REFERENCES rrhh_doc_lotes(id) ON DELETE SET NULL;

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_created_by_fkey FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_libro_sueldos_items add constraint rrhh_libro_sueldos_items_id_libro_fkey FOREIGN KEY (id_libro) REFERENCES rrhh_libro_sueldos(id) ON DELETE CASCADE;

alter table public.rrhh_libro_sueldos_items add constraint rrhh_libro_sueldos_items_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_id_periodo_origen_fkey FOREIGN KEY (id_periodo_origen) REFERENCES rrhh_liquidacion_periodos(id) ON DELETE SET NULL;

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_liquidacion_lineas add constraint rrhh_liquidacion_lineas_id_periodo_fkey FOREIGN KEY (id_periodo) REFERENCES rrhh_liquidacion_periodos(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_lineas add constraint rrhh_liquidacion_lineas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_pagos add constraint rrhh_liquidacion_pagos_id_periodo_fkey FOREIGN KEY (id_periodo) REFERENCES rrhh_liquidacion_periodos(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_pagos add constraint rrhh_liquidacion_pagos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_liquidacion_pagos add constraint rrhh_liquidacion_pagos_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_liquidacion_periodos add constraint rrhh_liquidacion_periodos_cerrado_por_fkey FOREIGN KEY (cerrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_medicina_registros add constraint rrhh_medicina_registros_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_medicina_registros add constraint rrhh_medicina_registros_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_novedades add constraint rrhh_novedades_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_novedades add constraint rrhh_novedades_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_novedades add constraint rrhh_novedades_id_solicitud_permiso_fkey FOREIGN KEY (id_solicitud_permiso) REFERENCES solicitudes_permisos(id) ON DELETE SET NULL;

alter table public.rrhh_onboarding_instancias add constraint rrhh_onboarding_instancias_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_onboarding_instancias add constraint rrhh_onboarding_instancias_id_plantilla_fkey FOREIGN KEY (id_plantilla) REFERENCES rrhh_onboarding_plantillas(id) ON DELETE RESTRICT;

alter table public.rrhh_onboarding_items add constraint rrhh_onboarding_items_id_plantilla_fkey FOREIGN KEY (id_plantilla) REFERENCES rrhh_onboarding_plantillas(id) ON DELETE CASCADE;

alter table public.rrhh_onboarding_progreso add constraint rrhh_onboarding_progreso_id_item_fkey FOREIGN KEY (id_item) REFERENCES rrhh_onboarding_items(id) ON DELETE CASCADE;

alter table public.rrhh_onboarding_progreso add constraint rrhh_onboarding_progreso_hecho_por_fkey FOREIGN KEY (hecho_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_onboarding_progreso add constraint rrhh_onboarding_progreso_id_instancia_fkey FOREIGN KEY (id_instancia) REFERENCES rrhh_onboarding_instancias(id) ON DELETE CASCADE;

alter table public.rrhh_postulaciones add constraint rrhh_postulaciones_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_postulaciones add constraint rrhh_postulaciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_puestos add constraint rrhh_puestos_id_puesto_padre_fkey FOREIGN KEY (id_puesto_padre) REFERENCES rrhh_puestos(id) ON DELETE SET NULL;

alter table public.rrhh_reloj_reportes_semanales add constraint rrhh_reloj_reportes_semanales_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.rrhh_reloj_tablet_marcaciones add constraint rrhh_reloj_tablet_marcaciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_sabado_medio add constraint rrhh_sabado_medio_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_sabado_medio add constraint rrhh_sabado_medio_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES usuarios(id);

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES usuarios(id);

alter table public.rrhh_sueldo_fichas add constraint rrhh_sueldo_fichas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_turnos_rotacion_asignados add constraint rrhh_turnos_rotacion_asignados_id_rotacion_fkey FOREIGN KEY (id_rotacion) REFERENCES rrhh_turnos_rotacion(id) ON DELETE CASCADE;

alter table public.rrhh_turnos_rotacion_asignados add constraint rrhh_turnos_rotacion_asignados_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_turnos_rotacion_slots add constraint rrhh_turnos_rotacion_slots_id_rotacion_fkey FOREIGN KEY (id_rotacion) REFERENCES rrhh_turnos_rotacion(id) ON DELETE CASCADE;

alter table public.rrhh_vacaciones_ajustes add constraint rrhh_vacaciones_ajustes_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.rrhh_vacaciones_ajustes add constraint rrhh_vacaciones_ajustes_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_id_nota_credito_fkey FOREIGN KEY (id_nota_credito) REFERENCES facturas_venta(id);

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_id_factura_origen_fkey FOREIGN KEY (id_factura_origen) REFERENCES facturas_venta(id);

alter table public.saldos_favor_movimientos add constraint saldos_favor_movimientos_id_saldo_fkey FOREIGN KEY (id_saldo) REFERENCES saldos_favor_clientes(id) ON DELETE CASCADE;

alter table public.saldos_favor_movimientos add constraint saldos_favor_movimientos_id_cuenta_por_cobrar_fkey FOREIGN KEY (id_cuenta_por_cobrar) REFERENCES cuentas_por_cobrar(id);

alter table public.seguimientos_venta add constraint seguimientos_venta_id_oportunidad_fkey FOREIGN KEY (id_oportunidad) REFERENCES oportunidades_venta(id) ON DELETE CASCADE;

alter table public.seguimientos_venta add constraint seguimientos_venta_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.solicitudes_alta_cliente add constraint solicitudes_alta_cliente_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.solicitudes_alta_cliente add constraint solicitudes_alta_cliente_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.solicitudes_atencion_chat add constraint solicitudes_atencion_chat_atencion_conversacion_id_fkey FOREIGN KEY (atencion_conversacion_id) REFERENCES atencion_conversaciones(id);

alter table public.solicitudes_permisos add constraint solicitudes_permisos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.solicitudes_permisos add constraint solicitudes_permisos_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES usuarios(id);

alter table public.stock_movimientos add constraint stock_movimientos_id_orden_trabajo_fkey FOREIGN KEY (id_orden_trabajo) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.stock_movimientos add constraint stock_movimientos_id_pedido_compra_fkey FOREIGN KEY (id_pedido_compra) REFERENCES pedidos_compras(id) ON DELETE SET NULL;

alter table public.stock_movimientos add constraint stock_movimientos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.stock_movimientos add constraint stock_movimientos_id_deposito_origen_fkey FOREIGN KEY (id_deposito_origen) REFERENCES stock_depositos(id) ON DELETE SET NULL;

alter table public.stock_movimientos add constraint stock_movimientos_id_deposito_destino_fkey FOREIGN KEY (id_deposito_destino) REFERENCES stock_depositos(id) ON DELETE SET NULL;

alter table public.stock_movimientos add constraint stock_movimientos_id_pedido_cliente_fkey FOREIGN KEY (id_pedido_cliente) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.stock_saldo_deposito add constraint stock_saldo_deposito_id_deposito_fkey FOREIGN KEY (id_deposito) REFERENCES stock_depositos(id) ON DELETE RESTRICT;

alter table public.tarea_subitems add constraint tarea_subitems_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.tareas add constraint tareas_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.tiempo_trabajo add constraint tiempo_trabajo_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.tiempo_trabajo add constraint tiempo_trabajo_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.totem_impresion_checkouts add constraint totem_impresion_checkouts_solicitud_id_fkey FOREIGN KEY (solicitud_id) REFERENCES totem_impresion_solicitudes(id) ON DELETE SET NULL;

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE SET NULL;

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_impreso_por_usuario_id_fkey FOREIGN KEY (impreso_por_usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.turnos add constraint turnos_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.user_notifications add constraint user_notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.user_notifications add constraint user_notifications_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.user_notifications add constraint user_notifications_reclamo_id_fkey FOREIGN KEY (reclamo_id) REFERENCES atencion_reclamos(id) ON DELETE SET NULL;

alter table public.user_notifications add constraint user_notifications_brief_id_fkey FOREIGN KEY (brief_id) REFERENCES briefs_publicos(id) ON DELETE SET NULL;

alter table public.user_notifications add constraint user_notifications_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES pedidos_compras(id) ON DELETE CASCADE;

alter table public.user_notifications add constraint user_notifications_capacitacion_id_fkey FOREIGN KEY (capacitacion_id) REFERENCES capacitaciones(id) ON DELETE CASCADE;

alter table public.user_notifications add constraint user_notifications_solicitud_id_fkey FOREIGN KEY (solicitud_id) REFERENCES solicitudes_permisos(id) ON DELETE CASCADE;

alter table public.usuario_sectores add constraint usuario_sectores_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.usuario_sectores add constraint usuario_sectores_sector_id_fkey FOREIGN KEY (sector_id) REFERENCES sectores(id) ON DELETE CASCADE;

alter table public.usuarios_bajas_log add constraint usuarios_bajas_log_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id);

alter table public.venta_cobros add constraint venta_cobros_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE CASCADE;

alter table public.ventas add constraint ventas_id_oportunidad_fkey FOREIGN KEY (id_oportunidad) REFERENCES oportunidades_venta(id) ON DELETE SET NULL;

alter table public.ventas add constraint ventas_id_op_fkey FOREIGN KEY (id_op) REFERENCES ordenes_trabajo(id) ON DELETE CASCADE;

alter table public.ventas add constraint ventas_id_vendedor_fkey FOREIGN KEY (id_vendedor) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.ventas add constraint ventas_id_pedido_cliente_fkey FOREIGN KEY (id_pedido_cliente) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.ventas add constraint ventas_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES clientes(id) ON DELETE SET NULL;

alter table public.ventas add constraint ventas_caja_slug_cobro_fkey FOREIGN KEY (caja_slug_cobro) REFERENCES control_caja_cajas(slug);

alter table public.ventas_actividades add constraint ventas_actividades_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ventas_auditoria add constraint ventas_auditoria_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE CASCADE;

alter table public.ventas_campana_destinatarios add constraint ventas_campana_destinatarios_id_campana_fkey FOREIGN KEY (id_campana) REFERENCES ventas_campanas(id) ON DELETE CASCADE;

alter table public.ventas_campana_destinatarios add constraint ventas_campana_destinatarios_enviado_por_fkey FOREIGN KEY (enviado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ventas_campanas add constraint ventas_campanas_creada_por_fkey FOREIGN KEY (creada_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ventas_items add constraint ventas_items_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES ventas(id) ON DELETE CASCADE;

alter table public.ventas_metas add constraint ventas_metas_id_vendedor_fkey FOREIGN KEY (id_vendedor) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.ventas_metas add constraint ventas_metas_actualizada_por_fkey FOREIGN KEY (actualizada_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ventas_tareas_ia add constraint ventas_tareas_ia_id_vendedor_fkey FOREIGN KEY (id_vendedor) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.ventas_tareas_ia add constraint ventas_tareas_ia_resuelta_por_fkey FOREIGN KEY (resuelta_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_job_events add constraint work_pool_job_events_id_job_fkey FOREIGN KEY (id_job) REFERENCES work_pool_jobs(id) ON DELETE CASCADE;

alter table public.work_pool_job_events add constraint work_pool_job_events_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_jobs add constraint work_pool_jobs_id_orden_fkey FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id) ON DELETE SET NULL;

alter table public.work_pool_jobs add constraint work_pool_jobs_id_usuario_asignado_fkey FOREIGN KEY (id_usuario_asignado) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_jobs add constraint work_pool_jobs_id_usuario_creador_fkey FOREIGN KEY (id_usuario_creador) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_jobs add constraint work_pool_jobs_id_pedido_cliente_fkey FOREIGN KEY (id_pedido_cliente) REFERENCES pedidos_clientes(id) ON DELETE SET NULL;

alter table public.work_pool_ledger add constraint work_pool_ledger_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.work_pool_ledger add constraint work_pool_ledger_id_job_fkey FOREIGN KEY (id_job) REFERENCES work_pool_jobs(id) ON DELETE SET NULL;

alter table public.work_pool_ledger add constraint work_pool_ledger_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_operario_notas add constraint work_pool_operario_notas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.work_pool_operario_notas add constraint work_pool_operario_notas_id_job_fkey FOREIGN KEY (id_job) REFERENCES work_pool_jobs(id) ON DELETE SET NULL;

alter table public.work_pool_profiles add constraint work_pool_profiles_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_id_usuario_creado_fkey FOREIGN KEY (id_usuario_creado) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES usuarios(id) ON DELETE SET NULL;

alter table public.work_pool_valoraciones add constraint work_pool_valoraciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE;

alter table public.work_pool_valoraciones add constraint work_pool_valoraciones_id_job_fkey FOREIGN KEY (id_job) REFERENCES work_pool_jobs(id) ON DELETE SET NULL;

alter table public.work_pool_valoraciones add constraint work_pool_valoraciones_id_usuario_autor_fkey FOREIGN KEY (id_usuario_autor) REFERENCES usuarios(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX idx_cc_mov_venta_unica ON public.cc_cuenta_movimientos USING btree (id_venta) WHERE ((id_venta IS NOT NULL) AND (tipo = 'venta'::text));

CREATE INDEX idx_ausencias_estado ON public.ausencias USING btree (estado);

CREATE INDEX idx_atenciones_usuario ON public.atenciones_mostrador USING btree (usuario_id);

CREATE INDEX idx_pedidos_compras_fecha ON public.pedidos_compras USING btree (fecha_solicitud DESC);

CREATE INDEX idx_pagos_cobros_fecha ON public.pagos_cobros USING btree (fecha_pago);

CREATE INDEX idx_totem_impresion_venta ON public.totem_impresion_solicitudes USING btree (id_venta);

CREATE INDEX idx_totem_qr_upload_expires ON public.totem_qr_upload_sessions USING btree (expires_at);

CREATE INDEX idx_erp_retenciones_impuesto ON public.erp_retenciones USING btree (impuesto, sentido);

CREATE INDEX idx_rrhh_postulaciones_estado_created ON public.rrhh_postulaciones USING btree (estado, created_at DESC);

CREATE INDEX idx_alertas_vencimiento_orden ON public.alertas_vencimiento USING btree (id_orden);

CREATE INDEX idx_rrhh_postulaciones_created ON public.rrhh_postulaciones USING btree (created_at DESC);

CREATE INDEX idx_menu_desc_beneficio_usuario_fecha ON public.menu_descuentos_beneficio_comida USING btree (id_usuario, fecha DESC);

CREATE UNIQUE INDEX uq_rrhh_liq_deudas_arrastre ON public.rrhh_liquidacion_deudas USING btree (id_usuario, periodo_destino) WHERE ((tipo = 'arrastre'::text) AND (activa = true));

CREATE INDEX idx_deudas_proveedores_proveedor ON public.deudas_proveedores USING btree (id_proveedor);

CREATE INDEX idx_turnos_fecha ON public.turnos USING btree (fecha);

CREATE INDEX idx_cxc_vencimiento ON public.cuentas_por_cobrar USING btree (fecha_vencimiento);

CREATE INDEX idx_cc_scoring_hist_cliente ON public.cc_scoring_historial USING btree (id_cliente, created_at DESC);

CREATE INDEX idx_briefs_completado ON public.briefs_publicos USING btree (completado);

CREATE UNIQUE INDEX reservas_vehiculos_flota_vehiculo_fecha_activa ON public.reservas_vehiculos_flota USING btree (id_vehiculo, fecha) WHERE (estado = ANY (ARRAY['pendiente_aprobacion'::text, 'aprobada'::text]));

CREATE INDEX idx_protocolos_bases_created_at ON public.protocolos_bases USING btree (created_at DESC);

CREATE INDEX idx_inscripciones_capacitacion ON public.capacitaciones_inscripciones USING btree (id_capacitacion);

CREATE INDEX idx_control_caja_arqueos_caja ON public.control_caja_arqueos USING btree (caja_slug);

CREATE INDEX idx_items_presupuesto ON public.presupuestos_clientes_items USING btree (id_presupuesto);

CREATE INDEX idx_historial_etapas_metalurgica_etapa ON public.historial_etapas_metalurgica USING btree (etapa_nueva);

CREATE INDEX idx_comparacion_presupuestos_pedido ON public.comparacion_presupuestos USING btree (id_pedido_compra);

CREATE INDEX idx_stock_movimientos_tipo ON public.stock_movimientos USING btree (tipo_movimiento);

CREATE INDEX idx_ordenes_sector_fecha ON public.ordenes_trabajo USING btree (sector, fecha_creacion);

CREATE INDEX idx_work_pool_jobs_pedido ON public.work_pool_jobs USING btree (id_pedido_cliente);

CREATE INDEX idx_presupuestos_ventas_cliente ON public.presupuestos_ventas USING btree (id_cliente);

CREATE INDEX idx_control_caja_mov_fecha ON public.control_caja_movimientos USING btree (fecha DESC);

CREATE INDEX idx_galeria_orden ON public.galeria_trabajos USING btree (id_orden);

CREATE INDEX idx_ventas_origen ON public.ventas USING btree (origen) WHERE (origen IS NOT NULL);

CREATE INDEX idx_rrhh_liquidacion_pagos_usuario ON public.rrhh_liquidacion_pagos USING btree (id_periodo, id_usuario);

CREATE INDEX idx_plotai_memoria_tipo ON public.plotai_memoria USING btree (tipo);

CREATE INDEX idx_briefs_archivos_mockup ON public.briefs_publicos_archivos USING btree (id_brief) WHERE ((tipo = 'mockup_vista_previa'::text) OR (lower(COALESCE(nombre_archivo, ''::text)) ~~ 'mockup-vista-previa%'::text));

CREATE INDEX idx_stock_movimientos_dep_destino ON public.stock_movimientos USING btree (id_deposito_destino);

CREATE UNIQUE INDEX uq_rrhh_novedades_tardanza_usuario_dia ON public.rrhh_novedades USING btree (id_usuario, fecha_desde) WHERE (codigo = 'tardanza'::text);

CREATE INDEX idx_ordenes_cliente ON public.ordenes_trabajo USING btree (cliente);

CREATE INDEX idx_facturas_compra_proveedor ON public.facturas_compra USING btree (id_proveedor);

CREATE INDEX idx_proveedores_productos_activo ON public.proveedores_productos USING btree (activo);

CREATE INDEX idx_menus_diarios_fecha ON public.menus_diarios USING btree (fecha);

CREATE INDEX idx_costos_fecha ON public.costos_op USING btree (fecha_costo);

CREATE INDEX idx_asientos_tipo ON public.asientos_contables USING btree (tipo_asiento);

CREATE INDEX idx_oportunidades_vendedor ON public.oportunidades_venta USING btree (id_vendedor);

CREATE INDEX idx_alerts_tipo ON public.smart_alerts USING btree (tipo_alerta, resuelto);

CREATE INDEX idx_historial_etapas_fecha ON public.historial_etapas_taller_grafico USING btree (fecha_cambio DESC);

CREATE INDEX idx_archivos_orden ON public.archivos_adjuntos USING btree (id_orden);

CREATE INDEX idx_proveedores_productos_codigo ON public.proveedores_productos USING btree (codigo_producto);

CREATE INDEX idx_notificaciones_orden ON public.notificaciones USING btree (id_orden);

CREATE INDEX idx_registros_fecha_salida ON public.registros_salidas_vehiculos USING btree (hora_salida);

CREATE INDEX idx_clientes_es_web ON public.clientes USING btree (es_cliente_web);

CREATE INDEX idx_usuario_sectores_usuario ON public.usuario_sectores USING btree (usuario_id);

CREATE INDEX idx_historial_id_usuario ON public.historial_movimientos USING btree (id_usuario);

CREATE INDEX idx_user_notifications_solicitud_id ON public.user_notifications USING btree (solicitud_id);

CREATE INDEX idx_turnos_usuario_fecha ON public.turnos USING btree (id_usuario, fecha);

CREATE INDEX idx_capacitaciones_fecha_inicio ON public.capacitaciones USING btree (fecha_inicio);

CREATE INDEX idx_ventas_actividades_nombre ON public.ventas_actividades USING btree (lower(cliente_nombre), created_at DESC);

CREATE INDEX idx_evaluaciones_estado ON public.evaluaciones USING btree (estado);

CREATE INDEX idx_presupuestos_op ON public.presupuestos_clientes USING btree (id_op_asociada);

CREATE INDEX presupuestos_ventas_auditoria_idx ON public.presupuestos_ventas_auditoria USING btree (id_presupuesto, created_at DESC);

CREATE INDEX idx_pruebas_preguntas_prueba ON public.pruebas_preguntas USING btree (id_prueba);

CREATE INDEX idx_rrhh_novedades_usuario_fecha ON public.rrhh_novedades USING btree (id_usuario, fecha_desde);

CREATE INDEX idx_cxc_factura ON public.cuentas_por_cobrar USING btree (id_factura);

CREATE INDEX idx_conc_mp_sessions_created ON public.conciliacion_mp_sessions USING btree (created_at DESC);

CREATE INDEX idx_rrhh_puestos_padre ON public.rrhh_puestos USING btree (id_puesto_padre);

CREATE INDEX idx_usuarios_rol ON public.usuarios USING btree (rol);

CREATE INDEX idx_platform_sessions_usuario_started ON public.platform_sessions USING btree (usuario_id, started_at DESC);

CREATE INDEX idx_rrhh_liquidacion_pagos_periodo ON public.rrhh_liquidacion_pagos USING btree (id_periodo);

CREATE INDEX idx_historial_etapas_taller_imprenta_orden ON public.historial_etapas_taller_imprenta USING btree (id_orden);

CREATE INDEX idx_articulos_empresa_imagenes_articulo ON public.articulos_empresa_imagenes USING btree (id_articulo);

CREATE INDEX idx_rrhh_onboarding_items_plantilla ON public.rrhh_onboarding_items USING btree (id_plantilla, orden);

CREATE INDEX idx_user_notifications_pedido_id ON public.user_notifications USING btree (pedido_id);

CREATE INDEX idx_remitos_tipo_pv ON public.remitos USING btree (tipo, punto_venta, numero DESC);

CREATE INDEX idx_plan_cuentas_tipo ON public.plan_cuentas USING btree (tipo);

CREATE INDEX idx_atencion_staff_presence_last_seen ON public.atencion_staff_presence USING btree (last_seen DESC);

CREATE INDEX idx_articulos_codigo ON public.articulos_empresa USING btree (codigo);

CREATE INDEX idx_presupuestos_ventas_numero ON public.presupuestos_ventas USING btree (numero_presupuesto);

CREATE UNIQUE INDEX erp_gastos_id_factura_compra_uidx ON public.erp_gastos USING btree (id_factura_compra) WHERE (id_factura_compra IS NOT NULL);

CREATE INDEX idx_platform_sessions_started ON public.platform_sessions USING btree (started_at DESC);

CREATE INDEX idx_orden_materiales_orden ON public.orden_materiales USING btree (id_orden);

CREATE INDEX idx_remitos_op ON public.remitos USING btree (id_op) WHERE (id_op IS NOT NULL);

CREATE INDEX idx_rrhh_novedades_permiso ON public.rrhh_novedades USING btree (id_solicitud_permiso);

CREATE INDEX idx_proveedores_cuit ON public.proveedores USING btree (cuit);

CREATE INDEX idx_ventas_items_articulo ON public.ventas_items USING btree (id_articulo_stock);

CREATE INDEX idx_platform_page_views_usuario ON public.platform_page_views USING btree (usuario_id, viewed_at DESC);

CREATE INDEX idx_alerts_prioridad ON public.smart_alerts USING btree (prioridad, fecha_creacion);

CREATE INDEX idx_rrhh_medicina_usuario ON public.rrhh_medicina_registros USING btree (id_usuario);

CREATE INDEX idx_briefs_orden ON public.briefs_publicos USING btree (id_orden_asociada) WHERE (id_orden_asociada IS NOT NULL);

CREATE INDEX idx_totem_impresion_pago ON public.totem_impresion_solicitudes USING btree (estado_pago);

CREATE INDEX idx_capacitaciones_estado ON public.capacitaciones USING btree (estado);

CREATE INDEX idx_asistencia_usuario_fecha ON public.asistencia USING btree (id_usuario, fecha);

CREATE INDEX idx_work_pool_jobs_asignado ON public.work_pool_jobs USING btree (id_usuario_asignado);

CREATE INDEX idx_deuda_cc_prov_fecha ON public.deuda_cc_proveedores USING btree (fecha_vencimiento);

CREATE INDEX idx_remitos_venta ON public.remitos USING btree (id_venta) WHERE (id_venta IS NOT NULL);

CREATE UNIQUE INDEX uq_rrhh_reloj_reportes_periodo ON public.rrhh_reloj_reportes_semanales USING btree (periodo_desde, periodo_hasta);

CREATE INDEX idx_pedidos_clientes_venta ON public.pedidos_clientes USING btree (id_venta_asociada) WHERE (id_venta_asociada IS NOT NULL);

CREATE INDEX idx_saldos_favor_mov_cxc ON public.saldos_favor_movimientos USING btree (id_cuenta_por_cobrar);

CREATE INDEX idx_cxc_estado ON public.cuentas_por_cobrar USING btree (estado);

CREATE INDEX idx_conc_plotai_fecha ON public.conciliacion_plotai_reportes USING btree (fecha_desde, fecha_hasta);

CREATE INDEX idx_proveedores_activo ON public.proveedores USING btree (activo);

CREATE INDEX idx_impresora_uso_impresora ON public.impresora_uso USING btree (id_impresora);

CREATE INDEX idx_conciliaciones_fecha ON public.conciliaciones_bancarias USING btree (fecha_conciliacion DESC);

CREATE INDEX idx_comisiones_ventas_vendedor ON public.comisiones_ventas USING btree (id_vendedor, fecha_venta);

CREATE INDEX idx_temp_contact_fields ON public.ordenes_trabajo USING btree (telefono_cliente, direccion_cliente, drive_link) WHERE ((telefono_cliente IS NOT NULL) OR (direccion_cliente IS NOT NULL) OR (drive_link IS NOT NULL));

CREATE INDEX idx_solicitudes_tipo ON public.solicitudes_permisos USING btree (tipo_solicitud);

CREATE INDEX idx_preferencias_vip ON public.preferencias_clientes USING btree (es_vip);

CREATE INDEX idx_facturas_fecha ON public.facturas_venta USING btree (fecha_emision);

CREATE INDEX idx_erp_alertas_cxp_leida ON public.erp_alertas_cxp USING btree (leida);

CREATE INDEX idx_work_pool_solicitudes_rubro ON public.work_pool_solicitudes USING btree (rubro);

CREATE INDEX idx_presupuestos_ventas_venta ON public.presupuestos_ventas USING btree (id_venta_asociada);

CREATE INDEX idx_deudas_proveedores_codigo ON public.deudas_proveedores USING btree (codigo);

CREATE INDEX idx_atencion_conv_updated ON public.atencion_conversaciones USING btree (updated_at DESC);

CREATE INDEX idx_inscripciones_estado ON public.capacitaciones_inscripciones USING btree (estado);

CREATE INDEX idx_pedidos_fecha ON public.pedidos_clientes USING btree (fecha_pedido DESC);

CREATE INDEX idx_pedidos_compras_aprobador ON public.pedidos_compras USING btree (id_aprobador);

CREATE INDEX idx_pagos_cobros_cxp ON public.pagos_cobros USING btree (id_cuenta_por_pagar);

CREATE INDEX idx_impresora_uso_estado ON public.impresora_uso USING btree (estado);

CREATE INDEX idx_ordenes_prioridad_fecha ON public.ordenes_trabajo USING btree (prioridad, fecha_creacion);

CREATE INDEX idx_conciliaciones_banco_cuenta ON public.conciliaciones_bancarias USING btree (banco, cuenta_bancaria);

CREATE INDEX idx_stock_depositos_activo ON public.stock_depositos USING btree (activo);

CREATE INDEX idx_ordenes_trabajo_etapa_instalaciones ON public.ordenes_trabajo USING btree (etapa_instalaciones);

CREATE INDEX idx_facturas_op ON public.facturas_venta USING btree (id_op);

CREATE INDEX idx_rrhh_solicitudes_he_estado ON public.rrhh_solicitudes_he USING btree (estado);

CREATE INDEX erp_gastos_fecha_gasto_idx ON public.erp_gastos USING btree (fecha_gasto DESC);

CREATE INDEX idx_historial_estado_timestamp ON public.historial_movimientos USING btree (estado_nuevo, "timestamp");

CREATE INDEX idx_ordenes_etapa_metalurgica ON public.ordenes_trabajo USING btree (etapa_metalurgica);

CREATE INDEX idx_rrhh_postulaciones_email ON public.rrhh_postulaciones USING btree (lower(email));

CREATE INDEX idx_mp_checkouts_tipo ON public.mp_checkouts USING btree (tipo, created_at DESC);

CREATE INDEX idx_usuario_sectores_sector ON public.usuario_sectores USING btree (sector_id);

CREATE INDEX idx_presupuestos_ventas_estado ON public.presupuestos_ventas USING btree (estado);

CREATE INDEX idx_reservas_flota_estado ON public.reservas_vehiculos_flota USING btree (estado);

CREATE INDEX idx_work_pool_jobs_sector_estado ON public.work_pool_jobs USING btree (sector, estado);

CREATE UNIQUE INDEX idx_rrhh_postulaciones_legacy_id ON public.rrhh_postulaciones USING btree (legacy_id) WHERE (legacy_id IS NOT NULL);

CREATE INDEX idx_firmas_entrega_cliente_numero_op ON public.firmas_entrega_cliente USING btree (numero_op);

CREATE INDEX idx_user_notifications_capacitacion_id ON public.user_notifications USING btree (capacitacion_id);

CREATE INDEX idx_control_caja_arqueos_fecha ON public.control_caja_arqueos USING btree (fecha DESC);

CREATE INDEX idx_ventas_items_venta ON public.ventas_items USING btree (id_venta);

CREATE INDEX idx_ausencias_usuario ON public.ausencias USING btree (id_usuario);

CREATE INDEX idx_work_pool_ledger_job ON public.work_pool_ledger USING btree (id_job);

CREATE INDEX idx_atencion_reclamos_updated ON public.atencion_reclamos USING btree (updated_at DESC);

CREATE UNIQUE INDEX ux_enlaces_adjuntos_orden_url ON public.enlaces_adjuntos USING btree (id_orden, url);

CREATE INDEX idx_oportunidades_op ON public.oportunidades_venta USING btree (id_op);

CREATE INDEX idx_stock_movimientos_dep_origen ON public.stock_movimientos USING btree (id_deposito_origen);

CREATE UNIQUE INDEX ux_ordenes_op_sector ON public.ordenes_trabajo USING btree (numero_op, sector) WHERE ((sector IS NOT NULL) AND (sector <> 'Finalizado en Taller'::text));

CREATE INDEX idx_control_caja_mov_traspaso ON public.control_caja_movimientos USING btree (traspaso_id);

CREATE INDEX idx_atencion_conv_estado ON public.atencion_conversaciones USING btree (estado);

CREATE INDEX idx_clientes_activo ON public.clientes USING btree (activo);

CREATE INDEX idx_erp_clientes_relacionados_principal ON public.erp_clientes_relacionados USING btree (id_cliente_principal);

CREATE INDEX idx_rrhh_liq_deudas_usuario ON public.rrhh_liquidacion_deudas USING btree (id_usuario, activa);

CREATE INDEX idx_usuarios_nombre ON public.usuarios USING btree (nombre);

CREATE INDEX idx_rrhh_reloj_reportes_created ON public.rrhh_reloj_reportes_semanales USING btree (created_at DESC);

CREATE INDEX idx_comisiones_ventas_estado ON public.comisiones_ventas USING btree (estado);

CREATE INDEX idx_rrhh_rotacion_asignados_rotacion ON public.rrhh_turnos_rotacion_asignados USING btree (id_rotacion) WHERE (activo = true);

CREATE INDEX idx_rrhh_facial_descriptores_foto_key ON public.rrhh_facial_descriptores USING btree (foto_key);

CREATE INDEX idx_metal_inv_mov_herr ON public.metalurgica_inventario_movimientos USING btree (herramienta_id);

CREATE INDEX idx_articulos_visible ON public.articulos_empresa USING btree (visible_clientes);

CREATE INDEX idx_erp_cobrador_clientes_cobrador ON public.erp_cobrador_clientes USING btree (id_cobrador);

CREATE INDEX idx_facturas_items_factura ON public.facturas_items USING btree (id_factura);

CREATE INDEX idx_work_pool_job_events_job ON public.work_pool_job_events USING btree (id_job);

CREATE INDEX idx_prediction_fecha ON public.prediction_metrics USING btree (fecha_prediccion);

CREATE INDEX idx_historial_tipo_accion ON public.historial_movimientos USING btree (accion_tipo, "timestamp" DESC);

CREATE INDEX idx_capacitaciones_tipo ON public.capacitaciones USING btree (tipo_capacitacion);

CREATE INDEX idx_ia_uso_usuario_dia ON public.ia_uso USING btree (usuario_id, created_at DESC);

CREATE INDEX ventas_auditoria_venta_idx ON public.ventas_auditoria USING btree (id_venta, created_at DESC);

CREATE INDEX idx_presupuestos_cliente ON public.presupuestos_clientes USING btree (id_cliente);

CREATE INDEX idx_erp_retenciones_fecha ON public.erp_retenciones USING btree (fecha);

CREATE INDEX idx_ordenes_origen_web ON public.ordenes_trabajo USING btree (origen_pedido_web);

CREATE INDEX idx_facturas_tipo_pv_numero ON public.facturas_venta USING btree (tipo_comprobante, punto_venta, numero_comprobante);

CREATE INDEX idx_horarios_dia ON public.horarios_empleados USING btree (dia_semana);

CREATE INDEX idx_oportunidades_activo ON public.oportunidades_venta USING btree (activo);

CREATE INDEX idx_mov_prov_proveedor ON public.movimientos_proveedores USING btree (id_proveedor);

CREATE INDEX idx_facturas_compra_cxp ON public.facturas_compra USING btree (id_cuenta_por_pagar);

CREATE INDEX idx_chat_messages_room ON public.chat_messages USING btree (room_id);

CREATE INDEX idx_atenciones_orden ON public.atenciones_mostrador USING btree (orden_id);

CREATE INDEX idx_ventas_fecha ON public.ventas USING btree (fecha_venta);

CREATE INDEX idx_work_pool_solicitudes_nivel ON public.work_pool_solicitudes USING btree (nivel);

CREATE INDEX idx_horarios_activo ON public.horarios_empleados USING btree (activo);

CREATE INDEX idx_presupuestos_pedido ON public.presupuestos USING btree (id_pedido_compra);

CREATE INDEX idx_facturas_venta ON public.facturas_venta USING btree (id_venta);

CREATE INDEX idx_conc_plotai_banco_cuenta ON public.conciliacion_plotai_reportes USING btree (banco, cuenta_bancaria);

CREATE INDEX idx_ia_uso_created ON public.ia_uso USING btree (created_at DESC);

CREATE INDEX idx_cxc_cliente ON public.cuentas_por_cobrar USING btree (id_cliente);

CREATE INDEX idx_atencion_satisfaccion_created_at ON public.atencion_satisfaccion_encuestas USING btree (created_at DESC);

CREATE INDEX idx_notif_cliente_created ON public.notificaciones_clientes USING btree (created_at DESC);

CREATE INDEX idx_ausencias_fecha ON public.ausencias USING btree (fecha_inicio, fecha_fin);

CREATE INDEX idx_comentarios_usuario ON public.comentarios_orden USING btree (usuario_nombre);

CREATE INDEX idx_plotai_memoria_importancia ON public.plotai_memoria USING btree (importancia DESC);

CREATE INDEX idx_impresora_uso_fecha_inicio ON public.impresora_uso USING btree (fecha_inicio);

CREATE INDEX idx_rrhh_liquidacion_lineas_periodo ON public.rrhh_liquidacion_lineas USING btree (id_periodo);

CREATE INDEX idx_orden_materiales_cantidad ON public.orden_materiales USING btree (cantidad);

CREATE INDEX idx_impresoras_activa ON public.impresoras USING btree (activa);

CREATE INDEX idx_solicitudes_aprobador ON public.solicitudes_permisos USING btree (aprobado_por);

CREATE UNIQUE INDEX uq_facturas_una_por_venta ON public.facturas_venta USING btree (id_venta) WHERE ((id_venta IS NOT NULL) AND ((estado)::text IS DISTINCT FROM 'Anulada'::text) AND ((tipo_comprobante)::text ~~ 'Factura%'::text));

CREATE UNIQUE INDEX idx_ordenes_seguimiento_token ON public.ordenes_trabajo USING btree (seguimiento_token) WHERE (seguimiento_token IS NOT NULL);

CREATE INDEX idx_stock_movimientos_pedido_cliente ON public.stock_movimientos USING btree (id_pedido_cliente) WHERE (id_pedido_cliente IS NOT NULL);

CREATE INDEX idx_seguimientos_usuario ON public.seguimientos_venta USING btree (id_usuario);

CREATE INDEX idx_ordenes_complejidad ON public.ordenes_trabajo USING btree (complejidad);

CREATE INDEX idx_revisiones_usuario ON public.revisiones_orden USING btree (usuario_revisor_id);

CREATE INDEX idx_costos_tipo ON public.costos_op USING btree (tipo_costo);

CREATE INDEX idx_oportunidades_etapa ON public.oportunidades_venta USING btree (etapa);

CREATE INDEX idx_plotai_sprint_snapshots_payload_gin ON public.plotai_sprint_snapshots USING gin (payload);

CREATE INDEX idx_ventas_op ON public.ventas USING btree (id_op);

CREATE INDEX idx_cxp_estado ON public.cuentas_por_pagar USING btree (estado);

CREATE INDEX idx_comentarios_timestamp ON public.comentarios_orden USING btree ("timestamp");

CREATE INDEX idx_articulos_empresa_imagenes_orden ON public.articulos_empresa_imagenes USING btree (id_articulo, orden);

CREATE INDEX idx_ordenes_trabajo_etapa_taller_grafico ON public.ordenes_trabajo USING btree (etapa_taller_grafico);

CREATE INDEX idx_asistencia_fecha ON public.asistencia USING btree (fecha);

CREATE INDEX idx_articulos_empresa_id_stock ON public.articulos_empresa USING btree (id_articulo_stock) WHERE (id_articulo_stock IS NOT NULL);

CREATE INDEX idx_erp_compromisos_venc_compromiso ON public.erp_compromisos_vencimientos USING btree (id_compromiso);

CREATE INDEX idx_prediction_orden ON public.prediction_metrics USING btree (orden_id);

CREATE INDEX idx_presupuestos_items_pedido ON public.presupuestos_items USING btree (id_item_pedido);

CREATE INDEX idx_historial_duracion ON public.historial_movimientos USING btree (duracion_estado_anterior_seg);

CREATE INDEX idx_atenciones_cliente_nombre ON public.atenciones_mostrador USING btree (cliente_nombre);

CREATE INDEX idx_menu_intercambios_solicita ON public.menu_intercambios_turno USING btree (id_solicita);

CREATE INDEX idx_menu_intercambios_estado ON public.menu_intercambios_turno USING btree (estado);

CREATE INDEX idx_facturas_tipo ON public.facturas_venta USING btree (tipo_comprobante);

CREATE INDEX idx_presupuestos_ventas_fecha ON public.presupuestos_ventas USING btree (fecha_creacion DESC);

CREATE INDEX idx_stock_saldo_deposito_articulo ON public.stock_saldo_deposito USING btree (id_articulo_stock);

CREATE INDEX idx_wp_op_notas_job ON public.work_pool_operario_notas USING btree (id_job) WHERE (id_job IS NOT NULL);

CREATE INDEX idx_rrhh_postulaciones_estado ON public.rrhh_postulaciones USING btree (estado);

CREATE INDEX idx_plan_cuentas_padre ON public.plan_cuentas USING btree (cuenta_padre_id);

CREATE INDEX idx_pagos_cobros_cxc ON public.pagos_cobros USING btree (id_cuenta_por_cobrar);

CREATE INDEX idx_totem_checkout_mp_pay ON public.totem_impresion_checkouts USING btree (mp_payment_id);

CREATE INDEX idx_prediction_completado ON public.prediction_metrics USING btree (fecha_completado);

CREATE INDEX idx_clientes_notif_created_at ON public.clientes_notificaciones USING btree (created_at);

CREATE INDEX idx_reservas_flota_fecha ON public.reservas_vehiculos_flota USING btree (fecha);

CREATE INDEX idx_orden_materiales_material ON public.orden_materiales USING btree (id_material);

CREATE INDEX idx_historial_estado_anterior ON public.historial_movimientos USING btree (estado_anterior, "timestamp");

CREATE INDEX idx_cxp_proveedor ON public.cuentas_por_pagar USING btree (id_proveedor);

CREATE INDEX idx_clientes_notif_cliente_leida ON public.clientes_notificaciones USING btree (id_cliente, leida);

CREATE INDEX erp_gastos_fijo_periodo_idx ON public.erp_gastos USING btree (id_gasto_fijo, periodo_fijo) WHERE (id_gasto_fijo IS NOT NULL);

CREATE INDEX idx_protocolos_bases_tipo ON public.protocolos_bases USING btree (tipo);

CREATE INDEX idx_cafes_registros_fecha ON public.cafes_registros USING btree (fecha, id_usuario);

CREATE INDEX idx_rrhh_doc_items_usuario ON public.rrhh_doc_items USING btree (id_usuario);

CREATE INDEX idx_ordenes_fecha_ultimo_movimiento ON public.ordenes_trabajo USING btree (fecha_ultimo_movimiento DESC NULLS LAST);

CREATE INDEX idx_registros_vehiculo ON public.registros_salidas_vehiculos USING btree (id_vehiculo);

CREATE INDEX idx_facturas_compra_items_factura ON public.facturas_compra_items USING btree (id_factura);

CREATE INDEX idx_oportunidades_fecha_cierre ON public.oportunidades_venta USING btree (fecha_cierre_estimada);

CREATE INDEX idx_rrhh_postulaciones_puesto ON public.rrhh_postulaciones USING btree (puesto);

CREATE INDEX idx_totem_impresion_impreso ON public.totem_impresion_solicitudes USING btree (impreso_at);

CREATE INDEX idx_ordenes_fecha_entrega_efectiva ON public.ordenes_trabajo USING btree (fecha_entrega_efectiva);

CREATE INDEX idx_rrhh_reloj_tablet_usuario_fecha ON public.rrhh_reloj_tablet_marcaciones USING btree (id_usuario, marcado_at DESC);

CREATE INDEX idx_stock_movimientos_fecha ON public.stock_movimientos USING btree (created_at DESC);

CREATE INDEX idx_historial_usuario_fecha ON public.historial_movimientos USING btree (id_usuario, "timestamp" DESC);

CREATE INDEX idx_precios_historial_proveedor ON public.precios_historial USING btree (id_proveedor);

CREATE INDEX idx_wp_op_notas_tipo ON public.work_pool_operario_notas USING btree (id_usuario, tipo);

CREATE INDEX idx_menu_selecciones_plato ON public.menu_selecciones USING btree (id_plato);

CREATE INDEX idx_venta_cobros_venta ON public.venta_cobros USING btree (id_venta, fecha_pago, id);

CREATE INDEX idx_inventario_sector_sector ON public.inventario_sector USING btree (sector);

CREATE INDEX idx_ordenes_estado_revision ON public.ordenes_trabajo USING btree (estado_revision) WHERE (estado_revision IS NOT NULL);

CREATE INDEX idx_totem_impresion_created ON public.totem_impresion_solicitudes USING btree (created_at DESC);

CREATE INDEX idx_asientos_fecha ON public.asientos_contables USING btree (fecha);

CREATE INDEX erp_gastos_nro_idx ON public.erp_gastos USING btree (numero_comprobante);

CREATE INDEX idx_mp_checkouts_estado ON public.mp_checkouts USING btree (estado, created_at DESC);

CREATE INDEX idx_articulos_empresa_visible_totem ON public.articulos_empresa USING btree (visible_totem) WHERE (activo = true);

CREATE INDEX idx_presupuestos_estado ON public.presupuestos USING btree (estado);

CREATE INDEX idx_rrhh_liq_deudas_destino ON public.rrhh_liquidacion_deudas USING btree (periodo_destino, id_usuario);

CREATE INDEX idx_notificaciones_timestamp ON public.notificaciones USING btree ("timestamp");

CREATE INDEX idx_plotai_sprint_snapshots_sprint_key ON public.plotai_sprint_snapshots USING btree (sprint_key);

CREATE INDEX idx_pedidos_compras_sector ON public.pedidos_compras USING btree (sector_solicitante);

CREATE INDEX idx_facturas_referencia ON public.facturas_venta USING btree (id_factura_referencia);

CREATE INDEX idx_work_pool_profiles_sector ON public.work_pool_profiles USING btree (sector);

CREATE INDEX idx_control_caja_egreso_fecha ON public.control_caja_egreso_solicitudes USING btree (fecha DESC);

CREATE INDEX idx_ordenes_brief_publico ON public.ordenes_trabajo USING btree (brief_publico) WHERE (brief_publico IS NOT NULL);

CREATE INDEX idx_remitos_items_op_linea ON public.remitos_items USING btree (id_op_linea) WHERE (id_op_linea IS NOT NULL);

CREATE INDEX idx_mensajes_pedido ON public.mensajes_pedidos_clientes USING btree (id_pedido_cliente);

CREATE INDEX idx_presupuestos_ventas_vendedor ON public.presupuestos_ventas USING btree (id_vendedor);

CREATE INDEX idx_turnos_usuario ON public.turnos USING btree (id_usuario);

CREATE INDEX idx_orden_lineas_m2_orden ON public.orden_lineas_m2 USING btree (id_orden);

CREATE INDEX idx_control_caja_egreso_estado ON public.control_caja_egreso_solicitudes USING btree (estado);

CREATE UNIQUE INDEX uq_menu_intercambio_pendiente_par ON public.menu_intercambios_turno USING btree (id_menu, id_solicita, id_destino) WHERE (estado = 'pendiente'::text);

CREATE INDEX idx_rrhh_novedades_rango ON public.rrhh_novedades USING btree (fecha_desde, fecha_hasta);

CREATE INDEX idx_clientes_usuario ON public.clientes USING btree (usuario);

CREATE INDEX idx_historial_etapas_taller_imprenta_etapa ON public.historial_etapas_taller_imprenta USING btree (etapa_nueva);

CREATE INDEX idx_tareas_orden ON public.tareas USING btree (id_orden);

CREATE INDEX idx_user_notifications_is_read ON public.user_notifications USING btree (is_read);

CREATE INDEX idx_evaluaciones_tipo ON public.evaluaciones USING btree (tipo_evaluacion);

CREATE INDEX idx_control_caja_mov_usuario ON public.control_caja_movimientos USING btree (usuario_nombre);

CREATE INDEX idx_stock_mov_venta ON public.stock_movimientos USING btree (id_venta);

CREATE INDEX idx_pedidos_compras_no_visto ON public.pedidos_compras USING btree (fecha_solicitud DESC) WHERE (visto_por_compras_at IS NULL);

CREATE INDEX idx_user_notifications_brief_id ON public.user_notifications USING btree (brief_id);

CREATE INDEX idx_plotai_sprint_snapshots_created_at ON public.plotai_sprint_snapshots USING btree (created_at DESC);

CREATE INDEX idx_revisiones_estado ON public.revisiones_orden USING btree (estado_revision);

CREATE INDEX idx_ventas_actividades_cliente ON public.ventas_actividades USING btree (id_cliente, created_at DESC);

CREATE INDEX idx_rrhh_solicitudes_he_fecha ON public.rrhh_solicitudes_he USING btree (fecha);

CREATE INDEX idx_articulos_empresa_composicion_articulo ON public.articulos_empresa_composicion USING btree (id_articulo);

CREATE INDEX idx_control_caja_mov_cierre ON public.control_caja_movimientos USING btree (cierre_id);

CREATE INDEX idx_pedidos_compras_items_pedido ON public.pedidos_compras_items USING btree (id_pedido);

CREATE INDEX idx_libro_actas_sector_nombre ON public.libro_actas_sectores USING btree (sector_nombre);

CREATE INDEX idx_rrhh_vacaciones_ajustes_usuario_anio ON public.rrhh_vacaciones_ajustes USING btree (id_usuario, anio);

CREATE INDEX idx_galeria_categoria ON public.galeria_trabajos USING btree (categoria);

CREATE INDEX erp_gastos_movimientos_gasto_idx ON public.erp_gastos_movimientos USING btree (id_gasto, created_at DESC);

CREATE INDEX idx_precios_historial_producto ON public.precios_historial USING btree (id_proveedor_producto);

CREATE INDEX idx_pedidos_numero ON public.pedidos_clientes USING btree (numero_pedido);

CREATE INDEX idx_pedidos_compras_solicitante ON public.pedidos_compras USING btree (id_solicitante);

CREATE INDEX idx_items_articulo_presupuesto ON public.presupuestos_clientes_items USING btree (id_articulo);

CREATE INDEX idx_briefs_archivos_brief ON public.briefs_publicos_archivos USING btree (id_brief);

CREATE UNIQUE INDEX uq_rrhh_facial_descriptores_usuario_foto ON public.rrhh_facial_descriptores USING btree (id_usuario, foto_key);

CREATE INDEX idx_usuarios_bajas_log_created ON public.usuarios_bajas_log USING btree (created_at DESC);

CREATE INDEX idx_movimientos_fecha ON public.movimientos_bancarios USING btree (fecha_movimiento DESC);

CREATE INDEX idx_pedidos_compras_estado ON public.pedidos_compras USING btree (estado);

CREATE INDEX idx_etiquetas_disponibles_ultima_uso ON public.etiquetas_disponibles USING btree (ultima_uso DESC);

CREATE INDEX idx_alertas_vencimiento_fecha ON public.alertas_vencimiento USING btree (fecha_alerta);

CREATE INDEX idx_rrhh_facial_fotos_extra_usuario ON public.rrhh_facial_fotos_extra USING btree (id_usuario);

CREATE UNIQUE INDEX uq_facturas_numero_autorizado ON public.facturas_venta USING btree (tipo_comprobante, punto_venta, numero_comprobante) WHERE (((estado_afip)::text = 'Autorizada'::text) AND (numero_comprobante > 0));

CREATE INDEX idx_ventas_vendedor ON public.ventas USING btree (id_vendedor);

CREATE INDEX idx_enlaces_relevamiento ON public.enlaces_adjuntos USING btree (id_orden) WHERE (origen_relevamiento = true);

CREATE INDEX idx_tiempo_orden ON public.tiempo_trabajo USING btree (id_orden);

CREATE INDEX idx_etiquetas_disponibles_veces_usada ON public.etiquetas_disponibles USING btree (veces_usada DESC);

CREATE INDEX idx_archivos_pedido ON public.pedidos_clientes_archivos USING btree (id_pedido);

CREATE INDEX idx_pedidos_estado ON public.pedidos_clientes USING btree (estado);

CREATE INDEX idx_pedidos_compras_estado_entrega ON public.pedidos_compras USING btree (estado_entrega);

CREATE INDEX idx_citas_fecha ON public.citas_asesor_tecnico USING btree (fecha_cita);

CREATE UNIQUE INDEX plan_cuentas_clave_sistema_uidx ON public.plan_cuentas USING btree (clave_sistema) WHERE (clave_sistema IS NOT NULL);

CREATE INDEX idx_rrhh_clima_preguntas_encuesta ON public.rrhh_clima_preguntas USING btree (id_encuesta, orden);

CREATE INDEX idx_archivos_item ON public.pedidos_clientes_archivos USING btree (id_item);

CREATE INDEX idx_pedidos_cliente ON public.pedidos_clientes USING btree (id_cliente);

CREATE INDEX idx_facturas_numero ON public.facturas_venta USING btree (numero_factura);

CREATE INDEX idx_cc_mov_cliente_fecha ON public.cc_cuenta_movimientos USING btree (id_cliente, fecha DESC, id DESC);

CREATE INDEX idx_asistencia_usuario ON public.asistencia USING btree (id_usuario);

CREATE INDEX idx_historial_etapas_instalaciones_orden ON public.historial_etapas_instalaciones USING btree (id_orden);

CREATE INDEX idx_tiempo_usuario ON public.tiempo_trabajo USING btree (usuario_id);

CREATE INDEX idx_galeria_destacado ON public.galeria_trabajos USING btree (destacado) WHERE (destacado = true);

CREATE INDEX idx_work_pool_solicitudes_tipo ON public.work_pool_solicitudes USING btree (tipo);

CREATE INDEX idx_erp_asientos_modelo_detalle_modelo ON public.erp_asientos_modelo_detalle USING btree (id_modelo);

CREATE INDEX idx_articulos_activo ON public.articulos_empresa USING btree (activo);

CREATE INDEX idx_historial_etapas_taller_imprenta_fecha ON public.historial_etapas_taller_imprenta USING btree (fecha_cambio DESC);

CREATE INDEX idx_atenciones_timestamp ON public.atenciones_mostrador USING btree (fecha_atencion);

CREATE INDEX idx_categorias_articulos_categoria ON public.categorias_articulos USING btree (categoria);

CREATE INDEX idx_presupuestos_fecha ON public.presupuestos_clientes USING btree (fecha_creacion DESC);

CREATE INDEX idx_legajos_sector ON public.legajos_empleados USING btree (sector);

CREATE INDEX idx_envios_archivos_qr_estado ON public.envios_archivos_qr USING btree (estado, created_at DESC);

CREATE INDEX erp_gastos_vigentes_idx ON public.erp_gastos USING btree (fecha_gasto DESC) WHERE (anulado = false);

CREATE INDEX erp_gastos_cuit_idx ON public.erp_gastos USING btree (proveedor_cuit);

CREATE INDEX idx_historial_orden_fecha ON public.historial_movimientos USING btree (id_orden, "timestamp" DESC);

CREATE INDEX idx_stock_movimientos_articulo ON public.stock_movimientos USING btree (id_articulo_stock);

CREATE INDEX idx_movimientos_conciliado ON public.movimientos_bancarios USING btree (conciliado);

CREATE INDEX idx_clientes_web_email ON public.clientes_web USING btree (email);

CREATE INDEX idx_rrhh_postulaciones_entrevista_at ON public.rrhh_postulaciones USING btree (entrevista_at) WHERE (entrevista_at IS NOT NULL);

CREATE UNIQUE INDEX idx_metal_inv_codigo_interno_uq ON public.metalurgica_inventario_herramientas USING btree (codigo_interno) WHERE ((codigo_interno IS NOT NULL) AND (btrim(codigo_interno) <> ''::text));

CREATE INDEX idx_ventas_mp_payment ON public.ventas USING btree (mp_payment_id) WHERE (mp_payment_id IS NOT NULL);

CREATE INDEX idx_control_caja_cierres_fecha ON public.control_caja_cierres USING btree (fecha DESC);

CREATE INDEX idx_pedidos_op ON public.pedidos_clientes USING btree (id_op_asociada);

CREATE INDEX idx_pedidos_compras_items_articulo ON public.pedidos_compras_items USING btree (id_articulo_stock);

CREATE INDEX idx_pedidos_compras_comentarios_fecha ON public.pedidos_compras_comentarios USING btree (created_at DESC);

CREATE INDEX idx_saldos_favor_mov_saldo ON public.saldos_favor_movimientos USING btree (id_saldo);

CREATE INDEX idx_articulos_empresa_visible_portal ON public.articulos_empresa USING btree (visible_portal) WHERE (activo = true);

CREATE INDEX idx_proveedores_productos_proveedor ON public.proveedores_productos USING btree (id_proveedor);

CREATE INDEX idx_clientes_web_usuario ON public.clientes_web USING btree (usuario);

CREATE INDEX erp_gastos_categoria_idx ON public.erp_gastos USING btree (categoria);

CREATE INDEX idx_pagos_estado ON public.pagos USING btree (estado);

CREATE INDEX idx_cxp_vencimiento ON public.cuentas_por_pagar USING btree (fecha_vencimiento);

CREATE INDEX idx_ventas_cliente ON public.ventas USING btree (cliente_nombre);

CREATE INDEX idx_asientos_estado ON public.asientos_contables USING btree (estado);

CREATE INDEX idx_impresora_historial_fecha ON public.impresora_historial_estado USING btree (created_at DESC);

CREATE INDEX idx_work_pool_profiles_usuario ON public.work_pool_profiles USING btree (id_usuario);

CREATE INDEX idx_pruebas_respuestas_asignacion ON public.pruebas_respuestas USING btree (id_asignacion);

CREATE INDEX idx_costos_op ON public.costos_op USING btree (id_op);

CREATE INDEX idx_ventas_tareas_ia_estado ON public.ventas_tareas_ia USING btree (estado, prioridad DESC);

CREATE INDEX idx_clientes_cc_id_cliente ON public.clientes_cuenta_corriente USING btree (id_cliente);

CREATE INDEX idx_movimientos_pago ON public.movimientos_bancarios USING btree (id_pago_asociado);

CREATE INDEX idx_citas_cliente ON public.citas_asesor_tecnico USING btree (id_cliente);

CREATE INDEX idx_solicitudes_fecha ON public.solicitudes_permisos USING btree (fecha_solicitud);

CREATE INDEX idx_presupuestos_numero ON public.presupuestos_clientes USING btree (numero_presupuesto);

CREATE INDEX idx_ordenes_pedido_cliente ON public.ordenes_trabajo USING btree (id_pedido_cliente);

CREATE INDEX idx_carritos_items_carrito ON public.carritos_clientes_items USING btree (id_carrito);

CREATE INDEX idx_stock_saldo_deposito_deposito ON public.stock_saldo_deposito USING btree (id_deposito);

CREATE INDEX idx_conc_plotai_created_at ON public.conciliacion_plotai_reportes USING btree (created_at DESC);

CREATE UNIQUE INDEX uq_platform_sessions_client ON public.platform_sessions USING btree (usuario_id, client_session_id) WHERE (ended_at IS NULL);

CREATE INDEX idx_rrhh_clima_respuestas_encuesta ON public.rrhh_clima_respuestas USING btree (id_encuesta);

CREATE INDEX idx_movimientos_banco_cuenta ON public.movimientos_bancarios USING btree (banco, cuenta_bancaria);

CREATE INDEX idx_registros_estado ON public.registros_salidas_vehiculos USING btree (estado);

CREATE INDEX idx_historial_etapas_instalaciones_fecha ON public.historial_etapas_instalaciones USING btree (fecha_cambio DESC);

CREATE INDEX idx_control_caja_lotes_fecha ON public.control_caja_transferencia_lotes USING btree (fecha DESC);

CREATE INDEX idx_work_pool_jobs_numero_op ON public.work_pool_jobs USING btree (numero_op);

CREATE INDEX idx_ventas_campana_dest ON public.ventas_campana_destinatarios USING btree (id_campana, estado);

CREATE INDEX idx_ordenes_tablero_activas_id_desc ON public.ordenes_trabajo USING btree (id DESC) WHERE ((COALESCE(eliminada, false) = false) AND (COALESCE(entregado, false) = false) AND (COALESCE(visible_en_tablero, true) = true));

CREATE INDEX idx_items_articulo_presupuesto_venta ON public.presupuestos_ventas_items USING btree (id_articulo_stock);

CREATE INDEX idx_subcategorias_categoria ON public.subcategorias_articulos USING btree (categoria);

CREATE INDEX idx_capacitaciones_creado_por ON public.capacitaciones USING btree (creado_por);

CREATE UNIQUE INDEX ux_ventas_metas_periodo_vendedor ON public.ventas_metas USING btree (periodo, COALESCE(id_vendedor, 0));

CREATE INDEX idx_work_pool_jobs_orden ON public.work_pool_jobs USING btree (id_orden);

CREATE INDEX idx_remitos_fecha ON public.remitos USING btree (fecha_emision DESC, id DESC);

CREATE INDEX idx_menu_selecciones_menu ON public.menu_selecciones USING btree (id_menu);

CREATE INDEX idx_pagos_proveedor ON public.pagos USING btree (id_proveedor);

CREATE INDEX idx_proveedores_nombre ON public.proveedores USING btree (nombre);

CREATE INDEX erp_gastos_proveedor_idx ON public.erp_gastos USING btree (proveedor);

CREATE INDEX idx_orden_sectores_orden ON public.orden_sectores USING btree (id_orden);

CREATE INDEX idx_legajos_usuario ON public.legajos_empleados USING btree (id_usuario);

CREATE INDEX work_pool_solicitudes_rubro_estado_idx ON public.work_pool_solicitudes USING btree (rubro, estado);

CREATE INDEX idx_erp_cheques_fecha_pago ON public.erp_cheques USING btree (fecha_pago);

CREATE INDEX idx_rrhh_facial_descriptores_usuario ON public.rrhh_facial_descriptores USING btree (id_usuario);

CREATE INDEX idx_ventas_tareas_ia_vendedor ON public.ventas_tareas_ia USING btree (id_vendedor, estado);

CREATE INDEX idx_ventas_id_cliente ON public.ventas USING btree (id_cliente);

CREATE INDEX idx_historial_etapas_etapa ON public.historial_etapas_taller_grafico USING btree (etapa_nueva);

CREATE INDEX idx_libro_actas_sector ON public.libro_actas_sectores USING btree (id_sector);

CREATE INDEX idx_control_caja_planillas_fecha ON public.control_caja_planillas USING btree (fecha_hasta DESC);

CREATE INDEX idx_work_pool_valoraciones_usuario ON public.work_pool_valoraciones USING btree (id_usuario, created_at DESC);

CREATE INDEX idx_trending_metrica ON public.trending_metrics USING btree (metrica, fecha);

CREATE INDEX idx_articulos_categoria ON public.articulos_empresa USING btree (categoria);

CREATE INDEX idx_historial_usuario_timestamp ON public.historial_movimientos USING btree (nombre_usuario, "timestamp");

CREATE INDEX idx_erp_cheques_estado ON public.erp_cheques USING btree (estado);

CREATE INDEX idx_atencion_satisfaccion_entrega_created_at ON public.atencion_satisfaccion_entrega USING btree (created_at DESC);

CREATE INDEX idx_inscripciones_usuario ON public.capacitaciones_inscripciones USING btree (id_usuario);

CREATE UNIQUE INDEX ux_stock_mov_entrada_pedido_articulo ON public.stock_movimientos USING btree (id_pedido_compra, id_articulo_stock) WHERE (((tipo_movimiento)::text = 'Entrada'::text) AND (id_pedido_compra IS NOT NULL) AND (id_articulo_stock IS NOT NULL));

CREATE INDEX idx_pedidos_compras_comentarios_pedido ON public.pedidos_compras_comentarios USING btree (id_pedido);

CREATE INDEX idx_rrhh_onboarding_progreso_instancia ON public.rrhh_onboarding_progreso USING btree (id_instancia);

CREATE INDEX idx_atenciones_tipo ON public.atenciones_mostrador USING btree (tipo);

CREATE INDEX idx_items_presupuesto_venta ON public.presupuestos_ventas_items USING btree (id_presupuesto);

CREATE INDEX idx_facturas_cliente ON public.facturas_venta USING btree (id_cliente);

CREATE INDEX idx_atencion_satisfaccion_entrega_rating ON public.atencion_satisfaccion_entrega USING btree (rating);

CREATE INDEX idx_asientos_origen ON public.asientos_contables USING btree (tipo_origen, id_origen);

CREATE INDEX idx_work_pool_solicitudes_estado ON public.work_pool_solicitudes USING btree (estado);

CREATE INDEX idx_rrhh_libro_sueldos_items_libro ON public.rrhh_libro_sueldos_items USING btree (id_libro);

CREATE INDEX idx_ordenes_brief_token ON public.ordenes_trabajo USING btree (brief_token) WHERE (brief_token IS NOT NULL);

CREATE INDEX idx_facturas_compra_pedido ON public.facturas_compra USING btree (id_pedido_compra);

CREATE INDEX idx_enlaces_evidencia_campo ON public.enlaces_adjuntos USING btree (id_orden) WHERE (es_evidencia_campo = true);

CREATE INDEX idx_remitos_cai_pv ON public.remitos_cai USING btree (punto_venta, activo, fecha_vencimiento DESC);

CREATE INDEX idx_presupuestos_fecha_vencimiento ON public.presupuestos USING btree (fecha_vencimiento);

CREATE INDEX idx_ordenes_etapa_taller_imprenta ON public.ordenes_trabajo USING btree (etapa_taller_imprenta);

CREATE INDEX idx_citas_estado ON public.citas_asesor_tecnico USING btree (estado);

CREATE INDEX idx_wp_op_notas_usuario ON public.work_pool_operario_notas USING btree (id_usuario, created_at DESC);

CREATE INDEX idx_pagos_fecha_vencimiento ON public.pagos USING btree (fecha_vencimiento);

CREATE INDEX idx_menu_desc_beneficio_novedad ON public.menu_descuentos_beneficio_comida USING btree (id_novedad);

CREATE INDEX idx_asientos_detalle_cuenta ON public.asientos_detalle USING btree (id_cuenta);

CREATE INDEX idx_notif_cliente_leida ON public.notificaciones_clientes USING btree (leida);

CREATE INDEX idx_briefs_tokens_pendientes_token ON public.briefs_tokens_pendientes USING btree (token);

CREATE INDEX idx_registros_hora_estimada ON public.registros_salidas_vehiculos USING btree (hora_estimada_llegada);

CREATE INDEX idx_menu_intercambios_destino ON public.menu_intercambios_turno USING btree (id_destino);

CREATE INDEX idx_briefs_token ON public.briefs_publicos USING btree (token);

CREATE UNIQUE INDEX uq_menu_desc_beneficio_seleccion ON public.menu_descuentos_beneficio_comida USING btree (id_seleccion) WHERE (id_seleccion IS NOT NULL);

CREATE INDEX idx_horarios_usuario ON public.horarios_empleados USING btree (id_usuario);

CREATE UNIQUE INDEX work_pool_solicitudes_id_rrhh_uidx ON public.work_pool_solicitudes USING btree (id_rrhh_postulacion) WHERE (id_rrhh_postulacion IS NOT NULL);

CREATE INDEX idx_rrhh_rotacion_asignados_usuario ON public.rrhh_turnos_rotacion_asignados USING btree (id_usuario) WHERE (activo = true);

CREATE INDEX idx_rrhh_novedades_grupo_codigo ON public.rrhh_novedades USING btree (grupo, codigo);

CREATE INDEX idx_rrhh_doc_items_lote ON public.rrhh_doc_items USING btree (id_lote);

CREATE INDEX idx_pagos_proveedores_proveedor ON public.pagos_proveedores USING btree (id_proveedor);

CREATE INDEX idx_facturas_compra_fecha ON public.facturas_compra USING btree (fecha_emision);

CREATE INDEX idx_envios_archivos_qr_created ON public.envios_archivos_qr USING btree (created_at DESC);

CREATE INDEX idx_mov_prov_fecha ON public.movimientos_proveedores USING btree (fecha_hora DESC);

CREATE INDEX idx_preferencias_dni_cuit ON public.preferencias_clientes USING btree (dni_cuit);

CREATE INDEX idx_oportunidades_cliente ON public.oportunidades_venta USING btree (cliente_nombre);

CREATE INDEX idx_work_pool_ledger_usuario ON public.work_pool_ledger USING btree (id_usuario);

CREATE INDEX idx_usuario_trabajando ON public.ordenes_trabajo USING btree (usuario_trabajando_id, timestamp_inicio_trabajo);

CREATE INDEX idx_pedidos_compras_fecha_entrega_estimada ON public.pedidos_compras USING btree (fecha_entrega_estimada);

CREATE INDEX idx_chat_message_proof_tokens_message ON public.chat_message_proof_tokens USING btree (message_id);

CREATE INDEX idx_user_notifications_user_read ON public.user_notifications USING btree (user_id, is_read);

CREATE INDEX idx_deuda_cc_prov_proveedor ON public.deuda_cc_proveedores USING btree (id_proveedor);

CREATE INDEX idx_asientos_detalle_asiento ON public.asientos_detalle USING btree (id_asiento);

CREATE INDEX idx_user_notifications_user_id ON public.user_notifications USING btree (user_id);

CREATE INDEX idx_galeria_visible ON public.galeria_trabajos USING btree (visible_publico) WHERE (visible_publico = true);

CREATE INDEX idx_criterios_evaluacion ON public.evaluaciones_criterios USING btree (id_evaluacion);

CREATE INDEX idx_menu_selecciones_usuario ON public.menu_selecciones USING btree (id_usuario);

CREATE INDEX idx_config_historial_fecha ON public.configuracion_sistema_historial USING btree (created_at DESC);

CREATE INDEX idx_capacitaciones_categoria ON public.capacitaciones USING btree (categoria);

CREATE INDEX idx_plotai_memoria_fecha_creacion ON public.plotai_memoria USING btree (fecha_creacion DESC);

CREATE INDEX idx_tiempo_fecha ON public.tiempo_trabajo USING btree (fecha DESC);

CREATE INDEX idx_menu_platos_menu ON public.menu_platos USING btree (id_menu);

CREATE INDEX idx_control_caja_mov_caja_fecha ON public.control_caja_movimientos USING btree (origen_slug, fecha);

CREATE INDEX idx_totem_checkout_estado ON public.totem_impresion_checkouts USING btree (estado, created_at DESC);

CREATE UNIQUE INDEX uq_stock_mov_venta_item ON public.stock_movimientos USING btree (id_venta_item) WHERE ((id_venta_item IS NOT NULL) AND ((tipo_movimiento)::text = 'Venta'::text));

CREATE INDEX idx_notificaciones_usuario_leida ON public.notificaciones USING btree (usuario_destino, leida);

CREATE INDEX idx_pedidos_compras_comentarios_usuario ON public.pedidos_compras_comentarios USING btree (id_usuario);

CREATE INDEX idx_relevamiento_subitems_orden ON public.relevamiento_subitems USING btree (id_orden);

CREATE INDEX idx_enlaces_orden ON public.enlaces_adjuntos USING btree (id_orden);

CREATE INDEX idx_chat_message_proof_tokens_token ON public.chat_message_proof_tokens USING btree (proof_token);

CREATE INDEX idx_erp_cheques_historial_cheque ON public.erp_cheques_historial USING btree (id_cheque);

CREATE INDEX idx_plan_cuentas_codigo ON public.plan_cuentas USING btree (codigo);

CREATE INDEX idx_precios_historial_fecha ON public.precios_historial USING btree (fecha_cambio DESC);

CREATE INDEX idx_plotai_memoria_categoria ON public.plotai_memoria USING btree (categoria);

CREATE INDEX idx_orden_sectores_sector ON public.orden_sectores USING btree (id_sector);

CREATE INDEX idx_mensajes_fecha ON public.mensajes_pedidos_clientes USING btree (fecha_creacion DESC);

CREATE INDEX idx_metal_inv_mov_created ON public.metalurgica_inventario_movimientos USING btree (created_at DESC);

CREATE INDEX idx_trending_fecha ON public.trending_metrics USING btree (fecha);

CREATE INDEX idx_rrhh_medicina_proxima ON public.rrhh_medicina_registros USING btree (proxima_revision) WHERE (proxima_revision IS NOT NULL);

CREATE INDEX idx_presupuestos_proveedor ON public.presupuestos USING btree (id_proveedor);

CREATE INDEX idx_pagos_proveedores_fecha ON public.pagos_proveedores USING btree (fecha DESC);

CREATE INDEX idx_pagos_pedido ON public.pagos USING btree (id_pedido_compra);

CREATE INDEX idx_platform_page_views_viewed ON public.platform_page_views USING btree (viewed_at DESC);

CREATE INDEX idx_usuarios_activo ON public.usuarios USING btree (activo);

CREATE INDEX idx_legajos_fecha_ingreso ON public.legajos_empleados USING btree (fecha_ingreso);

CREATE INDEX idx_remitos_items_remito ON public.remitos_items USING btree (id_remito, orden);

CREATE INDEX idx_carritos_clientes_cliente ON public.carritos_clientes USING btree (id_cliente);

CREATE INDEX idx_ventas_estado_pago ON public.ventas USING btree (estado_pago);

CREATE INDEX idx_evaluaciones_fecha ON public.evaluaciones USING btree (fecha_evaluacion);

CREATE INDEX idx_mp_checkouts_mp_pay ON public.mp_checkouts USING btree (mp_payment_id);

CREATE INDEX idx_plan_cuentas_activa ON public.plan_cuentas USING btree (activa);

CREATE INDEX idx_impresora_historial_impresora ON public.impresora_historial_estado USING btree (id_impresora);

CREATE INDEX idx_clasificaciones_ia_tipo_categoria ON public.clasificaciones_ia USING btree (tipo, categoria);

CREATE INDEX idx_presupuestos_items_presupuesto ON public.presupuestos_items USING btree (id_presupuesto);

CREATE INDEX idx_facturas_estado ON public.facturas_venta USING btree (estado);

CREATE INDEX idx_user_notifications_timestamp ON public.user_notifications USING btree ("timestamp");

CREATE INDEX idx_erp_compromisos_venc_fecha ON public.erp_compromisos_vencimientos USING btree (fecha) WHERE (estado = 'Pendiente'::text);

CREATE INDEX idx_seguimientos_fecha ON public.seguimientos_venta USING btree (fecha_seguimiento);

CREATE INDEX idx_erp_alertas_cxp_nivel ON public.erp_alertas_cxp USING btree (nivel);

CREATE INDEX idx_mov_prov_comprobante ON public.movimientos_proveedores USING btree (comprobante);

CREATE INDEX idx_pruebas_asignaciones_prueba ON public.pruebas_asignaciones USING btree (id_prueba);

CREATE INDEX idx_evaluaciones_evaluador ON public.evaluaciones USING btree (id_usuario_evaluador);

CREATE INDEX idx_pagos_cobros_tipo ON public.pagos_cobros USING btree (tipo);

CREATE INDEX idx_solicitudes_alta_cliente_estado ON public.solicitudes_alta_cliente USING btree (estado, created_at DESC);

CREATE INDEX idx_user_notifications_user_origen_ts ON public.user_notifications USING btree (user_id, origen, "timestamp" DESC);

CREATE INDEX idx_rrhh_eventos_laborales_usuario ON public.rrhh_eventos_laborales USING btree (id_usuario, fecha DESC);

CREATE INDEX idx_solicitudes_estado ON public.solicitudes_permisos USING btree (estado);

CREATE INDEX idx_stock_movimientos_orden ON public.stock_movimientos USING btree (id_orden_trabajo);

CREATE INDEX idx_deuda_cc_prov_deuda ON public.deuda_cc_proveedores USING btree (deuda DESC);

CREATE INDEX idx_user_notifications_orden_id ON public.user_notifications USING btree (orden_id);

CREATE INDEX idx_pedidos_clientes_tipo_intencion ON public.pedidos_clientes USING btree (tipo_intencion);

CREATE INDEX idx_atencion_reclamos_estado ON public.atencion_reclamos USING btree (estado);

CREATE INDEX idx_chat_messages_usuario ON public.chat_messages USING btree (id_usuario);

CREATE INDEX idx_tarea_subitems_orden ON public.tarea_subitems USING btree (id_orden);

CREATE INDEX idx_platform_page_views_session ON public.platform_page_views USING btree (session_id, viewed_at DESC);

CREATE INDEX idx_items_pedido ON public.pedidos_clientes_items USING btree (id_pedido);

CREATE INDEX idx_saldos_favor_cliente ON public.saldos_favor_clientes USING btree (id_cliente) WHERE (disponible > (0)::numeric);

CREATE INDEX idx_items_articulo ON public.pedidos_clientes_items USING btree (id_articulo);

CREATE UNIQUE INDEX idx_control_caja_cajas_id_usuario ON public.control_caja_cajas USING btree (id_usuario) WHERE (id_usuario IS NOT NULL);

CREATE INDEX idx_ordenes_fecha_estado ON public.ordenes_trabajo USING btree (fecha_creacion, estado);

CREATE INDEX idx_tiempo_usuario_fecha ON public.tiempo_trabajo USING btree (usuario_id, fecha DESC);

CREATE INDEX idx_mensajes_cliente ON public.mensajes_pedidos_clientes USING btree (id_cliente);

CREATE INDEX idx_libro_actas_fecha ON public.libro_actas_sectores USING btree (fecha DESC);

CREATE INDEX idx_ordenes_estado_fecha ON public.ordenes_trabajo USING btree (estado, fecha_creacion);

CREATE INDEX idx_rrhh_solicitudes_he_usuario ON public.rrhh_solicitudes_he USING btree (id_usuario);

CREATE INDEX idx_historial_etapas_instalaciones_etapa ON public.historial_etapas_instalaciones USING btree (etapa_nueva);

CREATE INDEX idx_ventas_pedido_cliente ON public.ventas USING btree (id_pedido_cliente) WHERE (id_pedido_cliente IS NOT NULL);

CREATE INDEX idx_pruebas_asignaciones_usuario ON public.pruebas_asignaciones USING btree (id_usuario);

CREATE INDEX idx_totem_impresion_mp_pref ON public.totem_impresion_solicitudes USING btree (mp_preference_id);

CREATE INDEX idx_historial_etapas_metalurgica_orden ON public.historial_etapas_metalurgica USING btree (id_orden);

CREATE INDEX idx_rrhh_reloj_reportes_periodo ON public.rrhh_reloj_reportes_semanales USING btree (periodo_desde, periodo_hasta);

CREATE INDEX idx_briefs_tokens_pendientes_creado_por ON public.briefs_tokens_pendientes USING btree (creado_por);

CREATE INDEX idx_stock_movimientos_pedido ON public.stock_movimientos USING btree (id_pedido_compra);

CREATE INDEX idx_historial_etapas_metalurgica_fecha ON public.historial_etapas_metalurgica USING btree (fecha_cambio DESC);

CREATE INDEX idx_ordenes_entregado ON public.ordenes_trabajo USING btree (entregado) WHERE (entregado = true);

CREATE INDEX idx_metal_inv_estado ON public.metalurgica_inventario_herramientas USING btree (estado);

CREATE INDEX idx_galeria_fecha ON public.galeria_trabajos USING btree (fecha_completado DESC);

CREATE INDEX idx_revisiones_orden ON public.revisiones_orden USING btree (id_orden);

CREATE INDEX idx_notif_cliente_cliente ON public.notificaciones_clientes USING btree (id_cliente);

CREATE INDEX idx_citas_asesor ON public.citas_asesor_tecnico USING btree (id_asesor);

CREATE INDEX idx_presupuestos_ventas_op ON public.presupuestos_ventas USING btree (id_op_asociada);

CREATE INDEX idx_pagos_proveedores_nombre ON public.pagos_proveedores USING btree (proveedor_nombre);

CREATE INDEX idx_ordenes_eliminada ON public.ordenes_trabajo USING btree (eliminada) WHERE (eliminada = true);

CREATE INDEX idx_impresora_uso_orden ON public.impresora_uso USING btree (id_orden);

CREATE INDEX idx_comisiones_liq_items ON public.comisiones_liquidacion_items USING btree (id_liquidacion);

CREATE INDEX idx_clientes_email ON public.clientes USING btree (email);

CREATE INDEX idx_cxp_pedido ON public.cuentas_por_pagar USING btree (id_pedido_compra);

CREATE INDEX idx_comentarios_orden ON public.comentarios_orden USING btree (id_orden);

CREATE INDEX idx_citas_ficha_no_op ON public.citas_asesor_tecnico USING btree (id_ficha_no_op);

CREATE INDEX idx_solicitudes_usuario ON public.solicitudes_permisos USING btree (id_usuario);

CREATE INDEX idx_ventas_oportunidad ON public.ventas USING btree (id_oportunidad);

CREATE INDEX idx_conc_mp_ai_session ON public.conciliacion_mp_ai_runs USING btree (session_id, created_at DESC);

CREATE INDEX idx_clientes_web_activo ON public.clientes_web USING btree (activo);

CREATE INDEX idx_rrhh_postulaciones_id_usuario ON public.rrhh_postulaciones USING btree (id_usuario) WHERE (id_usuario IS NOT NULL);

CREATE INDEX idx_ordenes_panol_slot ON public.ordenes_trabajo USING btree (panol_slot) WHERE (panol_slot IS NOT NULL);

CREATE INDEX idx_seguimientos_oportunidad ON public.seguimientos_venta USING btree (id_oportunidad);

CREATE INDEX idx_ordenes_operario_estado ON public.ordenes_trabajo USING btree (operario_asignado, estado);

CREATE INDEX idx_evaluaciones_evaluado ON public.evaluaciones USING btree (id_usuario_evaluado);

CREATE INDEX idx_revisiones_fecha ON public.revisiones_orden USING btree (fecha_revision);

CREATE INDEX idx_libro_actas_usuario ON public.libro_actas_sectores USING btree (usuario_id);

CREATE INDEX idx_cache_key_expires ON public.stats_cache USING btree (cache_key, expires_at);

CREATE UNIQUE INDEX erp_cheques_tipo_banco_numero_uidx ON public.erp_cheques USING btree (tipo, COALESCE(banco, ''::text), numero);

CREATE INDEX idx_historial_orden_timestamp ON public.historial_movimientos USING btree (id_orden, "timestamp");

CREATE INDEX idx_menu_intercambios_menu ON public.menu_intercambios_turno USING btree (id_menu);

CREATE INDEX idx_historial_etapas_orden ON public.historial_etapas_taller_grafico USING btree (id_orden);

CREATE INDEX idx_remitos_items_venta_item ON public.remitos_items USING btree (id_venta_item) WHERE (id_venta_item IS NOT NULL);

CREATE TRIGGER update_articulos_empresa_updated_at BEFORE UPDATE ON public.articulos_empresa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_articulos_empresa_imagenes_updated_at BEFORE UPDATE ON public.articulos_empresa_imagenes FOR EACH ROW EXECUTE FUNCTION update_articulos_empresa_imagenes_updated_at();

CREATE TRIGGER trg_erp_asientos_periodo_cerrado BEFORE INSERT OR DELETE OR UPDATE ON public.asientos_contables FOR EACH ROW EXECUTE FUNCTION erp_bloquear_asiento_periodo_cerrado();

CREATE TRIGGER trg_erp_asiento_inalterable BEFORE DELETE OR UPDATE ON public.asientos_contables FOR EACH ROW EXECUTE FUNCTION erp_asiento_inalterable();

CREATE TRIGGER trg_erp_asientos_detalle_periodo_cerrado BEFORE INSERT OR DELETE OR UPDATE ON public.asientos_detalle FOR EACH ROW EXECUTE FUNCTION erp_bloquear_detalle_periodo_cerrado();

CREATE TRIGGER trg_erp_detalle_asiento_inalterable BEFORE INSERT OR DELETE OR UPDATE ON public.asientos_detalle FOR EACH ROW EXECUTE FUNCTION erp_detalle_asiento_inalterable();

CREATE TRIGGER atencion_conv_updated BEFORE UPDATE ON public.atencion_conversaciones FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER atencion_reclamos_updated BEFORE UPDATE ON public.atencion_reclamos FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trigger_notify_new_brief AFTER INSERT ON public.briefs_publicos FOR EACH ROW EXECUTE FUNCTION notify_new_brief();

CREATE TRIGGER trigger_notify_brief_completed AFTER UPDATE ON public.briefs_publicos FOR EACH ROW WHEN ((new.completado IS DISTINCT FROM old.completado)) EXECUTE FUNCTION notify_brief_completed();

CREATE TRIGGER citas_reset_recordatorio_telegram BEFORE UPDATE ON public.citas_asesor_tecnico FOR EACH ROW EXECUTE FUNCTION trg_citas_reset_recordatorio_telegram();

CREATE TRIGGER update_clientes_updated_at BEFORE UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_clientes_updated_at BEFORE UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION update_clientes_updated_at();

CREATE TRIGGER update_clientes_web_updated_at BEFORE UPDATE ON public.clientes_web FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_notify_new_comment AFTER INSERT ON public.comentarios_orden FOR EACH ROW EXECUTE FUNCTION notify_new_comment();

CREATE TRIGGER trigger_set_updated_at_cuentas_bancarias BEFORE UPDATE ON public.cuentas_bancarias FOR EACH ROW EXECUTE FUNCTION set_updated_at_cuentas_bancarias();

CREATE TRIGGER trigger_replicar_enlace_adjunto_a_grupo AFTER INSERT ON public.enlaces_adjuntos FOR EACH ROW EXECUTE FUNCTION replicar_enlace_adjunto_a_grupo();

CREATE TRIGGER trg_erp_asientos_modelo_updated_at BEFORE UPDATE ON public.erp_asientos_modelo FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_cheques_updated_at BEFORE UPDATE ON public.erp_cheques FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_cobradores_updated_at BEFORE UPDATE ON public.erp_cobradores FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_compromisos_updated_at BEFORE UPDATE ON public.erp_compromisos FOR EACH ROW EXECUTE FUNCTION erp_compromisos_set_updated_at();

CREATE TRIGGER trg_erp_compromisos_venc_updated_at BEFORE UPDATE ON public.erp_compromisos_vencimientos FOR EACH ROW EXECUTE FUNCTION erp_compromisos_set_updated_at();

CREATE TRIGGER trg_erp_gastos_updated_at BEFORE UPDATE ON public.erp_gastos FOR EACH ROW EXECUTE FUNCTION set_updated_at_erp_gastos();

CREATE TRIGGER trg_erp_gastos_fijos_updated_at BEFORE UPDATE ON public.erp_gastos_fijos FOR EACH ROW EXECUTE FUNCTION set_updated_at_erp_gastos();

CREATE TRIGGER trg_erp_indices_inflacion_updated_at BEFORE UPDATE ON public.erp_indices_inflacion FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_liquidaciones_iva_updated_at BEFORE UPDATE ON public.erp_liquidaciones_iva FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_periodos_updated_at BEFORE UPDATE ON public.erp_periodos_contables FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER trg_erp_presupuestos_updated_at BEFORE UPDATE ON public.erp_presupuestos FOR EACH ROW EXECUTE FUNCTION erp_presupuestos_set_updated_at();

CREATE TRIGGER trg_erp_retenciones_updated_at BEFORE UPDATE ON public.erp_retenciones FOR EACH ROW EXECUTE FUNCTION erp_set_updated_at();

CREATE TRIGGER set_updated_at_facturas_compra BEFORE UPDATE ON public.facturas_compra FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_erp_factura_compra_sync_cxp BEFORE INSERT ON public.facturas_compra FOR EACH ROW EXECUTE FUNCTION erp_factura_compra_sync_cxp();

CREATE TRIGGER trg_facturas_venta_antes_de_guardar BEFORE INSERT OR UPDATE OF id_venta, tipo_comprobante, estado, total, id_factura_referencia ON public.facturas_venta FOR EACH ROW EXECUTE FUNCTION facturas_venta_antes_de_guardar();

CREATE TRIGGER trigger_calcular_horas_uso BEFORE INSERT OR UPDATE ON public.impresora_uso FOR EACH ROW EXECUTE FUNCTION calcular_horas_uso();

CREATE TRIGGER trigger_verificar_ocupacion_despues_uso AFTER INSERT ON public.impresora_uso FOR EACH ROW EXECUTE FUNCTION verificar_ocupacion_despues_uso();

CREATE TRIGGER trigger_calcular_metros_uso_impresora BEFORE INSERT ON public.impresora_uso FOR EACH ROW EXECUTE FUNCTION calcular_metros_uso_impresora();

CREATE TRIGGER trigger_notificar_cambio_estado_impresora AFTER UPDATE OF estado ON public.impresoras FOR EACH ROW WHEN (((old.estado)::text IS DISTINCT FROM (new.estado)::text)) EXECUTE FUNCTION notificar_cambio_estado_impresora();

CREATE TRIGGER trigger_registrar_cambio_estado_impresora AFTER UPDATE OF estado ON public.impresoras FOR EACH ROW EXECUTE FUNCTION registrar_cambio_estado_impresora();

CREATE TRIGGER trg_inventario_sector_updated BEFORE UPDATE ON public.inventario_sector FOR EACH ROW EXECUTE FUNCTION inventario_sector_touch_updated_at();

CREATE TRIGGER trigger_update_libro_actas_updated_at BEFORE UPDATE ON public.libro_actas_sectores FOR EACH ROW EXECUTE FUNCTION update_libro_actas_updated_at();

CREATE CONSTRAINT TRIGGER trg_portal_aviso_mensaje_staff AFTER INSERT ON public.mensajes_pedidos_clientes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION portal_aviso_mensaje_staff();

CREATE TRIGGER trg_menu_seleccion_descuento_beneficio AFTER INSERT OR UPDATE ON public.menu_selecciones FOR EACH ROW EXECUTE FUNCTION trg_menu_seleccion_sync_descuento_beneficio();

CREATE TRIGGER trg_menu_seleccion_descuento_beneficio_del BEFORE DELETE ON public.menu_selecciones FOR EACH ROW EXECUTE FUNCTION trg_menu_seleccion_sync_descuento_beneficio();

CREATE TRIGGER trg_metalurgica_inventario_updated BEFORE UPDATE ON public.metalurgica_inventario_herramientas FOR EACH ROW EXECUTE FUNCTION metalurgica_inventario_touch_updated_at();

CREATE TRIGGER trigger_update_movimientos_updated_at BEFORE UPDATE ON public.movimientos_bancarios FOR EACH ROW EXECUTE FUNCTION update_movimientos_updated_at();

CREATE TRIGGER trigger_crear_sub_tareas AFTER INSERT ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION crear_sub_tareas_automaticas();

CREATE TRIGGER trigger_actualizar_sub_tareas AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION actualizar_sub_tareas();

CREATE TRIGGER trigger_sincronizar_duplicados AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.descripcion IS DISTINCT FROM new.descripcion) OR ((old.prioridad)::text IS DISTINCT FROM (new.prioridad)::text) OR (old.fecha_entrega IS DISTINCT FROM new.fecha_entrega) OR (old.materiales IS DISTINCT FROM new.materiales) OR (old.telefono_cliente IS DISTINCT FROM new.telefono_cliente) OR (old.email_cliente IS DISTINCT FROM new.email_cliente) OR (old.direccion_cliente IS DISTINCT FROM new.direccion_cliente) OR (old.whatsapp_link IS DISTINCT FROM new.whatsapp_link) OR (old.ubicacion_link IS DISTINCT FROM new.ubicacion_link) OR (old.drive_link IS DISTINCT FROM new.drive_link) OR (old.foto_url IS DISTINCT FROM new.foto_url) OR ((old.dni_cuit)::text IS DISTINCT FROM (new.dni_cuit)::text))) EXECUTE FUNCTION sincronizar_fichas_duplicadas();

CREATE TRIGGER trigger_unificar_fichas AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.estado)::text IS DISTINCT FROM (new.estado)::text)) EXECUTE FUNCTION unificar_fichas_completadas();

CREATE TRIGGER trigger_crear_fichas_por_sector AFTER INSERT ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION crear_fichas_por_sector();

CREATE TRIGGER trigger_notify_estado_change AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.estado)::text IS DISTINCT FROM (new.estado)::text)) EXECUTE FUNCTION notify_estado_change();

CREATE TRIGGER trigger_finalizar_usos_impresora_orden_finalizada AFTER UPDATE OF estado ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION finalizar_usos_impresora_orden_finalizada();

CREATE TRIGGER trigger_registrar_cambio_etapa_instalaciones BEFORE UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_instalaciones)::text IS DISTINCT FROM (new.etapa_instalaciones)::text)) EXECUTE FUNCTION registrar_cambio_etapa_instalaciones();

CREATE TRIGGER trigger_registrar_cambio_etapa_taller_grafico BEFORE UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_taller_grafico)::text IS DISTINCT FROM (new.etapa_taller_grafico)::text)) EXECUTE FUNCTION registrar_cambio_etapa_taller_grafico();

CREATE TRIGGER trigger_registrar_cambio_etapa_taller_imprenta BEFORE UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_taller_imprenta)::text IS DISTINCT FROM (new.etapa_taller_imprenta)::text)) EXECUTE FUNCTION registrar_cambio_etapa_taller_imprenta();

CREATE TRIGGER trigger_notify_cambio_etapa_taller_grafico AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_taller_grafico)::text IS DISTINCT FROM (new.etapa_taller_grafico)::text)) EXECUTE FUNCTION notify_cambio_etapa_taller_grafico();

CREATE TRIGGER trigger_notify_cambio_etapa_instalaciones AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_instalaciones)::text IS DISTINCT FROM (new.etapa_instalaciones)::text)) EXECUTE FUNCTION notify_cambio_etapa_instalaciones();

CREATE TRIGGER trigger_notify_cambio_etapa_metalurgica AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_metalurgica)::text IS DISTINCT FROM (new.etapa_metalurgica)::text)) EXECUTE FUNCTION notify_cambio_etapa_metalurgica();

CREATE TRIGGER trigger_notify_cambio_etapa_taller_imprenta AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN (((old.etapa_taller_imprenta)::text IS DISTINCT FROM (new.etapa_taller_imprenta)::text)) EXECUTE FUNCTION notify_cambio_etapa_taller_imprenta();

CREATE TRIGGER trigger_notify_new_orden AFTER INSERT ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION notify_new_orden();

CREATE TRIGGER trigger_notify_operario_assignment AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN ((((old.operario_asignado IS NULL) OR (TRIM(BOTH FROM old.operario_asignado) <> TRIM(BOTH FROM new.operario_asignado))) AND (new.operario_asignado IS NOT NULL) AND (TRIM(BOTH FROM new.operario_asignado) <> ''::text))) EXECUTE FUNCTION notify_operario_assignment();

CREATE TRIGGER trigger_registrar_historial_movimiento AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN ((((old.estado)::text IS DISTINCT FROM (new.estado)::text) OR (TRIM(BOTH FROM COALESCE(old.operario_asignado, ''::character varying)) IS DISTINCT FROM TRIM(BOTH FROM COALESCE(new.operario_asignado, ''::character varying))) OR (old.sector IS DISTINCT FROM new.sector) OR ((old.prioridad)::text IS DISTINCT FROM (new.prioridad)::text))) EXECUTE FUNCTION registrar_historial_movimiento();

CREATE TRIGGER trigger_crear_factura_automatica_op AFTER UPDATE ON public.ordenes_trabajo FOR EACH ROW WHEN ((((new.entregado = true) AND ((old.entregado IS NULL) OR (old.entregado = false))) OR (((new.estado)::text = 'Finalizado'::text) AND ((old.estado)::text <> 'Finalizado'::text)))) EXECUTE FUNCTION crear_factura_automatica_op();

CREATE TRIGGER trigger_auto_asignar_operario BEFORE INSERT ON public.ordenes_trabajo FOR EACH ROW EXECUTE FUNCTION auto_asignar_operario();

CREATE TRIGGER trigger_habilitar_checklists_planilla_preliminar AFTER UPDATE OF planilla_preliminar ON public.ordenes_trabajo FOR EACH ROW WHEN ((new.es_ficha_no_op = true)) EXECUTE FUNCTION habilitar_checklists_planilla_preliminar();

CREATE TRIGGER trigger_update_pagos_updated_at BEFORE UPDATE ON public.pagos FOR EACH ROW EXECUTE FUNCTION update_pagos_updated_at();

CREATE TRIGGER trigger_actualizar_cxc_pago AFTER INSERT OR DELETE OR UPDATE ON public.pagos_cobros FOR EACH ROW EXECUTE FUNCTION actualizar_cxc_pendiente();

CREATE TRIGGER trigger_actualizar_cxp_pago AFTER INSERT OR DELETE OR UPDATE ON public.pagos_cobros FOR EACH ROW EXECUTE FUNCTION actualizar_cxp_pendiente();

CREATE TRIGGER trg_plotlab_sync_cobro_caja AFTER INSERT ON public.pagos_cobros FOR EACH ROW EXECUTE FUNCTION plotlab_sync_cobro_caja_trigger();

CREATE TRIGGER trg_bloquear_pagos_proveedores_demo BEFORE INSERT OR UPDATE ON public.pagos_proveedores FOR EACH ROW EXECUTE FUNCTION bloquear_pagos_proveedores_demo();

CREATE TRIGGER update_pedidos_clientes_updated_at BEFORE UPDATE ON public.pedidos_clientes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_portal_aviso_pedido_estado AFTER UPDATE OF estado ON public.pedidos_clientes FOR EACH ROW EXECUTE FUNCTION portal_aviso_pedido_estado();

CREATE TRIGGER update_pedidos_clientes_items_updated_at BEFORE UPDATE ON public.pedidos_clientes_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_pedido_compra_updated_at BEFORE UPDATE ON public.pedidos_compras FOR EACH ROW EXECUTE FUNCTION update_pedido_compra_updated_at();

CREATE TRIGGER trigger_generar_numero_pedido BEFORE INSERT ON public.pedidos_compras FOR EACH ROW WHEN (((new.numero_pedido IS NULL) OR ((new.numero_pedido)::text = ''::text))) EXECUTE FUNCTION generar_numero_pedido();

CREATE TRIGGER trigger_update_presupuesto_updated_at BEFORE UPDATE ON public.presupuestos FOR EACH ROW EXECUTE FUNCTION update_proveedor_updated_at();

CREATE TRIGGER trigger_actualizar_estadisticas_proveedor AFTER UPDATE ON public.presupuestos FOR EACH ROW EXECUTE FUNCTION actualizar_estadisticas_proveedor();

CREATE TRIGGER trg_portal_aviso_presupuesto_estado AFTER UPDATE OF estado ON public.presupuestos_clientes FOR EACH ROW EXECUTE FUNCTION portal_aviso_presupuesto_estado();

CREATE TRIGGER trg_presupuestos_ventas_auditoria_insert AFTER INSERT ON public.presupuestos_ventas FOR EACH ROW EXECUTE FUNCTION trg_presupuestos_ventas_auditoria_insert();

CREATE TRIGGER trg_set_updated_at_protocolos_bases BEFORE UPDATE ON public.protocolos_bases FOR EACH ROW EXECUTE FUNCTION set_updated_at_protocolos_bases();

CREATE TRIGGER trigger_update_proveedor_updated_at BEFORE UPDATE ON public.proveedores FOR EACH ROW EXECUTE FUNCTION update_proveedor_updated_at();

CREATE TRIGGER trigger_update_proveedor_producto_updated_at BEFORE UPDATE ON public.proveedores_productos FOR EACH ROW EXECUTE FUNCTION update_proveedor_updated_at();

CREATE TRIGGER trigger_registrar_cambio_precio AFTER UPDATE ON public.proveedores_productos FOR EACH ROW EXECUTE FUNCTION registrar_cambio_precio();

CREATE TRIGGER update_registros_vehiculos_updated_at BEFORE UPDATE ON public.registros_salidas_vehiculos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_registro_salida_vehiculo_disponible BEFORE INSERT ON public.registros_salidas_vehiculos FOR EACH ROW EXECUTE FUNCTION registro_salida_solo_vehiculo_disponible();

CREATE TRIGGER trg_registro_salida_reserva_aprobada BEFORE INSERT ON public.registros_salidas_vehiculos FOR EACH ROW EXECUTE FUNCTION registro_salida_respeta_reserva_aprobada();

CREATE TRIGGER update_reservas_vehiculos_flota_updated_at BEFORE UPDATE ON public.reservas_vehiculos_flota FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_tarea_subitems_set_updated_at BEFORE UPDATE ON public.tarea_subitems FOR EACH ROW EXECUTE FUNCTION tarea_subitems_set_updated_at();

CREATE TRIGGER trg_sync_totem_solicitud_detalle AFTER INSERT OR UPDATE OF solicitud_id, payload ON public.totem_impresion_checkouts FOR EACH ROW EXECUTE FUNCTION sync_totem_solicitud_detalle_from_checkout();

CREATE TRIGGER trg_totem_impresion_notify_extra AFTER INSERT OR UPDATE OF estado_pago ON public.totem_impresion_solicitudes FOR EACH ROW EXECUTE FUNCTION trg_totem_impresion_notify_extra();

CREATE TRIGGER trg_totem_solicitud_sync_venta_caja AFTER INSERT OR UPDATE OF id_venta, estado_pago, mp_payment_id ON public.totem_impresion_solicitudes FOR EACH ROW EXECUTE FUNCTION trg_totem_solicitud_sync_venta_caja();

CREATE TRIGGER update_vehiculos_updated_at BEFORE UPDATE ON public.vehiculos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_plotlab_sync_venta_caja AFTER INSERT OR UPDATE OF estado_pago, metodo_pago, valor_total, monto_pagado, caja_slug_cobro, fecha_venta ON public.ventas FOR EACH ROW EXECUTE FUNCTION plotlab_sync_venta_caja_trigger();

CREATE TRIGGER trg_ventas_asignar_numero BEFORE INSERT ON public.ventas FOR EACH ROW EXECUTE FUNCTION ventas_asignar_numero();

CREATE TRIGGER trg_ventas_cc_habilitada BEFORE INSERT OR UPDATE OF metodo_pago, id_cliente ON public.ventas FOR EACH ROW EXECUTE FUNCTION ventas_bloquear_cc_sin_habilitar();

CREATE TRIGGER trg_venta_totem_caja_admin BEFORE INSERT OR UPDATE OF nombre_vendedor, observaciones, caja_slug_cobro ON public.ventas FOR EACH ROW EXECUTE FUNCTION trg_venta_totem_caja_admin();

CREATE TRIGGER trg_ventas_detectar_origen BEFORE INSERT OR UPDATE OF observaciones ON public.ventas FOR EACH ROW EXECUTE FUNCTION ventas_detectar_origen();

CREATE TRIGGER trg_cc_venta_movimiento AFTER INSERT OR UPDATE OF id_cliente, metodo_pago, valor_total, fecha_venta, estado_pago, comprobante_pago_url, numero_venta ON public.ventas FOR EACH ROW EXECUTE FUNCTION cc_trigger_venta_movimiento();

CREATE TRIGGER trg_cc_venta_movimiento_del AFTER DELETE ON public.ventas FOR EACH ROW EXECUTE FUNCTION cc_trigger_venta_movimiento();

alter table public.articulos_empresa_composicion enable row level security;

alter table public.asientos_contables enable row level security;

alter table public.asientos_detalle enable row level security;

alter table public.asistencia enable row level security;

alter table public.atencion_conversaciones enable row level security;

alter table public.atencion_reclamos enable row level security;

alter table public.atencion_satisfaccion_encuestas enable row level security;

alter table public.atencion_satisfaccion_entrega enable row level security;

alter table public.ausencias enable row level security;

alter table public.cafes_registros enable row level security;

alter table public.capacitaciones enable row level security;

alter table public.capacitaciones_inscripciones enable row level security;

alter table public.carritos_clientes enable row level security;

alter table public.carritos_clientes_items enable row level security;

alter table public.cc_config enable row level security;

alter table public.cc_cuenta_movimientos enable row level security;

alter table public.cc_scoring_historial enable row level security;

alter table public.citas_asesor_tecnico enable row level security;

alter table public.clasificaciones_ia enable row level security;

alter table public.cliente_solicitudes_registro enable row level security;

alter table public.clientes_cuenta_corriente enable row level security;

alter table public.clientes_web enable row level security;

alter table public.comisiones_config enable row level security;

alter table public.comisiones_liquidacion_items enable row level security;

alter table public.comisiones_liquidaciones enable row level security;

alter table public.comisiones_vendedores enable row level security;

alter table public.comisiones_ventas enable row level security;

alter table public.configuracion_afip enable row level security;

alter table public.configuracion_condiciones_venta enable row level security;

alter table public.configuracion_precios_ventas enable row level security;

alter table public.configuracion_sistema enable row level security;

alter table public.configuracion_sistema_historial enable row level security;

alter table public.control_caja_arqueos enable row level security;

alter table public.control_caja_cajas enable row level security;

alter table public.control_caja_cierres enable row level security;

alter table public.control_caja_concil_banco enable row level security;

alter table public.control_caja_concil_mp enable row level security;

alter table public.control_caja_diferencias enable row level security;

alter table public.control_caja_egreso_solicitudes enable row level security;

alter table public.control_caja_movimientos enable row level security;

alter table public.control_caja_planillas enable row level security;

alter table public.control_caja_transferencia_lotes enable row level security;

alter table public.control_caja_traspasos enable row level security;

alter table public.costos_op enable row level security;

alter table public.cuentas_bancarias enable row level security;

alter table public.cuentas_por_cobrar enable row level security;

alter table public.cuentas_por_pagar enable row level security;

alter table public.deuda_cc_proveedores enable row level security;

alter table public.deudas_proveedores enable row level security;

alter table public.envios_archivos_qr enable row level security;

alter table public.erp_alertas_cxp enable row level security;

alter table public.erp_asientos_modelo enable row level security;

alter table public.erp_asientos_modelo_detalle enable row level security;

alter table public.erp_cheques enable row level security;

alter table public.erp_cheques_historial enable row level security;

alter table public.erp_clientes_relacionados enable row level security;

alter table public.erp_cobrador_clientes enable row level security;

alter table public.erp_cobradores enable row level security;

alter table public.erp_compromisos enable row level security;

alter table public.erp_compromisos_vencimientos enable row level security;

alter table public.erp_gastos enable row level security;

alter table public.erp_gastos_categorias enable row level security;

alter table public.erp_gastos_fijos enable row level security;

alter table public.erp_gastos_movimientos enable row level security;

alter table public.erp_indices_inflacion enable row level security;

alter table public.erp_liquidaciones_iva enable row level security;

alter table public.erp_periodos_contables enable row level security;

alter table public.erp_presupuestos enable row level security;

alter table public.erp_retenciones enable row level security;

alter table public.etiquetas_disponibles enable row level security;

alter table public.evaluaciones enable row level security;

alter table public.evaluaciones_criterios enable row level security;

alter table public.facturas_compra enable row level security;

alter table public.facturas_compra_items enable row level security;

alter table public.facturas_items enable row level security;

alter table public.facturas_venta enable row level security;

alter table public.firmas_entrega_cliente enable row level security;

alter table public.historial_movimientos enable row level security;

alter table public.horarios_empleados enable row level security;

alter table public.ia_acciones_confirmadas enable row level security;

alter table public.ia_uso enable row level security;

alter table public.inventario_sector enable row level security;

alter table public.libro_actas_sectores enable row level security;

alter table public.menu_descuentos_beneficio_comida enable row level security;

alter table public.menu_intercambios_turno enable row level security;

alter table public.menu_platos enable row level security;

alter table public.menu_selecciones enable row level security;

alter table public.menus_diarios enable row level security;

alter table public.metalurgica_inventario_herramientas enable row level security;

alter table public.metalurgica_inventario_movimientos enable row level security;

alter table public.movimientos_bancarios enable row level security;

alter table public.movimientos_proveedores enable row level security;

alter table public.notificaciones_clientes enable row level security;

alter table public.oportunidades_venta enable row level security;

alter table public.ordenes_trabajo enable row level security;

alter table public.pagos enable row level security;

alter table public.pagos_cobros enable row level security;

alter table public.pagos_proveedores enable row level security;

alter table public.plan_cuentas enable row level security;

alter table public.platform_page_views enable row level security;

alter table public.platform_sessions enable row level security;

alter table public.plotai_sprint_snapshots enable row level security;

alter table public.preferencias_clientes enable row level security;

alter table public.presupuestos_ventas_auditoria enable row level security;

alter table public.protocolos_bases enable row level security;

alter table public.pruebas_asignaciones enable row level security;

alter table public.pruebas_conocimiento enable row level security;

alter table public.pruebas_preguntas enable row level security;

alter table public.pruebas_respuestas enable row level security;

alter table public.registros_salidas_vehiculos enable row level security;

alter table public.remitos enable row level security;

alter table public.remitos_cai enable row level security;

alter table public.remitos_items enable row level security;

alter table public.reservas_vehiculos_flota enable row level security;

alter table public.rrhh_clima_encuestas enable row level security;

alter table public.rrhh_clima_preguntas enable row level security;

alter table public.rrhh_clima_respuestas enable row level security;

alter table public.rrhh_doc_items enable row level security;

alter table public.rrhh_doc_lotes enable row level security;

alter table public.rrhh_facial_descriptores enable row level security;

alter table public.rrhh_facial_fotos_extra enable row level security;

alter table public.rrhh_facial_indice_meta enable row level security;

alter table public.rrhh_libro_sueldos enable row level security;

alter table public.rrhh_libro_sueldos_items enable row level security;

alter table public.rrhh_liquidacion_deudas enable row level security;

alter table public.rrhh_liquidacion_lineas enable row level security;

alter table public.rrhh_liquidacion_pagos enable row level security;

alter table public.rrhh_liquidacion_periodos enable row level security;

alter table public.rrhh_medicina_registros enable row level security;

alter table public.rrhh_novedades enable row level security;

alter table public.rrhh_onboarding_instancias enable row level security;

alter table public.rrhh_onboarding_items enable row level security;

alter table public.rrhh_onboarding_plantillas enable row level security;

alter table public.rrhh_onboarding_progreso enable row level security;

alter table public.rrhh_postulaciones enable row level security;

alter table public.rrhh_puestos enable row level security;

alter table public.rrhh_reloj_reportes_semanales enable row level security;

alter table public.rrhh_sabado_medio enable row level security;

alter table public.rrhh_solicitudes_he enable row level security;

alter table public.rrhh_sueldo_fichas enable row level security;

alter table public.rrhh_turnos_rotacion enable row level security;

alter table public.rrhh_turnos_rotacion_asignados enable row level security;

alter table public.rrhh_turnos_rotacion_slots enable row level security;

alter table public.rrhh_vacaciones_ajustes enable row level security;

alter table public.saldos_favor_clientes enable row level security;

alter table public.saldos_favor_movimientos enable row level security;

alter table public.seguimientos_venta enable row level security;

alter table public.solicitudes_alta_cliente enable row level security;

alter table public.solicitudes_atencion_chat enable row level security;

alter table public.solicitudes_permisos enable row level security;

alter table public.stock_depositos enable row level security;

alter table public.stock_saldo_deposito enable row level security;

alter table public.turnos enable row level security;

alter table public.usuarios enable row level security;

alter table public.usuarios_bajas_log enable row level security;

alter table public.vehiculos enable row level security;

alter table public.ventas enable row level security;

alter table public.ventas_actividades enable row level security;

alter table public.ventas_auditoria enable row level security;

alter table public.ventas_campana_destinatarios enable row level security;

alter table public.ventas_campanas enable row level security;

alter table public.ventas_items enable row level security;

alter table public.ventas_metas enable row level security;

alter table public.ventas_tareas_ia enable row level security;

alter table public.work_pool_job_events enable row level security;

alter table public.work_pool_jobs enable row level security;

alter table public.work_pool_ledger enable row level security;

alter table public.work_pool_operario_notas enable row level security;

alter table public.work_pool_pricing_rules enable row level security;

alter table public.work_pool_profiles enable row level security;

alter table public.work_pool_solicitudes enable row level security;

alter table public.work_pool_valoraciones enable row level security;

create policy "Allow public deletes" on storage.objects as PERMISSIVE for DELETE to public using ((bucket_id = 'archivos'::text));

create policy "Allow public reads" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'archivos'::text));

create policy "Allow public updates" on storage.objects as PERMISSIVE for UPDATE to public using ((bucket_id = 'archivos'::text)) with check ((bucket_id = 'archivos'::text));

create policy "Allow public uploads" on storage.objects as PERMISSIVE for INSERT to public with check ((bucket_id = 'archivos'::text));

create policy "Briefs publicos read" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'briefs-publicos'::text));

create policy "Briefs publicos upload" on storage.objects as PERMISSIVE for INSERT to public with check ((bucket_id = 'briefs-publicos'::text));

create policy "Pedidos clientes upload publico" on storage.objects as PERMISSIVE for INSERT to public with check ((bucket_id = 'pedidos-clientes'::text));

create policy "Permitir actualización de fotos de legajos" on storage.objects as PERMISSIVE for UPDATE to public using (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text))) with check (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));

create policy "Permitir eliminación de fotos de legajos" on storage.objects as PERMISSIVE for DELETE to public using (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));

create policy "Permitir lectura de fotos de legajos" on storage.objects as PERMISSIVE for SELECT to authenticated using ((bucket_id = 'legajos'::text));

create policy "Permitir lectura pública de fotos de legajos" on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'legajos'::text));

create policy "Permitir subida de fotos de legajos" on storage.objects as PERMISSIVE for INSERT to public with check (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));

create policy cc_documentos_insert on storage.objects as PERMISSIVE for INSERT to anon,authenticated with check ((bucket_id = 'cc-documentos'::text));

create policy ordenes_trabajo_anon_insert on public.ordenes_trabajo as PERMISSIVE for INSERT to anon with check (true);

create policy ordenes_trabajo_anon_select on public.ordenes_trabajo as PERMISSIVE for SELECT to anon using (true);

create policy ordenes_trabajo_anon_update on public.ordenes_trabajo as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy historial_movimientos_anon_insert on public.historial_movimientos as PERMISSIVE for INSERT to anon with check (true);

create policy historial_movimientos_anon_select on public.historial_movimientos as PERMISSIVE for SELECT to anon using (true);

create policy historial_movimientos_anon_update on public.historial_movimientos as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy "Permitir actualización de actas propias o por admin" on public.libro_actas_sectores as PERMISSIVE for UPDATE to public using (true);

create policy "Permitir creación de actas a usuarios autenticados" on public.libro_actas_sectores as PERMISSIVE for INSERT to public with check (true);

create policy "Permitir eliminación de actas propias o por admin" on public.libro_actas_sectores as PERMISSIVE for DELETE to public using (true);

create policy "Permitir lectura de actas a usuarios autenticados" on public.libro_actas_sectores as PERMISSIVE for SELECT to public using (true);

create policy "Enable delete for authenticated users" on public.horarios_empleados as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.horarios_empleados as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.horarios_empleados as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.horarios_empleados as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.turnos as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.turnos as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.turnos as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.turnos as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.ausencias as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.ausencias as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.ausencias as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.ausencias as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.asistencia as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.asistencia as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.asistencia as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.asistencia as PERMISSIVE for UPDATE to public using (true);

create policy "Usuarios autenticados pueden insertar/actualizar preferencias" on public.preferencias_clientes as PERMISSIVE for ALL to authenticated using (true) with check (true);

create policy "Usuarios autenticados pueden leer preferencias" on public.preferencias_clientes as PERMISSIVE for SELECT to authenticated using (true);

create policy "Enable delete for authenticated users" on public.capacitaciones as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.capacitaciones as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for all authenticated users" on public.capacitaciones as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.capacitaciones as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.capacitaciones_inscripciones as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.capacitaciones_inscripciones as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for all authenticated users" on public.capacitaciones_inscripciones as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.capacitaciones_inscripciones as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.evaluaciones as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.evaluaciones as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.evaluaciones as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.evaluaciones as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.evaluaciones_criterios as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.evaluaciones_criterios as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.evaluaciones_criterios as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.evaluaciones_criterios as PERMISSIVE for UPDATE to public using (true);

create policy "Enable delete for authenticated users" on public.solicitudes_permisos as PERMISSIVE for DELETE to public using (true);

create policy "Enable insert for authenticated users" on public.solicitudes_permisos as PERMISSIVE for INSERT to public with check (true);

create policy "Enable read access for authenticated users" on public.solicitudes_permisos as PERMISSIVE for SELECT to public using (true);

create policy "Enable update for authenticated users" on public.solicitudes_permisos as PERMISSIVE for UPDATE to public using (true);

create policy "RRHH y Admin pueden actualizar menús" on public.menus_diarios as PERMISSIVE for UPDATE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));

create policy "RRHH y Admin pueden crear menús" on public.menus_diarios as PERMISSIVE for INSERT to public with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));

create policy "RRHH y Admin pueden eliminar menús" on public.menus_diarios as PERMISSIVE for DELETE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));

create policy "Todos pueden ver menús" on public.menus_diarios as PERMISSIVE for SELECT to public using (true);

create policy "RRHH y Admin pueden crear platos" on public.menu_platos as PERMISSIVE for INSERT to public with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));

create policy "RRHH y Admin pueden eliminar platos" on public.menu_platos as PERMISSIVE for DELETE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));

create policy "Todos pueden ver platos" on public.menu_platos as PERMISSIVE for SELECT to public using (true);

create policy "Usuarios pueden actualizar sus selecciones" on public.menu_selecciones as PERMISSIVE for UPDATE to public using ((id_usuario = ((auth.uid())::text)::integer));

create policy "Usuarios pueden crear selecciones" on public.menu_selecciones as PERMISSIVE for INSERT to public with check ((id_usuario = ((auth.uid())::text)::integer));

create policy "Usuarios pueden eliminar sus selecciones" on public.menu_selecciones as PERMISSIVE for DELETE to public using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));

create policy "Usuarios pueden ver sus selecciones" on public.menu_selecciones as PERMISSIVE for SELECT to public using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));

create policy "Permitir acceso a oportunidades para usuarios autenticados" on public.oportunidades_venta as PERMISSIVE for ALL to public using (true) with check (true);

create policy "Permitir acceso a ventas para usuarios autenticados" on public.ventas as PERMISSIVE for ALL to public using (true) with check (true);

create policy ventas_select_anon on public.ventas as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "Permitir acceso a seguimientos para usuarios autenticados" on public.seguimientos_venta as PERMISSIVE for ALL to public using (true) with check (true);

create policy "Permitir acceso a items de venta para usuarios autenticados" on public.ventas_items as PERMISSIVE for ALL to public using (true) with check (true);

create policy ventas_items_select_anon on public.ventas_items as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "Solo admin y caja pueden modificar vehículos" on public.vehiculos as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND (usuarios.rol = ANY (ARRAY['administracion'::text, 'caja'::text, 'gerencia'::text]))))));

create policy "Todos pueden ver vehículos" on public.vehiculos as PERMISSIVE for SELECT to authenticated using (true);

create policy "anon puede actualizar vehículos estado parque" on public.vehiculos as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy "anon puede borrar vehículos" on public.vehiculos as PERMISSIVE for DELETE to anon using (true);

create policy "anon puede leer vehículos" on public.vehiculos as PERMISSIVE for SELECT to anon using (true);

create policy "Todos pueden actualizar sus propios registros" on public.registros_salidas_vehiculos as PERMISSIVE for UPDATE to authenticated using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND (usuarios.rol = ANY (ARRAY['administracion'::text, 'caja'::text, 'gerencia'::text])))))));

create policy "Todos pueden crear registros de salidas" on public.registros_salidas_vehiculos as PERMISSIVE for INSERT to authenticated with check (true);

create policy "Todos pueden ver registros de salidas" on public.registros_salidas_vehiculos as PERMISSIVE for SELECT to authenticated using (true);

create policy "anon puede actualizar registros salidas" on public.registros_salidas_vehiculos as PERMISSIVE for UPDATE to anon using (true);

create policy "anon puede insertar registros salidas" on public.registros_salidas_vehiculos as PERMISSIVE for INSERT to anon with check (true);

create policy "anon puede leer registros salidas" on public.registros_salidas_vehiculos as PERMISSIVE for SELECT to anon using (true);

create policy erp_plan_cuentas_all on public.plan_cuentas as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy erp_asientos_contables_all on public.asientos_contables as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy erp_asientos_detalle_all on public.asientos_detalle as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy facturas_venta_select_anon on public.facturas_venta as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy facturas_items_select_anon on public.facturas_items as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy erp_costos_op_all on public.costos_op as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy cxc_select_anon on public.cuentas_por_cobrar as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy cxp_select_anon on public.cuentas_por_pagar as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy pagos_cobros_select_anon on public.pagos_cobros as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy clientes_cc_select_anon on public.clientes_cuenta_corriente as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy firmas_entrega_cliente_anon_insert on public.firmas_entrega_cliente as PERMISSIVE for INSERT to anon with check (true);

create policy firmas_entrega_cliente_anon_select on public.firmas_entrega_cliente as PERMISSIVE for SELECT to anon using (true);

create policy firmas_entrega_cliente_anon_update on public.firmas_entrega_cliente as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy firmas_entrega_cliente_auth_select on public.firmas_entrega_cliente as PERMISSIVE for SELECT to authenticated using (true);

create policy "Allow anon select etiquetas" on public.etiquetas_disponibles as PERMISSIVE for SELECT to anon using (true);

create policy "Allow anon write etiquetas" on public.etiquetas_disponibles as PERMISSIVE for ALL to anon using (true) with check (true);

create policy protocolos_bases_select_authenticated on public.protocolos_bases as PERMISSIVE for SELECT to authenticated using (true);

create policy protocolos_bases_select_public on public.protocolos_bases as PERMISSIVE for SELECT to public using (true);

create policy usuarios_bajas_log_select on public.usuarios_bajas_log as PERMISSIVE for SELECT to public using (true);

create policy "anon actualiza reservas flota" on public.reservas_vehiculos_flota as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy "anon inserta reservas flota" on public.reservas_vehiculos_flota as PERMISSIVE for INSERT to anon with check (true);

create policy "anon lee reservas flota" on public.reservas_vehiculos_flota as PERMISSIVE for SELECT to anon using (true);

create policy atencion_satisfaccion_select_anon_authenticated on public.atencion_satisfaccion_encuestas as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "Allow anon select cuentas bancarias" on public.cuentas_bancarias as PERMISSIVE for SELECT to anon using (true);

create policy "Allow anon write cuentas bancarias" on public.cuentas_bancarias as PERMISSIVE for ALL to anon using (true) with check (true);

create policy "facturas_compra escritura" on public.facturas_compra as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "facturas_compra lectura" on public.facturas_compra as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "facturas_compra_items escritura" on public.facturas_compra_items as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "facturas_compra_items lectura" on public.facturas_compra_items as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy plotai_sprint_snapshots_all on public.plotai_sprint_snapshots as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "stock_depositos all" on public.stock_depositos as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "stock_saldo_deposito all" on public.stock_saldo_deposito as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy metal_inv_h_all_anon on public.metalurgica_inventario_herramientas as PERMISSIVE for ALL to anon using (true) with check (true);

create policy metal_inv_h_all_auth on public.metalurgica_inventario_herramientas as PERMISSIVE for ALL to authenticated using (true) with check (true);

create policy metal_inv_m_all_anon on public.metalurgica_inventario_movimientos as PERMISSIVE for ALL to anon using (true) with check (true);

create policy metal_inv_m_all_auth on public.metalurgica_inventario_movimientos as PERMISSIVE for ALL to authenticated using (true) with check (true);

create policy erp_gastos_delete_anon on public.erp_gastos as PERMISSIVE for DELETE to anon using (true);

create policy erp_gastos_delete_auth on public.erp_gastos as PERMISSIVE for DELETE to authenticated using (true);

create policy erp_gastos_insert_anon on public.erp_gastos as PERMISSIVE for INSERT to anon with check (true);

create policy erp_gastos_insert_auth on public.erp_gastos as PERMISSIVE for INSERT to authenticated with check (true);

create policy erp_gastos_select_anon on public.erp_gastos as PERMISSIVE for SELECT to anon using (true);

create policy erp_gastos_select_auth on public.erp_gastos as PERMISSIVE for SELECT to authenticated using (true);

create policy erp_gastos_update_anon on public.erp_gastos as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy erp_gastos_update_auth on public.erp_gastos as PERMISSIVE for UPDATE to authenticated using (true) with check (true);

create policy erp_gastos_cat_insert_anon on public.erp_gastos_categorias as PERMISSIVE for INSERT to anon with check (true);

create policy erp_gastos_cat_insert_auth on public.erp_gastos_categorias as PERMISSIVE for INSERT to authenticated with check (true);

create policy erp_gastos_cat_select_anon on public.erp_gastos_categorias as PERMISSIVE for SELECT to anon using (true);

create policy erp_gastos_cat_select_auth on public.erp_gastos_categorias as PERMISSIVE for SELECT to authenticated using (true);

create policy rrhh_novedades_delete on public.rrhh_novedades as PERMISSIVE for DELETE to public using (true);

create policy rrhh_novedades_insert on public.rrhh_novedades as PERMISSIVE for INSERT to public with check (true);

create policy rrhh_novedades_select on public.rrhh_novedades as PERMISSIVE for SELECT to public using (true);

create policy rrhh_novedades_update on public.rrhh_novedades as PERMISSIVE for UPDATE to public using (true) with check (true);

create policy atencion_satisfaccion_entrega_select on public.atencion_satisfaccion_entrega as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_concil_mp_select on public.control_caja_concil_mp as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_concil_banco_select on public.control_caja_concil_banco as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_cajas_select on public.control_caja_cajas as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_arqueos_select on public.control_caja_arqueos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_movimientos_select on public.control_caja_movimientos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_planillas_select on public.control_caja_planillas as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_lotes_select on public.control_caja_transferencia_lotes as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_egreso_sol_select on public.control_caja_egreso_solicitudes as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_traspasos_select on public.control_caja_traspasos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy rrhh_postulaciones_insert on public.rrhh_postulaciones as PERMISSIVE for INSERT to public with check (true);

create policy rrhh_postulaciones_select on public.rrhh_postulaciones as PERMISSIVE for SELECT to public using (true);

create policy rrhh_postulaciones_update on public.rrhh_postulaciones as PERMISSIVE for UPDATE to public using (true) with check (true);

create policy menu_desc_beneficio_delete on public.menu_descuentos_beneficio_comida as PERMISSIVE for DELETE to public using (true);

create policy menu_desc_beneficio_insert on public.menu_descuentos_beneficio_comida as PERMISSIVE for INSERT to public with check (true);

create policy menu_desc_beneficio_select on public.menu_descuentos_beneficio_comida as PERMISSIVE for SELECT to public using (true);

create policy rrhh_reloj_reportes_all on public.rrhh_reloj_reportes_semanales as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_pricing_rules_all on public.work_pool_pricing_rules as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_profiles_all on public.work_pool_profiles as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_jobs_all on public.work_pool_jobs as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_ledger_all on public.work_pool_ledger as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_job_events_all on public.work_pool_job_events as PERMISSIVE for ALL to public using (true) with check (true);

create policy work_pool_solicitudes_all on public.work_pool_solicitudes as PERMISSIVE for ALL to public using (true) with check (true);

create policy configuracion_precios_ventas_anon_all on public.configuracion_precios_ventas as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy deuda_cc_proveedores_all on public.deuda_cc_proveedores as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy deudas_proveedores_select_anon on public.deudas_proveedores as PERMISSIVE for SELECT to anon using (true);

create policy deudas_proveedores_select_authenticated on public.deudas_proveedores as PERMISSIVE for SELECT to authenticated using (true);

create policy movimientos_proveedores_select_anon on public.movimientos_proveedores as PERMISSIVE for SELECT to anon using (true);

create policy movimientos_proveedores_select_authenticated on public.movimientos_proveedores as PERMISSIVE for SELECT to authenticated using (true);

create policy pagos_proveedores_select_anon on public.pagos_proveedores as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy configuracion_condiciones_venta_anon_all on public.configuracion_condiciones_venta as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy rrhh_clima_encuestas_all on public.rrhh_clima_encuestas as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_clima_preguntas_all on public.rrhh_clima_preguntas as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_clima_respuestas_all on public.rrhh_clima_respuestas as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_liquidacion_periodos_all on public.rrhh_liquidacion_periodos as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_liquidacion_lineas_all on public.rrhh_liquidacion_lineas as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_vacaciones_ajustes_all on public.rrhh_vacaciones_ajustes as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_medicina_registros_all on public.rrhh_medicina_registros as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_onboarding_plantillas_all on public.rrhh_onboarding_plantillas as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_onboarding_items_all on public.rrhh_onboarding_items as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_onboarding_instancias_all on public.rrhh_onboarding_instancias as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_onboarding_progreso_all on public.rrhh_onboarding_progreso as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_puestos_all on public.rrhh_puestos as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_doc_lotes_all on public.rrhh_doc_lotes as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_doc_items_all on public.rrhh_doc_items as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_sabado_medio_delete on public.rrhh_sabado_medio as PERMISSIVE for DELETE to anon,authenticated using (true);

create policy rrhh_sabado_medio_insert on public.rrhh_sabado_medio as PERMISSIVE for INSERT to anon,authenticated with check (true);

create policy rrhh_sabado_medio_select on public.rrhh_sabado_medio as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy rrhh_sabado_medio_update on public.rrhh_sabado_medio as PERMISSIVE for UPDATE to anon,authenticated using (true) with check (true);

create policy rrhh_solicitudes_he_insert on public.rrhh_solicitudes_he as PERMISSIVE for INSERT to authenticated with check (true);

create policy rrhh_solicitudes_he_select on public.rrhh_solicitudes_he as PERMISSIVE for SELECT to authenticated using (true);

create policy rrhh_solicitudes_he_update on public.rrhh_solicitudes_he as PERMISSIVE for UPDATE to authenticated using (true);

create policy work_pool_valoraciones_all on public.work_pool_valoraciones as PERMISSIVE for ALL to public using (true) with check (true);

create policy presupuestos_ventas_auditoria_select on public.presupuestos_ventas_auditoria as PERMISSIVE for SELECT to public using (true);

create policy ventas_auditoria_select on public.ventas_auditoria as PERMISSIVE for SELECT to public using (true);

create policy rrhh_libro_sueldos_all on public.rrhh_libro_sueldos as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_libro_sueldos_items_all on public.rrhh_libro_sueldos_items as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_sueldo_fichas_all on public.rrhh_sueldo_fichas as PERMISSIVE for ALL to public using (true) with check (true);

create policy articulos_empresa_composicion_all_anon on public.articulos_empresa_composicion as PERMISSIVE for ALL to anon using (true) with check (true);

create policy articulos_empresa_composicion_all_auth on public.articulos_empresa_composicion as PERMISSIVE for ALL to authenticated using (true) with check (true);

create policy "erp_retenciones acceso" on public.erp_retenciones as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_liquidaciones_iva acceso" on public.erp_liquidaciones_iva as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_periodos_contables acceso" on public.erp_periodos_contables as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_cheques acceso" on public.erp_cheques as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_cheques_historial acceso" on public.erp_cheques_historial as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_cobradores acceso" on public.erp_cobradores as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_cobrador_clientes acceso" on public.erp_cobrador_clientes as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_asientos_modelo acceso" on public.erp_asientos_modelo as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_asientos_modelo_detalle acceso" on public.erp_asientos_modelo_detalle as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_indices_inflacion acceso" on public.erp_indices_inflacion as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_clientes_relacionados acceso" on public.erp_clientes_relacionados as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy inventario_sector_all_anon on public.inventario_sector as PERMISSIVE for ALL to anon using (true) with check (true);

create policy inventario_sector_all_auth on public.inventario_sector as PERMISSIVE for ALL to authenticated using (true) with check (true);

create policy rrhh_turnos_rotacion_all on public.rrhh_turnos_rotacion as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy rrhh_turnos_rotacion_slots_all on public.rrhh_turnos_rotacion_slots as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy rrhh_turnos_rotacion_asignados_all on public.rrhh_turnos_rotacion_asignados as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy rrhh_liquidacion_pagos_all on public.rrhh_liquidacion_pagos as PERMISSIVE for ALL to public using (true) with check (true);

create policy rrhh_liquidacion_deudas_all on public.rrhh_liquidacion_deudas as PERMISSIVE for ALL to public using (true) with check (true);

create policy remitos_select_anon on public.remitos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy remitos_items_select_anon on public.remitos_items as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "erp_gastos_fijos acceso" on public.erp_gastos_fijos as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy remitos_cai_select on public.remitos_cai as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy saldos_favor_clientes_select on public.saldos_favor_clientes as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy saldos_favor_movimientos_select on public.saldos_favor_movimientos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "erp_gastos_movimientos acceso" on public.erp_gastos_movimientos as PERMISSIVE for ALL to public using (true) with check (true);

create policy "erp_compromisos acceso" on public.erp_compromisos as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_compromisos_vencimientos acceso" on public.erp_compromisos_vencimientos as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "erp_presupuestos acceso" on public.erp_presupuestos as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy pagos_select_anon on public.pagos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy movimientos_bancarios_select_anon on public.movimientos_bancarios as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_cierres_all on public.control_caja_cierres as PERMISSIVE for ALL to public using (true) with check (true);

create policy control_caja_cierres_select on public.control_caja_cierres as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy control_caja_diferencias_all on public.control_caja_diferencias as PERMISSIVE for ALL to public using (true) with check (true);

create policy control_caja_diferencias_select on public.control_caja_diferencias as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy atencion_conv_anon_insert on public.atencion_conversaciones as PERMISSIVE for INSERT to anon with check (true);

create policy atencion_conv_anon_select on public.atencion_conversaciones as PERMISSIVE for SELECT to anon using (true);

create policy atencion_conv_anon_update on public.atencion_conversaciones as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy atencion_conv_insert on public.atencion_conversaciones as PERMISSIVE for INSERT to authenticated with check (true);

create policy atencion_conv_select on public.atencion_conversaciones as PERMISSIVE for SELECT to authenticated using (true);

create policy atencion_conv_update on public.atencion_conversaciones as PERMISSIVE for UPDATE to authenticated using (true) with check (true);

create policy atencion_reclamos_insert on public.atencion_reclamos as PERMISSIVE for INSERT to authenticated with check (true);

create policy atencion_reclamos_select on public.atencion_reclamos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy atencion_reclamos_update on public.atencion_reclamos as PERMISSIVE for UPDATE to anon,authenticated using (true) with check (true);

create policy "anon puede leer cc config" on public.cc_config as PERMISSIVE for SELECT to anon using (true);

create policy cc_config_select on public.cc_config as PERMISSIVE for SELECT to authenticated using (true);

create policy cc_config_update on public.cc_config as PERMISSIVE for UPDATE to authenticated using (true);

create policy cc_movimientos_select_anon on public.cc_cuenta_movimientos as PERMISSIVE for SELECT to anon,authenticated using (true);

create policy "anon puede leer cc scoring historial" on public.cc_scoring_historial as PERMISSIVE for SELECT to anon using (true);

create policy cc_scoring_hist_insert on public.cc_scoring_historial as PERMISSIVE for INSERT to authenticated with check (true);

create policy cc_scoring_hist_select on public.cc_scoring_historial as PERMISSIVE for SELECT to authenticated using (true);

create policy cliente_solicitudes_registro_anon_insert on public.cliente_solicitudes_registro as PERMISSIVE for INSERT to anon with check (true);

create policy cliente_solicitudes_registro_anon_select on public.cliente_solicitudes_registro as PERMISSIVE for SELECT to anon using (true);

create policy cliente_solicitudes_registro_anon_update on public.cliente_solicitudes_registro as PERMISSIVE for UPDATE to anon using (true) with check (true);

create policy erp_alertas_cxp_all on public.erp_alertas_cxp as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);

create policy "Deny direct access" on public.notificaciones_clientes as PERMISSIVE for ALL to public using (false) with check (false);

create policy solicitudes_atencion_chat_insert on public.solicitudes_atencion_chat as PERMISSIVE for INSERT to anon,authenticated with check (true);

create policy solicitudes_atencion_chat_select on public.solicitudes_atencion_chat as PERMISSIVE for SELECT to authenticated using (true);

create policy work_pool_operario_notas_all on public.work_pool_operario_notas as PERMISSIVE for ALL to public using (true) with check (true);

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_enviadas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_enviadas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_enviadas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_vencimiento to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_vencimiento to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alertas_vencimiento to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.archivos_adjuntos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.archivos_adjuntos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.archivos_adjuntos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_composicion to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_composicion to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_composicion to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_imagenes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_imagenes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articulos_empresa_imagenes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_contables to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_contables to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_contables to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_detalle to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_detalle to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asientos_detalle to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asistencia to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asistencia to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.asistencia to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_conversaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_conversaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_conversaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_reclamos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_reclamos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_reclamos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_encuestas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_encuestas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_encuestas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_entrega to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_entrega to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_satisfaccion_entrega to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_staff_presence to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_staff_presence to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atencion_staff_presence to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atenciones_mostrador to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atenciones_mostrador to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.atenciones_mostrador to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ausencias to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ausencias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ausencias to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos_archivos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos_archivos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_publicos_archivos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_tokens_pendientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_tokens_pendientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.briefs_tokens_pendientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cafes_registros to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones_inscripciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones_inscripciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.capacitaciones_inscripciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.carritos_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.carritos_clientes_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.categorias_articulos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.categorias_articulos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.categorias_articulos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_config to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_config to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_config to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_cuenta_movimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_cuenta_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_cuenta_movimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_scoring_historial to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_scoring_historial to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cc_scoring_historial to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_last_seen to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_last_seen to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_last_seen to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_message_proof_tokens to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_message_proof_tokens to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_message_proof_tokens to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_messages to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_messages to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_messages to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_rooms to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_rooms to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.chat_rooms to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.citas_asesor_tecnico to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.citas_asesor_tecnico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.citas_asesor_tecnico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clasificaciones_ia to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cliente_solicitudes_registro to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cliente_solicitudes_registro to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cliente_solicitudes_registro to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes to service_role;

grant SELECT on public.clientes_cuenta_corriente to anon;

grant SELECT on public.clientes_cuenta_corriente to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_cuenta_corriente to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_notificaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_notificaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_notificaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_publico to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_publico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_publico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_web to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_web to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.clientes_web to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comentarios_orden to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comentarios_orden to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comentarios_orden to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comisiones_config to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comisiones_liquidacion_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comisiones_liquidaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comisiones_vendedores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comisiones_ventas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comparacion_presupuestos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comparacion_presupuestos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.comparacion_presupuestos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_ai_runs to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_ai_runs to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_ai_runs to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_sessions to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_sessions to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_mp_sessions to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_plotai_reportes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_plotai_reportes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliacion_plotai_reportes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliaciones_bancarias to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliaciones_bancarias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.conciliaciones_bancarias to service_role;

grant REFERENCES, TRIGGER, TRUNCATE on public.configuracion_afip to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_afip to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_afip to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_afip_resumen to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_afip_resumen to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_afip_resumen to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_condiciones_venta to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_condiciones_venta to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_condiciones_venta to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_precios_ventas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_precios_ventas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_precios_ventas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema_historial to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema_historial to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.configuracion_sistema_historial to service_role;

grant SELECT on public.control_caja_arqueos to anon;

grant SELECT on public.control_caja_arqueos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_arqueos to service_role;

grant SELECT on public.control_caja_cajas to anon;

grant SELECT on public.control_caja_cajas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_cajas to service_role;

grant SELECT on public.control_caja_cierres to anon;

grant SELECT on public.control_caja_cierres to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_cierres to service_role;

grant SELECT on public.control_caja_concil_banco to anon;

grant SELECT on public.control_caja_concil_banco to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_concil_banco to service_role;

grant SELECT on public.control_caja_concil_mp to anon;

grant SELECT on public.control_caja_concil_mp to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_concil_mp to service_role;

grant SELECT on public.control_caja_diferencias to anon;

grant SELECT on public.control_caja_diferencias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_diferencias to service_role;

grant SELECT on public.control_caja_egreso_solicitudes to anon;

grant SELECT on public.control_caja_egreso_solicitudes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_egreso_solicitudes to service_role;

grant SELECT on public.control_caja_movimientos to anon;

grant SELECT on public.control_caja_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_movimientos to service_role;

grant SELECT on public.control_caja_planillas to anon;

grant SELECT on public.control_caja_planillas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_planillas to service_role;

grant SELECT on public.control_caja_transferencia_lotes to anon;

grant SELECT on public.control_caja_transferencia_lotes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_transferencia_lotes to service_role;

grant SELECT on public.control_caja_traspasos to anon;

grant SELECT on public.control_caja_traspasos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.control_caja_traspasos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.costos_op to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.costos_op to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.costos_op to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cuentas_bancarias to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cuentas_bancarias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cuentas_bancarias to service_role;

grant SELECT on public.cuentas_por_cobrar to anon;

grant SELECT on public.cuentas_por_cobrar to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cuentas_por_cobrar to service_role;

grant SELECT on public.cuentas_por_pagar to anon;

grant SELECT on public.cuentas_por_pagar to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cuentas_por_pagar to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.deuda_cc_proveedores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.deuda_cc_proveedores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.deuda_cc_proveedores to service_role;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.deudas_proveedores to anon;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.deudas_proveedores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.deudas_proveedores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.enlaces_adjuntos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.enlaces_adjuntos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.enlaces_adjuntos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.envios_archivos_qr to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_alertas_cxp to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_alertas_cxp to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_alertas_cxp to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo_detalle to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo_detalle to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_asientos_modelo_detalle to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques_historial to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques_historial to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cheques_historial to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_clientes_relacionados to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_clientes_relacionados to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_clientes_relacionados to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobrador_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobrador_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobrador_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobradores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobradores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_cobradores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos_vencimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos_vencimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_compromisos_vencimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_categorias to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_categorias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_categorias to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_fijos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_fijos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_fijos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_movimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_gastos_movimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_indices_inflacion to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_indices_inflacion to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_indices_inflacion to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_liquidaciones_iva to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_liquidaciones_iva to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_liquidaciones_iva to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_periodos_contables to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_periodos_contables to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_periodos_contables to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_presupuestos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_presupuestos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_presupuestos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_retenciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_retenciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.erp_retenciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.etiquetas_disponibles to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.etiquetas_disponibles to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.etiquetas_disponibles to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones_criterios to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones_criterios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.evaluaciones_criterios to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_compra_items to service_role;

grant SELECT on public.facturas_items to anon;

grant SELECT on public.facturas_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_items to service_role;

grant SELECT on public.facturas_venta to anon;

grant SELECT on public.facturas_venta to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.facturas_venta to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.firmas_entrega_cliente to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.firmas_entrega_cliente to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.firmas_entrega_cliente to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.galeria_trabajos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.galeria_trabajos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.galeria_trabajos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_instalaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_instalaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_instalaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_metalurgica to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_metalurgica to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_metalurgica to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_grafico to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_grafico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_grafico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_imprenta to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_imprenta to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_etapas_taller_imprenta to service_role;

grant INSERT, REFERENCES, SELECT, TRIGGER, UPDATE on public.historial_movimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.historial_movimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.horarios_empleados to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.horarios_empleados to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.horarios_empleados to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_acciones_confirmadas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_acciones_confirmadas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_acciones_confirmadas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_uso to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_uso to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ia_uso to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_historial_estado to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_historial_estado to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_historial_estado to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_uso to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_uso to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresora_uso to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresoras to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresoras to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.impresoras to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_sector to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_sector to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_sector to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_taller_grafico to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_taller_grafico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.inventario_taller_grafico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.legajos_empleados to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.legajos_empleados to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.legajos_empleados to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.libro_actas_sectores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.libro_actas_sectores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.libro_actas_sectores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.materiales to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.materiales to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.materiales to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mensajes_pedidos_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mensajes_pedidos_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mensajes_pedidos_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_descuentos_beneficio_comida to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_descuentos_beneficio_comida to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_descuentos_beneficio_comida to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_intercambios_turno to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_intercambios_turno to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_intercambios_turno to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_platos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_platos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_platos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_selecciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_selecciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menu_selecciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menus_diarios to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menus_diarios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.menus_diarios to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_herramientas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_herramientas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_herramientas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_movimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.metalurgica_inventario_movimientos to service_role;

grant SELECT on public.movimientos_bancarios to anon;

grant SELECT on public.movimientos_bancarios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.movimientos_bancarios to service_role;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.movimientos_proveedores to anon;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.movimientos_proveedores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.movimientos_proveedores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mp_checkouts to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mp_checkouts to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.mp_checkouts to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_vistas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_vistas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.notificaciones_vistas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.online_users to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.online_users to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.online_users to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.oportunidades_venta to anon;

grant DELETE, INSERT, SELECT, UPDATE on public.oportunidades_venta to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.oportunidades_venta to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_lineas_m2 to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_lineas_m2 to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_lineas_m2 to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_materiales to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_materiales to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_materiales to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_relevamiento to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_relevamiento to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_relevamiento to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_sectores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_sectores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.orden_sectores to service_role;

grant INSERT, REFERENCES, SELECT, TRIGGER, UPDATE on public.ordenes_trabajo to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ordenes_trabajo to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ordenes_trabajo to service_role;

grant SELECT on public.pagos to anon;

grant SELECT on public.pagos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pagos to service_role;

grant SELECT on public.pagos_cobros to anon;

grant SELECT on public.pagos_cobros to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pagos_cobros to service_role;

grant SELECT on public.pagos_proveedores to anon;

grant SELECT on public.pagos_proveedores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pagos_proveedores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_archivos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_archivos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_archivos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_clientes_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_comentarios to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_comentarios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_comentarios to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pedidos_compras_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plan_cuentas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plan_cuentas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plan_cuentas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_page_views to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_page_views to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_page_views to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_sessions to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_sessions to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.platform_sessions to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_memoria to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_memoria to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_memoria to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_sprint_snapshots to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_sprint_snapshots to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.plotai_sprint_snapshots to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.precios_historial to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.precios_historial to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.precios_historial to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.prediction_metrics to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.prediction_metrics to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.prediction_metrics to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.preferencias_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.preferencias_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.preferencias_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_clientes_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_items to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.presupuestos_ventas to anon;

grant DELETE, INSERT, SELECT, UPDATE on public.presupuestos_ventas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_ventas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_ventas_auditoria to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_ventas_auditoria to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_ventas_auditoria to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.presupuestos_ventas_items to anon;

grant DELETE, INSERT, SELECT, UPDATE on public.presupuestos_ventas_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.presupuestos_ventas_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.protocolos_bases to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.protocolos_bases to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.protocolos_bases to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores_productos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores_productos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.proveedores_productos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_asignaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_asignaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_asignaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_conocimiento to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_conocimiento to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_conocimiento to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_preguntas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_preguntas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_preguntas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_respuestas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_respuestas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pruebas_respuestas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.registros_salidas_vehiculos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.registros_salidas_vehiculos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.registros_salidas_vehiculos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.relevamiento_subitems to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.relevamiento_subitems to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.relevamiento_subitems to service_role;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos to anon;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.remitos to service_role;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos_cai to anon;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos_cai to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.remitos_cai to service_role;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos_items to anon;

grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.remitos_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.remitos_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.reservas_vehiculos_flota to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.reservas_vehiculos_flota to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.reservas_vehiculos_flota to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.revisiones_orden to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.revisiones_orden to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.revisiones_orden to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_encuestas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_encuestas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_encuestas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_preguntas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_preguntas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_preguntas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_respuestas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_respuestas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_clima_respuestas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_lotes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_lotes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_doc_lotes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_eventos_laborales to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_eventos_laborales to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_eventos_laborales to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_facial_descriptores to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_facial_fotos_extra to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_facial_indice_meta to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_libro_sueldos_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_deudas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_deudas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_deudas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_lineas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_lineas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_lineas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_pagos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_pagos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_pagos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_periodos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_periodos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_liquidacion_periodos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_medicina_registros to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_medicina_registros to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_medicina_registros to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_novedades to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_novedades to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_novedades to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_instancias to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_instancias to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_instancias to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_items to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_plantillas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_plantillas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_plantillas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_progreso to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_progreso to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_onboarding_progreso to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_postulaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_postulaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_postulaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_puestos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_puestos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_puestos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_reportes_semanales to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_reportes_semanales to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_reportes_semanales to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_tablet_marcaciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_tablet_marcaciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_reloj_tablet_marcaciones to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sabado_medio to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sabado_medio to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sabado_medio to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_solicitudes_he to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_solicitudes_he to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_solicitudes_he to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sueldo_fichas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sueldo_fichas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_sueldo_fichas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_asignados to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_asignados to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_asignados to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_slots to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_slots to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_turnos_rotacion_slots to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_vacaciones_ajustes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_vacaciones_ajustes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rrhh_vacaciones_ajustes to service_role;

grant REFERENCES, SELECT, TRIGGER on public.saldos_favor_clientes to anon;

grant REFERENCES, SELECT, TRIGGER on public.saldos_favor_clientes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.saldos_favor_clientes to service_role;

grant REFERENCES, SELECT, TRIGGER on public.saldos_favor_movimientos to anon;

grant REFERENCES, SELECT, TRIGGER on public.saldos_favor_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.saldos_favor_movimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.sectores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.sectores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.sectores to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.seguimientos_venta to anon;

grant DELETE, INSERT, SELECT, UPDATE on public.seguimientos_venta to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.seguimientos_venta to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.smart_alerts to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.smart_alerts to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.smart_alerts to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_alta_cliente to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_atencion_chat to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_atencion_chat to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_atencion_chat to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_permisos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_permisos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.solicitudes_permisos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stats_cache to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stats_cache to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stats_cache to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_depositos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_depositos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_depositos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_movimientos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_movimientos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_movimientos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_saldo_deposito to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_saldo_deposito to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.stock_saldo_deposito to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.subcategorias_articulos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.subcategorias_articulos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.subcategorias_articulos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tarea_subitems to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tarea_subitems to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tarea_subitems to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tareas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tareas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tareas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tiempo_trabajo to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tiempo_trabajo to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tiempo_trabajo to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_checkouts to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_checkouts to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_checkouts to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_solicitudes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_solicitudes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_impresion_solicitudes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_qr_upload_sessions to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_qr_upload_sessions to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_qr_upload_sessions to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.trending_metrics to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.trending_metrics to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.trending_metrics to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.turnos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.turnos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.turnos to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.user_notifications to anon;

grant DELETE, INSERT, SELECT, UPDATE on public.user_notifications to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.user_notifications to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuario_sectores to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuario_sectores to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuario_sectores to service_role;

grant REFERENCES, TRIGGER, TRUNCATE on public.usuarios to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios_bajas_log to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios_bajas_log to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios_bajas_log to service_role;

grant SELECT on public.usuarios_publico to anon;

grant SELECT on public.usuarios_publico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.usuarios_publico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresora_trabajos_activos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresora_trabajos_activos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresora_trabajos_activos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresoras_ocupacion to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresoras_ocupacion to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_impresoras_ocupacion to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_seguimiento_publico to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_seguimiento_publico to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_seguimiento_publico to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_stats to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_stats to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_ordenes_stats to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_plotai_sprint_snapshots_latest to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_plotai_sprint_snapshots_latest to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.v_plotai_sprint_snapshots_latest to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vehiculos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vehiculos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vehiculos to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.venta_cobros to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.venta_cobros to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.venta_cobros to service_role;

grant SELECT on public.ventas to anon;

grant SELECT on public.ventas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_actividades to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_actividades to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_actividades to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_auditoria to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_auditoria to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_auditoria to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campana_destinatarios to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campana_destinatarios to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campana_destinatarios to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campanas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campanas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_campanas to service_role;

grant SELECT on public.ventas_items to anon;

grant SELECT on public.ventas_items to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_items to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_metas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_metas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_metas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_tareas_ia to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_tareas_ia to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ventas_tareas_ia to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vista_auditoria_completa to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vista_auditoria_completa to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.vista_auditoria_completa to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_job_events to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_job_events to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_job_events to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_jobs to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_jobs to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_jobs to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_ledger to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_ledger to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_ledger to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_operario_notas to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_operario_notas to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_operario_notas to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_pricing_rules to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_pricing_rules to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_pricing_rules to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_profiles to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_profiles to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_profiles to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_solicitudes to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_solicitudes to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_solicitudes to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_valoraciones to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_valoraciones to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.work_pool_valoraciones to service_role;

revoke all on public.cafes_registros from anon;

revoke all on public.cafes_registros from authenticated;

revoke all on public.carritos_clientes from anon;

revoke all on public.carritos_clientes from authenticated;

revoke all on public.carritos_clientes_items from anon;

revoke all on public.carritos_clientes_items from authenticated;

revoke all on public.clasificaciones_ia from anon;

revoke all on public.clasificaciones_ia from authenticated;

revoke all on public.clientes from anon;

revoke all on public.clientes from authenticated;

revoke all on public.comisiones_config from anon;

revoke all on public.comisiones_config from authenticated;

revoke all on public.comisiones_liquidacion_items from anon;

revoke all on public.comisiones_liquidacion_items from authenticated;

revoke all on public.comisiones_liquidaciones from anon;

revoke all on public.comisiones_liquidaciones from authenticated;

revoke all on public.comisiones_vendedores from anon;

revoke all on public.comisiones_vendedores from authenticated;

revoke all on public.comisiones_ventas from anon;

revoke all on public.comisiones_ventas from authenticated;

revoke all on public.configuracion_afip from anon;

revoke all on public.envios_archivos_qr from anon;

revoke all on public.envios_archivos_qr from authenticated;

revoke all on public.rrhh_facial_descriptores from anon;

revoke all on public.rrhh_facial_descriptores from authenticated;

revoke all on public.rrhh_facial_fotos_extra from anon;

revoke all on public.rrhh_facial_fotos_extra from authenticated;

revoke all on public.rrhh_facial_indice_meta from anon;

revoke all on public.rrhh_facial_indice_meta from authenticated;

revoke all on public.solicitudes_alta_cliente from anon;

revoke all on public.solicitudes_alta_cliente from authenticated;

revoke all on public.usuarios from anon;

revoke all on function public._fusionar_try_update_id_cliente(text,integer,integer) from public, anon, authenticated;

grant execute on function public._fusionar_try_update_id_cliente(text,integer,integer) to service_role;

revoke all on function public._saldo_favor_tomar(bigint,numeric) from public, anon, authenticated;

grant execute on function public._saldo_favor_tomar(bigint,numeric) to service_role;

revoke all on function public.actor_es_admin_caja(integer) from public, anon, authenticated;

grant execute on function public.actor_es_admin_caja(integer) to service_role;

revoke all on function public.actor_es_admin_cc(integer) from public, anon, authenticated;

grant execute on function public.actor_es_admin_cc(integer) to service_role;

revoke all on function public.actor_puede_asignar_rol(integer,text) from public, anon, authenticated;

grant execute on function public.actor_puede_asignar_rol(integer,text) to service_role;

revoke all on function public.actor_puede_comisiones(integer) from public, anon, authenticated;

grant execute on function public.actor_puede_comisiones(integer) to service_role;

revoke all on function public.actor_puede_cuenta_proveedor(integer) from public, anon, authenticated;

grant execute on function public.actor_puede_cuenta_proveedor(integer) to service_role;

revoke all on function public.actor_puede_escribir_comercial(integer) from public, anon, authenticated;

grant execute on function public.actor_puede_escribir_comercial(integer) to service_role;

revoke all on function public.actor_puede_gestionar_clientes(integer) from public, anon, authenticated;

grant execute on function public.actor_puede_gestionar_clientes(integer) to service_role;

revoke all on function public.actor_puede_gestionar_usuarios(integer) from public, anon, authenticated;

grant execute on function public.actor_puede_gestionar_usuarios(integer) to service_role;

revoke all on function public.actor_puede_grabar_movimiento_caja(integer,text,text) from public, anon, authenticated;

grant execute on function public.actor_puede_grabar_movimiento_caja(integer,text,text) to service_role;

revoke all on function public.actor_puede_operar_caja_slug(integer,text) from public, anon, authenticated;

grant execute on function public.actor_puede_operar_caja_slug(integer,text) to service_role;

revoke all on function public.actualizar_condiciones_credito_cc(integer,integer,numeric,numeric,integer,numeric,integer,text) from public, anon, authenticated;

grant execute on function public.actualizar_condiciones_credito_cc(integer,integer,numeric,numeric,integer,numeric,integer,text) to anon;

grant execute on function public.actualizar_condiciones_credito_cc(integer,integer,numeric,numeric,integer,numeric,integer,text) to authenticated;

grant execute on function public.actualizar_condiciones_credito_cc(integer,integer,numeric,numeric,integer,numeric,integer,text) to service_role;

revoke all on function public.actualizar_pedido_cliente(integer,integer,date,text,boolean,boolean,text,text,text,text,text,text) from public, anon, authenticated;

grant execute on function public.actualizar_pedido_cliente(integer,integer,date,text,boolean,boolean,text,text,text,text,text,text) to anon;

grant execute on function public.actualizar_pedido_cliente(integer,integer,date,text,boolean,boolean,text,text,text,text,text,text) to authenticated;

grant execute on function public.actualizar_pedido_cliente(integer,integer,date,text,boolean,boolean,text,text,text,text,text,text) to service_role;

revoke all on function public.actualizar_scoring_cc(integer,integer,integer,numeric,text,boolean) from public, anon, authenticated;

grant execute on function public.actualizar_scoring_cc(integer,integer,integer,numeric,text,boolean) to anon;

grant execute on function public.actualizar_scoring_cc(integer,integer,integer,numeric,text,boolean) to authenticated;

grant execute on function public.actualizar_scoring_cc(integer,integer,integer,numeric,text,boolean) to service_role;

revoke all on function public.agregar_cliente_cuenta_corriente(integer) from public, anon, authenticated;

grant execute on function public.agregar_cliente_cuenta_corriente(integer) to anon;

grant execute on function public.agregar_cliente_cuenta_corriente(integer) to authenticated;

grant execute on function public.agregar_cliente_cuenta_corriente(integer) to service_role;

revoke all on function public.aplicar_efectos_factura(integer) from public, anon, authenticated;

grant execute on function public.aplicar_efectos_factura(integer) to service_role;

revoke all on function public.autenticar_cliente(character varying,text) from public, anon, authenticated;

grant execute on function public.autenticar_cliente(character varying,text) to service_role;

revoke all on function public.calcular_scoring_cuenta_corriente(integer,integer,text) from public, anon, authenticated;

grant execute on function public.calcular_scoring_cuenta_corriente(integer,integer,text) to service_role;

revoke all on function public.cancelar_pedido_cliente(integer,integer) from public, anon, authenticated;

grant execute on function public.cancelar_pedido_cliente(integer,integer) to anon;

grant execute on function public.cancelar_pedido_cliente(integer,integer) to authenticated;

grant execute on function public.cancelar_pedido_cliente(integer,integer) to service_role;

revoke all on function public.cc_estado_efectivo(integer) from public, anon, authenticated;

grant execute on function public.cc_estado_efectivo(integer) to anon;

grant execute on function public.cc_estado_efectivo(integer) to authenticated;

grant execute on function public.cc_estado_efectivo(integer) to service_role;

revoke all on function public.cc_recalcular_scoring_diario() from public, anon, authenticated;

grant execute on function public.cc_recalcular_scoring_diario() to service_role;

revoke all on function public.cc_registrar_intereses_devengados(integer,integer) from public, anon, authenticated;

grant execute on function public.cc_registrar_intereses_devengados(integer,integer) to anon;

grant execute on function public.cc_registrar_intereses_devengados(integer,integer) to authenticated;

grant execute on function public.cc_registrar_intereses_devengados(integer,integer) to service_role;

revoke all on function public.cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer) from public, anon, authenticated;

grant execute on function public.cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer) to service_role;

revoke all on function public.cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer,jsonb,jsonb) from public, anon, authenticated;

grant execute on function public.cc_registrar_pago(integer,numeric,date,text,text,integer,text,text,integer,jsonb,jsonb) to service_role;

revoke all on function public.clasificacion_ia_contar_pendientes() from public, anon, authenticated;

grant execute on function public.clasificacion_ia_contar_pendientes() to service_role;

revoke all on function public.clasificacion_ia_pendientes(text,integer) from public, anon, authenticated;

grant execute on function public.clasificacion_ia_pendientes(text,integer) to service_role;

revoke all on function public.clasificacion_ia_rubros_catalogo() from public, anon, authenticated;

grant execute on function public.clasificacion_ia_rubros_catalogo() to service_role;

revoke all on function public.contar_mensajes_cliente_no_leidos(integer) from public, anon, authenticated;

grant execute on function public.contar_mensajes_cliente_no_leidos(integer) to service_role;

revoke all on function public.contar_notificaciones_cliente_no_leidas(integer) from public, anon, authenticated;

grant execute on function public.contar_notificaciones_cliente_no_leidas(integer) to service_role;

revoke all on function public.crear_asiento_cobro_en_venta(integer) from public, anon, authenticated;

grant execute on function public.crear_asiento_cobro_en_venta(integer) to service_role;

revoke all on function public.crear_asiento_desde_factura(integer) from public, anon, authenticated;

grant execute on function public.crear_asiento_desde_factura(integer) to service_role;

revoke all on function public.crear_pedido_cliente(integer,date,text,jsonb) from public, anon, authenticated;

grant execute on function public.crear_pedido_cliente(integer,date,text,jsonb) to service_role;

revoke all on function public.crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text) from public, anon, authenticated;

grant execute on function public.crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text) to service_role;

revoke all on function public.crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text,text) from public, anon, authenticated;

grant execute on function public.crear_pedido_cliente(integer,date,text,jsonb,boolean,boolean,text,text[],text,boolean,text,text,text,text,text,text,text,boolean,text,text,text,text,text) to service_role;

revoke all on function public.crear_presupuesto_cliente(integer,jsonb,date,text,character varying) from public, anon, authenticated;

grant execute on function public.crear_presupuesto_cliente(integer,jsonb,date,text,character varying) to service_role;

revoke all on function public.crear_venta_desde_pedido_cliente(integer,integer,character varying) from public, anon, authenticated;

grant execute on function public.crear_venta_desde_pedido_cliente(integer,integer,character varying) to service_role;

revoke all on function public.crear_venta_directa(character varying,numeric,integer,character varying,character varying,character varying,character varying,character varying,text,character varying,character varying,date,text,integer) from public, anon, authenticated;

grant execute on function public.crear_venta_directa(character varying,numeric,integer,character varying,character varying,character varying,character varying,character varying,text,character varying,character varying,date,text,integer) to service_role;

revoke all on function public.eliminar_item_venta(integer) from public, anon, authenticated;

grant execute on function public.eliminar_item_venta(integer) to service_role;

revoke all on function public.enviar_presupuesto_cliente(integer) from public, anon, authenticated;

grant execute on function public.enviar_presupuesto_cliente(integer) to service_role;

revoke all on function public.erp_crear_asiento_factura(integer,integer) from public, anon, authenticated;

grant execute on function public.erp_crear_asiento_factura(integer,integer) to anon;

grant execute on function public.erp_crear_asiento_factura(integer,integer) to authenticated;

grant execute on function public.erp_crear_asiento_factura(integer,integer) to service_role;

revoke all on function public.kpi_fallas_entrega(date,date) from public, anon, authenticated;

grant execute on function public.kpi_fallas_entrega(date,date) to service_role;

revoke all on function public.kpi_ventas_por_rubro(date,date) from public, anon, authenticated;

grant execute on function public.kpi_ventas_por_rubro(date,date) to service_role;

revoke all on function public.listar_briefs_por_cliente(integer) from public, anon, authenticated;

grant execute on function public.listar_briefs_por_cliente(integer) to anon;

grant execute on function public.listar_briefs_por_cliente(integer) to authenticated;

grant execute on function public.listar_briefs_por_cliente(integer) to service_role;

revoke all on function public.listar_envios_archivos_qr(integer,text) from public, anon, authenticated;

grant execute on function public.listar_envios_archivos_qr(integer,text) to anon;

grant execute on function public.listar_envios_archivos_qr(integer,text) to authenticated;

grant execute on function public.listar_envios_archivos_qr(integer,text) to service_role;

revoke all on function public.listar_marcaciones_tablet_rango(date,date) from public, anon, authenticated;

grant execute on function public.listar_marcaciones_tablet_rango(date,date) to anon;

grant execute on function public.listar_marcaciones_tablet_rango(date,date) to authenticated;

grant execute on function public.listar_marcaciones_tablet_rango(date,date) to service_role;

revoke all on function public.listar_mensajes_pedido_no_leidos_cliente(integer) from public, anon, authenticated;

grant execute on function public.listar_mensajes_pedido_no_leidos_cliente(integer) to service_role;

revoke all on function public.listar_notificaciones_cliente(integer) from public, anon, authenticated;

grant execute on function public.listar_notificaciones_cliente(integer) to service_role;

revoke all on function public.marcar_envio_archivos_qr(bigint,integer,text) from public, anon, authenticated;

grant execute on function public.marcar_envio_archivos_qr(bigint,integer,text) to anon;

grant execute on function public.marcar_envio_archivos_qr(bigint,integer,text) to authenticated;

grant execute on function public.marcar_envio_archivos_qr(bigint,integer,text) to service_role;

revoke all on function public.marcar_mensajes_pedido_leidos_cliente(integer,integer) from public, anon, authenticated;

grant execute on function public.marcar_mensajes_pedido_leidos_cliente(integer,integer) to service_role;

revoke all on function public.marcar_notificaciones_cliente_leidas(integer) from public, anon, authenticated;

grant execute on function public.marcar_notificaciones_cliente_leidas(integer) to service_role;

revoke all on function public.nombre_visible_cliente(text,text) from public, anon, authenticated;

grant execute on function public.nombre_visible_cliente(text,text) to anon;

grant execute on function public.nombre_visible_cliente(text,text) to authenticated;

grant execute on function public.nombre_visible_cliente(text,text) to service_role;

revoke all on function public.obtener_hora_entrada_fijo_vigente(integer,date) from public, anon, authenticated;

grant execute on function public.obtener_hora_entrada_fijo_vigente(integer,date) to anon;

grant execute on function public.obtener_hora_entrada_fijo_vigente(integer,date) to authenticated;

grant execute on function public.obtener_hora_entrada_fijo_vigente(integer,date) to service_role;

revoke all on function public.obtener_op_por_id_cliente(integer,integer) from public, anon, authenticated;

grant execute on function public.obtener_op_por_id_cliente(integer,integer) to anon;

grant execute on function public.obtener_op_por_id_cliente(integer,integer) to authenticated;

grant execute on function public.obtener_op_por_id_cliente(integer,integer) to service_role;

revoke all on function public.obtener_op_por_numero_cliente(character varying,integer) from public, anon, authenticated;

grant execute on function public.obtener_op_por_numero_cliente(character varying,integer) to anon;

grant execute on function public.obtener_op_por_numero_cliente(character varying,integer) to authenticated;

grant execute on function public.obtener_op_por_numero_cliente(character varying,integer) to service_role;

revoke all on function public.obtener_presupuestos_cliente(integer) from public, anon, authenticated;

grant execute on function public.obtener_presupuestos_cliente(integer) to service_role;

revoke all on function public.pedidos_crear_venta_portal(integer) from public, anon, authenticated;

grant execute on function public.pedidos_crear_venta_portal(integer) to service_role;

revoke all on function public.propagar_ficha_cliente(integer,text,text,text,text) from public, anon, authenticated;

grant execute on function public.propagar_ficha_cliente(integer,text,text,text,text) to anon;

grant execute on function public.propagar_ficha_cliente(integer,text,text,text,text) to authenticated;

grant execute on function public.propagar_ficha_cliente(integer,text,text,text,text) to service_role;

revoke all on function public.proveedor_actor_nombre(integer) from public, anon, authenticated;

grant execute on function public.proveedor_actor_nombre(integer) to service_role;

revoke all on function public.proveedor_adjuntar_comprobante(integer,integer,text,jsonb) from public, anon, authenticated;

grant execute on function public.proveedor_adjuntar_comprobante(integer,integer,text,jsonb) to anon;

grant execute on function public.proveedor_adjuntar_comprobante(integer,integer,text,jsonb) to authenticated;

grant execute on function public.proveedor_adjuntar_comprobante(integer,integer,text,jsonb) to service_role;

revoke all on function public.proveedor_registrar_en_cuenta(integer,integer,text,numeric,date,text,text,jsonb,date) from public, anon, authenticated;

grant execute on function public.proveedor_registrar_en_cuenta(integer,integer,text,numeric,date,text,text,jsonb,date) to anon;

grant execute on function public.proveedor_registrar_en_cuenta(integer,integer,text,numeric,date,text,text,jsonb,date) to authenticated;

grant execute on function public.proveedor_registrar_en_cuenta(integer,integer,text,numeric,date,text,text,jsonb,date) to service_role;

revoke all on function public.proveedor_registrar_en_cuenta_core(integer,text,numeric,date,text,text,text,jsonb,date) from public, anon, authenticated;

grant execute on function public.proveedor_registrar_en_cuenta_core(integer,text,numeric,date,text,text,text,jsonb,date) to service_role;

revoke all on function public.proveedor_reset_cuenta(integer,integer) from public, anon, authenticated;

grant execute on function public.proveedor_reset_cuenta(integer,integer) to anon;

grant execute on function public.proveedor_reset_cuenta(integer,integer) to authenticated;

grant execute on function public.proveedor_reset_cuenta(integer,integer) to service_role;

revoke all on function public.quitar_cliente_cuenta_corriente(integer) from public, anon, authenticated;

grant execute on function public.quitar_cliente_cuenta_corriente(integer) to service_role;

revoke all on function public.recalcular_scoring_cc_todos(integer) from public, anon, authenticated;

grant execute on function public.recalcular_scoring_cc_todos(integer) to anon;

grant execute on function public.recalcular_scoring_cc_todos(integer) to authenticated;

grant execute on function public.recalcular_scoring_cc_todos(integer) to service_role;

revoke all on function public.registrar_alta_cuenta_corriente(text,text,text,text,text,text,text,text,text,text,text,text,text,integer,integer,text,text,text,text,text) from public, anon, authenticated;

grant execute on function public.registrar_alta_cuenta_corriente(text,text,text,text,text,text,text,text,text,text,text,text,text,integer,integer,text,text,text,text,text) to anon;

grant execute on function public.registrar_alta_cuenta_corriente(text,text,text,text,text,text,text,text,text,text,text,text,text,integer,integer,text,text,text,text,text) to authenticated;

grant execute on function public.registrar_alta_cuenta_corriente(text,text,text,text,text,text,text,text,text,text,text,text,text,integer,integer,text,text,text,text,text) to service_role;

revoke all on function public.registrar_encuesta_satisfaccion_public(smallint,text,text,smallint,text,double precision,double precision,text) from public, anon, authenticated;

grant execute on function public.registrar_encuesta_satisfaccion_public(smallint,text,text,smallint,text,double precision,double precision,text) to anon;

grant execute on function public.registrar_encuesta_satisfaccion_public(smallint,text,text,smallint,text,double precision,double precision,text) to authenticated;

grant execute on function public.registrar_encuesta_satisfaccion_public(smallint,text,text,smallint,text,double precision,double precision,text) to service_role;

revoke all on function public.registrar_envio_archivos_qr(jsonb,text) from public, anon, authenticated;

grant execute on function public.registrar_envio_archivos_qr(jsonb,text) to anon;

grant execute on function public.registrar_envio_archivos_qr(jsonb,text) to authenticated;

grant execute on function public.registrar_envio_archivos_qr(jsonb,text) to service_role;

revoke all on function public.registrar_satisfaccion_entrega_public(text,smallint,text,text,bigint) from public, anon, authenticated;

grant execute on function public.registrar_satisfaccion_entrega_public(text,smallint,text,text,bigint) to anon;

grant execute on function public.registrar_satisfaccion_entrega_public(text,smallint,text,text,bigint) to authenticated;

grant execute on function public.registrar_satisfaccion_entrega_public(text,smallint,text,text,bigint) to service_role;

revoke all on function public.resolver_solicitud_cuenta_corriente(integer,text,integer,text) from public, anon, authenticated;

grant execute on function public.resolver_solicitud_cuenta_corriente(integer,text,integer,text) to anon;

grant execute on function public.resolver_solicitud_cuenta_corriente(integer,text,integer,text) to authenticated;

grant execute on function public.resolver_solicitud_cuenta_corriente(integer,text,integer,text) to service_role;

revoke all on function public.saldo_favor_a_cuenta_corriente(integer,bigint,numeric) from public, anon, authenticated;

grant execute on function public.saldo_favor_a_cuenta_corriente(integer,bigint,numeric) to anon;

grant execute on function public.saldo_favor_a_cuenta_corriente(integer,bigint,numeric) to authenticated;

grant execute on function public.saldo_favor_a_cuenta_corriente(integer,bigint,numeric) to service_role;

revoke all on function public.saldo_favor_aplicar(integer,bigint,integer,numeric) from public, anon, authenticated;

grant execute on function public.saldo_favor_aplicar(integer,bigint,integer,numeric) to anon;

grant execute on function public.saldo_favor_aplicar(integer,bigint,integer,numeric) to authenticated;

grant execute on function public.saldo_favor_aplicar(integer,bigint,integer,numeric) to service_role;

revoke all on function public.saldo_favor_devolver(integer,bigint,numeric,text,date,text) from public, anon, authenticated;

grant execute on function public.saldo_favor_devolver(integer,bigint,numeric,text,date,text) to anon;

grant execute on function public.saldo_favor_devolver(integer,bigint,numeric,text,date,text) to authenticated;

grant execute on function public.saldo_favor_devolver(integer,bigint,numeric,text,date,text) to service_role;

revoke all on function public.ventas_crear_con_items(integer,jsonb,jsonb) from public, anon, authenticated;

grant execute on function public.ventas_crear_con_items(integer,jsonb,jsonb) to anon;

grant execute on function public.ventas_crear_con_items(integer,jsonb,jsonb) to authenticated;

grant execute on function public.ventas_crear_con_items(integer,jsonb,jsonb) to service_role;

alter publication supabase_realtime add table public.atenciones_mostrador;

alter publication supabase_realtime add table public.atencion_conversaciones;

alter publication supabase_realtime add table public.atencion_reclamos;

alter publication supabase_realtime add table public.solicitudes_atencion_chat;

CREATE OR REPLACE FUNCTION public.actualizar_cliente_ficha(p_id integer, p_nombre text DEFAULT NULL::text, p_apellido text DEFAULT NULL::text, p_empresa text DEFAULT NULL::text, p_telefono text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_dni_cuit text DEFAULT NULL::text, p_direccion text DEFAULT NULL::text, p_actor_id integer DEFAULT NULL::integer, p_condicion_iva text DEFAULT NULL::text)
 RETURNS SETOF clientes_publico
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_iva text;
  v_old public.clientes%ROWTYPE;
  v_visible_anterior text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;

  SELECT * INTO v_old FROM public.clientes c WHERE c.id = p_id;
  IF v_old.id IS NULL THEN
    RAISE EXCEPTION 'Cliente no encontrado';
  END IF;

  IF p_nombre IS NOT NULL AND trim(p_nombre) = '' THEN
    RAISE EXCEPTION 'El nombre no puede quedar vacío';
  END IF;

  v_iva := public.normalizar_condicion_iva_cliente(p_condicion_iva);
  IF p_condicion_iva IS NOT NULL AND trim(p_condicion_iva) <> '' AND v_iva IS NULL THEN
    RAISE EXCEPTION 'Condición de IVA inválida';
  END IF;

  IF p_nombre IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.clientes c
    WHERE lower(c.nombre) = lower(trim(p_nombre)) AND c.id <> p_id
  ) THEN
    RAISE EXCEPTION 'Ya existe un cliente con ese nombre';
  END IF;

  v_visible_anterior := public.nombre_visible_cliente(v_old.nombre, v_old.apellido);

  UPDATE public.clientes
  SET
    nombre = COALESCE(NULLIF(trim(p_nombre), ''), nombre),
    apellido = CASE WHEN p_apellido IS NULL THEN apellido ELSE NULLIF(trim(p_apellido), '') END,
    empresa = CASE WHEN p_empresa IS NULL THEN empresa ELSE NULLIF(trim(p_empresa), '') END,
    telefono = CASE WHEN p_telefono IS NULL THEN telefono ELSE NULLIF(trim(p_telefono), '') END,
    email = CASE WHEN p_email IS NULL THEN email ELSE NULLIF(trim(p_email), '') END,
    dni_cuit = CASE WHEN p_dni_cuit IS NULL THEN dni_cuit ELSE NULLIF(trim(p_dni_cuit), '') END,
    direccion = CASE WHEN p_direccion IS NULL THEN direccion ELSE NULLIF(trim(p_direccion), '') END,
    condicion_iva = CASE WHEN p_condicion_iva IS NULL THEN condicion_iva ELSE v_iva END,
    updated_at = now()
  WHERE id = p_id;

  PERFORM public.propagar_ficha_cliente(
    p_id,
    v_old.nombre,
    v_visible_anterior,
    v_old.empresa,
    v_old.dni_cuit
  );

  RETURN QUERY SELECT * FROM public.clientes_publico WHERE id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.fusionar_clientes(p_id_principal integer, p_id_secundario integer, p_actor_id integer DEFAULT NULL::integer, p_nombre text DEFAULT NULL::text, p_apellido text DEFAULT NULL::text, p_empresa text DEFAULT NULL::text, p_telefono text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_dni_cuit text DEFAULT NULL::text, p_direccion text DEFAULT NULL::text, p_condicion_iva text DEFAULT NULL::text)
 RETURNS SETOF clientes_publico
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_p public.clientes%ROWTYPE;
  v_s public.clientes%ROWTYPE;
  v_cc_p boolean;
  v_cc_s boolean;
  v_nombre text; v_apellido text; v_empresa text; v_telefono text; v_email text; v_dni text; v_direccion text; v_iva text;
  v_tabla text; v_nombre_sec text; v_dni_sec text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;
  IF p_id_principal IS NULL OR p_id_secundario IS NULL OR p_id_principal = p_id_secundario THEN
    RAISE EXCEPTION 'Elegí dos clientes distintos';
  END IF;

  SELECT * INTO v_p FROM public.clientes WHERE id = p_id_principal;
  SELECT * INTO v_s FROM public.clientes WHERE id = p_id_secundario;
  IF v_p.id IS NULL OR v_s.id IS NULL THEN
    RAISE EXCEPTION 'No se encontraron ambos clientes';
  END IF;

  v_cc_p := EXISTS (SELECT 1 FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_principal);
  v_cc_s := EXISTS (SELECT 1 FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_secundario);

  FOREACH v_tabla IN ARRAY ARRAY[
    'pedidos_clientes','presupuestos_clientes','presupuestos_ventas','ventas','oportunidades_venta',
    'facturas_venta','citas_asesor_tecnico','agenda_asesor_tecnico','briefs_publicos',
    'briefs_tokens_pendientes','carritos_clientes','mensajes_pedidos_clientes','notificaciones_clientes',
    'cuentas_por_cobrar','cc_cuenta_movimientos','cc_scoring_historial'
  ] LOOP
    PERFORM public._fusionar_try_update_id_cliente(v_tabla, p_id_secundario, p_id_principal);
  END LOOP;

  BEGIN
    UPDATE public.atenciones_mostrador SET cliente_id = p_id_principal WHERE cliente_id = p_id_secundario;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  IF v_cc_p AND v_cc_s THEN
    BEGIN
      DELETE FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_secundario;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'Ambos tienen cuenta corriente y no se pudo consolidar la secundaria. Revisá CC con administración.';
    END;
  ELSIF (NOT v_cc_p) AND v_cc_s THEN
    UPDATE public.clientes_cuenta_corriente SET id_cliente = p_id_principal WHERE id_cliente = p_id_secundario;
  END IF;

  IF p_nombre IS NOT NULL OR p_apellido IS NOT NULL OR p_empresa IS NOT NULL
     OR p_telefono IS NOT NULL OR p_email IS NOT NULL OR p_dni_cuit IS NOT NULL
     OR p_direccion IS NOT NULL OR p_condicion_iva IS NOT NULL THEN
    v_nombre := COALESCE(NULLIF(trim(COALESCE(p_nombre, '')), ''), v_p.nombre);
    v_apellido := CASE WHEN p_apellido IS NULL THEN v_p.apellido ELSE NULLIF(trim(p_apellido), '') END;
    v_empresa := CASE WHEN p_empresa IS NULL THEN v_p.empresa ELSE NULLIF(trim(p_empresa), '') END;
    v_telefono := CASE WHEN p_telefono IS NULL THEN v_p.telefono ELSE NULLIF(trim(p_telefono), '') END;
    v_email := CASE WHEN p_email IS NULL THEN v_p.email ELSE NULLIF(trim(p_email), '') END;
    v_dni := CASE WHEN p_dni_cuit IS NULL THEN v_p.dni_cuit ELSE NULLIF(trim(p_dni_cuit), '') END;
    v_direccion := CASE WHEN p_direccion IS NULL THEN v_p.direccion ELSE NULLIF(trim(p_direccion), '') END;
    v_iva := COALESCE(
      public.normalizar_condicion_iva_cliente(p_condicion_iva),
      v_p.condicion_iva,
      v_s.condicion_iva
    );
  ELSE
    v_nombre := COALESCE(NULLIF(trim(COALESCE(v_p.nombre, '')), ''), v_s.nombre);
    v_apellido := COALESCE(NULLIF(trim(COALESCE(v_p.apellido, '')), ''), v_s.apellido);
    v_empresa := COALESCE(NULLIF(trim(COALESCE(v_p.empresa, '')), ''), v_s.empresa);
    v_telefono := COALESCE(NULLIF(trim(COALESCE(v_p.telefono, '')), ''), v_s.telefono);
    v_email := COALESCE(NULLIF(trim(COALESCE(v_p.email, '')), ''), v_s.email);
    v_direccion := COALESCE(NULLIF(trim(COALESCE(v_p.direccion, '')), ''), v_s.direccion);
    v_iva := COALESCE(v_p.condicion_iva, v_s.condicion_iva);
    IF length(regexp_replace(COALESCE(v_s.dni_cuit, ''), '\D', '', 'g'))
         > length(regexp_replace(COALESCE(v_p.dni_cuit, ''), '\D', '', 'g')) THEN
      v_dni := v_s.dni_cuit;
    ELSE
      v_dni := COALESCE(NULLIF(trim(COALESCE(v_p.dni_cuit, '')), ''), v_s.dni_cuit);
    END IF;
  END IF;

  IF v_nombre IS NULL OR trim(v_nombre) = '' THEN
    RAISE EXCEPTION 'El nombre resultante no puede quedar vacío';
  END IF;
  IF v_iva IS NULL OR trim(v_iva) = '' THEN
    RAISE EXCEPTION 'La condición de IVA es obligatoria para unificar';
  END IF;

  UPDATE public.clientes
  SET nombre = left('__fusionado_' || p_id_secundario::text || '_' || extract(epoch from now())::bigint::text, 120),
      activo = false, updated_at = now()
  WHERE id = p_id_secundario;

  UPDATE public.clientes
  SET nombre = trim(v_nombre), apellido = v_apellido, empresa = v_empresa,
      telefono = v_telefono, email = v_email, dni_cuit = v_dni, direccion = v_direccion,
      condicion_iva = v_iva, activo = true, updated_at = now()
  WHERE id = p_id_principal;

  v_nombre_sec := trim(concat_ws(' ', v_s.nombre, v_s.apellido));
  v_dni_sec := regexp_replace(COALESCE(v_s.dni_cuit, ''), '\D', '', 'g');

  BEGIN
    IF length(v_nombre_sec) >= 3 THEN
      UPDATE public.ordenes_trabajo
      SET cliente = trim(v_nombre),
          telefono_cliente = COALESCE(v_telefono, telefono_cliente),
          email_cliente = COALESCE(v_email, email_cliente),
          dni_cuit = COALESCE(v_dni, dni_cuit)
      WHERE cliente ILIKE '%' || replace(v_nombre_sec, '%', '') || '%';
    END IF;
    IF length(v_dni_sec) >= 6 THEN
      UPDATE public.ordenes_trabajo
      SET cliente = trim(v_nombre),
          telefono_cliente = COALESCE(v_telefono, telefono_cliente),
          email_cliente = COALESCE(v_email, email_cliente),
          dni_cuit = COALESCE(v_dni, dni_cuit)
      WHERE dni_cuit ILIKE '%' || v_dni_sec || '%';
    END IF;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  RETURN QUERY SELECT * FROM public.clientes_publico WHERE id = p_id_principal;
END;
$function$
;

create or replace view public.staff_usuarios_activos as
 SELECT id,
    nombre,
    rol
   FROM usuarios_publico;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.staff_usuarios_activos to anon;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.staff_usuarios_activos to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.staff_usuarios_activos to service_role;
