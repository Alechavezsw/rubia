-- Rubia Motors: deshace 006_cierre_publico.sql y deja la base como estaba después de 005.
-- Solo para una emergencia: vuelve a abrir la lectura y la escritura sin ingresar.
-- Los archivos ya guardados en legajos vuelven a verse con el enlace común.

begin;

-- 1. Permisos
grant all on table
  alertas_enviadas, alertas_vencimiento, archivos_adjuntos, articulos_empresa, articulos_empresa_composicion, articulos_empresa_imagenes, asientos_contables,
  asientos_detalle, asistencia, atencion_conversaciones, atencion_reclamos, atencion_satisfaccion_encuestas, atencion_satisfaccion_entrega, atencion_staff_presence,
  atenciones_mostrador, ausencias, briefs_publicos, briefs_publicos_archivos, briefs_tokens_pendientes, capacitaciones, capacitaciones_inscripciones,
  categorias_articulos, cc_config, cc_cuenta_movimientos, cc_scoring_historial, chat_last_seen, chat_message_proof_tokens, chat_messages, chat_rooms,
  citas_asesor_tecnico, cliente_solicitudes_registro, clientes_cuenta_corriente, clientes_notificaciones, clientes_web, comentarios_orden, comparacion_presupuestos,
  conciliacion_mp_ai_runs, conciliacion_mp_sessions, conciliacion_plotai_reportes, conciliaciones_bancarias, configuracion_condiciones_venta,
  configuracion_precios_ventas, configuracion_sistema, configuracion_sistema_historial, control_caja_arqueos, control_caja_cajas, control_caja_cierres,
  control_caja_concil_banco, control_caja_concil_mp, control_caja_diferencias, control_caja_egreso_solicitudes, control_caja_movimientos, control_caja_planillas,
  control_caja_transferencia_lotes, control_caja_traspasos, costos_op, cuentas_bancarias, cuentas_por_cobrar, cuentas_por_pagar, deuda_cc_proveedores,
  deudas_proveedores, enlaces_adjuntos, erp_alertas_cxp, erp_asientos_modelo, erp_asientos_modelo_detalle, erp_cheques, erp_cheques_historial, erp_clientes_relacionados,
  erp_cobrador_clientes, erp_cobradores, erp_compromisos, erp_compromisos_vencimientos, erp_gastos, erp_gastos_categorias, erp_gastos_fijos, erp_gastos_movimientos,
  erp_indices_inflacion, erp_liquidaciones_iva, erp_periodos_contables, erp_presupuestos, erp_retenciones, etiquetas_disponibles, evaluaciones, evaluaciones_criterios,
  facturas_compra, facturas_compra_items, facturas_items, facturas_venta, firmas_entrega_cliente, galeria_trabajos, historial_etapas_instalaciones,
  historial_etapas_metalurgica, historial_etapas_taller_grafico, historial_etapas_taller_imprenta, historial_movimientos, horarios_empleados, ia_acciones_confirmadas,
  ia_uso, impresora_historial_estado, impresora_uso, impresoras, inventario_sector, inventario_taller_grafico, legajos_empleados, libro_actas_sectores, materiales,
  mensajes_pedidos_clientes, menu_descuentos_beneficio_comida, menu_intercambios_turno, menu_platos, menu_selecciones, menus_diarios,
  metalurgica_inventario_herramientas, metalurgica_inventario_movimientos, movimientos_bancarios, movimientos_proveedores, mp_checkouts, notificaciones,
  notificaciones_clientes, notificaciones_vistas, online_users, oportunidades_venta, orden_lineas_m2, orden_materiales, orden_relevamiento, orden_sectores,
  ordenes_trabajo, pagos, pagos_cobros, pagos_proveedores, pedidos_clientes, pedidos_clientes_archivos, pedidos_clientes_items, pedidos_compras,
  pedidos_compras_comentarios, pedidos_compras_items, plan_cuentas, platform_page_views, platform_sessions, plotai_memoria, plotai_sprint_snapshots, precios_historial,
  prediction_metrics, preferencias_clientes, presupuestos, presupuestos_clientes, presupuestos_clientes_items, presupuestos_items, presupuestos_ventas,
  presupuestos_ventas_auditoria, presupuestos_ventas_items, protocolos_bases, proveedores, proveedores_productos, pruebas_asignaciones, pruebas_conocimiento,
  pruebas_preguntas, pruebas_respuestas, registros_salidas_vehiculos, relevamiento_subitems, remitos, remitos_cai, remitos_items, reservas_vehiculos_flota,
  revisiones_orden, rrhh_clima_encuestas, rrhh_clima_preguntas, rrhh_clima_respuestas, rrhh_doc_items, rrhh_doc_lotes, rrhh_eventos_laborales, rrhh_libro_sueldos,
  rrhh_libro_sueldos_items, rrhh_liquidacion_deudas, rrhh_liquidacion_lineas, rrhh_liquidacion_pagos, rrhh_liquidacion_periodos, rrhh_medicina_registros, rrhh_novedades,
  rrhh_onboarding_instancias, rrhh_onboarding_items, rrhh_onboarding_plantillas, rrhh_onboarding_progreso, rrhh_postulaciones, rrhh_puestos,
  rrhh_reloj_reportes_semanales, rrhh_reloj_tablet_marcaciones, rrhh_sabado_medio, rrhh_solicitudes_he, rrhh_sueldo_fichas, rrhh_turnos_rotacion,
  rrhh_turnos_rotacion_asignados, rrhh_turnos_rotacion_slots, rrhh_vacaciones_ajustes, saldos_favor_clientes, saldos_favor_movimientos, sectores, seguimientos_venta,
  smart_alerts, solicitudes_atencion_chat, solicitudes_permisos, stats_cache, stock_depositos, stock_movimientos, stock_saldo_deposito, subcategorias_articulos,
  tarea_subitems, tareas, tiempo_trabajo, totem_impresion_checkouts, totem_impresion_solicitudes, totem_qr_upload_sessions, trending_metrics, turnos, user_notifications,
  usuario_sectores, usuarios_bajas_log, vehiculos, venta_cobros, ventas, ventas_actividades, ventas_auditoria, ventas_campana_destinatarios, ventas_campanas,
  ventas_items, ventas_metas, ventas_tareas_ia, work_pool_job_events, work_pool_jobs, work_pool_ledger, work_pool_operario_notas, work_pool_pricing_rules,
  work_pool_profiles, work_pool_solicitudes, work_pool_valoraciones
  to anon;
grant all on table
  alertas_enviadas, alertas_vencimiento, archivos_adjuntos, articulos_empresa, articulos_empresa_composicion, articulos_empresa_imagenes, asientos_contables,
  asientos_detalle, asistencia, atencion_conversaciones, atencion_reclamos, atencion_satisfaccion_encuestas, atencion_satisfaccion_entrega, atencion_staff_presence,
  atenciones_mostrador, ausencias, briefs_publicos, briefs_publicos_archivos, briefs_tokens_pendientes, capacitaciones, capacitaciones_inscripciones,
  categorias_articulos, cc_config, cc_cuenta_movimientos, cc_scoring_historial, chat_last_seen, chat_message_proof_tokens, chat_messages, chat_rooms,
  citas_asesor_tecnico, cliente_solicitudes_registro, clientes_cuenta_corriente, clientes_notificaciones, clientes_web, comentarios_orden, comparacion_presupuestos,
  conciliacion_mp_ai_runs, conciliacion_mp_sessions, conciliacion_plotai_reportes, conciliaciones_bancarias, configuracion_afip, configuracion_condiciones_venta,
  configuracion_precios_ventas, configuracion_sistema, configuracion_sistema_historial, control_caja_arqueos, control_caja_cajas, control_caja_cierres,
  control_caja_concil_banco, control_caja_concil_mp, control_caja_diferencias, control_caja_egreso_solicitudes, control_caja_movimientos, control_caja_planillas,
  control_caja_transferencia_lotes, control_caja_traspasos, costos_op, cuentas_bancarias, cuentas_por_cobrar, cuentas_por_pagar, deuda_cc_proveedores,
  deudas_proveedores, enlaces_adjuntos, erp_alertas_cxp, erp_asientos_modelo, erp_asientos_modelo_detalle, erp_cheques, erp_cheques_historial, erp_clientes_relacionados,
  erp_cobrador_clientes, erp_cobradores, erp_compromisos, erp_compromisos_vencimientos, erp_gastos, erp_gastos_categorias, erp_gastos_fijos, erp_gastos_movimientos,
  erp_indices_inflacion, erp_liquidaciones_iva, erp_periodos_contables, erp_presupuestos, erp_retenciones, etiquetas_disponibles, evaluaciones, evaluaciones_criterios,
  facturas_compra, facturas_compra_items, facturas_items, facturas_venta, firmas_entrega_cliente, galeria_trabajos, historial_etapas_instalaciones,
  historial_etapas_metalurgica, historial_etapas_taller_grafico, historial_etapas_taller_imprenta, historial_movimientos, horarios_empleados, ia_acciones_confirmadas,
  ia_uso, impresora_historial_estado, impresora_uso, impresoras, inventario_sector, inventario_taller_grafico, legajos_empleados, libro_actas_sectores, materiales,
  mensajes_pedidos_clientes, menu_descuentos_beneficio_comida, menu_intercambios_turno, menu_platos, menu_selecciones, menus_diarios,
  metalurgica_inventario_herramientas, metalurgica_inventario_movimientos, movimientos_bancarios, movimientos_proveedores, mp_checkouts, notificaciones,
  notificaciones_clientes, notificaciones_vistas, online_users, oportunidades_venta, orden_lineas_m2, orden_materiales, orden_relevamiento, orden_sectores,
  ordenes_trabajo, pagos, pagos_cobros, pagos_proveedores, pedidos_clientes, pedidos_clientes_archivos, pedidos_clientes_items, pedidos_compras,
  pedidos_compras_comentarios, pedidos_compras_items, plan_cuentas, platform_page_views, platform_sessions, plotai_memoria, plotai_sprint_snapshots, precios_historial,
  prediction_metrics, preferencias_clientes, presupuestos, presupuestos_clientes, presupuestos_clientes_items, presupuestos_items, presupuestos_ventas,
  presupuestos_ventas_auditoria, presupuestos_ventas_items, protocolos_bases, proveedores, proveedores_productos, pruebas_asignaciones, pruebas_conocimiento,
  pruebas_preguntas, pruebas_respuestas, registros_salidas_vehiculos, relevamiento_subitems, remitos, remitos_cai, remitos_items, reservas_vehiculos_flota,
  revisiones_orden, rrhh_clima_encuestas, rrhh_clima_preguntas, rrhh_clima_respuestas, rrhh_doc_items, rrhh_doc_lotes, rrhh_eventos_laborales, rrhh_libro_sueldos,
  rrhh_libro_sueldos_items, rrhh_liquidacion_deudas, rrhh_liquidacion_lineas, rrhh_liquidacion_pagos, rrhh_liquidacion_periodos, rrhh_medicina_registros, rrhh_novedades,
  rrhh_onboarding_instancias, rrhh_onboarding_items, rrhh_onboarding_plantillas, rrhh_onboarding_progreso, rrhh_postulaciones, rrhh_puestos,
  rrhh_reloj_reportes_semanales, rrhh_reloj_tablet_marcaciones, rrhh_sabado_medio, rrhh_solicitudes_he, rrhh_sueldo_fichas, rrhh_turnos_rotacion,
  rrhh_turnos_rotacion_asignados, rrhh_turnos_rotacion_slots, rrhh_vacaciones_ajustes, saldos_favor_clientes, saldos_favor_movimientos, sectores, seguimientos_venta,
  smart_alerts, solicitudes_atencion_chat, solicitudes_permisos, stats_cache, stock_depositos, stock_movimientos, stock_saldo_deposito, subcategorias_articulos,
  tarea_subitems, tareas, tiempo_trabajo, totem_impresion_checkouts, totem_impresion_solicitudes, totem_qr_upload_sessions, trending_metrics, turnos, user_notifications,
  usuario_sectores, usuarios_bajas_log, vehiculos, venta_cobros, ventas, ventas_actividades, ventas_auditoria, ventas_campana_destinatarios, ventas_campanas,
  ventas_items, ventas_metas, ventas_tareas_ia, work_pool_job_events, work_pool_jobs, work_pool_ledger, work_pool_operario_notas, work_pool_pricing_rules,
  work_pool_profiles, work_pool_solicitudes, work_pool_valoraciones
  to authenticated;
grant maintain, select on table
  clientes_publico, configuracion_afip_resumen, staff_usuarios_activos, usuarios_publico, v_impresora_trabajos_activos, v_impresoras_ocupacion,
  v_ordenes_seguimiento_publico, v_ordenes_stats, v_plotai_sprint_snapshots_latest, vista_auditoria_completa
  to anon;
grant maintain, select on table
  clientes_publico, configuracion_afip_resumen, staff_usuarios_activos, usuarios_publico, v_impresora_trabajos_activos, v_impresoras_ocupacion,
  v_ordenes_seguimiento_publico, v_ordenes_stats, v_plotai_sprint_snapshots_latest, vista_auditoria_completa
  to authenticated;
grant all on sequence
  alertas_enviadas_id_seq, alertas_vencimiento_id_seq, alertas_vencimiento_id_seq1, archivos_adjuntos_id_seq, articulos_empresa_composicion_id_seq,
  articulos_empresa_id_seq, articulos_empresa_imagenes_id_seq, asientos_contables_id_seq, asientos_detalle_id_seq, asistencia_id_seq, atencion_conversaciones_id_seq,
  atencion_conversaciones_id_seq1, atencion_reclamos_id_seq, atencion_reclamos_id_seq1, atencion_satisfaccion_encuestas_id_seq, atencion_satisfaccion_entrega_id_seq,
  atenciones_mostrador_id_seq, ausencias_id_seq, briefs_publicos_archivos_id_seq, briefs_publicos_id_seq, briefs_tokens_pendientes_id_seq, cafes_registros_id_seq,
  capacitaciones_id_seq, capacitaciones_inscripciones_id_seq, carritos_clientes_id_seq, carritos_clientes_items_id_seq, categorias_articulos_id_seq,
  cc_cuenta_movimientos_id_seq, cc_cuenta_movimientos_id_seq1, cc_scoring_historial_id_seq, cc_scoring_historial_id_seq1, chat_message_proof_tokens_id_seq,
  chat_messages_id_seq, chat_rooms_id_seq, citas_asesor_tecnico_id_seq, clasificaciones_ia_id_seq, cliente_solicitudes_registro_id_seq, clientes_cuenta_corriente_id_seq,
  clientes_id_seq, clientes_notificaciones_id_seq, clientes_web_id_seq, clientes_web_id_seq1, comentarios_orden_id_seq, comisiones_liquidacion_items_id_seq,
  comisiones_liquidaciones_id_seq, comisiones_ventas_id_seq, comparacion_presupuestos_id_seq, conciliaciones_bancarias_id_seq, configuracion_afip_id_seq,
  configuracion_sistema_historial_id_seq, costos_op_id_seq, cuentas_bancarias_id_seq, cuentas_por_cobrar_id_seq, cuentas_por_pagar_id_seq, deuda_cc_proveedores_id_seq,
  deudas_proveedores_id_seq, enlaces_adjuntos_id_seq, envios_archivos_qr_id_seq, erp_alertas_cxp_id_seq, erp_alertas_cxp_id_seq1, erp_asientos_modelo_detalle_id_seq,
  erp_asientos_modelo_id_seq, erp_cheques_historial_id_seq, erp_cheques_id_seq, erp_clientes_relacionados_id_seq, erp_cobrador_clientes_id_seq, erp_cobradores_id_seq,
  erp_compromisos_id_seq, erp_compromisos_vencimientos_id_seq, erp_gastos_categorias_id_seq, erp_gastos_fijos_id_seq, erp_gastos_id_seq, erp_gastos_movimientos_id_seq,
  erp_liquidaciones_iva_id_seq, erp_presupuestos_id_seq, erp_retenciones_id_seq, etiquetas_disponibles_id_seq, evaluaciones_criterios_id_seq, evaluaciones_id_seq,
  facturas_compra_id_seq, facturas_compra_items_id_seq, facturas_items_id_seq, facturas_venta_id_seq, firmas_entrega_cliente_id_seq, galeria_trabajos_id_seq,
  historial_etapas_instalaciones_id_seq, historial_etapas_metalurgica_id_seq, historial_etapas_taller_grafico_id_seq, historial_etapas_taller_imprenta_id_seq,
  historial_movimientos_id_seq, horarios_empleados_id_seq, ia_uso_id_seq, impresora_historial_estado_id_seq, impresora_uso_id_seq, impresoras_id_seq,
  inventario_sector_id_seq, inventario_taller_grafico_id_seq, legajos_empleados_id_seq, libro_actas_sectores_id_seq, materiales_id_seq, mensajes_pedidos_clientes_id_seq,
  menu_descuentos_beneficio_comida_id_seq, menu_intercambios_turno_id_seq, menu_platos_id_seq, menu_selecciones_id_seq, menus_diarios_id_seq,
  metalurgica_inventario_herramientas_id_seq, metalurgica_inventario_movimientos_id_seq, movimientos_bancarios_id_seq, movimientos_proveedores_id_seq,
  notificaciones_clientes_id_seq, notificaciones_id_seq, notificaciones_vistas_id_seq, oportunidades_venta_id_seq, orden_lineas_m2_id_seq, orden_materiales_id_seq,
  orden_sectores_id_seq, ordenes_trabajo_id_seq, pagos_cobros_id_seq, pagos_id_seq, pagos_proveedores_id_seq, pedidos_clientes_archivos_id_seq, pedidos_clientes_id_seq,
  pedidos_clientes_items_id_seq, pedidos_compras_comentarios_id_seq, pedidos_compras_id_seq, pedidos_compras_items_id_seq, plan_cuentas_id_seq,
  platform_page_views_id_seq, plotai_memoria_id_seq, plotai_sprint_snapshots_id_seq, precios_historial_id_seq, prediction_metrics_id_seq, preferencias_clientes_id_seq,
  presupuestos_clientes_id_seq, presupuestos_clientes_items_id_seq, presupuestos_id_seq, presupuestos_items_id_seq, presupuestos_ventas_auditoria_id_seq,
  presupuestos_ventas_id_seq, presupuestos_ventas_items_id_seq, proveedores_id_seq, proveedores_productos_id_seq, registros_salidas_vehiculos_id_seq,
  relevamiento_subitems_id_seq, remitos_cai_id_seq, remitos_id_seq, remitos_items_id_seq, reservas_vehiculos_flota_id_seq, revisiones_orden_id_seq,
  rrhh_clima_encuestas_id_seq, rrhh_clima_preguntas_id_seq, rrhh_clima_respuestas_id_seq, rrhh_doc_items_id_seq, rrhh_doc_lotes_id_seq, rrhh_eventos_laborales_id_seq,
  rrhh_facial_descriptores_id_seq, rrhh_facial_fotos_extra_id_seq, rrhh_libro_sueldos_id_seq, rrhh_libro_sueldos_items_id_seq, rrhh_liquidacion_deudas_id_seq,
  rrhh_liquidacion_lineas_id_seq, rrhh_liquidacion_pagos_id_seq, rrhh_liquidacion_periodos_id_seq, rrhh_medicina_registros_id_seq, rrhh_novedades_id_seq,
  rrhh_onboarding_instancias_id_seq, rrhh_onboarding_items_id_seq, rrhh_onboarding_plantillas_id_seq, rrhh_onboarding_progreso_id_seq, rrhh_postulaciones_id_seq,
  rrhh_puestos_id_seq, rrhh_reloj_reportes_semanales_id_seq, rrhh_reloj_tablet_marcaciones_id_seq, rrhh_solicitudes_he_id_seq, rrhh_turnos_rotacion_asignados_id_seq,
  rrhh_turnos_rotacion_id_seq, rrhh_turnos_rotacion_slots_id_seq, rrhh_vacaciones_ajustes_id_seq, saldos_favor_clientes_id_seq, saldos_favor_movimientos_id_seq,
  sectores_id_seq, seguimientos_venta_id_seq, smart_alerts_id_seq, solicitudes_alta_cliente_id_seq, solicitudes_atencion_chat_id_seq, solicitudes_atencion_chat_id_seq1,
  solicitudes_permisos_id_seq, stats_cache_id_seq, stock_depositos_id_seq, stock_movimientos_id_seq, stock_saldo_deposito_id_seq, subcategorias_articulos_id_seq,
  tarea_subitems_id_seq, tareas_id_seq, tiempo_trabajo_id_seq, totem_impresion_solicitudes_id_seq, trending_metrics_id_seq, turnos_id_seq, user_notifications_id_seq,
  usuario_sectores_id_seq, usuarios_bajas_log_id_seq, usuarios_id_seq, vehiculos_id_seq, venta_cobros_id_seq, ventas_actividades_id_seq, ventas_auditoria_id_seq,
  ventas_campana_destinatarios_id_seq, ventas_campanas_id_seq, ventas_id_seq, ventas_items_id_seq, ventas_metas_id_seq, ventas_numero_seq, ventas_tareas_ia_id_seq,
  work_pool_job_events_id_seq, work_pool_jobs_id_seq, work_pool_ledger_id_seq, work_pool_operario_notas_id_seq, work_pool_pricing_rules_id_seq,
  work_pool_profiles_id_seq, work_pool_solicitudes_id_seq, work_pool_valoraciones_id_seq
  to anon;
grant all on sequence
  alertas_enviadas_id_seq, alertas_vencimiento_id_seq, alertas_vencimiento_id_seq1, archivos_adjuntos_id_seq, articulos_empresa_composicion_id_seq,
  articulos_empresa_id_seq, articulos_empresa_imagenes_id_seq, asientos_contables_id_seq, asientos_detalle_id_seq, asistencia_id_seq, atencion_conversaciones_id_seq,
  atencion_conversaciones_id_seq1, atencion_reclamos_id_seq, atencion_reclamos_id_seq1, atencion_satisfaccion_encuestas_id_seq, atencion_satisfaccion_entrega_id_seq,
  atenciones_mostrador_id_seq, ausencias_id_seq, briefs_publicos_archivos_id_seq, briefs_publicos_id_seq, briefs_tokens_pendientes_id_seq, cafes_registros_id_seq,
  capacitaciones_id_seq, capacitaciones_inscripciones_id_seq, carritos_clientes_id_seq, carritos_clientes_items_id_seq, categorias_articulos_id_seq,
  cc_cuenta_movimientos_id_seq, cc_cuenta_movimientos_id_seq1, cc_scoring_historial_id_seq, cc_scoring_historial_id_seq1, chat_message_proof_tokens_id_seq,
  chat_messages_id_seq, chat_rooms_id_seq, citas_asesor_tecnico_id_seq, clasificaciones_ia_id_seq, cliente_solicitudes_registro_id_seq, clientes_cuenta_corriente_id_seq,
  clientes_id_seq, clientes_notificaciones_id_seq, clientes_web_id_seq, clientes_web_id_seq1, comentarios_orden_id_seq, comisiones_liquidacion_items_id_seq,
  comisiones_liquidaciones_id_seq, comisiones_ventas_id_seq, comparacion_presupuestos_id_seq, conciliaciones_bancarias_id_seq, configuracion_afip_id_seq,
  configuracion_sistema_historial_id_seq, costos_op_id_seq, cuentas_bancarias_id_seq, cuentas_por_cobrar_id_seq, cuentas_por_pagar_id_seq, deuda_cc_proveedores_id_seq,
  deudas_proveedores_id_seq, enlaces_adjuntos_id_seq, envios_archivos_qr_id_seq, erp_alertas_cxp_id_seq, erp_alertas_cxp_id_seq1, erp_asientos_modelo_detalle_id_seq,
  erp_asientos_modelo_id_seq, erp_cheques_historial_id_seq, erp_cheques_id_seq, erp_clientes_relacionados_id_seq, erp_cobrador_clientes_id_seq, erp_cobradores_id_seq,
  erp_compromisos_id_seq, erp_compromisos_vencimientos_id_seq, erp_gastos_categorias_id_seq, erp_gastos_fijos_id_seq, erp_gastos_id_seq, erp_gastos_movimientos_id_seq,
  erp_liquidaciones_iva_id_seq, erp_presupuestos_id_seq, erp_retenciones_id_seq, etiquetas_disponibles_id_seq, evaluaciones_criterios_id_seq, evaluaciones_id_seq,
  facturas_compra_id_seq, facturas_compra_items_id_seq, facturas_items_id_seq, facturas_venta_id_seq, firmas_entrega_cliente_id_seq, galeria_trabajos_id_seq,
  historial_etapas_instalaciones_id_seq, historial_etapas_metalurgica_id_seq, historial_etapas_taller_grafico_id_seq, historial_etapas_taller_imprenta_id_seq,
  historial_movimientos_id_seq, horarios_empleados_id_seq, ia_uso_id_seq, impresora_historial_estado_id_seq, impresora_uso_id_seq, impresoras_id_seq,
  inventario_sector_id_seq, inventario_taller_grafico_id_seq, legajos_empleados_id_seq, libro_actas_sectores_id_seq, materiales_id_seq, mensajes_pedidos_clientes_id_seq,
  menu_descuentos_beneficio_comida_id_seq, menu_intercambios_turno_id_seq, menu_platos_id_seq, menu_selecciones_id_seq, menus_diarios_id_seq,
  metalurgica_inventario_herramientas_id_seq, metalurgica_inventario_movimientos_id_seq, movimientos_bancarios_id_seq, movimientos_proveedores_id_seq,
  notificaciones_clientes_id_seq, notificaciones_id_seq, notificaciones_vistas_id_seq, oportunidades_venta_id_seq, orden_lineas_m2_id_seq, orden_materiales_id_seq,
  orden_sectores_id_seq, ordenes_trabajo_id_seq, pagos_cobros_id_seq, pagos_id_seq, pagos_proveedores_id_seq, pedidos_clientes_archivos_id_seq, pedidos_clientes_id_seq,
  pedidos_clientes_items_id_seq, pedidos_compras_comentarios_id_seq, pedidos_compras_id_seq, pedidos_compras_items_id_seq, plan_cuentas_id_seq,
  platform_page_views_id_seq, plotai_memoria_id_seq, plotai_sprint_snapshots_id_seq, precios_historial_id_seq, prediction_metrics_id_seq, preferencias_clientes_id_seq,
  presupuestos_clientes_id_seq, presupuestos_clientes_items_id_seq, presupuestos_id_seq, presupuestos_items_id_seq, presupuestos_ventas_auditoria_id_seq,
  presupuestos_ventas_id_seq, presupuestos_ventas_items_id_seq, proveedores_id_seq, proveedores_productos_id_seq, registros_salidas_vehiculos_id_seq,
  relevamiento_subitems_id_seq, remitos_cai_id_seq, remitos_id_seq, remitos_items_id_seq, reservas_vehiculos_flota_id_seq, revisiones_orden_id_seq,
  rrhh_clima_encuestas_id_seq, rrhh_clima_preguntas_id_seq, rrhh_clima_respuestas_id_seq, rrhh_doc_items_id_seq, rrhh_doc_lotes_id_seq, rrhh_eventos_laborales_id_seq,
  rrhh_facial_descriptores_id_seq, rrhh_facial_fotos_extra_id_seq, rrhh_libro_sueldos_id_seq, rrhh_libro_sueldos_items_id_seq, rrhh_liquidacion_deudas_id_seq,
  rrhh_liquidacion_lineas_id_seq, rrhh_liquidacion_pagos_id_seq, rrhh_liquidacion_periodos_id_seq, rrhh_medicina_registros_id_seq, rrhh_novedades_id_seq,
  rrhh_onboarding_instancias_id_seq, rrhh_onboarding_items_id_seq, rrhh_onboarding_plantillas_id_seq, rrhh_onboarding_progreso_id_seq, rrhh_postulaciones_id_seq,
  rrhh_puestos_id_seq, rrhh_reloj_reportes_semanales_id_seq, rrhh_reloj_tablet_marcaciones_id_seq, rrhh_solicitudes_he_id_seq, rrhh_turnos_rotacion_asignados_id_seq,
  rrhh_turnos_rotacion_id_seq, rrhh_turnos_rotacion_slots_id_seq, rrhh_vacaciones_ajustes_id_seq, saldos_favor_clientes_id_seq, saldos_favor_movimientos_id_seq,
  sectores_id_seq, seguimientos_venta_id_seq, smart_alerts_id_seq, solicitudes_alta_cliente_id_seq, solicitudes_atencion_chat_id_seq, solicitudes_atencion_chat_id_seq1,
  solicitudes_permisos_id_seq, stats_cache_id_seq, stock_depositos_id_seq, stock_movimientos_id_seq, stock_saldo_deposito_id_seq, subcategorias_articulos_id_seq,
  tarea_subitems_id_seq, tareas_id_seq, tiempo_trabajo_id_seq, totem_impresion_solicitudes_id_seq, trending_metrics_id_seq, turnos_id_seq, user_notifications_id_seq,
  usuario_sectores_id_seq, usuarios_bajas_log_id_seq, usuarios_id_seq, vehiculos_id_seq, venta_cobros_id_seq, ventas_actividades_id_seq, ventas_auditoria_id_seq,
  ventas_campana_destinatarios_id_seq, ventas_campanas_id_seq, ventas_id_seq, ventas_items_id_seq, ventas_metas_id_seq, ventas_numero_seq, ventas_tareas_ia_id_seq,
  work_pool_job_events_id_seq, work_pool_jobs_id_seq, work_pool_ledger_id_seq, work_pool_operario_notas_id_seq, work_pool_pricing_rules_id_seq,
  work_pool_profiles_id_seq, work_pool_solicitudes_id_seq, work_pool_valoraciones_id_seq
  to authenticated;
grant execute on function
  _cc_es_venta_corriente(text), _cc_estado_efectivo(text,boolean), _cc_nivel_desde_score(integer), _cc_validar_condicion_iva(text), _rrhh_metadata_ia_lista(jsonb),
  actualizar_cxc_pendiente(), actualizar_cxp_pendiente(), actualizar_estadisticas_proveedor(), actualizar_estado_vehiculos_retrasados(),
  bloquear_pagos_proveedores_demo(), brief_mockup_url(integer), calcular_costos_op(integer), calcular_horas_uso(), calcular_metros_cuadrados(text,integer),
  calcular_metros_uso_impresora(), erp_asiento_inalterable(), erp_bloquear_asiento_periodo_cerrado(), erp_bloquear_detalle_periodo_cerrado(),
  erp_compromisos_set_updated_at(), erp_detalle_asiento_inalterable(), erp_periodo_esta_cerrado(date), erp_presupuestos_set_updated_at(), erp_set_updated_at(),
  erp_validar_lineas_asiento(integer), es_usuario_rrhh_generico(text), extract_mentions(text), extraer_dimensiones_cm(text), finalizar_usos_impresora_orden_finalizada(),
  generar_codigo_articulo_empresa(), generar_color_aleatorio(), generar_numero_asiento(), generar_numero_ficha_no_op(), generar_numero_pedido(),
  generar_numero_pedido_cliente(), generar_numero_presupuesto_cliente(), generar_numero_presupuesto_venta(), get_argentina_date(), get_argentina_time(),
  guardar_categoria_articulo(character varying), guardar_subcategoria_articulo(character varying,character varying), inventario_sector_touch_updated_at(),
  logout_usuario(), metalurgica_inventario_touch_updated_at(), normalizar_condicion_iva_cliente(text), obtener_balance_general(date), obtener_flujo_caja(date,date),
  obtener_resumen_cuentas(date), plotlab_caja_slug_venta(ventas), plotlab_monto_cobrado_venta(integer), registrar_cambio_estado_impresora(), registrar_cambio_precio(),
  registro_salida_respeta_reserva_aprobada(), registro_salida_solo_vehiculo_disponible(), rm_controlar_unidad_unica(), rrhh_postulacion_es_diseno(text,text),
  set_updated_at(), set_updated_at_cuentas_bancarias(), set_updated_at_erp_gastos(), set_updated_at_protocolos_bases(), sincronizar_etiquetas_existentes(),
  solo_digitos(text), tarea_subitems_set_updated_at(), trg_citas_reset_recordatorio_telegram(), trg_venta_totem_caja_admin(),
  update_articulos_empresa_imagenes_updated_at(), update_clientes_updated_at(), update_libro_actas_updated_at(), update_movimientos_updated_at(),
  update_pagos_updated_at(), update_pedido_compra_updated_at(), update_proveedor_updated_at(), update_updated_at_column(), validar_mensaje_pedido_sin_pii(text),
  validar_sectores_kanban(text[],text), venta_es_autogestion_totem(ventas), ventas_actor_nombre(integer), ventas_asignar_numero(), ventas_bloquear_cc_sin_habilitar(),
  ventas_detectar_origen(), vincular_deuda_cc_proveedores(), vincular_deudas_proveedores(), vincular_movimientos_proveedores(), vincular_pagos_proveedores(),
  work_pool_job_label_notif(text,text,integer), work_pool_login_identidad(text), work_pool_nivel_desde_puesto_rrhh(text)
  to anon, public;
grant execute on function
  nombre_visible_cliente(text,text)
  to anon;

alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated;
alter default privileges for role postgres grant execute on functions to public;

-- 2. Vistas
grant usage on schema privado to anon;
CREATE OR REPLACE FUNCTION privado.puede_ver_vistas()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select auth.jwt() ->> 'role' is distinct from 'authenticated' or privado.es_staff()
$function$;
grant execute on function privado.puede_ver_vistas() to anon;

-- 3. Archivos
update storage.buckets set public = true where id = 'legajos';
drop policy if exists equipo_archivos_ver on storage.objects;
drop policy if exists equipo_legajos_ver on storage.objects;
drop policy if exists equipo_archivos_subir on storage.objects;
drop policy if exists equipo_legajos_subir on storage.objects;
drop policy if exists equipo_archivos_reemplazar on storage.objects;
drop policy if exists equipo_legajos_reemplazar on storage.objects;
drop policy if exists equipo_cc_documentos_subir on storage.objects;
drop function if exists privado.puede_ver_legajo(text);
drop function if exists privado.puede_subir_legajo(text);

-- 4. Reglas sin pase
drop policy if exists articulos_empresa_composicion_all_anon on public.articulos_empresa_composicion;
create policy articulos_empresa_composicion_all_anon on public.articulos_empresa_composicion as permissive for all to anon using (true) with check (true);
drop policy if exists erp_asientos_contables_all on public.asientos_contables;
create policy erp_asientos_contables_all on public.asientos_contables as permissive for all to anon using (true) with check (true);
drop policy if exists erp_asientos_detalle_all on public.asientos_detalle;
create policy erp_asientos_detalle_all on public.asientos_detalle as permissive for all to anon using (true) with check (true);
drop policy if exists "Enable delete for authenticated users" on public.asistencia;
create policy "Enable delete for authenticated users" on public.asistencia as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.asistencia;
create policy "Enable insert for authenticated users" on public.asistencia as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.asistencia;
create policy "Enable read access for authenticated users" on public.asistencia as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.asistencia;
create policy "Enable update for authenticated users" on public.asistencia as permissive for update to anon using (true);
drop policy if exists atencion_conv_anon_insert on public.atencion_conversaciones;
create policy atencion_conv_anon_insert on public.atencion_conversaciones as permissive for insert to anon with check (true);
drop policy if exists atencion_conv_anon_select on public.atencion_conversaciones;
create policy atencion_conv_anon_select on public.atencion_conversaciones as permissive for select to anon using (true);
drop policy if exists atencion_conv_anon_update on public.atencion_conversaciones;
create policy atencion_conv_anon_update on public.atencion_conversaciones as permissive for update to anon using (true) with check (true);
drop policy if exists atencion_reclamos_select on public.atencion_reclamos;
create policy atencion_reclamos_select on public.atencion_reclamos as permissive for select to anon using (true);
drop policy if exists atencion_reclamos_update on public.atencion_reclamos;
create policy atencion_reclamos_update on public.atencion_reclamos as permissive for update to anon using (true) with check (true);
drop policy if exists atencion_satisfaccion_select_anon_authenticated on public.atencion_satisfaccion_encuestas;
create policy atencion_satisfaccion_select_anon_authenticated on public.atencion_satisfaccion_encuestas as permissive for select to anon using (true);
drop policy if exists atencion_satisfaccion_entrega_select on public.atencion_satisfaccion_entrega;
create policy atencion_satisfaccion_entrega_select on public.atencion_satisfaccion_entrega as permissive for select to anon using (true);
drop policy if exists "Enable delete for authenticated users" on public.ausencias;
create policy "Enable delete for authenticated users" on public.ausencias as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.ausencias;
create policy "Enable insert for authenticated users" on public.ausencias as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.ausencias;
create policy "Enable read access for authenticated users" on public.ausencias as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.ausencias;
create policy "Enable update for authenticated users" on public.ausencias as permissive for update to anon using (true);
drop policy if exists "Enable delete for authenticated users" on public.capacitaciones;
create policy "Enable delete for authenticated users" on public.capacitaciones as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.capacitaciones;
create policy "Enable insert for authenticated users" on public.capacitaciones as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for all authenticated users" on public.capacitaciones;
create policy "Enable read access for all authenticated users" on public.capacitaciones as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.capacitaciones;
create policy "Enable update for authenticated users" on public.capacitaciones as permissive for update to anon using (true);
drop policy if exists "Enable delete for authenticated users" on public.capacitaciones_inscripciones;
create policy "Enable delete for authenticated users" on public.capacitaciones_inscripciones as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.capacitaciones_inscripciones;
create policy "Enable insert for authenticated users" on public.capacitaciones_inscripciones as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for all authenticated users" on public.capacitaciones_inscripciones;
create policy "Enable read access for all authenticated users" on public.capacitaciones_inscripciones as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.capacitaciones_inscripciones;
create policy "Enable update for authenticated users" on public.capacitaciones_inscripciones as permissive for update to anon using (true);
drop policy if exists "anon puede leer cc config" on public.cc_config;
create policy "anon puede leer cc config" on public.cc_config as permissive for select to anon using (true);
drop policy if exists cc_movimientos_select_anon on public.cc_cuenta_movimientos;
create policy cc_movimientos_select_anon on public.cc_cuenta_movimientos as permissive for select to anon using (true);
drop policy if exists "anon puede leer cc scoring historial" on public.cc_scoring_historial;
create policy "anon puede leer cc scoring historial" on public.cc_scoring_historial as permissive for select to anon using (true);
drop policy if exists cliente_solicitudes_registro_anon_insert on public.cliente_solicitudes_registro;
create policy cliente_solicitudes_registro_anon_insert on public.cliente_solicitudes_registro as permissive for insert to anon with check (true);
drop policy if exists cliente_solicitudes_registro_anon_select on public.cliente_solicitudes_registro;
create policy cliente_solicitudes_registro_anon_select on public.cliente_solicitudes_registro as permissive for select to anon using (true);
drop policy if exists cliente_solicitudes_registro_anon_update on public.cliente_solicitudes_registro;
create policy cliente_solicitudes_registro_anon_update on public.cliente_solicitudes_registro as permissive for update to anon using (true) with check (true);
drop policy if exists clientes_cc_select_anon on public.clientes_cuenta_corriente;
create policy clientes_cc_select_anon on public.clientes_cuenta_corriente as permissive for select to anon using (true);
drop policy if exists configuracion_condiciones_venta_anon_all on public.configuracion_condiciones_venta;
create policy configuracion_condiciones_venta_anon_all on public.configuracion_condiciones_venta as permissive for all to anon using (true) with check (true);
drop policy if exists configuracion_precios_ventas_anon_all on public.configuracion_precios_ventas;
create policy configuracion_precios_ventas_anon_all on public.configuracion_precios_ventas as permissive for all to anon using (true) with check (true);
drop policy if exists control_caja_arqueos_select on public.control_caja_arqueos;
create policy control_caja_arqueos_select on public.control_caja_arqueos as permissive for select to anon using (true);
drop policy if exists control_caja_cajas_select on public.control_caja_cajas;
create policy control_caja_cajas_select on public.control_caja_cajas as permissive for select to anon using (true);
drop policy if exists control_caja_cierres_all on public.control_caja_cierres;
create policy control_caja_cierres_all on public.control_caja_cierres as permissive for all to anon using (true) with check (true);
drop policy if exists control_caja_cierres_select on public.control_caja_cierres;
create policy control_caja_cierres_select on public.control_caja_cierres as permissive for select to anon using (true);
drop policy if exists control_caja_concil_banco_select on public.control_caja_concil_banco;
create policy control_caja_concil_banco_select on public.control_caja_concil_banco as permissive for select to anon using (true);
drop policy if exists control_caja_concil_mp_select on public.control_caja_concil_mp;
create policy control_caja_concil_mp_select on public.control_caja_concil_mp as permissive for select to anon using (true);
drop policy if exists control_caja_diferencias_all on public.control_caja_diferencias;
create policy control_caja_diferencias_all on public.control_caja_diferencias as permissive for all to anon using (true) with check (true);
drop policy if exists control_caja_diferencias_select on public.control_caja_diferencias;
create policy control_caja_diferencias_select on public.control_caja_diferencias as permissive for select to anon using (true);
drop policy if exists control_caja_egreso_sol_select on public.control_caja_egreso_solicitudes;
create policy control_caja_egreso_sol_select on public.control_caja_egreso_solicitudes as permissive for select to anon using (true);
drop policy if exists control_caja_movimientos_select on public.control_caja_movimientos;
create policy control_caja_movimientos_select on public.control_caja_movimientos as permissive for select to anon using (true);
drop policy if exists control_caja_planillas_select on public.control_caja_planillas;
create policy control_caja_planillas_select on public.control_caja_planillas as permissive for select to anon using (true);
drop policy if exists control_caja_lotes_select on public.control_caja_transferencia_lotes;
create policy control_caja_lotes_select on public.control_caja_transferencia_lotes as permissive for select to anon using (true);
drop policy if exists control_caja_traspasos_select on public.control_caja_traspasos;
create policy control_caja_traspasos_select on public.control_caja_traspasos as permissive for select to anon using (true);
drop policy if exists erp_costos_op_all on public.costos_op;
create policy erp_costos_op_all on public.costos_op as permissive for all to anon using (true) with check (true);
drop policy if exists "Allow anon select cuentas bancarias" on public.cuentas_bancarias;
create policy "Allow anon select cuentas bancarias" on public.cuentas_bancarias as permissive for select to anon using (true);
drop policy if exists "Allow anon write cuentas bancarias" on public.cuentas_bancarias;
create policy "Allow anon write cuentas bancarias" on public.cuentas_bancarias as permissive for all to anon using (true) with check (true);
drop policy if exists cxc_select_anon on public.cuentas_por_cobrar;
create policy cxc_select_anon on public.cuentas_por_cobrar as permissive for select to anon using (true);
drop policy if exists cxp_select_anon on public.cuentas_por_pagar;
create policy cxp_select_anon on public.cuentas_por_pagar as permissive for select to anon using (true);
drop policy if exists deuda_cc_proveedores_all on public.deuda_cc_proveedores;
create policy deuda_cc_proveedores_all on public.deuda_cc_proveedores as permissive for all to anon using (true) with check (true);
drop policy if exists deudas_proveedores_select_anon on public.deudas_proveedores;
create policy deudas_proveedores_select_anon on public.deudas_proveedores as permissive for select to anon using (true);
drop policy if exists erp_alertas_cxp_all on public.erp_alertas_cxp;
create policy erp_alertas_cxp_all on public.erp_alertas_cxp as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_asientos_modelo acceso" on public.erp_asientos_modelo;
create policy "erp_asientos_modelo acceso" on public.erp_asientos_modelo as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_asientos_modelo_detalle acceso" on public.erp_asientos_modelo_detalle;
create policy "erp_asientos_modelo_detalle acceso" on public.erp_asientos_modelo_detalle as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_cheques acceso" on public.erp_cheques;
create policy "erp_cheques acceso" on public.erp_cheques as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_cheques_historial acceso" on public.erp_cheques_historial;
create policy "erp_cheques_historial acceso" on public.erp_cheques_historial as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_clientes_relacionados acceso" on public.erp_clientes_relacionados;
create policy "erp_clientes_relacionados acceso" on public.erp_clientes_relacionados as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_cobrador_clientes acceso" on public.erp_cobrador_clientes;
create policy "erp_cobrador_clientes acceso" on public.erp_cobrador_clientes as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_cobradores acceso" on public.erp_cobradores;
create policy "erp_cobradores acceso" on public.erp_cobradores as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_compromisos acceso" on public.erp_compromisos;
create policy "erp_compromisos acceso" on public.erp_compromisos as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_compromisos_vencimientos acceso" on public.erp_compromisos_vencimientos;
create policy "erp_compromisos_vencimientos acceso" on public.erp_compromisos_vencimientos as permissive for all to anon using (true) with check (true);
drop policy if exists erp_gastos_delete_anon on public.erp_gastos;
create policy erp_gastos_delete_anon on public.erp_gastos as permissive for delete to anon using (true);
drop policy if exists erp_gastos_insert_anon on public.erp_gastos;
create policy erp_gastos_insert_anon on public.erp_gastos as permissive for insert to anon with check (true);
drop policy if exists erp_gastos_select_anon on public.erp_gastos;
create policy erp_gastos_select_anon on public.erp_gastos as permissive for select to anon using (true);
drop policy if exists erp_gastos_update_anon on public.erp_gastos;
create policy erp_gastos_update_anon on public.erp_gastos as permissive for update to anon using (true) with check (true);
drop policy if exists erp_gastos_cat_insert_anon on public.erp_gastos_categorias;
create policy erp_gastos_cat_insert_anon on public.erp_gastos_categorias as permissive for insert to anon with check (true);
drop policy if exists erp_gastos_cat_select_anon on public.erp_gastos_categorias;
create policy erp_gastos_cat_select_anon on public.erp_gastos_categorias as permissive for select to anon using (true);
drop policy if exists "erp_gastos_fijos acceso" on public.erp_gastos_fijos;
create policy "erp_gastos_fijos acceso" on public.erp_gastos_fijos as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_gastos_movimientos acceso" on public.erp_gastos_movimientos;
create policy "erp_gastos_movimientos acceso" on public.erp_gastos_movimientos as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_indices_inflacion acceso" on public.erp_indices_inflacion;
create policy "erp_indices_inflacion acceso" on public.erp_indices_inflacion as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_liquidaciones_iva acceso" on public.erp_liquidaciones_iva;
create policy "erp_liquidaciones_iva acceso" on public.erp_liquidaciones_iva as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_periodos_contables acceso" on public.erp_periodos_contables;
create policy "erp_periodos_contables acceso" on public.erp_periodos_contables as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_presupuestos acceso" on public.erp_presupuestos;
create policy "erp_presupuestos acceso" on public.erp_presupuestos as permissive for all to anon using (true) with check (true);
drop policy if exists "erp_retenciones acceso" on public.erp_retenciones;
create policy "erp_retenciones acceso" on public.erp_retenciones as permissive for all to anon using (true) with check (true);
drop policy if exists "Allow anon select etiquetas" on public.etiquetas_disponibles;
create policy "Allow anon select etiquetas" on public.etiquetas_disponibles as permissive for select to anon using (true);
drop policy if exists "Allow anon write etiquetas" on public.etiquetas_disponibles;
create policy "Allow anon write etiquetas" on public.etiquetas_disponibles as permissive for all to anon using (true) with check (true);
drop policy if exists "Enable delete for authenticated users" on public.evaluaciones;
create policy "Enable delete for authenticated users" on public.evaluaciones as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.evaluaciones;
create policy "Enable insert for authenticated users" on public.evaluaciones as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.evaluaciones;
create policy "Enable read access for authenticated users" on public.evaluaciones as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.evaluaciones;
create policy "Enable update for authenticated users" on public.evaluaciones as permissive for update to anon using (true);
drop policy if exists "Enable delete for authenticated users" on public.evaluaciones_criterios;
create policy "Enable delete for authenticated users" on public.evaluaciones_criterios as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.evaluaciones_criterios;
create policy "Enable insert for authenticated users" on public.evaluaciones_criterios as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.evaluaciones_criterios;
create policy "Enable read access for authenticated users" on public.evaluaciones_criterios as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.evaluaciones_criterios;
create policy "Enable update for authenticated users" on public.evaluaciones_criterios as permissive for update to anon using (true);
drop policy if exists "facturas_compra escritura" on public.facturas_compra;
create policy "facturas_compra escritura" on public.facturas_compra as permissive for all to anon using (true) with check (true);
drop policy if exists "facturas_compra lectura" on public.facturas_compra;
create policy "facturas_compra lectura" on public.facturas_compra as permissive for select to anon using (true);
drop policy if exists "facturas_compra_items escritura" on public.facturas_compra_items;
create policy "facturas_compra_items escritura" on public.facturas_compra_items as permissive for all to anon using (true) with check (true);
drop policy if exists "facturas_compra_items lectura" on public.facturas_compra_items;
create policy "facturas_compra_items lectura" on public.facturas_compra_items as permissive for select to anon using (true);
drop policy if exists facturas_items_select_anon on public.facturas_items;
create policy facturas_items_select_anon on public.facturas_items as permissive for select to anon using (true);
drop policy if exists facturas_venta_select_anon on public.facturas_venta;
create policy facturas_venta_select_anon on public.facturas_venta as permissive for select to anon using (true);
drop policy if exists firmas_entrega_cliente_anon_insert on public.firmas_entrega_cliente;
create policy firmas_entrega_cliente_anon_insert on public.firmas_entrega_cliente as permissive for insert to anon with check (true);
drop policy if exists firmas_entrega_cliente_anon_select on public.firmas_entrega_cliente;
create policy firmas_entrega_cliente_anon_select on public.firmas_entrega_cliente as permissive for select to anon using (true);
drop policy if exists firmas_entrega_cliente_anon_update on public.firmas_entrega_cliente;
create policy firmas_entrega_cliente_anon_update on public.firmas_entrega_cliente as permissive for update to anon using (true) with check (true);
drop policy if exists historial_movimientos_anon_insert on public.historial_movimientos;
create policy historial_movimientos_anon_insert on public.historial_movimientos as permissive for insert to anon with check (true);
drop policy if exists historial_movimientos_anon_select on public.historial_movimientos;
create policy historial_movimientos_anon_select on public.historial_movimientos as permissive for select to anon using (true);
drop policy if exists historial_movimientos_anon_update on public.historial_movimientos;
create policy historial_movimientos_anon_update on public.historial_movimientos as permissive for update to anon using (true) with check (true);
drop policy if exists "Enable delete for authenticated users" on public.horarios_empleados;
create policy "Enable delete for authenticated users" on public.horarios_empleados as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.horarios_empleados;
create policy "Enable insert for authenticated users" on public.horarios_empleados as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.horarios_empleados;
create policy "Enable read access for authenticated users" on public.horarios_empleados as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.horarios_empleados;
create policy "Enable update for authenticated users" on public.horarios_empleados as permissive for update to anon using (true);
drop policy if exists inventario_sector_all_anon on public.inventario_sector;
create policy inventario_sector_all_anon on public.inventario_sector as permissive for all to anon using (true) with check (true);
drop policy if exists "Permitir actualización de actas propias o por admin" on public.libro_actas_sectores;
create policy "Permitir actualización de actas propias o por admin" on public.libro_actas_sectores as permissive for update to anon using (true);
drop policy if exists "Permitir creación de actas a usuarios autenticados" on public.libro_actas_sectores;
create policy "Permitir creación de actas a usuarios autenticados" on public.libro_actas_sectores as permissive for insert to anon with check (true);
drop policy if exists "Permitir eliminación de actas propias o por admin" on public.libro_actas_sectores;
create policy "Permitir eliminación de actas propias o por admin" on public.libro_actas_sectores as permissive for delete to anon using (true);
drop policy if exists "Permitir lectura de actas a usuarios autenticados" on public.libro_actas_sectores;
create policy "Permitir lectura de actas a usuarios autenticados" on public.libro_actas_sectores as permissive for select to anon using (true);
drop policy if exists menu_desc_beneficio_delete on public.menu_descuentos_beneficio_comida;
create policy menu_desc_beneficio_delete on public.menu_descuentos_beneficio_comida as permissive for delete to anon using (true);
drop policy if exists menu_desc_beneficio_insert on public.menu_descuentos_beneficio_comida;
create policy menu_desc_beneficio_insert on public.menu_descuentos_beneficio_comida as permissive for insert to anon with check (true);
drop policy if exists menu_desc_beneficio_select on public.menu_descuentos_beneficio_comida;
create policy menu_desc_beneficio_select on public.menu_descuentos_beneficio_comida as permissive for select to anon using (true);
drop policy if exists "RRHH y Admin pueden crear platos" on public.menu_platos;
create policy "RRHH y Admin pueden crear platos" on public.menu_platos as permissive for insert to anon with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
drop policy if exists "RRHH y Admin pueden eliminar platos" on public.menu_platos;
create policy "RRHH y Admin pueden eliminar platos" on public.menu_platos as permissive for delete to anon using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
drop policy if exists "Todos pueden ver platos" on public.menu_platos;
create policy "Todos pueden ver platos" on public.menu_platos as permissive for select to anon using (true);
drop policy if exists "Usuarios pueden actualizar sus selecciones" on public.menu_selecciones;
create policy "Usuarios pueden actualizar sus selecciones" on public.menu_selecciones as permissive for update to anon using ((id_usuario = ((auth.uid())::text)::integer));
drop policy if exists "Usuarios pueden crear selecciones" on public.menu_selecciones;
create policy "Usuarios pueden crear selecciones" on public.menu_selecciones as permissive for insert to anon with check ((id_usuario = ((auth.uid())::text)::integer));
drop policy if exists "Usuarios pueden eliminar sus selecciones" on public.menu_selecciones;
create policy "Usuarios pueden eliminar sus selecciones" on public.menu_selecciones as permissive for delete to anon using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));
drop policy if exists "Usuarios pueden ver sus selecciones" on public.menu_selecciones;
create policy "Usuarios pueden ver sus selecciones" on public.menu_selecciones as permissive for select to anon using (((id_usuario = ((auth.uid())::text)::integer) OR (EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text)))))));
drop policy if exists "RRHH y Admin pueden actualizar menús" on public.menus_diarios;
create policy "RRHH y Admin pueden actualizar menús" on public.menus_diarios as permissive for update to anon using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
drop policy if exists "RRHH y Admin pueden crear menús" on public.menus_diarios;
create policy "RRHH y Admin pueden crear menús" on public.menus_diarios as permissive for insert to anon with check ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
drop policy if exists "RRHH y Admin pueden eliminar menús" on public.menus_diarios;
create policy "RRHH y Admin pueden eliminar menús" on public.menus_diarios as permissive for delete to anon using ((EXISTS ( SELECT 1
   FROM usuarios
  WHERE ((usuarios.id = ((auth.uid())::text)::integer) AND ((usuarios.rol = 'admin'::text) OR (usuarios.rol = 'recursos_humanos'::text))))));
drop policy if exists "Todos pueden ver menús" on public.menus_diarios;
create policy "Todos pueden ver menús" on public.menus_diarios as permissive for select to anon using (true);
drop policy if exists metal_inv_h_all_anon on public.metalurgica_inventario_herramientas;
create policy metal_inv_h_all_anon on public.metalurgica_inventario_herramientas as permissive for all to anon using (true) with check (true);
drop policy if exists metal_inv_m_all_anon on public.metalurgica_inventario_movimientos;
create policy metal_inv_m_all_anon on public.metalurgica_inventario_movimientos as permissive for all to anon using (true) with check (true);
drop policy if exists movimientos_bancarios_select_anon on public.movimientos_bancarios;
create policy movimientos_bancarios_select_anon on public.movimientos_bancarios as permissive for select to anon using (true);
drop policy if exists movimientos_proveedores_select_anon on public.movimientos_proveedores;
create policy movimientos_proveedores_select_anon on public.movimientos_proveedores as permissive for select to anon using (true);
drop policy if exists "Deny direct access" on public.notificaciones_clientes;
create policy "Deny direct access" on public.notificaciones_clientes as permissive for all to anon using (false) with check (false);
drop policy if exists "Permitir acceso a oportunidades para usuarios autenticados" on public.oportunidades_venta;
create policy "Permitir acceso a oportunidades para usuarios autenticados" on public.oportunidades_venta as permissive for all to anon using (true) with check (true);
drop policy if exists ordenes_trabajo_anon_insert on public.ordenes_trabajo;
create policy ordenes_trabajo_anon_insert on public.ordenes_trabajo as permissive for insert to anon with check (true);
drop policy if exists ordenes_trabajo_anon_select on public.ordenes_trabajo;
create policy ordenes_trabajo_anon_select on public.ordenes_trabajo as permissive for select to anon using (true);
drop policy if exists ordenes_trabajo_anon_update on public.ordenes_trabajo;
create policy ordenes_trabajo_anon_update on public.ordenes_trabajo as permissive for update to anon using (true) with check (true);
drop policy if exists pagos_select_anon on public.pagos;
create policy pagos_select_anon on public.pagos as permissive for select to anon using (true);
drop policy if exists pagos_cobros_select_anon on public.pagos_cobros;
create policy pagos_cobros_select_anon on public.pagos_cobros as permissive for select to anon using (true);
drop policy if exists pagos_proveedores_select_anon on public.pagos_proveedores;
create policy pagos_proveedores_select_anon on public.pagos_proveedores as permissive for select to anon using (true);
drop policy if exists erp_plan_cuentas_all on public.plan_cuentas;
create policy erp_plan_cuentas_all on public.plan_cuentas as permissive for all to anon using (true) with check (true);
drop policy if exists plotai_sprint_snapshots_all on public.plotai_sprint_snapshots;
create policy plotai_sprint_snapshots_all on public.plotai_sprint_snapshots as permissive for all to anon using (true) with check (true);
drop policy if exists presupuestos_ventas_auditoria_select on public.presupuestos_ventas_auditoria;
create policy presupuestos_ventas_auditoria_select on public.presupuestos_ventas_auditoria as permissive for select to anon using (true);
drop policy if exists protocolos_bases_select_public on public.protocolos_bases;
create policy protocolos_bases_select_public on public.protocolos_bases as permissive for select to anon using (true);
drop policy if exists "anon puede actualizar registros salidas" on public.registros_salidas_vehiculos;
create policy "anon puede actualizar registros salidas" on public.registros_salidas_vehiculos as permissive for update to anon using (true);
drop policy if exists "anon puede insertar registros salidas" on public.registros_salidas_vehiculos;
create policy "anon puede insertar registros salidas" on public.registros_salidas_vehiculos as permissive for insert to anon with check (true);
drop policy if exists "anon puede leer registros salidas" on public.registros_salidas_vehiculos;
create policy "anon puede leer registros salidas" on public.registros_salidas_vehiculos as permissive for select to anon using (true);
drop policy if exists remitos_select_anon on public.remitos;
create policy remitos_select_anon on public.remitos as permissive for select to anon using (true);
drop policy if exists remitos_cai_select on public.remitos_cai;
create policy remitos_cai_select on public.remitos_cai as permissive for select to anon using (true);
drop policy if exists remitos_items_select_anon on public.remitos_items;
create policy remitos_items_select_anon on public.remitos_items as permissive for select to anon using (true);
drop policy if exists "anon actualiza reservas flota" on public.reservas_vehiculos_flota;
create policy "anon actualiza reservas flota" on public.reservas_vehiculos_flota as permissive for update to anon using (true) with check (true);
drop policy if exists "anon inserta reservas flota" on public.reservas_vehiculos_flota;
create policy "anon inserta reservas flota" on public.reservas_vehiculos_flota as permissive for insert to anon with check (true);
drop policy if exists "anon lee reservas flota" on public.reservas_vehiculos_flota;
create policy "anon lee reservas flota" on public.reservas_vehiculos_flota as permissive for select to anon using (true);
drop policy if exists rrhh_clima_encuestas_all on public.rrhh_clima_encuestas;
create policy rrhh_clima_encuestas_all on public.rrhh_clima_encuestas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_clima_preguntas_all on public.rrhh_clima_preguntas;
create policy rrhh_clima_preguntas_all on public.rrhh_clima_preguntas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_clima_respuestas_all on public.rrhh_clima_respuestas;
create policy rrhh_clima_respuestas_all on public.rrhh_clima_respuestas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_doc_items_all on public.rrhh_doc_items;
create policy rrhh_doc_items_all on public.rrhh_doc_items as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_doc_lotes_all on public.rrhh_doc_lotes;
create policy rrhh_doc_lotes_all on public.rrhh_doc_lotes as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_libro_sueldos_all on public.rrhh_libro_sueldos;
create policy rrhh_libro_sueldos_all on public.rrhh_libro_sueldos as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_libro_sueldos_items_all on public.rrhh_libro_sueldos_items;
create policy rrhh_libro_sueldos_items_all on public.rrhh_libro_sueldos_items as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_liquidacion_deudas_all on public.rrhh_liquidacion_deudas;
create policy rrhh_liquidacion_deudas_all on public.rrhh_liquidacion_deudas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_liquidacion_lineas_all on public.rrhh_liquidacion_lineas;
create policy rrhh_liquidacion_lineas_all on public.rrhh_liquidacion_lineas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_liquidacion_pagos_all on public.rrhh_liquidacion_pagos;
create policy rrhh_liquidacion_pagos_all on public.rrhh_liquidacion_pagos as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_liquidacion_periodos_all on public.rrhh_liquidacion_periodos;
create policy rrhh_liquidacion_periodos_all on public.rrhh_liquidacion_periodos as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_medicina_registros_all on public.rrhh_medicina_registros;
create policy rrhh_medicina_registros_all on public.rrhh_medicina_registros as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_novedades_delete on public.rrhh_novedades;
create policy rrhh_novedades_delete on public.rrhh_novedades as permissive for delete to anon using (true);
drop policy if exists rrhh_novedades_insert on public.rrhh_novedades;
create policy rrhh_novedades_insert on public.rrhh_novedades as permissive for insert to anon with check (true);
drop policy if exists rrhh_novedades_select on public.rrhh_novedades;
create policy rrhh_novedades_select on public.rrhh_novedades as permissive for select to anon using (true);
drop policy if exists rrhh_novedades_update on public.rrhh_novedades;
create policy rrhh_novedades_update on public.rrhh_novedades as permissive for update to anon using (true) with check (true);
drop policy if exists rrhh_onboarding_instancias_all on public.rrhh_onboarding_instancias;
create policy rrhh_onboarding_instancias_all on public.rrhh_onboarding_instancias as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_onboarding_items_all on public.rrhh_onboarding_items;
create policy rrhh_onboarding_items_all on public.rrhh_onboarding_items as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_onboarding_plantillas_all on public.rrhh_onboarding_plantillas;
create policy rrhh_onboarding_plantillas_all on public.rrhh_onboarding_plantillas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_onboarding_progreso_all on public.rrhh_onboarding_progreso;
create policy rrhh_onboarding_progreso_all on public.rrhh_onboarding_progreso as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_postulaciones_insert on public.rrhh_postulaciones;
create policy rrhh_postulaciones_insert on public.rrhh_postulaciones as permissive for insert to anon with check (true);
drop policy if exists rrhh_postulaciones_select on public.rrhh_postulaciones;
create policy rrhh_postulaciones_select on public.rrhh_postulaciones as permissive for select to anon using (true);
drop policy if exists rrhh_postulaciones_update on public.rrhh_postulaciones;
create policy rrhh_postulaciones_update on public.rrhh_postulaciones as permissive for update to anon using (true) with check (true);
drop policy if exists rrhh_puestos_all on public.rrhh_puestos;
create policy rrhh_puestos_all on public.rrhh_puestos as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_reloj_reportes_all on public.rrhh_reloj_reportes_semanales;
create policy rrhh_reloj_reportes_all on public.rrhh_reloj_reportes_semanales as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_sabado_medio_delete on public.rrhh_sabado_medio;
create policy rrhh_sabado_medio_delete on public.rrhh_sabado_medio as permissive for delete to anon using (true);
drop policy if exists rrhh_sabado_medio_insert on public.rrhh_sabado_medio;
create policy rrhh_sabado_medio_insert on public.rrhh_sabado_medio as permissive for insert to anon with check (true);
drop policy if exists rrhh_sabado_medio_select on public.rrhh_sabado_medio;
create policy rrhh_sabado_medio_select on public.rrhh_sabado_medio as permissive for select to anon using (true);
drop policy if exists rrhh_sabado_medio_update on public.rrhh_sabado_medio;
create policy rrhh_sabado_medio_update on public.rrhh_sabado_medio as permissive for update to anon using (true) with check (true);
drop policy if exists rrhh_sueldo_fichas_all on public.rrhh_sueldo_fichas;
create policy rrhh_sueldo_fichas_all on public.rrhh_sueldo_fichas as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_turnos_rotacion_all on public.rrhh_turnos_rotacion;
create policy rrhh_turnos_rotacion_all on public.rrhh_turnos_rotacion as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_turnos_rotacion_asignados_all on public.rrhh_turnos_rotacion_asignados;
create policy rrhh_turnos_rotacion_asignados_all on public.rrhh_turnos_rotacion_asignados as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_turnos_rotacion_slots_all on public.rrhh_turnos_rotacion_slots;
create policy rrhh_turnos_rotacion_slots_all on public.rrhh_turnos_rotacion_slots as permissive for all to anon using (true) with check (true);
drop policy if exists rrhh_vacaciones_ajustes_all on public.rrhh_vacaciones_ajustes;
create policy rrhh_vacaciones_ajustes_all on public.rrhh_vacaciones_ajustes as permissive for all to anon using (true) with check (true);
drop policy if exists saldos_favor_clientes_select on public.saldos_favor_clientes;
create policy saldos_favor_clientes_select on public.saldos_favor_clientes as permissive for select to anon using (true);
drop policy if exists saldos_favor_movimientos_select on public.saldos_favor_movimientos;
create policy saldos_favor_movimientos_select on public.saldos_favor_movimientos as permissive for select to anon using (true);
drop policy if exists "Permitir acceso a seguimientos para usuarios autenticados" on public.seguimientos_venta;
create policy "Permitir acceso a seguimientos para usuarios autenticados" on public.seguimientos_venta as permissive for all to anon using (true) with check (true);
drop policy if exists solicitudes_atencion_chat_insert on public.solicitudes_atencion_chat;
create policy solicitudes_atencion_chat_insert on public.solicitudes_atencion_chat as permissive for insert to anon with check (true);
drop policy if exists "Enable delete for authenticated users" on public.solicitudes_permisos;
create policy "Enable delete for authenticated users" on public.solicitudes_permisos as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.solicitudes_permisos;
create policy "Enable insert for authenticated users" on public.solicitudes_permisos as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.solicitudes_permisos;
create policy "Enable read access for authenticated users" on public.solicitudes_permisos as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.solicitudes_permisos;
create policy "Enable update for authenticated users" on public.solicitudes_permisos as permissive for update to anon using (true);
drop policy if exists "stock_depositos all" on public.stock_depositos;
create policy "stock_depositos all" on public.stock_depositos as permissive for all to anon using (true) with check (true);
drop policy if exists "stock_saldo_deposito all" on public.stock_saldo_deposito;
create policy "stock_saldo_deposito all" on public.stock_saldo_deposito as permissive for all to anon using (true) with check (true);
drop policy if exists "Enable delete for authenticated users" on public.turnos;
create policy "Enable delete for authenticated users" on public.turnos as permissive for delete to anon using (true);
drop policy if exists "Enable insert for authenticated users" on public.turnos;
create policy "Enable insert for authenticated users" on public.turnos as permissive for insert to anon with check (true);
drop policy if exists "Enable read access for authenticated users" on public.turnos;
create policy "Enable read access for authenticated users" on public.turnos as permissive for select to anon using (true);
drop policy if exists "Enable update for authenticated users" on public.turnos;
create policy "Enable update for authenticated users" on public.turnos as permissive for update to anon using (true);
drop policy if exists usuarios_bajas_log_select on public.usuarios_bajas_log;
create policy usuarios_bajas_log_select on public.usuarios_bajas_log as permissive for select to anon using (true);
drop policy if exists "anon puede actualizar vehículos estado parque" on public.vehiculos;
create policy "anon puede actualizar vehículos estado parque" on public.vehiculos as permissive for update to anon using (true) with check (true);
drop policy if exists "anon puede borrar vehículos" on public.vehiculos;
create policy "anon puede borrar vehículos" on public.vehiculos as permissive for delete to anon using (true);
drop policy if exists "anon puede leer vehículos" on public.vehiculos;
create policy "anon puede leer vehículos" on public.vehiculos as permissive for select to anon using (true);
drop policy if exists "Permitir acceso a ventas para usuarios autenticados" on public.ventas;
create policy "Permitir acceso a ventas para usuarios autenticados" on public.ventas as permissive for all to anon using (true) with check (true);
drop policy if exists ventas_select_anon on public.ventas;
create policy ventas_select_anon on public.ventas as permissive for select to anon using (true);
drop policy if exists ventas_auditoria_select on public.ventas_auditoria;
create policy ventas_auditoria_select on public.ventas_auditoria as permissive for select to anon using (true);
drop policy if exists "Permitir acceso a items de venta para usuarios autenticados" on public.ventas_items;
create policy "Permitir acceso a items de venta para usuarios autenticados" on public.ventas_items as permissive for all to anon using (true) with check (true);
drop policy if exists ventas_items_select_anon on public.ventas_items;
create policy ventas_items_select_anon on public.ventas_items as permissive for select to anon using (true);
drop policy if exists work_pool_job_events_all on public.work_pool_job_events;
create policy work_pool_job_events_all on public.work_pool_job_events as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_jobs_all on public.work_pool_jobs;
create policy work_pool_jobs_all on public.work_pool_jobs as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_ledger_all on public.work_pool_ledger;
create policy work_pool_ledger_all on public.work_pool_ledger as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_operario_notas_all on public.work_pool_operario_notas;
create policy work_pool_operario_notas_all on public.work_pool_operario_notas as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_pricing_rules_all on public.work_pool_pricing_rules;
create policy work_pool_pricing_rules_all on public.work_pool_pricing_rules as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_profiles_all on public.work_pool_profiles;
create policy work_pool_profiles_all on public.work_pool_profiles as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_solicitudes_all on public.work_pool_solicitudes;
create policy work_pool_solicitudes_all on public.work_pool_solicitudes as permissive for all to anon using (true) with check (true);
drop policy if exists work_pool_valoraciones_all on public.work_pool_valoraciones;
create policy work_pool_valoraciones_all on public.work_pool_valoraciones as permissive for all to anon using (true) with check (true);
drop policy if exists "Allow public deletes" on storage.objects;
create policy "Allow public deletes" on storage.objects as permissive for delete to public using ((bucket_id = 'archivos'::text));
drop policy if exists "Allow public reads" on storage.objects;
create policy "Allow public reads" on storage.objects as permissive for select to public using ((bucket_id = 'archivos'::text));
drop policy if exists "Allow public updates" on storage.objects;
create policy "Allow public updates" on storage.objects as permissive for update to public using ((bucket_id = 'archivos'::text)) with check ((bucket_id = 'archivos'::text));
drop policy if exists "Allow public uploads" on storage.objects;
create policy "Allow public uploads" on storage.objects as permissive for insert to public with check ((bucket_id = 'archivos'::text));
drop policy if exists "Briefs publicos read" on storage.objects;
create policy "Briefs publicos read" on storage.objects as permissive for select to public using ((bucket_id = 'briefs-publicos'::text));
drop policy if exists "Briefs publicos upload" on storage.objects;
create policy "Briefs publicos upload" on storage.objects as permissive for insert to public with check ((bucket_id = 'briefs-publicos'::text));
drop policy if exists "Pedidos clientes upload publico" on storage.objects;
create policy "Pedidos clientes upload publico" on storage.objects as permissive for insert to public with check ((bucket_id = 'pedidos-clientes'::text));
drop policy if exists "Permitir actualización de fotos de legajos" on storage.objects;
create policy "Permitir actualización de fotos de legajos" on storage.objects as permissive for update to public using (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text))) with check (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));
drop policy if exists "Permitir eliminación de fotos de legajos" on storage.objects;
create policy "Permitir eliminación de fotos de legajos" on storage.objects as permissive for delete to public using (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));
drop policy if exists "Permitir lectura de fotos de legajos" on storage.objects;
create policy "Permitir lectura de fotos de legajos" on storage.objects as permissive for select to authenticated using ((bucket_id = 'legajos'::text));
drop policy if exists "Permitir lectura pública de fotos de legajos" on storage.objects;
create policy "Permitir lectura pública de fotos de legajos" on storage.objects as permissive for select to public using ((bucket_id = 'legajos'::text));
drop policy if exists "Permitir subida de fotos de legajos" on storage.objects;
create policy "Permitir subida de fotos de legajos" on storage.objects as permissive for insert to public with check (((bucket_id = 'legajos'::text) AND (name ~~ 'empleados/%'::text)));
drop policy if exists cc_documentos_insert on storage.objects;
create policy cc_documentos_insert on storage.objects as permissive for insert to anon,authenticated with check ((bucket_id = 'cc-documentos'::text));

notify pgrst, 'reload schema';

commit;
