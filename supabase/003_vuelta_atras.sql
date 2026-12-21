-- Vuelta atrás de 003_permisos_equipo.sql: repone las reglas, permisos y vistas que había antes.
-- Generado el 16/12/2026. Solo para emergencias: reabre los accesos que 003 cierra.

begin;

do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "articulos_empresa_composicion_all_anon" on public."articulos_empresa_composicion" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "articulos_empresa_composicion_all_auth" on public."articulos_empresa_composicion" as PERMISSIVE for ALL to authenticated using (true) with check (true);
create policy "erp_asientos_contables_all" on public."asientos_contables" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_asientos_detalle_all" on public."asientos_detalle" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "Enable delete for authenticated users" on public."asistencia" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."asistencia" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."asistencia" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."asistencia" as PERMISSIVE for UPDATE to public using (true);
create policy "atencion_conv_anon_insert" on public."atencion_conversaciones" as PERMISSIVE for INSERT to anon with check (true);
create policy "atencion_conv_anon_select" on public."atencion_conversaciones" as PERMISSIVE for SELECT to anon using (true);
create policy "atencion_conv_anon_update" on public."atencion_conversaciones" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "atencion_conv_insert" on public."atencion_conversaciones" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "atencion_conv_select" on public."atencion_conversaciones" as PERMISSIVE for SELECT to authenticated using (true);
create policy "atencion_conv_update" on public."atencion_conversaciones" as PERMISSIVE for UPDATE to authenticated using (true) with check (true);
create policy "atencion_reclamos_insert" on public."atencion_reclamos" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "atencion_reclamos_select" on public."atencion_reclamos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "atencion_reclamos_update" on public."atencion_reclamos" as PERMISSIVE for UPDATE to anon,authenticated using (true) with check (true);
create policy "atencion_satisfaccion_select_anon_authenticated" on public."atencion_satisfaccion_encuestas" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "atencion_satisfaccion_entrega_select" on public."atencion_satisfaccion_entrega" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "Enable delete for authenticated users" on public."ausencias" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."ausencias" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."ausencias" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."ausencias" as PERMISSIVE for UPDATE to public using (true);
create policy "Enable delete for authenticated users" on public."capacitaciones" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."capacitaciones" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for all authenticated users" on public."capacitaciones" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."capacitaciones" as PERMISSIVE for UPDATE to public using (true);
create policy "Enable delete for authenticated users" on public."capacitaciones_inscripciones" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."capacitaciones_inscripciones" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for all authenticated users" on public."capacitaciones_inscripciones" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."capacitaciones_inscripciones" as PERMISSIVE for UPDATE to public using (true);
create policy "anon puede leer cc config" on public."cc_config" as PERMISSIVE for SELECT to anon using (true);
create policy "cc_config_select" on public."cc_config" as PERMISSIVE for SELECT to authenticated using (true);
create policy "cc_config_update" on public."cc_config" as PERMISSIVE for UPDATE to authenticated using (true);
create policy "cc_movimientos_select_anon" on public."cc_cuenta_movimientos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "anon puede leer cc scoring historial" on public."cc_scoring_historial" as PERMISSIVE for SELECT to anon using (true);
create policy "cc_scoring_hist_insert" on public."cc_scoring_historial" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "cc_scoring_hist_select" on public."cc_scoring_historial" as PERMISSIVE for SELECT to authenticated using (true);
create policy "cliente_solicitudes_registro_anon_insert" on public."cliente_solicitudes_registro" as PERMISSIVE for INSERT to anon with check (true);
create policy "cliente_solicitudes_registro_anon_select" on public."cliente_solicitudes_registro" as PERMISSIVE for SELECT to anon using (true);
create policy "cliente_solicitudes_registro_anon_update" on public."cliente_solicitudes_registro" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "clientes_cc_select_anon" on public."clientes_cuenta_corriente" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "configuracion_condiciones_venta_anon_all" on public."configuracion_condiciones_venta" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "configuracion_precios_ventas_anon_all" on public."configuracion_precios_ventas" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "control_caja_arqueos_select" on public."control_caja_arqueos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_cajas_select" on public."control_caja_cajas" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_cierres_all" on public."control_caja_cierres" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "control_caja_cierres_select" on public."control_caja_cierres" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_concil_banco_select" on public."control_caja_concil_banco" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_concil_mp_select" on public."control_caja_concil_mp" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_diferencias_all" on public."control_caja_diferencias" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "control_caja_diferencias_select" on public."control_caja_diferencias" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_egreso_sol_select" on public."control_caja_egreso_solicitudes" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_movimientos_select" on public."control_caja_movimientos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_planillas_select" on public."control_caja_planillas" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_lotes_select" on public."control_caja_transferencia_lotes" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "control_caja_traspasos_select" on public."control_caja_traspasos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "erp_costos_op_all" on public."costos_op" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "Allow anon select cuentas bancarias" on public."cuentas_bancarias" as PERMISSIVE for SELECT to anon using (true);
create policy "Allow anon write cuentas bancarias" on public."cuentas_bancarias" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "cxc_select_anon" on public."cuentas_por_cobrar" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "cxp_select_anon" on public."cuentas_por_pagar" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "deuda_cc_proveedores_all" on public."deuda_cc_proveedores" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "deudas_proveedores_select_anon" on public."deudas_proveedores" as PERMISSIVE for SELECT to anon using (true);
create policy "deudas_proveedores_select_authenticated" on public."deudas_proveedores" as PERMISSIVE for SELECT to authenticated using (true);
create policy "erp_alertas_cxp_all" on public."erp_alertas_cxp" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_asientos_modelo acceso" on public."erp_asientos_modelo" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_asientos_modelo_detalle acceso" on public."erp_asientos_modelo_detalle" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_cheques acceso" on public."erp_cheques" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_cheques_historial acceso" on public."erp_cheques_historial" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_clientes_relacionados acceso" on public."erp_clientes_relacionados" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_cobrador_clientes acceso" on public."erp_cobrador_clientes" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_cobradores acceso" on public."erp_cobradores" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_compromisos acceso" on public."erp_compromisos" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_compromisos_vencimientos acceso" on public."erp_compromisos_vencimientos" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_gastos_delete_anon" on public."erp_gastos" as PERMISSIVE for DELETE to anon using (true);
create policy "erp_gastos_delete_auth" on public."erp_gastos" as PERMISSIVE for DELETE to authenticated using (true);
create policy "erp_gastos_insert_anon" on public."erp_gastos" as PERMISSIVE for INSERT to anon with check (true);
create policy "erp_gastos_insert_auth" on public."erp_gastos" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "erp_gastos_select_anon" on public."erp_gastos" as PERMISSIVE for SELECT to anon using (true);
create policy "erp_gastos_select_auth" on public."erp_gastos" as PERMISSIVE for SELECT to authenticated using (true);
create policy "erp_gastos_update_anon" on public."erp_gastos" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "erp_gastos_update_auth" on public."erp_gastos" as PERMISSIVE for UPDATE to authenticated using (true) with check (true);
create policy "erp_gastos_cat_insert_anon" on public."erp_gastos_categorias" as PERMISSIVE for INSERT to anon with check (true);
create policy "erp_gastos_cat_insert_auth" on public."erp_gastos_categorias" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "erp_gastos_cat_select_anon" on public."erp_gastos_categorias" as PERMISSIVE for SELECT to anon using (true);
create policy "erp_gastos_cat_select_auth" on public."erp_gastos_categorias" as PERMISSIVE for SELECT to authenticated using (true);
create policy "erp_gastos_fijos acceso" on public."erp_gastos_fijos" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_gastos_movimientos acceso" on public."erp_gastos_movimientos" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "erp_indices_inflacion acceso" on public."erp_indices_inflacion" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_liquidaciones_iva acceso" on public."erp_liquidaciones_iva" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_periodos_contables acceso" on public."erp_periodos_contables" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_presupuestos acceso" on public."erp_presupuestos" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "erp_retenciones acceso" on public."erp_retenciones" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "Allow anon select etiquetas" on public."etiquetas_disponibles" as PERMISSIVE for SELECT to anon using (true);
create policy "Allow anon write etiquetas" on public."etiquetas_disponibles" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "Enable delete for authenticated users" on public."evaluaciones" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."evaluaciones" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."evaluaciones" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."evaluaciones" as PERMISSIVE for UPDATE to public using (true);
create policy "Enable delete for authenticated users" on public."evaluaciones_criterios" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."evaluaciones_criterios" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."evaluaciones_criterios" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."evaluaciones_criterios" as PERMISSIVE for UPDATE to public using (true);
create policy "facturas_compra escritura" on public."facturas_compra" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "facturas_compra lectura" on public."facturas_compra" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "facturas_compra_items escritura" on public."facturas_compra_items" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "facturas_compra_items lectura" on public."facturas_compra_items" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "facturas_items_select_anon" on public."facturas_items" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "facturas_venta_select_anon" on public."facturas_venta" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "firmas_entrega_cliente_anon_insert" on public."firmas_entrega_cliente" as PERMISSIVE for INSERT to anon with check (true);
create policy "firmas_entrega_cliente_anon_select" on public."firmas_entrega_cliente" as PERMISSIVE for SELECT to anon using (true);
create policy "firmas_entrega_cliente_anon_update" on public."firmas_entrega_cliente" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "firmas_entrega_cliente_auth_select" on public."firmas_entrega_cliente" as PERMISSIVE for SELECT to authenticated using (true);
create policy "historial_movimientos_anon_insert" on public."historial_movimientos" as PERMISSIVE for INSERT to anon with check (true);
create policy "historial_movimientos_anon_select" on public."historial_movimientos" as PERMISSIVE for SELECT to anon using (true);
create policy "historial_movimientos_anon_update" on public."historial_movimientos" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "Enable delete for authenticated users" on public."horarios_empleados" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."horarios_empleados" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."horarios_empleados" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."horarios_empleados" as PERMISSIVE for UPDATE to public using (true);
create policy "inventario_sector_all_anon" on public."inventario_sector" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "inventario_sector_all_auth" on public."inventario_sector" as PERMISSIVE for ALL to authenticated using (true) with check (true);
create policy "Permitir actualización de actas propias o por admin" on public."libro_actas_sectores" as PERMISSIVE for UPDATE to public using (true);
create policy "Permitir creación de actas a usuarios autenticados" on public."libro_actas_sectores" as PERMISSIVE for INSERT to public with check (true);
create policy "Permitir eliminación de actas propias o por admin" on public."libro_actas_sectores" as PERMISSIVE for DELETE to public using (true);
create policy "Permitir lectura de actas a usuarios autenticados" on public."libro_actas_sectores" as PERMISSIVE for SELECT to public using (true);
create policy "menu_desc_beneficio_delete" on public."menu_descuentos_beneficio_comida" as PERMISSIVE for DELETE to public using (true);
create policy "menu_desc_beneficio_insert" on public."menu_descuentos_beneficio_comida" as PERMISSIVE for INSERT to public with check (true);
create policy "menu_desc_beneficio_select" on public."menu_descuentos_beneficio_comida" as PERMISSIVE for SELECT to public using (true);
create policy "RRHH y Admin pueden crear platos" on public."menu_platos" as PERMISSIVE for INSERT to public with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
create policy "RRHH y Admin pueden eliminar platos" on public."menu_platos" as PERMISSIVE for DELETE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
create policy "Todos pueden ver platos" on public."menu_platos" as PERMISSIVE for SELECT to public using (true);
create policy "Usuarios pueden actualizar sus selecciones" on public."menu_selecciones" as PERMISSIVE for UPDATE to public using ((id_usuario = ((auth.uid())::text)::integer));
create policy "Usuarios pueden crear selecciones" on public."menu_selecciones" as PERMISSIVE for INSERT to public with check ((id_usuario = ((auth.uid())::text)::integer));
create policy "Usuarios pueden eliminar sus selecciones" on public."menu_selecciones" as PERMISSIVE for DELETE to public using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));
create policy "Usuarios pueden ver sus selecciones" on public."menu_selecciones" as PERMISSIVE for SELECT to public using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));
create policy "RRHH y Admin pueden actualizar menús" on public."menus_diarios" as PERMISSIVE for UPDATE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
create policy "RRHH y Admin pueden crear menús" on public."menus_diarios" as PERMISSIVE for INSERT to public with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
create policy "RRHH y Admin pueden eliminar menús" on public."menus_diarios" as PERMISSIVE for DELETE to public using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
create policy "Todos pueden ver menús" on public."menus_diarios" as PERMISSIVE for SELECT to public using (true);
create policy "metal_inv_h_all_anon" on public."metalurgica_inventario_herramientas" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "metal_inv_h_all_auth" on public."metalurgica_inventario_herramientas" as PERMISSIVE for ALL to authenticated using (true) with check (true);
create policy "metal_inv_m_all_anon" on public."metalurgica_inventario_movimientos" as PERMISSIVE for ALL to anon using (true) with check (true);
create policy "metal_inv_m_all_auth" on public."metalurgica_inventario_movimientos" as PERMISSIVE for ALL to authenticated using (true) with check (true);
create policy "movimientos_bancarios_select_anon" on public."movimientos_bancarios" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "movimientos_proveedores_select_anon" on public."movimientos_proveedores" as PERMISSIVE for SELECT to anon using (true);
create policy "movimientos_proveedores_select_authenticated" on public."movimientos_proveedores" as PERMISSIVE for SELECT to authenticated using (true);
create policy "Deny direct access" on public."notificaciones_clientes" as PERMISSIVE for ALL to public using (false) with check (false);
create policy "Permitir acceso a oportunidades para usuarios autenticados" on public."oportunidades_venta" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "ordenes_trabajo_anon_insert" on public."ordenes_trabajo" as PERMISSIVE for INSERT to anon with check (true);
create policy "ordenes_trabajo_anon_select" on public."ordenes_trabajo" as PERMISSIVE for SELECT to anon using (true);
create policy "ordenes_trabajo_anon_update" on public."ordenes_trabajo" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "pagos_select_anon" on public."pagos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "pagos_cobros_select_anon" on public."pagos_cobros" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "pagos_proveedores_select_anon" on public."pagos_proveedores" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "erp_plan_cuentas_all" on public."plan_cuentas" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "plotai_sprint_snapshots_all" on public."plotai_sprint_snapshots" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "Usuarios autenticados pueden insertar/actualizar preferencias" on public."preferencias_clientes" as PERMISSIVE for ALL to authenticated using (true) with check (true);
create policy "Usuarios autenticados pueden leer preferencias" on public."preferencias_clientes" as PERMISSIVE for SELECT to authenticated using (true);
create policy "presupuestos_ventas_auditoria_select" on public."presupuestos_ventas_auditoria" as PERMISSIVE for SELECT to public using (true);
create policy "protocolos_bases_select_authenticated" on public."protocolos_bases" as PERMISSIVE for SELECT to authenticated using (true);
create policy "protocolos_bases_select_public" on public."protocolos_bases" as PERMISSIVE for SELECT to public using (true);
create policy "Todos pueden actualizar sus propios registros" on public."registros_salidas_vehiculos" as PERMISSIVE for UPDATE to authenticated using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND (usuarios.rol = ANY (ARRAY['administracion'::text, 'caja'::text, 'gerencia'::text])))))));
create policy "Todos pueden crear registros de salidas" on public."registros_salidas_vehiculos" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "Todos pueden ver registros de salidas" on public."registros_salidas_vehiculos" as PERMISSIVE for SELECT to authenticated using (true);
create policy "anon puede actualizar registros salidas" on public."registros_salidas_vehiculos" as PERMISSIVE for UPDATE to anon using (true);
create policy "anon puede insertar registros salidas" on public."registros_salidas_vehiculos" as PERMISSIVE for INSERT to anon with check (true);
create policy "anon puede leer registros salidas" on public."registros_salidas_vehiculos" as PERMISSIVE for SELECT to anon using (true);
create policy "remitos_select_anon" on public."remitos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "remitos_cai_select" on public."remitos_cai" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "remitos_items_select_anon" on public."remitos_items" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "anon actualiza reservas flota" on public."reservas_vehiculos_flota" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "anon inserta reservas flota" on public."reservas_vehiculos_flota" as PERMISSIVE for INSERT to anon with check (true);
create policy "anon lee reservas flota" on public."reservas_vehiculos_flota" as PERMISSIVE for SELECT to anon using (true);
create policy "rrhh_clima_encuestas_all" on public."rrhh_clima_encuestas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_clima_preguntas_all" on public."rrhh_clima_preguntas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_clima_respuestas_all" on public."rrhh_clima_respuestas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_doc_items_all" on public."rrhh_doc_items" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_doc_lotes_all" on public."rrhh_doc_lotes" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_libro_sueldos_all" on public."rrhh_libro_sueldos" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_libro_sueldos_items_all" on public."rrhh_libro_sueldos_items" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_liquidacion_deudas_all" on public."rrhh_liquidacion_deudas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_liquidacion_lineas_all" on public."rrhh_liquidacion_lineas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_liquidacion_pagos_all" on public."rrhh_liquidacion_pagos" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_liquidacion_periodos_all" on public."rrhh_liquidacion_periodos" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_medicina_registros_all" on public."rrhh_medicina_registros" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_novedades_delete" on public."rrhh_novedades" as PERMISSIVE for DELETE to public using (true);
create policy "rrhh_novedades_insert" on public."rrhh_novedades" as PERMISSIVE for INSERT to public with check (true);
create policy "rrhh_novedades_select" on public."rrhh_novedades" as PERMISSIVE for SELECT to public using (true);
create policy "rrhh_novedades_update" on public."rrhh_novedades" as PERMISSIVE for UPDATE to public using (true) with check (true);
create policy "rrhh_onboarding_instancias_all" on public."rrhh_onboarding_instancias" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_onboarding_items_all" on public."rrhh_onboarding_items" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_onboarding_plantillas_all" on public."rrhh_onboarding_plantillas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_onboarding_progreso_all" on public."rrhh_onboarding_progreso" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_postulaciones_insert" on public."rrhh_postulaciones" as PERMISSIVE for INSERT to public with check (true);
create policy "rrhh_postulaciones_select" on public."rrhh_postulaciones" as PERMISSIVE for SELECT to public using (true);
create policy "rrhh_postulaciones_update" on public."rrhh_postulaciones" as PERMISSIVE for UPDATE to public using (true) with check (true);
create policy "rrhh_puestos_all" on public."rrhh_puestos" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_reloj_reportes_all" on public."rrhh_reloj_reportes_semanales" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_sabado_medio_delete" on public."rrhh_sabado_medio" as PERMISSIVE for DELETE to anon,authenticated using (true);
create policy "rrhh_sabado_medio_insert" on public."rrhh_sabado_medio" as PERMISSIVE for INSERT to anon,authenticated with check (true);
create policy "rrhh_sabado_medio_select" on public."rrhh_sabado_medio" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "rrhh_sabado_medio_update" on public."rrhh_sabado_medio" as PERMISSIVE for UPDATE to anon,authenticated using (true) with check (true);
create policy "rrhh_solicitudes_he_insert" on public."rrhh_solicitudes_he" as PERMISSIVE for INSERT to authenticated with check (true);
create policy "rrhh_solicitudes_he_select" on public."rrhh_solicitudes_he" as PERMISSIVE for SELECT to authenticated using (true);
create policy "rrhh_solicitudes_he_update" on public."rrhh_solicitudes_he" as PERMISSIVE for UPDATE to authenticated using (true);
create policy "rrhh_sueldo_fichas_all" on public."rrhh_sueldo_fichas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "rrhh_turnos_rotacion_all" on public."rrhh_turnos_rotacion" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "rrhh_turnos_rotacion_asignados_all" on public."rrhh_turnos_rotacion_asignados" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "rrhh_turnos_rotacion_slots_all" on public."rrhh_turnos_rotacion_slots" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "rrhh_vacaciones_ajustes_all" on public."rrhh_vacaciones_ajustes" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "saldos_favor_clientes_select" on public."saldos_favor_clientes" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "saldos_favor_movimientos_select" on public."saldos_favor_movimientos" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "Permitir acceso a seguimientos para usuarios autenticados" on public."seguimientos_venta" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "solicitudes_atencion_chat_insert" on public."solicitudes_atencion_chat" as PERMISSIVE for INSERT to anon,authenticated with check (true);
create policy "solicitudes_atencion_chat_select" on public."solicitudes_atencion_chat" as PERMISSIVE for SELECT to authenticated using (true);
create policy "Enable delete for authenticated users" on public."solicitudes_permisos" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."solicitudes_permisos" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."solicitudes_permisos" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."solicitudes_permisos" as PERMISSIVE for UPDATE to public using (true);
create policy "stock_depositos all" on public."stock_depositos" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "stock_saldo_deposito all" on public."stock_saldo_deposito" as PERMISSIVE for ALL to anon,authenticated using (true) with check (true);
create policy "Enable delete for authenticated users" on public."turnos" as PERMISSIVE for DELETE to public using (true);
create policy "Enable insert for authenticated users" on public."turnos" as PERMISSIVE for INSERT to public with check (true);
create policy "Enable read access for authenticated users" on public."turnos" as PERMISSIVE for SELECT to public using (true);
create policy "Enable update for authenticated users" on public."turnos" as PERMISSIVE for UPDATE to public using (true);
create policy "usuarios_bajas_log_select" on public."usuarios_bajas_log" as PERMISSIVE for SELECT to public using (true);
create policy "Solo admin y caja pueden modificar vehículos" on public."vehiculos" as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND (usuarios.rol = ANY (ARRAY['administracion'::text, 'caja'::text, 'gerencia'::text]))))));
create policy "Todos pueden ver vehículos" on public."vehiculos" as PERMISSIVE for SELECT to authenticated using (true);
create policy "anon puede actualizar vehículos estado parque" on public."vehiculos" as PERMISSIVE for UPDATE to anon using (true) with check (true);
create policy "anon puede borrar vehículos" on public."vehiculos" as PERMISSIVE for DELETE to anon using (true);
create policy "anon puede leer vehículos" on public."vehiculos" as PERMISSIVE for SELECT to anon using (true);
create policy "Permitir acceso a ventas para usuarios autenticados" on public."ventas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "ventas_select_anon" on public."ventas" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "ventas_auditoria_select" on public."ventas_auditoria" as PERMISSIVE for SELECT to public using (true);
create policy "Permitir acceso a items de venta para usuarios autenticados" on public."ventas_items" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "ventas_items_select_anon" on public."ventas_items" as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy "work_pool_job_events_all" on public."work_pool_job_events" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_jobs_all" on public."work_pool_jobs" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_ledger_all" on public."work_pool_ledger" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_operario_notas_all" on public."work_pool_operario_notas" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_pricing_rules_all" on public."work_pool_pricing_rules" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_profiles_all" on public."work_pool_profiles" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_solicitudes_all" on public."work_pool_solicitudes" as PERMISSIVE for ALL to public using (true) with check (true);
create policy "work_pool_valoraciones_all" on public."work_pool_valoraciones" as PERMISSIVE for ALL to public using (true) with check (true);

create or replace view public."clientes_publico" with (security_invoker=false) as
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
create or replace view public."configuracion_afip_resumen" as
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
create or replace view public."usuarios_publico" as
 SELECT id,
    nombre,
    rol,
    last_seen
   FROM usuarios;
create or replace view public."v_impresora_trabajos_activos" as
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
create or replace view public."v_impresoras_ocupacion" as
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
create or replace view public."v_ordenes_seguimiento_publico" as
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
create or replace view public."v_ordenes_stats" as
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
create or replace view public."v_plotai_sprint_snapshots_latest" as
 SELECT id,
    created_at,
    source,
    sprint_key,
    task_count,
    completed_count,
    remaining_count
   FROM plotai_sprint_snapshots
  ORDER BY created_at DESC;
create or replace view public."vista_auditoria_completa" as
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
create or replace view public."staff_usuarios_activos" as
 SELECT id,
    nombre,
    rol
   FROM usuarios_publico;

revoke select (id, nombre, rol, last_seen, activo), update (nombre) on public.usuarios from authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."clientes_publico" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."clientes_publico" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."configuracion_afip_resumen" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."configuracion_afip_resumen" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."staff_usuarios_activos" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."staff_usuarios_activos" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."usuarios" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."usuarios_publico" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."usuarios_publico" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."v_impresora_trabajos_activos" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."v_impresora_trabajos_activos" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."v_impresoras_ocupacion" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."v_impresoras_ocupacion" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."v_ordenes_seguimiento_publico" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."v_ordenes_seguimiento_publico" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."v_ordenes_stats" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."v_ordenes_stats" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."v_plotai_sprint_snapshots_latest" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."v_plotai_sprint_snapshots_latest" to authenticated;
grant select, insert, update, delete, truncate, references, trigger on public."vista_auditoria_completa" to anon;
grant select, insert, update, delete, truncate, references, trigger on public."vista_auditoria_completa" to authenticated;

alter function public.crear_factura_automatica_op() security invoker;
alter function public.crear_factura_automatica_op() reset search_path;

drop schema if exists privado cascade;

commit;
