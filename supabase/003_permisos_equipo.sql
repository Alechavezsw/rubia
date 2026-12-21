-- Rubia Motors: reglas de acceso para el equipo (etapa 2 de PLAN_PERMISOS.md).
--
-- Se aplica después de 000, 001 y 002. Se puede volver a ejecutar sin problema.
-- Qué hace:
--   1. Identifica a la persona por el pase firmado que entrega el servidor al ingresar.
--   2. Deja las reglas viejas solo para el acceso sin pase (anon). Se quitan en la etapa 4.
--   3. Crea las reglas del equipo, por rol. Administración y Gerencia entran a todo.
--   4. Cierra la escritura a través de vistas, que salteaba todas las reglas.
--
-- Lo que no figura acá queda cerrado para el navegador y se usa a través de funciones o del servidor.
-- Las funciones con permisos propios se revisan en la etapa 3: hasta entonces pueden saltear estas reglas.

begin;

-- ---------------------------------------------------------------------------
-- 1. Quién es
-- ---------------------------------------------------------------------------
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated, service_role;

-- Número de usuario del pase. Sin pase, o con uno sin número, da null.
create or replace function privado.staff_id() returns integer
language sql stable set search_path = '' as $$
  select case when auth.jwt() ->> 'staff_id' ~ '^[0-9]{1,9}$' then (auth.jwt() ->> 'staff_id')::integer end
$$;

-- Rol actual, leído de la tabla: una baja o un cambio de rol vale en el momento, aunque el pase siga vigente.
create or replace function privado.staff_rol() returns text
language sql stable security definer set search_path = '' as $$
  select u.rol from public.usuarios u where u.id = privado.staff_id() and u.activo is not false
$$;

-- Personal activo. Los operarios externos (bolsa) no son parte del equipo.
create or replace function privado.es_staff() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(privado.staff_rol() <> 'operario-bolsa', false)
$$;

-- Administración y Gerencia siempre. Taller y Estética incluyen Salón de ventas, igual que en la app (usuarioRolesExtra.ts).
create or replace function privado.tiene_rol(p_roles text[]) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    r.rol in ('administracion', 'gerencia')
    or r.rol = any (p_roles)
    or (r.rol in ('imprenta', 'taller-grafico') and 'mostrador' = any (p_roles)), false)
  from (select privado.staff_rol() as rol) r
$$;

-- Filtro de las vistas: con pase hay que ser del equipo. Sin pase sigue igual hasta la etapa 4.
create or replace function privado.puede_ver_vistas() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.jwt() ->> 'role' is distinct from 'authenticated' or privado.es_staff()
$$;

revoke all on all functions in schema privado from public;
grant execute on all functions in schema privado to authenticated, service_role;
grant execute on function privado.puede_ver_vistas() to anon;

-- ---------------------------------------------------------------------------
-- 2. Reglas viejas: solo para el acceso sin pase
-- ---------------------------------------------------------------------------
do $$
declare p record;
begin
  for p in select tablename, policyname, roles from pg_policies
           where schemaname = 'public' and roles && '{public,authenticated}'::name[] loop
    if p.roles && '{public,anon}'::name[] then
      execute format('alter policy %I on public.%I to anon', p.policyname, p.tablename);
    else
      execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Reglas del equipo
-- ---------------------------------------------------------------------------
-- permisos: v = ver, c = crear, e = editar, b = borrar.
-- roles: 'equipo' = todo el personal activo; 'admin' = solo Administración y Gerencia; o una lista de roles.
do $$
declare
  r record;
  t text;
  letra text;
  cond text;
  ventas constant text := 'mostrador,caja,presupuestos,diseno';
  caja constant text := 'caja,mostrador,diseno';
begin
  for r in
    select * from (values
      -- Órdenes y trabajo diario
      ('ordenes_trabajo historial_movimientos comentarios_orden', 'vce', 'equipo'),
      ('enlaces_adjuntos tarea_subitems orden_lineas_m2', 'vceb', 'equipo'),
      ('orden_relevamiento relevamiento_subitems firmas_entrega_cliente', 'vce', 'equipo'),
      ('tareas orden_materiales materiales tiempo_trabajo sectores usuario_sectores protocolos_bases', 'v', 'equipo'),
      ('impresoras impresora_uso', 'vce', 'equipo'),
      ('impresora_historial_estado', 'vc', 'equipo'),
      ('inventario_sector inventario_taller_grafico metalurgica_inventario_herramientas', 'vce', 'equipo'),
      ('metalurgica_inventario_movimientos', 'vc', 'equipo'),
      ('plotai_memoria', 'c', 'equipo'),
      ('work_pool_solicitudes work_pool_pricing_rules work_pool_profiles', 'v', 'equipo'),
      ('work_pool_jobs', 've', 'equipo'),
      ('work_pool_valoraciones', 'vc', 'equipo'),
      ('work_pool_profiles', 'ce', 'diseno,recursos-humanos'),

      -- Atención al público
      ('atencion_conversaciones atencion_reclamos solicitudes_atencion_chat atenciones_mostrador', 've', 'equipo'),
      ('atencion_satisfaccion_encuestas atencion_satisfaccion_entrega briefs_publicos', 'v', 'equipo'),
      ('briefs_publicos_archivos', 'vc', 'equipo'),
      ('pedidos_clientes', 've', 'equipo'),
      ('pedidos_clientes_items', 'v', 'equipo'),
      ('mensajes_pedidos_clientes', 'vce', 'equipo'),
      ('presupuestos_clientes presupuestos_clientes_items', 'v', ventas),
      ('cliente_solicitudes_registro', 'vce', 'admin'),

      -- Ventas y cuenta corriente de clientes
      ('ventas ventas_items ventas_auditoria oportunidades_venta presupuestos_ventas_items presupuestos_ventas_auditoria', 'v', ventas),
      ('remitos remitos_items remitos_cai totem_impresion_solicitudes', 'v', ventas),
      ('presupuestos_ventas', 've', ventas),
      ('facturas_venta facturas_items cuentas_por_cobrar saldos_favor_clientes saldos_favor_movimientos', 'v', ventas),
      ('clientes_cuenta_corriente cc_cuenta_movimientos', 'v', ventas),
      ('pagos_cobros', 'v', ventas || ',compras'),

      -- Caja
      ('control_caja_arqueos control_caja_cajas control_caja_cierres control_caja_concil_banco control_caja_concil_mp control_caja_diferencias control_caja_egreso_solicitudes control_caja_movimientos control_caja_planillas control_caja_transferencia_lotes control_caja_traspasos', 'v', caja),

      -- Artículos y stock
      ('articulos_empresa articulos_empresa_composicion articulos_empresa_imagenes categorias_articulos subcategorias_articulos stock_movimientos', 'v', 'equipo'),
      ('articulos_empresa', 'e', 'compras'),
      ('articulos_empresa_composicion', 'cb', 'compras'),
      ('categorias_articulos subcategorias_articulos', 'ce', 'compras'),
      ('stock_movimientos', 'ceb', 'compras'),
      ('stock_movimientos', 'c', ventas),
      ('stock_depositos', 'vc', 'compras'),
      ('stock_saldo_deposito', 'vceb', 'compras'),

      -- Compras y proveedores
      ('pedidos_compras pedidos_compras_items pedidos_compras_comentarios', 'vc', 'equipo'),
      ('pedidos_compras pedidos_compras_items', 'eb', 'compras'),
      ('proveedores', 'v', 'compras,caja'),
      ('proveedores', 'ce', 'compras'),
      ('proveedores_productos', 'vce', 'compras'),
      ('precios_historial', 'vc', 'compras'),
      ('presupuestos', 'vceb', 'compras'),
      ('presupuestos_items comparacion_presupuestos', 'vc', 'compras'),
      ('cuentas_por_pagar deudas_proveedores deuda_cc_proveedores movimientos_proveedores pagos_proveedores', 'v', 'compras,caja'),
      ('facturas_compra', 'vcb', 'compras'),
      ('facturas_compra_items', 'vc', 'compras'),

      -- Bancos
      ('cuentas_bancarias', 'v', ventas || ',compras'),
      ('cuentas_bancarias', 'ce', 'admin'),
      ('movimientos_bancarios', 'v', 'compras'),
      ('pagos', 'v', 'compras,caja'),
      ('conciliaciones_bancarias conciliacion_plotai_reportes', 'vc', 'compras'),
      ('conciliacion_mp_sessions conciliacion_mp_ai_runs', 'vc', 'compras,caja'),

      -- Contabilidad y gestión
      ('asientos_contables', 'vceb', 'admin'),
      ('asientos_detalle costos_op erp_cheques_historial erp_gastos_categorias', 'vc', 'admin'),
      ('plan_cuentas erp_cheques erp_cobradores erp_retenciones erp_indices_inflacion erp_liquidaciones_iva erp_periodos_contables', 'vce', 'admin'),
      ('erp_asientos_modelo erp_asientos_modelo_detalle erp_compromisos erp_compromisos_vencimientos erp_gastos erp_gastos_fijos erp_presupuestos', 'vceb', 'admin'),
      ('erp_clientes_relacionados erp_cobrador_clientes', 'vcb', 'admin'),
      ('erp_alertas_cxp', 've', 'admin'),
      ('erp_gastos_movimientos configuracion_afip', 'v', 'admin'),

      -- Recursos Humanos (lo propio de cada persona va más abajo)
      ('legajos_empleados', 've', 'recursos-humanos'),
      ('asistencia rrhh_novedades rrhh_doc_lotes rrhh_doc_items menu_descuentos_beneficio_comida', 'vceb', 'recursos-humanos'),
      ('usuarios_bajas_log horarios_empleados rrhh_postulaciones rrhh_reloj_reportes_semanales rrhh_onboarding_items', 'v', 'recursos-humanos'),
      ('rrhh_eventos_laborales rrhh_medicina_registros', 'vc', 'recursos-humanos'),
      ('rrhh_libro_sueldos rrhh_sueldo_fichas rrhh_liquidacion_deudas rrhh_liquidacion_periodos rrhh_puestos rrhh_sabado_medio rrhh_turnos_rotacion rrhh_turnos_rotacion_asignados', 'vce', 'recursos-humanos'),
      ('rrhh_libro_sueldos_items rrhh_liquidacion_lineas rrhh_liquidacion_pagos rrhh_turnos_rotacion_slots rrhh_vacaciones_ajustes', 'vcb', 'recursos-humanos'),
      ('rrhh_onboarding_instancias rrhh_onboarding_progreso', 've', 'recursos-humanos'),
      ('rrhh_clima_encuestas', 'ce', 'recursos-humanos'),
      ('rrhh_clima_preguntas', 'c', 'recursos-humanos'),
      ('rrhh_clima_respuestas', 'v', 'recursos-humanos'),
      ('rrhh_clima_encuestas rrhh_clima_preguntas', 'v', 'equipo'),
      ('rrhh_clima_respuestas', 'c', 'equipo'),

      -- Menú diario
      ('menu_platos menus_diarios', 'v', 'equipo'),
      ('menu_platos menus_diarios', 'ceb', 'recursos-humanos'),
      ('menu_selecciones', 'vb', 'recursos-humanos'),

      -- Flota propia
      ('vehiculos registros_salidas_vehiculos reservas_vehiculos_flota', 'v', 'equipo'),
      ('vehiculos', 'ceb', 'caja'),
      ('registros_salidas_vehiculos', 'e', 'caja'),
      ('reservas_vehiculos_flota', 'e', 'caja'),

      -- Usuarios: las altas, bajas, roles y claves pasan por funciones
      ('usuarios', 'v', 'equipo'),
      ('usuarios', 'e', 'recursos-humanos')
    ) as m(tablas, permisos, roles)
  loop
    cond := case r.roles
      when 'equipo' then '(select privado.es_staff())'
      when 'admin' then '(select privado.tiene_rol(''{}''))'
      else format('(select privado.tiene_rol(%L))', '{' || r.roles || '}')
    end;
    foreach t in array string_to_array(r.tablas, ' ') loop
      foreach letra in array regexp_split_to_array(r.permisos, '') loop
        -- El nombre lleva a quién alcanza: una tabla puede tener "equipo" y además un rol.
        declare nombre text := format('equipo_%s_%s',
          case letra when 'v' then 'ver' when 'c' then 'crear' when 'e' then 'editar' else 'borrar' end,
          replace(replace(r.roles, ',', '_'), '-', '_'));
        begin
          execute format('drop policy if exists %I on public.%I', nombre, t);
          execute format('create policy %I on public.%I for %s to authenticated %s', nombre, t,
            case letra when 'v' then 'select' when 'c' then 'insert' when 'e' then 'update' else 'delete' end,
            case letra when 'c' then 'with check (' || cond || ')'
                       when 'e' then 'using (' || cond || ') with check (' || cond || ')'
                       else 'using (' || cond || ')' end);
        end;
      end loop;
    end loop;
  end loop;
end $$;

-- Lo propio: cada persona ve sus datos aunque no sea de Recursos Humanos.
do $$
declare t text;
begin
  foreach t in array array['legajos_empleados', 'horarios_empleados', 'asistencia', 'rrhh_novedades', 'rrhh_eventos_laborales',
    'rrhh_doc_items', 'rrhh_vacaciones_ajustes', 'rrhh_turnos_rotacion_asignados', 'menu_descuentos_beneficio_comida', 'menu_selecciones'] loop
    execute format('drop policy if exists propio_ver on public.%I', t);
    execute format('create policy propio_ver on public.%I for select to authenticated
      using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()))', t);
  end loop;

  foreach t in array array['menu_selecciones', 'menu_descuentos_beneficio_comida'] loop
    execute format('drop policy if exists propio_crear on public.%I', t);
    execute format('create policy propio_crear on public.%I for insert to authenticated
      with check ((select privado.es_staff()) and id_usuario = (select privado.staff_id()))', t);
    execute format('drop policy if exists propio_borrar on public.%I', t);
    execute format('create policy propio_borrar on public.%I for delete to authenticated
      using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()))', t);
  end loop;
end $$;

drop policy if exists propio_editar on public.menu_selecciones;
create policy propio_editar on public.menu_selecciones for update to authenticated
  using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()))
  with check (id_usuario = (select privado.staff_id()));

-- Recibos: ver el período del propio recibo y firmarlo una sola vez.
drop policy if exists propio_ver on public.rrhh_doc_lotes;
create policy propio_ver on public.rrhh_doc_lotes for select to authenticated
  using ((select privado.es_staff()) and exists (
    select 1 from public.rrhh_doc_items i where i.id_lote = rrhh_doc_lotes.id and i.id_usuario = (select privado.staff_id())));
drop policy if exists propio_firmar on public.rrhh_doc_items;
create policy propio_firmar on public.rrhh_doc_items for update to authenticated
  using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()) and estado = 'pendiente')
  with check (id_usuario = (select privado.staff_id()) and estado = 'firmado');

-- Pedidos de compra: quien lo pide puede corregirlo o deshacerlo mientras esté pendiente de aprobar.
drop policy if exists propio_editar on public.pedidos_compras;
create policy propio_editar on public.pedidos_compras for update to authenticated
  using ((select privado.es_staff()) and id_solicitante = (select privado.staff_id()) and id_aprobador is null)
  with check (id_solicitante = (select privado.staff_id()) and id_aprobador is null);
drop policy if exists propio_borrar on public.pedidos_compras;
create policy propio_borrar on public.pedidos_compras for delete to authenticated
  using ((select privado.es_staff()) and id_solicitante = (select privado.staff_id()) and id_aprobador is null);

-- Flota: pedir a nombre propio, registrar la propia llegada y cancelar la propia reserva. Autorizar es de Caja y Administración.
drop policy if exists propio_crear on public.registros_salidas_vehiculos;
create policy propio_crear on public.registros_salidas_vehiculos for insert to authenticated
  with check ((select privado.es_staff()) and (id_usuario = (select privado.staff_id()) or (select privado.tiene_rol('{caja}'))));
drop policy if exists propio_editar on public.registros_salidas_vehiculos;
create policy propio_editar on public.registros_salidas_vehiculos for update to authenticated
  using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()) and estado <> 'pendiente_autorizacion')
  with check (id_usuario = (select privado.staff_id()));
drop policy if exists propio_crear on public.reservas_vehiculos_flota;
create policy propio_crear on public.reservas_vehiculos_flota for insert to authenticated
  with check ((select privado.es_staff()) and id_usuario = (select privado.staff_id()) and estado = 'pendiente_aprobacion');
drop policy if exists propio_cancelar on public.reservas_vehiculos_flota;
create policy propio_cancelar on public.reservas_vehiculos_flota for update to authenticated
  using ((select privado.es_staff()) and id_usuario = (select privado.staff_id()) and estado = 'pendiente_aprobacion')
  with check (id_usuario = (select privado.staff_id()) and estado = 'cancelada');

-- Chat: las salas comunes son de todos; las privadas (dm:<a>:<b>), solo de esas dos personas.
drop policy if exists equipo_ver on public.chat_rooms;
create policy equipo_ver on public.chat_rooms for select to authenticated
  using ((select privado.es_staff()) and (tipo is distinct from 'privado'
    or (select privado.staff_id())::text in (split_part(nombre, ':', 2), split_part(nombre, ':', 3))));
drop policy if exists equipo_crear on public.chat_rooms;
create policy equipo_crear on public.chat_rooms for insert to authenticated
  with check ((select privado.es_staff()) and (tipo is distinct from 'privado'
    or (select privado.staff_id())::text in (split_part(nombre, ':', 2), split_part(nombre, ':', 3))));
drop policy if exists equipo_ver on public.chat_messages;
create policy equipo_ver on public.chat_messages for select to authenticated
  using (room_id in (select id from public.chat_rooms));
drop policy if exists equipo_crear on public.chat_messages;
create policy equipo_crear on public.chat_messages for insert to authenticated
  with check (id_usuario = (select privado.staff_id()) and room_id in (select id from public.chat_rooms));

-- Avisos: cada uno los suyos.
drop policy if exists propio_ver on public.user_notifications;
create policy propio_ver on public.user_notifications for select to authenticated
  using ((select privado.es_staff()) and user_id = (select privado.staff_id()));

-- Usuarios: la clave cifrada no se lee, y desde el navegador solo se edita el nombre.
revoke all on public.usuarios from authenticated;
grant select (id, nombre, rol, last_seen, activo) on public.usuarios to authenticated;
grant update (nombre) on public.usuarios to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Vistas
-- ---------------------------------------------------------------------------
-- Las vistas corren con los permisos del dueño. Con permiso de escritura, usuarios_publico dejaba cambiar roles sin ingresar.
do $$
declare v record; def text;
begin
  for v in select c.relname, c.oid from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' loop
    execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated', v.relname);
    def := rtrim(pg_get_viewdef(v.oid), '; ');
    if def !~ 'puede_ver_vistas' then
      execute format('create or replace view public.%I as select * from (%s) base where (select privado.puede_ver_vistas())', v.relname, def);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Factura automática al entregar una orden
-- ---------------------------------------------------------------------------
-- Corría con los permisos de quien entrega la orden, que no tiene por qué ver la configuración de AFIP ni crear facturas.
alter function public.crear_factura_automatica_op() security definer set search_path = public;

commit;
