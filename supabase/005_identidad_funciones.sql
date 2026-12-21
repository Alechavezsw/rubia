-- Rubia Motors: identidad en las funciones (etapa 3 de PLAN_PERMISOS.md).
--
-- Se aplica después de 003 y 004. Se puede volver a ejecutar sin problema.
-- Las funciones de la base corren con permisos propios y saltean las reglas de las tablas. Qué hace este archivo:
--   1. Agrega al comienzo de cada función que usa la app un control: quién llama y con qué rol.
--   2. Las que reciben el número de una persona comprueban que sea la del pase.
--   3. Las que la app no usa quedan cerradas para el navegador.
--   4. Ninguna se puede ejecutar sin pase.
--
-- El servidor (service_role) y los procesos internos no cambian. Si una función llama a otra, se controla solo la primera.
-- Para deshacer: 005_vuelta_atras.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Controles
-- ---------------------------------------------------------------------------
-- Dice si hay que controlar a quien llama a esta función. Falso para el servidor, los triggers y las llamadas internas.
create or replace function privado.hay_que_controlar(p_funcion text) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_actual text := coalesce(current_setting('privado.funcion', true), '');
begin
  if coalesce(auth.jwt() ->> 'role', '') not in ('anon', 'authenticated') or pg_trigger_depth() > 0 then
    return false;
  end if;
  if v_actual = '' then
    perform set_config('privado.funcion', p_funcion, true);
    return true;
  end if;
  return v_actual = p_funcion;
end $$;

-- Personal activo y, si se pide, con alguno de estos roles. Administración y Gerencia siempre pasan.
create or replace function privado.exigir_rol(p_funcion text, p_roles text) returns void
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) then return; end if;
  if not privado.es_staff() then
    raise exception 'Tu sesión no está habilitada. Volvé a ingresar.' using errcode = '42501';
  end if;
  if p_roles <> 'equipo' and not privado.tiene_rol(string_to_array(p_roles, ',')) then
    raise exception 'Tu rol no tiene permiso para hacer esto.' using errcode = '42501';
  end if;
end $$;

-- La persona que hace la acción: tiene que ser la del pase. Si no se manda, se completa.
create or replace function privado.exigir_yo(p_funcion text, p_persona integer) returns integer
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) then return p_persona; end if;
  if coalesce(p_persona, 0) not in (0, privado.staff_id()) then
    raise exception 'No podés hacer esto en nombre de otra persona.' using errcode = '42501';
  end if;
  return privado.staff_id();
end $$;

-- Datos de una persona: los propios, o los de cualquiera (o todos) con alguno de estos roles.
create or replace function privado.exigir_propio(p_funcion text, p_persona integer, p_roles text) returns void
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) then return; end if;
  if p_persona is distinct from privado.staff_id() and not privado.tiene_rol(string_to_array(p_roles, ',')) then
    raise exception 'Solo podés ver o cambiar tus propios datos.' using errcode = '42501';
  end if;
end $$;

-- El nombre que queda registrado sale de la base, no del navegador.
create or replace function privado.mi_nombre(p_funcion text, p_nombre text) returns text
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) then return p_nombre; end if;
  return (select u.nombre from public.usuarios u where u.id = privado.staff_id());
end $$;

-- Cambiar la cuenta de otra persona: no se puede la de alguien con más jerarquía.
create or replace function privado.exigir_jerarquia(p_funcion text, p_persona integer) returns void
language plpgsql set search_path = '' as $$
declare
  v_rol text := (select u.rol from public.usuarios u where u.id = p_persona);
begin
  if not privado.hay_que_controlar(p_funcion) or v_rol is null or p_persona = privado.staff_id() then return; end if;
  if not public.actor_puede_asignar_rol(privado.staff_id(), v_rol) then
    raise exception 'No podés cambiar la cuenta de una persona con ese rol.' using errcode = '42501';
  end if;
end $$;

-- Claves de operarios externos: no sirve para cambiar la de alguien del equipo, salvo Administración y Gerencia.
create or replace function privado.exigir_externo(p_funcion text, p_persona integer) returns void
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) or privado.tiene_rol('{}') then return; end if;
  if not exists (select 1 from public.usuarios u where u.id = p_persona and u.rol in ('operario-diseno', 'operario-bolsa')) then
    raise exception 'Solo podés cambiar la clave de operarios externos.' using errcode = '42501';
  end if;
end $$;

-- Actas: las cambia quien las cargó, o Administración y Gerencia.
create or replace function privado.exigir_acta(p_funcion text, p_acta integer) returns void
language plpgsql set search_path = '' as $$
begin
  if not privado.hay_que_controlar(p_funcion) or privado.tiene_rol('{}') then return; end if;
  if not exists (select 1 from public.libro_actas_sectores a where a.id = p_acta and a.usuario_id = privado.staff_id()) then
    raise exception 'Solo puede cambiar el acta quien la cargó.' using errcode = '42501';
  end if;
end $$;

revoke all on function privado.hay_que_controlar(text), privado.exigir_rol(text, text), privado.exigir_yo(text, integer),
  privado.exigir_propio(text, integer, text), privado.mi_nombre(text, text), privado.exigir_jerarquia(text, integer),
  privado.exigir_externo(text, integer), privado.exigir_acta(text, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Regla de cada función
-- ---------------------------------------------------------------------------
-- roles: 'equipo' = todo el personal activo; 'admin' = Administración y Gerencia; o una lista de roles.
-- controles: yo:<dato> = tiene que ser la persona del pase; propio:<dato> = la propia persona o Recursos Humanos;
--            nombre:<dato> = se completa con el nombre real; jerarquia:<dato>; externo:<dato>; acta:<dato>.
create temp table reglas_funciones (funciones text, roles text, controles text) on commit drop;

insert into reglas_funciones values
  -- Sesión, avisos y chat
  ('abrir_sesion_plataforma cerrar_sesion_plataforma ping_sesion_plataforma registrar_vista_plataforma', 'equipo', 'yo:p_usuario_id'),
  ('listar_sesiones_plataforma listar_vistas_sesion_plataforma', 'admin', 'yo:p_solicitante_id'),
  ('listar_notificaciones_usuario marcar_notificacion_leida marcar_todas_notificaciones_leidas', 'equipo', 'yo:p_user_id'),
  ('chat_contar_no_leidos_por_rooms chat_last_seen_otros chat_marcar_leido chat_toggle_reaccion generar_prueba_mensaje_dm', 'equipo', 'yo:p_user_id'),
  ('marcar_usuario_online', 'equipo', 'yo:p_user_id'),
  ('obtener_o_crear_room_dm', 'equipo', 'yo:p_usuario_a'),
  ('contar_mensajes_canal obtener_usuarios_online obtener_prueba_mensaje_por_token crear_notificacion_usuario notif_existe_reciente', 'equipo', null),
  ('listar_usuarios obtener_usuarios_por_ids usuarios_ids_por_roles listar_fechas_plot_hoy', 'equipo', null),

  -- Usuarios
  ('crear_usuario', 'recursos-humanos', 'yo:p_actor_id'),
  ('actualizar_usuario', 'recursos-humanos', 'yo:p_actor_id jerarquia:p_id'),
  ('dar_de_baja_usuario eliminar_usuario reactivar_usuario', 'recursos-humanos', 'yo:p_registrado_por jerarquia:p_id'),

  -- Órdenes y trabajo diario
  ('actualizar_etapa_impresion_digital actualizar_etapa_instalaciones actualizar_etapa_metalurgica actualizar_etapa_taller_grafico actualizar_etapa_taller_imprenta', 'equipo', 'nombre:p_nombre_usuario'),
  ('registrar_cambio_manual_v2', 'equipo', 'yo:p_id_usuario nombre:p_nombre_usuario'),
  ('iniciar_tiempo_trabajo registrar_tiempo_manual', 'equipo', 'yo:p_usuario_id nombre:p_usuario_nombre'),
  ('obtener_tiempo_usuario', 'equipo', 'propio:p_usuario_id'),
  ('finalizar_tiempo_trabajo obtener_tiempo_trabajo_orden create_orden_with_contact update_orden_with_contact sync_op_grupo_sectores_y_fichas transformar_ficha_no_op_a_op next_numero_ficha_no_op notificar_checklist_ficha_no_op', 'equipo', null),
  ('delete_enlaces_adjuntos_grupo delete_enlaces_adjuntos_grupo_por_enlace_id get_enlaces_adjuntos_grupo get_orden_seguimiento_publico', 'equipo', null),
  ('agregar_etiqueta_disponible obtener_color_etiqueta obtener_etiquetas_disponibles', 'equipo', null),
  ('obtener_historial_etapas_instalaciones obtener_historial_etapas_metalurgica obtener_historial_etapas_taller_grafico obtener_historial_etapas_taller_imprenta', 'equipo', null),
  ('solicitar_revision_orden aprobar_revision_orden rechazar_revision_orden obtener_revisiones_orden', 'equipo', null),
  ('obtener_estadisticas_periodo obtener_estadisticas_sector obtener_estadisticas_usuario', 'equipo', null),
  ('agregar_trabajo_galeria', 'equipo', 'yo:p_usuario_subio_id nombre:p_usuario_subio_nombre'),
  ('obtener_categorias_galeria obtener_trabajos_galeria', 'equipo', null),
  ('crear_acta_sector', 'equipo', 'yo:p_usuario_id nombre:p_usuario_nombre'),
  ('listar_actas_sector obtener_acta_sector', 'equipo', null),
  ('actualizar_acta_sector eliminar_acta_sector', 'equipo', 'acta:p_id_acta'),
  ('crear_protocolo_base eliminar_protocolo_base', 'recursos-humanos', 'yo:p_usuario_id'),
  ('crear_cita_asesor actualizar_cita_asesor eliminar_cita_asesor obtener_citas_asesor', 'equipo', null),

  -- Atención al público y pantallas heredadas
  ('crear_atencion_mostrador', 'equipo', 'yo:p_usuario_id nombre:p_usuario_nombre'),
  ('obtener_atenciones_mostrador crear_reclamo_atencion buscar_reclamos_publico notificar_reclamo_sector registrar_satisfaccion_entrega_public registrar_encuesta_satisfaccion_public', 'equipo', null),
  ('crear_brief_publico', 'equipo', 'yo:p_creado_por'),
  ('actualizar_brief_publico actualizar_brief_publico_completo asociar_brief_a_orden generar_brief_token listar_briefs_pendientes obtener_brief_por_token obtener_orden_por_brief_token', 'equipo', null),
  ('listar_envios_archivos_qr marcar_envio_archivos_qr', 'equipo', 'yo:p_actor_id'),
  ('registrar_envio_archivos_qr crear_sesion_qr_upload_totem finalizar_sesion_qr_upload_totem obtener_sesion_qr_upload_totem registrar_archivo_sesion_qr_totem listar_pantalla_totem_publica registrar_disenador_en_camino', 'equipo', null),
  ('listar_solicitudes_impresion_totem marcar_impreso_solicitud_impresion_totem marcar_pago_solicitud_impresion_totem', 'mostrador,caja,diseno', 'yo:p_usuario_id'),
  ('crear_solicitud_impresion_totem', 'mostrador,caja,diseno', null),

  -- Clientes
  ('crear_cliente crear_cliente_sin_acceso actualizar_cliente actualizar_cliente_ficha fusionar_clientes habilitar_acceso_cliente quitar_acceso_cliente aceptar_solicitud_alta_cliente rechazar_solicitud_alta_cliente listar_solicitudes_alta_cliente', 'equipo', 'yo:p_actor_id'),
  ('buscar_o_crear_cliente crear_solicitud_alta_cliente cliente_habilitado_cuenta_corriente guardar_preferencias_cliente obtener_preferencias_cliente obtener_todas_preferencias_clientes', 'equipo', null),
  ('crear_mensaje_pedido_cliente', 'equipo', 'yo:p_id_usuario'),
  ('obtener_mensajes_pedido obtener_pedidos_cliente obtener_detalle_pedido_cliente', 'equipo', null),
  ('convertir_pedido_a_op', 'equipo', 'yo:p_id_usuario_convertidor nombre:p_nombre_usuario_convertidor'),
  ('actualizar_presupuesto_cliente convertir_presupuesto_a_pedido_cliente listar_presupuestos_clientes_admin obtener_detalle_presupuesto_cliente', 'mostrador,caja,presupuestos,diseno', null),

  -- Ventas
  ('ventas_crear_con_items ventas_crear_desde_oportunidad ventas_crear_directa ventas_crear_oportunidad ventas_actualizar_oportunidad ventas_agregar_item ventas_anular_motivo ventas_borrar_item_motivo ventas_editar_item ventas_registrar_cambio ventas_upsert venta_actualizar_cobro', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id'),
  ('ventas_crear_seguimiento', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id yo:p_id_usuario nombre:p_nombre_usuario'),
  ('venta_registrar_cobro', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id nombre:p_usuario_nombre'),
  ('venta_listar_cobros obtener_oportunidades_venta sugerir_oportunidades_venta remitos_pendientes', 'mostrador,caja,presupuestos,diseno', null),
  ('obtener_ventas', 'mostrador,caja,presupuestos,diseno,compras,recursos-humanos', null),
  ('actualizar_presupuesto_venta actualizar_estado_presupuesto_venta registrar_auditoria_presupuesto_venta', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id nombre:p_actor_nombre'),
  ('crear_presupuesto_venta listar_presupuestos_ventas_admin obtener_detalle_presupuesto_venta', 'mostrador,caja,presupuestos,diseno', null),
  ('remito_crear remito_anular remito_cai_guardar', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id'),
  ('get_configuracion_condiciones_venta get_configuracion_precios_ventas', 'equipo', null),
  ('guardar_configuracion_condiciones_venta guardar_configuracion_precios_ventas', 'mostrador,caja,presupuestos,diseno', null),
  ('comisiones_config_get comisiones_guardar_config comisiones_guardar_vendedor comisiones_recalcular comisiones_listar comisiones_listar_liquidaciones comisiones_generar_liquidacion comisiones_cambiar_estado_liquidacion', 'admin', 'yo:p_actor_id'),

  -- Cuenta corriente de clientes
  ('cc_calcular_scoring cc_quitar_cliente cc_registrar_alta cc_registrar_pago_actor', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id'),
  ('cc_actualizar_condiciones_credito cc_actualizar_scoring cc_recalcular_scoring_todos cc_registrar_intereses cc_resolver_solicitud', 'admin', 'yo:p_actor_id'),
  ('cc_compensar_con_proveedor', 'admin', 'yo:p_actor_id nombre:p_actor_nombre'),
  ('cc_actualizar_resumen_saldos cc_obtener_perfil_cliente cc_sincronizar_estados_ventas_cc cc_sincronizar_ventas_cliente', 'mostrador,caja,presupuestos,diseno', null),
  ('cc_verificar_alertas_vencimiento', 'equipo', null),
  ('saldo_favor_a_cuenta_corriente saldo_favor_aplicar saldo_favor_devolver', 'mostrador,caja,presupuestos,diseno', 'yo:p_actor_id'),

  -- Caja
  ('caja_insert_movimientos caja_upsert_aux caja_upsert_movimiento caja_upsert_arqueo caja_upsert_cierre caja_delete_movimiento caja_delete_arqueo caja_delete_cierre', 'equipo', 'yo:p_actor_id'),

  -- Proveedores, facturas y contabilidad
  ('proveedor_adjuntar_comprobante proveedor_registrar_en_cuenta proveedor_reset_cuenta', 'admin', 'yo:p_actor_id'),
  ('comercial_upsert comercial_delete erp_crear_asiento_factura', 'mostrador,caja,presupuestos,diseno,compras', 'yo:p_actor_id'),
  ('pagos_upsert tesoreria_upsert', 'compras,caja', 'yo:p_actor_id'),
  ('erp_gasto_anular', 'admin', 'yo:p_actor_id'),
  ('crear_asiento_desde_pago_cobro', 'mostrador,caja,presupuestos,diseno,compras,recursos-humanos', null),
  ('erp_refresh_alertas_cxp erp_sync_cxp_desde_facturas_compra', 'compras,caja', null),
  ('generar_numero_factura get_configuracion_afip_facturacion get_configuracion_afip_resumen', 'mostrador,caja,presupuestos,diseno,compras', null),
  ('guardar_configuracion_afip', 'admin', null),

  -- Artículos
  ('obtener_categorias_articulos obtener_subcategorias_articulos obtener_imagenes_articulo_empresa obtener_articulos_mas_vendidos_portal', 'equipo', null),
  ('crear_articulo_empresa actualizar_articulo_empresa eliminar_articulo_empresa agregar_imagen_articulo_empresa eliminar_imagen_articulo_empresa', 'mostrador,caja,presupuestos,diseno,compras', null),
  ('actualizar_categoria_articulo eliminar_categoria_articulo actualizar_subcategoria_articulo eliminar_subcategoria_articulo', 'mostrador,caja,presupuestos,diseno,compras', null),

  -- Recursos Humanos: lo propio
  ('obtener_legajo_empleado obtener_asistencia obtener_ausencias obtener_horarios_usuario obtener_turnos obtener_capacitaciones obtener_capacitaciones_usuario obtener_solicitudes_he obtener_solicitudes_permisos crear_solicitud_he crear_solicitud_permiso', 'equipo', 'propio:p_id_usuario'),
  ('obtener_evaluaciones', 'equipo', 'propio:p_id_usuario_evaluado'),
  ('adjuntar_archivo_solicitud_permiso cancelar_solicitud cancelar_solicitud_he inscribirse_capacitacion cancelar_inscripcion', 'equipo', 'yo:p_id_usuario'),
  ('usuario_mis_pruebas', 'equipo', 'propio:p_usuario_id'),
  ('usuario_prueba_iniciar usuario_prueba_finalizar usuario_prueba_pantalla usuario_prueba_responder', 'equipo', 'yo:p_usuario_id'),

  -- Recursos Humanos: gestión
  ('registrar_entrada registrar_salida registrar_asistencia_reloj registrar_asistencia_capacitacion crear_actualizar_horario eliminar_horario eliminar_horario_fijo upsert_horario_fijo crear_actualizar_turno eliminar_turno obtener_sabados_medio', 'recursos-humanos', null),
  ('upsert_sabado_medio', 'recursos-humanos', 'yo:p_updated_by'),
  ('guardar_reloj_reporte_semanal', 'recursos-humanos', 'yo:p_registrado_por'),
  ('crear_actualizar_legajo crear_ausencia eliminar_ausencia eliminar_solicitud rrhh_onboarding_iniciar obtener_estadisticas_notificaciones', 'recursos-humanos', null),
  ('aprobar_evaluacion aprobar_rechazar_ausencia aprobar_rechazar_inscripcion aprobar_rechazar_solicitud aprobar_rechazar_solicitud_he', 'recursos-humanos', 'yo:p_id_aprobador'),
  ('crear_evaluacion actualizar_evaluacion eliminar_evaluacion agregar_criterio_evaluacion actualizar_criterio_evaluacion eliminar_criterio_evaluacion', 'recursos-humanos', null),
  ('obtener_criterios_evaluacion', 'equipo', null),
  ('crear_capacitacion', 'recursos-humanos', 'yo:p_creado_por'),
  ('actualizar_capacitacion eliminar_capacitacion obtener_inscripciones_capacitacion', 'recursos-humanos', null),
  ('enviar_notificacion_masiva', 'recursos-humanos', 'yo:p_id_usuario_emisor'),
  ('listar_comunicados_rrhh_masivos eliminar_comunicado_rrhh_masivo', 'recursos-humanos', 'yo:p_usuario_id'),
  ('rrhh_postulacion_actualizar_estado rrhh_postulaciones_contar rrhh_postulaciones_funnel rrhh_postulaciones_listar rrhh_prueba_asignar rrhh_prueba_calificar_desarrollo rrhh_prueba_eliminar rrhh_prueba_guardar rrhh_prueba_obtener rrhh_prueba_resultados rrhh_pruebas_listar', 'recursos-humanos', 'yo:p_usuario_id'),
  ('rrhh_postulacion_set_metadata_ia work_pool_mirror_rrhh_postulacion crear_postulacion_cv_public crear_postulacion_formulario_externo', 'recursos-humanos', null),

  -- Menú diario
  ('seleccionar_plato_menu cancelar_seleccion_menu actualizar_solo_turno_menu obtener_intercambios_turno_menu responder_intercambio_turno_menu', 'equipo', 'yo:p_id_usuario'),
  ('solicitar_intercambio_turno_menu', 'equipo', 'yo:p_id_solicita'),
  ('obtener_seleccion_usuario_menu', 'equipo', 'propio:p_id_usuario'),
  ('obtener_menus_diarios obtener_selecciones_menu', 'equipo', null),
  ('crear_actualizar_menu_diario', 'recursos-humanos', 'yo:p_creado_por'),
  ('eliminar_menu_diario', 'recursos-humanos', null),

  -- Bolsa de trabajo
  ('work_pool_tomar_job work_pool_entregar_job work_pool_job_detalle_operario work_pool_operario_nota_crear work_pool_operario_nota_eliminar work_pool_operario_nota_listar work_pool_operario_nota_toggle contar_mensajes_operario_no_leidos crear_mensaje_pedido_operario_externo listar_pedidos_chat_operario marcar_mensajes_pedido_leidos_operario obtener_mensajes_pedido_operario', 'equipo', 'yo:p_id_usuario'),
  ('work_pool_saldo_operario', 'equipo', 'propio:p_id_usuario'),
  ('work_pool_operario_notas_estadisticas work_pool_operario_notas_legajo work_pool_operario_notas_supervision', 'equipo', 'yo:p_id_actor'),
  ('work_pool_operario_buscar_asociaciones work_pool_operario_nota_listar_job work_pool_filter_usuarios_activos work_pool_resumen_plot work_pool_enviar_solicitud', 'equipo', null),
  ('work_pool_crear_job', 'presupuestos', 'yo:p_id_usuario_creador'),
  ('work_pool_aprobar_job', 'presupuestos', 'yo:p_id_usuario_aprobador'),
  ('work_pool_solicitar_cambios_job', 'presupuestos', 'yo:p_id_usuario'),
  ('work_pool_registrar_pago', 'presupuestos', 'yo:p_registrado_por'),
  ('work_pool_aprobar_solicitud work_pool_rechazar_solicitud', 'presupuestos', 'yo:p_id_admin'),
  ('work_pool_password_en_uso', 'presupuestos', null),
  ('work_pool_regenerar_credenciales', 'presupuestos', 'externo:p_id_usuario');

-- ---------------------------------------------------------------------------
-- 3. Se aplican
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
  f record;
  c text;
  tipo text;
  dato text;
  control text;
  def text;
  cuerpo text;
  nuevo text;
  inicio integer;
begin
  for r in select unnest(string_to_array(funciones, ' ')) as nombre, roles, controles from reglas_funciones loop
    if not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = r.nombre and prosecdef) then
      raise exception 'No existe la función %', r.nombre;
    end if;

    for f in select p.oid, p.prosrc, p.proretset, p.proargnames, p.proargmodes, p.proallargtypes, l.lanname from pg_proc p join pg_language l on l.oid = p.prolang
             where p.pronamespace = 'public'::regnamespace and p.proname = r.nombre loop
      control := format(E'  PERFORM privado.exigir_rol(%L, %L); -- control de acceso\n', r.nombre,
        case r.roles when 'admin' then '' else r.roles end);
      foreach c in array coalesce(string_to_array(r.controles, ' '), '{}') loop
        tipo := split_part(c, ':', 1);
        dato := split_part(c, ':', 2);
        if not dato = any (coalesce(f.proargnames, '{}')) then
          raise exception 'La función % no tiene el dato %', r.nombre, dato;
        end if;
        control := control || '  ' || case tipo
          when 'yo' then format('%1$I := privado.exigir_yo(%2$L, %1$I);', dato, r.nombre)
          when 'nombre' then format('%1$I := privado.mi_nombre(%2$L, %1$I);', dato, r.nombre)
          when 'propio' then format('PERFORM privado.exigir_propio(%2$L, %1$I, ''recursos-humanos'');', dato, r.nombre)
          when 'jerarquia' then format('PERFORM privado.exigir_jerarquia(%2$L, %1$I);', dato, r.nombre)
          when 'acta' then format('PERFORM privado.exigir_acta(%2$L, %1$I);', dato, r.nombre)
          when 'externo' then format('PERFORM privado.exigir_externo(%2$L, %1$I);', dato, r.nombre)
        end || E' -- control de acceso\n';
      end loop;

      def := pg_get_functiondef(f.oid);
      if f.lanname = 'sql' then
        -- Las que son una sola consulta pasan a plpgsql para poder llevar el control antes.
        cuerpo := rtrim(btrim(f.prosrc, E' \n\r\t'), E'; \n\r\t');
        if 't' = any (f.proargmodes) then
          -- plpgsql exige el tipo exacto de cada columna; la consulta sola lo convertía.
          select format(E'SELECT %s FROM (\n%s\n  ) q(%s)',
                   string_agg(format('q.c%s::%s', i, format_type(f.proallargtypes[i], null)), ', ' order by i), cuerpo,
                   string_agg('c' || i, ', ' order by i))
            into cuerpo from generate_subscripts(f.proargmodes, 1) i where f.proargmodes[i] = 't';
        end if;
        nuevo := E'\n#variable_conflict use_column\nBEGIN\n' || control
          || case when f.proretset then '  RETURN QUERY ' || cuerpo || ';' else '  RETURN (' || cuerpo || E'\n  );' end || E'\nEND;\n';
        def := replace(def, E'\n LANGUAGE sql\n', E'\n LANGUAGE plpgsql\n');
      else
        -- Saca el control anterior, si lo había, y lo pone al principio.
        cuerpo := regexp_replace(f.prosrc, E'[^\n]*-- control de acceso\r?\n', '', 'g');
        inicio := regexp_instr(cuerpo, '^[ \t]*BEGIN[ \t]*(--[^\n]*)?\r?\n', 1, 1, 1, 'in');
        if inicio = 0 then
          raise exception 'No se encontró el comienzo de %', r.nombre;
        end if;
        nuevo := overlay(cuerpo placing control from inicio for 0);
      end if;
      if position(f.prosrc in def) = 0 then
        raise exception 'No se pudo reemplazar el cuerpo de %', r.nombre;
      end if;
      def := overlay(def placing nuevo from position(f.prosrc in def) for length(f.prosrc));
      execute def;
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Quién puede ejecutar
-- ---------------------------------------------------------------------------
-- Las de la lista, solo con pase. El resto de las que tienen permisos propios, solo el servidor.
-- Quedan disponibles las que llaman los triggers y funciones que corren con los permisos de la persona.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as firma, p.proname,
                  p.proname in (select unnest(string_to_array(funciones, ' ')) from reglas_funciones)
                  or p.proname in ('erp_periodo_esta_cerrado', 'erp_validar_lineas_asiento', 'normalizar_condicion_iva_cliente',
                                   'extraer_dimensiones_cm', 'calcular_metros_cuadrados', 'venta_es_autogestion_totem') as en_uso
           from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prosecdef
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    if f.en_uso then
      execute format('grant execute on function %s to authenticated', f.firma);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
