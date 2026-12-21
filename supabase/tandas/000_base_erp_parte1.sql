-- 000_base_erp.sql, parte 1 de 2. Aplicar en orden.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
set check_function_bodies = off;
set search_path = public, extensions;

create sequence if not exists public.alertas_vencimiento_id_seq as integer;

create sequence if not exists public.articulos_empresa_imagenes_id_seq as integer;

create sequence if not exists public.atencion_conversaciones_id_seq as bigint;

create sequence if not exists public.atencion_reclamos_id_seq as bigint;

create sequence if not exists public.briefs_publicos_archivos_id_seq as integer;

create sequence if not exists public.briefs_publicos_id_seq as integer;

create sequence if not exists public.briefs_tokens_pendientes_id_seq as integer;

create sequence if not exists public.categorias_articulos_id_seq as integer;

create sequence if not exists public.cc_cuenta_movimientos_id_seq as bigint;

create sequence if not exists public.cc_scoring_historial_id_seq as bigint;

create sequence if not exists public.cliente_solicitudes_registro_id_seq as bigint;

create sequence if not exists public.clientes_notificaciones_id_seq as integer;

create sequence if not exists public.clientes_web_id_seq as integer;

create sequence if not exists public.envios_archivos_qr_id_seq as bigint;

create sequence if not exists public.erp_alertas_cxp_id_seq as bigint;

create sequence if not exists public.erp_gastos_categorias_id_seq as bigint;

create sequence if not exists public.erp_gastos_id_seq as bigint;

create sequence if not exists public.erp_gastos_movimientos_id_seq as bigint;

create sequence if not exists public.inventario_taller_grafico_id_seq as integer;

create sequence if not exists public.mensajes_pedidos_clientes_id_seq as integer;

create sequence if not exists public.notificaciones_clientes_id_seq as bigint;

create sequence if not exists public.presupuestos_ventas_auditoria_id_seq as integer;

create sequence if not exists public.registros_salidas_vehiculos_id_seq as integer;

create sequence if not exists public.remitos_cai_id_seq as bigint;

create sequence if not exists public.remitos_id_seq as bigint;

create sequence if not exists public.remitos_items_id_seq as bigint;

create sequence if not exists public.reservas_vehiculos_flota_id_seq as integer;

create sequence if not exists public.rrhh_clima_encuestas_id_seq as bigint;

create sequence if not exists public.rrhh_clima_preguntas_id_seq as bigint;

create sequence if not exists public.rrhh_clima_respuestas_id_seq as bigint;

create sequence if not exists public.rrhh_doc_items_id_seq as bigint;

create sequence if not exists public.rrhh_doc_lotes_id_seq as bigint;

create sequence if not exists public.rrhh_eventos_laborales_id_seq as bigint;

create sequence if not exists public.rrhh_facial_descriptores_id_seq as bigint;

create sequence if not exists public.rrhh_facial_fotos_extra_id_seq as bigint;

create sequence if not exists public.rrhh_libro_sueldos_id_seq as bigint;

create sequence if not exists public.rrhh_libro_sueldos_items_id_seq as bigint;

create sequence if not exists public.rrhh_liquidacion_deudas_id_seq as bigint;

create sequence if not exists public.rrhh_liquidacion_lineas_id_seq as bigint;

create sequence if not exists public.rrhh_liquidacion_pagos_id_seq as bigint;

create sequence if not exists public.rrhh_liquidacion_periodos_id_seq as bigint;

create sequence if not exists public.rrhh_medicina_registros_id_seq as bigint;

create sequence if not exists public.rrhh_onboarding_instancias_id_seq as bigint;

create sequence if not exists public.rrhh_onboarding_items_id_seq as bigint;

create sequence if not exists public.rrhh_onboarding_plantillas_id_seq as bigint;

create sequence if not exists public.rrhh_onboarding_progreso_id_seq as bigint;

create sequence if not exists public.rrhh_puestos_id_seq as bigint;

create sequence if not exists public.rrhh_reloj_reportes_semanales_id_seq as bigint;

create sequence if not exists public.rrhh_turnos_rotacion_asignados_id_seq as integer;

create sequence if not exists public.rrhh_turnos_rotacion_id_seq as integer;

create sequence if not exists public.rrhh_turnos_rotacion_slots_id_seq as integer;

create sequence if not exists public.rrhh_vacaciones_ajustes_id_seq as bigint;

create sequence if not exists public.solicitudes_alta_cliente_id_seq as bigint;

create sequence if not exists public.solicitudes_atencion_chat_id_seq as bigint;

create sequence if not exists public.subcategorias_articulos_id_seq as integer;

create sequence if not exists public.vehiculos_id_seq as integer;

create sequence if not exists public.venta_cobros_id_seq as bigint;

create sequence if not exists public.ventas_auditoria_id_seq as integer;

create sequence if not exists public.ventas_numero_seq as bigint;

create sequence if not exists public.work_pool_job_events_id_seq as integer;

create sequence if not exists public.work_pool_jobs_id_seq as integer;

create sequence if not exists public.work_pool_ledger_id_seq as integer;

create sequence if not exists public.work_pool_operario_notas_id_seq as integer;

create sequence if not exists public.work_pool_pricing_rules_id_seq as integer;

create sequence if not exists public.work_pool_profiles_id_seq as integer;

create sequence if not exists public.work_pool_solicitudes_id_seq as integer;

create table public.alertas_enviadas (
  id integer generated by default as identity not null,
  id_orden integer not null,
  tipo_alerta text not null,
  "timestamp" timestamp with time zone not null
);

create table public.alertas_vencimiento (
  id integer generated by default as identity not null,
  id_orden integer not null,
  tipo_alerta character varying(50) not null,
  fecha_alerta date not null,
  notificaciones_enviadas integer,
  created_at timestamp with time zone
);

create table public.archivos_adjuntos (
  id integer generated by default as identity not null,
  id_orden integer not null,
  nombre_archivo character varying(255) not null,
  nombre_original character varying(255) not null,
  fecha_subida timestamp with time zone not null
);

create table public.articulos_empresa (
  id integer generated by default as identity not null,
  codigo character varying(100) not null,
  nombre character varying(255) not null,
  descripcion text,
  categoria character varying(100),
  precio_base numeric(10,2),
  activo boolean,
  imagen_url text,
  tiempo_estimado_dias integer,
  requiere_archivos boolean,
  visible_clientes boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  id_articulo_stock integer,
  modo_venta text not null,
  controla_stock boolean not null,
  unidades_por_venta numeric(12,4) not null,
  visible_portal boolean not null,
  visible_web_publica boolean not null,
  visible_totem boolean not null,
  visible_stickers boolean not null,
  precio_lista_1 numeric(12,2),
  precio_lista_2 numeric(12,2),
  precio_lista_3 numeric(12,2),
  precio_lista_4 numeric(12,2),
  precio_lista_5 numeric(12,2),
  unidad_medida text not null,
  subcategoria character varying(100)
);

create table public.articulos_empresa_composicion (
  id bigint generated by default as identity not null,
  id_articulo bigint not null,
  id_articulo_stock bigint not null,
  cantidad numeric not null,
  codigo_stock text,
  descripcion_stock text,
  created_at timestamp with time zone not null
);

create table public.articulos_empresa_imagenes (
  id integer not null,
  id_articulo integer not null,
  imagen_url text not null,
  orden integer,
  created_at timestamp without time zone,
  updated_at timestamp without time zone
);

create table public.asientos_contables (
  id integer generated by default as identity not null,
  numero_asiento character varying(50) not null,
  fecha date not null,
  concepto text not null,
  tipo_asiento character varying(50) not null,
  id_origen integer,
  tipo_origen character varying(50),
  total_debe numeric(15,2) not null,
  total_haber numeric(15,2) not null,
  estado character varying(50) not null,
  id_usuario integer,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.asientos_detalle (
  id integer generated by default as identity not null,
  id_asiento integer not null,
  id_cuenta integer not null,
  debe numeric(15,2) not null,
  haber numeric(15,2) not null,
  concepto text,
  created_at timestamp with time zone not null
);

create table public.asistencia (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  fecha date not null,
  hora_entrada timestamp with time zone,
  hora_salida timestamp with time zone,
  horas_trabajadas numeric(5,2),
  tipo_registro character varying(50),
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.atencion_conversaciones (
  id bigint generated by default as identity not null,
  cliente_nombre text,
  cliente_email text,
  canal text not null,
  ultimo_mensaje_preview text,
  estado text not null,
  usuario_asignado_id integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  historial_mensajes jsonb,
  respuestas_staff jsonb,
  cliente_telefono text,
  visto_por_staff_at timestamp with time zone,
  cliente_whatsapp_link text
);

create table public.atencion_reclamos (
  id bigint generated by default as identity not null,
  cliente_nombre text,
  cliente_email text,
  descripcion text not null,
  estado text not null,
  prioridad text not null,
  notas_internas text,
  usuario_asignado_id integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  sector_id integer,
  cliente_telefono text,
  numero_op text,
  foto_producto_url text
);

create table public.atencion_satisfaccion_encuestas (
  id bigint generated always as identity not null,
  rating smallint not null,
  departamento text not null,
  distrito text not null,
  edad smallint not null,
  sexo text not null,
  lat double precision not null,
  lng double precision not null,
  comentario character varying(600),
  created_at timestamp with time zone not null
);

create table public.atencion_satisfaccion_entrega (
  id bigint generated always as identity not null,
  numero_op text not null,
  orden_id bigint,
  cliente_nombre text,
  rating smallint not null,
  comentario character varying(500),
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.atencion_staff_presence (
  user_id integer not null,
  user_nombre text not null,
  last_seen timestamp with time zone not null
);

create table public.atenciones_mostrador (
  id integer generated by default as identity not null,
  cliente_id integer,
  cliente_nombre character varying(255) not null,
  tipo text not null,
  orden_id integer,
  usuario_id integer not null,
  usuario_nombre character varying(100) not null,
  fecha_atencion timestamp with time zone not null,
  notas text,
  created_at timestamp with time zone
);

create table public.ausencias (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  tipo_ausencia character varying(50) not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  dias integer,
  motivo text,
  estado character varying(50),
  aprobado_por integer,
  fecha_aprobacion timestamp with time zone,
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.briefs_publicos (
  id integer not null,
  token character varying(255) not null,
  cliente_nombre_completo text,
  cliente_empresa text,
  telefono_cliente text,
  email_cliente text,
  tipo_producto_servicio text[],
  tipo_producto_otro text,
  necesita_asesoramiento boolean,
  donde_colocados text,
  digital_o_impresion text,
  cantidades text,
  objetivo_proyecto text,
  material_logo text,
  material_textos text,
  material_imagenes text,
  tiene_referencias boolean,
  referencias_links text,
  brief_publico text,
  estilo_diseno text,
  referencias text,
  fecha_limite_brief date,
  es_urgencia boolean,
  id_orden_asociada integer,
  completado boolean,
  creado_por integer,
  fecha_creacion timestamp without time zone,
  fecha_completado timestamp without time zone,
  fecha_actualizacion timestamp without time zone,
  id_cliente integer
);

create table public.briefs_publicos_archivos (
  id integer not null,
  id_brief integer not null,
  url text not null,
  nombre_archivo text,
  tipo text,
  "tamaño" bigint,
  uploaded_at timestamp with time zone
);

create table public.briefs_tokens_pendientes (
  id integer not null,
  token character varying(255) not null,
  creado_por integer,
  fecha_creacion timestamp without time zone,
  id_cliente integer
);

create table public.cafes_registros (
  id bigint generated by default as identity not null,
  id_usuario integer,
  fecha date not null,
  precio numeric(12,2) not null,
  registrado_por integer,
  created_at timestamp with time zone not null
);

create table public.capacitaciones (
  id integer generated by default as identity not null,
  titulo character varying(255) not null,
  descripcion text,
  tipo_capacitacion character varying(100) not null,
  categoria character varying(100),
  duracion_horas numeric(5,2),
  fecha_inicio date,
  fecha_fin date,
  fecha_limite_inscripcion date,
  cupo_maximo integer,
  lugar character varying(255),
  link_virtual text,
  instructor character varying(255),
  estado character varying(50),
  es_obligatoria boolean,
  requiere_aprobacion boolean,
  material_adjunto_url text,
  observaciones text,
  creado_por integer not null,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.capacitaciones_inscripciones (
  id integer generated by default as identity not null,
  id_capacitacion integer not null,
  id_usuario integer not null,
  fecha_inscripcion timestamp with time zone,
  estado character varying(50),
  asistio boolean,
  calificacion numeric(4,2),
  comentarios text,
  aprobado_por integer,
  fecha_aprobacion timestamp with time zone,
  motivo_rechazo text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.carritos_clientes (
  id integer generated by default as identity not null,
  id_cliente integer not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.carritos_clientes_items (
  id integer generated by default as identity not null,
  id_carrito integer not null,
  id_articulo integer not null,
  cantidad integer not null,
  precio_unitario numeric(10,2) not null,
  nombre_articulo text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.categorias_articulos (
  id integer not null,
  categoria character varying(100) not null,
  created_at timestamp without time zone
);

create table public.cc_config (
  clave text not null,
  valor_numeric numeric(14,4),
  valor_text text,
  updated_at timestamp with time zone not null
);

create table public.cc_cuenta_movimientos (
  id bigint generated by default as identity not null,
  id_cliente integer not null,
  tipo text not null,
  id_venta integer,
  fecha date not null,
  fecha_vencimiento date,
  concepto text not null,
  debe numeric(14,2) not null,
  haber numeric(14,2) not null,
  url_comprobante text,
  metodo_pago text,
  referencia text,
  notas text,
  id_usuario integer,
  metadata jsonb not null,
  created_at timestamp with time zone not null
);

create table public.cc_scoring_historial (
  id bigint generated by default as identity not null,
  id_cliente integer not null,
  score_anterior integer,
  score_nuevo integer not null,
  score_nivel text not null,
  detalle jsonb,
  origen text not null,
  id_usuario integer,
  created_at timestamp with time zone not null
);

create table public.chat_last_seen (
  user_id integer not null,
  room_id integer not null,
  last_seen_at timestamp with time zone not null
);

create table public.chat_message_proof_tokens (
  id bigint generated by default as identity not null,
  message_id integer not null,
  room_id integer not null,
  generated_by integer not null,
  proof_token uuid not null,
  created_at timestamp with time zone not null,
  download_count integer not null,
  last_downloaded_at timestamp with time zone
);

create table public.chat_messages (
  id integer generated by default as identity not null,
  room_id integer not null,
  id_usuario integer not null,
  nombre_usuario character varying(100) not null,
  mensaje text not null,
  "timestamp" timestamp with time zone not null,
  archivos_urls jsonb,
  reply_to_id bigint,
  reacciones jsonb not null,
  estado_entrega text not null
);

create table public.chat_rooms (
  id integer generated by default as identity not null,
  nombre character varying(255) not null,
  tipo text,
  created_at timestamp with time zone
);

create table public.citas_asesor_tecnico (
  id integer generated by default as identity not null,
  id_asesor integer not null,
  id_cliente integer,
  id_ficha_no_op integer,
  titulo character varying(255) not null,
  descripcion text,
  fecha_cita timestamp with time zone not null,
  duracion_minutos integer,
  direccion text,
  ubicacion_link text,
  estado character varying(50),
  notas text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  created_by integer,
  telefono_contacto text,
  recordatorio_telegram_15m_at timestamp with time zone
);

create table public.clasificaciones_ia (
  id bigint generated by default as identity not null,
  tipo text not null,
  entidad_id bigint not null,
  categoria text not null,
  confianza numeric(5,4),
  fuente text not null,
  revisar boolean not null,
  modelo text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.cliente_solicitudes_registro (
  id bigint not null,
  nombre text not null,
  email text not null,
  telefono text not null,
  es_cliente_existente boolean not null,
  estado text not null,
  notas text,
  created_at timestamp with time zone not null
);

create table public.clientes (
  id integer generated by default as identity not null,
  usuario character varying(100) not null,
  password_hash character varying(255) not null,
  nombre text not null,
  apellido character varying(255),
  empresa character varying(255),
  telefono text,
  email text,
  dni_cuit text,
  direccion text,
  activo boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  es_cliente_web boolean,
  condicion_iva text,
  ubicacion_link text,
  drive_link text
);

create table public.clientes_cuenta_corriente (
  id bigint generated by default as identity not null,
  id_cliente integer not null,
  created_at timestamp with time zone not null,
  tipo_cliente text not null,
  nombre text,
  apellido text,
  url_documento_dni text,
  url_pagare text,
  cuit text,
  razon_social text,
  condicion_iva text,
  email text,
  whatsapp text,
  persona_contacto text,
  domicilio text,
  localidad text,
  provincia text,
  codigo_postal text,
  url_constancia_afip text,
  url_estatuto text,
  url_comprobante_domicilio text,
  updated_at timestamp with time zone,
  alta_completa boolean not null,
  estado text not null,
  id_usuario_solicita integer,
  id_usuario_revisor integer,
  revisado_at timestamp with time zone,
  motivo_rechazo text,
  score integer,
  score_nivel text,
  score_detalle jsonb,
  score_actualizado_at timestamp with time zone,
  limite_credito numeric(14,2),
  limite_credito_sugerido numeric(14,2),
  score_ajuste_manual integer not null,
  score_notas_internas text,
  saldo_actual numeric(14,2) not null,
  total_cargos numeric(14,2) not null,
  total_pagos numeric(14,2) not null,
  ultimo_pago_at date,
  ultimo_movimiento_at timestamp with time zone,
  porcentaje_interes_mensual numeric(8,4),
  porcentaje_interes_mora_mensual numeric(8,4),
  dias_gracia integer not null
);

create table public.clientes_notificaciones (
  id integer not null,
  id_cliente integer not null,
  tipo character varying(50) not null,
  titulo character varying(255),
  mensaje text not null,
  id_pedido integer,
  id_reclamo integer,
  leida boolean,
  created_at timestamp with time zone
);

create table public.clientes_web (
  id integer generated by default as identity not null,
  usuario character varying(100) not null,
  password_hash character varying(255) not null,
  nombre character varying(255) not null,
  apellido character varying(255),
  empresa character varying(255),
  telefono character varying(50),
  email character varying(255),
  dni_cuit character varying(50),
  direccion text,
  activo boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.comentarios_orden (
  id integer generated by default as identity not null,
  id_orden integer not null,
  comentario text not null,
  usuario_nombre character varying(255) not null,
  mencionados jsonb,
  "timestamp" timestamp with time zone
);

create table public.comisiones_config (
  id smallint not null,
  base text not null,
  momento text not null,
  porcentaje_default numeric(5,2) not null,
  alicuota_iva numeric(5,2) not null,
  updated_at timestamp with time zone not null
);

create table public.comisiones_liquidacion_items (
  id bigint generated by default as identity not null,
  id_liquidacion bigint not null,
  id_venta integer,
  numero_venta text,
  base_monto numeric(15,2) not null,
  porcentaje numeric(5,2) not null,
  monto numeric(15,2) not null,
  created_at timestamp with time zone not null
);

create table public.comisiones_liquidaciones (
  id bigint generated by default as identity not null,
  periodo date not null,
  id_vendedor integer not null,
  nombre_vendedor text,
  total numeric(15,2) not null,
  estado text not null,
  creada_por integer,
  aprobada_por integer,
  fecha_aprobacion timestamp with time zone,
  fecha_pago date,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.comisiones_vendedores (
  id_usuario integer not null,
  porcentaje numeric(5,2),
  activo boolean not null,
  updated_at timestamp with time zone not null
);

create table public.comisiones_ventas (
  id bigint generated by default as identity not null,
  id_venta integer not null,
  numero_venta text,
  id_vendedor integer,
  nombre_vendedor text,
  fecha_venta date,
  base text not null,
  monto_venta numeric(15,2) not null,
  monto_cobrado numeric(15,2) not null,
  base_monto numeric(15,2) not null,
  porcentaje numeric(5,2) not null,
  monto_devengado numeric(15,2) not null,
  monto_liquidado numeric(15,2) not null,
  estado text not null,
  updated_at timestamp with time zone not null
);

create table public.comparacion_presupuestos (
  id integer generated by default as identity not null,
  id_pedido_compra integer not null,
  id_presupuesto_seleccionado integer,
  notas_comparacion text,
  criterio_seleccion text,
  id_usuario_comparador integer,
  fecha_comparacion timestamp with time zone not null,
  created_at timestamp with time zone not null
);

create table public.conciliacion_mp_ai_runs (
  id uuid not null,
  session_id uuid not null,
  created_at timestamp with time zone not null,
  created_by_user_id integer,
  scope text not null,
  input_payload jsonb not null,
  output_payload jsonb not null,
  provider text not null
);

create table public.conciliacion_mp_sessions (
  id uuid not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  created_by_user_id integer,
  created_by_user_name text,
  bank_file_name text not null,
  mp_file_name text not null,
  bank_sheet_name text,
  mp_sheet_name text,
  rules_snapshot jsonb not null,
  bank_movements jsonb not null,
  mp_movements jsonb not null,
  heuristic_matches jsonb not null,
  metrics jsonb not null,
  status text not null
);

create table public.conciliacion_plotai_reportes (
  id uuid not null,
  created_at timestamp with time zone not null,
  created_by_user_id integer,
  created_by_user_name text,
  fecha_desde date not null,
  fecha_hasta date not null,
  banco text,
  cuenta_bancaria text,
  estado text not null,
  resumen jsonb not null,
  incongruencias jsonb not null,
  recomendaciones_md text
);

create table public.conciliaciones_bancarias (
  id integer generated by default as identity not null,
  fecha_conciliacion timestamp with time zone not null,
  fecha_desde date not null,
  fecha_hasta date not null,
  banco character varying(100) not null,
  cuenta_bancaria character varying(100) not null,
  saldo_inicial numeric(15,2) not null,
  saldo_final numeric(15,2) not null,
  total_ingresos numeric(15,2) not null,
  total_egresos numeric(15,2) not null,
  movimientos_conciliados integer not null,
  movimientos_pendientes integer not null,
  id_usuario integer,
  nombre_usuario character varying(100),
  observaciones text,
  created_at timestamp with time zone not null
);

create table public.configuracion_afip (
  id integer generated by default as identity not null,
  cuit character varying(20) not null,
  punto_venta integer not null,
  razon_social character varying(255) not null,
  domicilio_comercial text,
  condicion_iva character varying(50) not null,
  ingresos_brutos character varying(100),
  fecha_inicio_actividades date,
  actividad_principal text,
  certificado_afip bytea,
  clave_certificado text,
  webservice character varying(50) not null,
  ambiente character varying(20) not null,
  homologacion_aprobada boolean not null,
  fecha_aprobacion_homologacion date,
  numero_expediente_homologacion character varying(100),
  url_wsaa_testing character varying(255),
  url_wsaa_produccion character varying(255),
  url_wsmtxca_testing character varying(255),
  url_wsmtxca_produccion character varying(255),
  ultimo_numero_factura_a integer,
  ultimo_numero_factura_b integer,
  ultimo_numero_factura_c integer,
  token_afip text,
  sign_afip text,
  token_expira_en timestamp with time zone,
  activo boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.configuracion_condiciones_venta (
  id integer not null,
  medios jsonb not null,
  cuentas_transferencia_ids jsonb not null,
  tipos_cheque jsonb not null,
  plazos_cheque jsonb not null,
  bancos_cheque jsonb not null,
  transferencia_requiere_comprobante boolean not null,
  updated_at timestamp with time zone not null
);

create table public.configuracion_precios_ventas (
  id integer not null,
  iva_porcentaje numeric(5,2) not null,
  iva_activo boolean not null,
  recargos jsonb not null,
  updated_at timestamp with time zone not null
);

create table public.configuracion_sistema (
  clave text not null,
  valor jsonb not null,
  actualizado_por integer,
  actualizado_por_nombre text,
  actualizado_at timestamp with time zone not null
);

create table public.configuracion_sistema_historial (
  id bigint generated by default as identity not null,
  clave text not null,
  valor_anterior jsonb,
  valor_nuevo jsonb,
  usuario_id integer,
  usuario_nombre text,
  created_at timestamp with time zone not null
);

create table public.control_caja_arqueos (
  id uuid not null,
  fecha date not null,
  caja_slug text not null,
  turno text not null,
  id_usuario integer,
  usuario_nombre text,
  billetes jsonb not null,
  total numeric(15,2) not null,
  created_at timestamp with time zone not null,
  saldos jsonb,
  diferencia numeric(15,2),
  estado_arqueo text,
  firma_data_url text
);

create table public.control_caja_cajas (
  slug text not null,
  nombre text not null,
  fondo_fijo numeric(15,2) not null,
  activa boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  id_usuario integer
);

create table public.control_caja_cierres (
  id uuid not null,
  fecha date not null,
  caja_slug text not null,
  turno text not null,
  cajera text,
  email_ok text,
  fondo_fijo numeric(15,2) not null,
  ing_ef numeric(15,2) not null,
  egr_ef numeric(15,2) not null,
  ef_teorico numeric(15,2) not null,
  ef_contado numeric(15,2) not null,
  dif_ef numeric(15,2) not null,
  tarj_sist numeric(15,2) not null,
  tarj_fis numeric(15,2) not null,
  dif_tarj numeric(15,2) not null,
  mp_qr numeric(15,2) not null,
  trans numeric(15,2) not null,
  cta_cte numeric(15,2) not null,
  total_ventas numeric(15,2) not null,
  dif_total numeric(15,2) not null,
  estado text not null,
  observacion text,
  id_planilla uuid,
  created_at timestamp with time zone not null,
  estado_cierre text not null,
  fecha_hasta date,
  snapshot_totales jsonb,
  id_usuario integer,
  updated_at timestamp with time zone
);

create table public.control_caja_concil_banco (
  id uuid not null,
  fecha date not null,
  sistema numeric(15,2) not null,
  extracto numeric(15,2) not null,
  diferencia numeric(15,2) not null,
  estado text not null,
  observacion text,
  created_at timestamp with time zone not null
);

create table public.control_caja_concil_mp (
  id uuid not null,
  fecha date not null,
  sistema numeric(15,2) not null,
  dashboard numeric(15,2) not null,
  diferencia numeric(15,2) not null,
  estado text not null,
  observacion text,
  created_at timestamp with time zone not null
);

create table public.control_caja_diferencias (
  id uuid not null,
  fecha date not null,
  caja_slug text,
  tipo text not null,
  monto numeric(15,2) not null,
  motivo text,
  responsable text,
  estado text not null,
  id_cierre uuid,
  created_at timestamp with time zone not null
);

create table public.control_caja_egreso_solicitudes (
  id uuid not null,
  fecha date not null,
  caja_slug text not null,
  concepto text not null,
  monto_efectivo numeric(15,2) not null,
  monto_otros numeric(15,2) not null,
  estado text not null,
  solicitante_id integer,
  solicitante_nombre text,
  aprobador_id integer,
  aprobador_nombre text,
  observacion text,
  motivo_rechazo text,
  id_movimiento uuid,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  url_ticket text
);

create table public.control_caja_movimientos (
  id uuid not null,
  fecha date not null,
  hora time without time zone,
  concepto text not null,
  origen_slug text not null,
  destino_slug text not null,
  efectivo numeric(15,2) not null,
  otros numeric(15,2) not null,
  nro_comprobante text,
  observacion text,
  id_usuario integer,
  usuario_nombre text,
  origen_importacion text not null,
  created_at timestamp with time zone not null,
  id_lote uuid,
  subtipo_pase text,
  tipo_movimiento text,
  categoria text,
  tercero_nombre text,
  monto_total numeric(15,2),
  cuenta_corriente numeric(15,2),
  cheque_propio numeric(15,2),
  cheque_tercero numeric(15,2),
  tarjeta numeric(15,2),
  documento numeric(15,2),
  cuenta_contable numeric(15,2),
  transferencia_bancaria numeric(15,2),
  cierre_id uuid,
  anulado boolean not null,
  updated_at timestamp with time zone,
  traspaso_id uuid,
  medios jsonb,
  origen_efectivo_antes numeric(15,2),
  origen_otros_antes numeric(15,2),
  destino_efectivo_antes numeric(15,2),
  destino_otros_antes numeric(15,2),
  origen_efectivo_despues numeric(15,2),
  origen_otros_despues numeric(15,2),
  destino_efectivo_despues numeric(15,2),
  destino_otros_despues numeric(15,2)
);

create table public.control_caja_planillas (
  id uuid not null,
  archivo_nombre text not null,
  fecha_desde date,
  fecha_hasta date,
  caja_nombre text not null,
  caja_slug text,
  totales jsonb,
  datos jsonb not null,
  id_usuario integer,
  usuario_nombre text,
  created_at timestamp with time zone not null
);

create table public.control_caja_transferencia_lotes (
  id uuid not null,
  fecha date not null,
  hora time without time zone,
  origen_slug text not null,
  caja_fondo_destino_slug text not null,
  arqueo_efectivo numeric(15,2) not null,
  arqueo_otros numeric(15,2) not null,
  fondo_monto numeric(15,2) not null,
  resto_efectivo numeric(15,2) not null,
  resto_otros numeric(15,2) not null,
  egresos_aprobados_ef numeric(15,2) not null,
  id_planilla uuid,
  id_usuario integer,
  usuario_nombre text,
  observacion text,
  created_at timestamp with time zone not null,
  detalle jsonb
);

create table public.control_caja_traspasos (
  id uuid not null,
  fecha date not null,
  caja_origen_slug text not null,
  caja_destino_slug text not null,
  id_usuario integer,
  usuario_nombre text,
  comprobante text,
  monto_total numeric(15,2) not null,
  efectivo numeric(15,2) not null,
  tarjeta numeric(15,2) not null,
  transferencia_bancaria numeric(15,2) not null,
  cheque numeric(15,2) not null,
  documento numeric(15,2) not null,
  otros numeric(15,2) not null,
  estado text not null,
  observacion text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.costos_op (
  id integer generated by default as identity not null,
  id_op integer not null,
  numero_op character varying(255) not null,
  tipo_costo character varying(50) not null,
  concepto text not null,
  cantidad numeric(10,2) not null,
  costo_unitario numeric(15,2) not null,
  costo_total numeric(15,2) not null,
  id_material integer,
  id_usuario integer,
  fecha_costo date not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.cuentas_bancarias (
  id integer generated by default as identity not null,
  nombre text not null,
  banco text,
  tipo text,
  moneda text not null,
  activa boolean not null,
  saldo_inicial numeric not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  cbu character varying(22),
  alias_cvu character varying(40),
  titular text,
  visible_venta_rapida boolean not null
);

create table public.cuentas_por_cobrar (
  id integer generated by default as identity not null,
  id_factura integer not null,
  id_cliente integer,
  cliente_nombre character varying(255) not null,
  monto_total numeric(15,2) not null,
  monto_pagado numeric(15,2) not null,
  monto_pendiente numeric(15,2) not null,
  fecha_emision date not null,
  fecha_vencimiento date,
  estado character varying(50) not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.cuentas_por_pagar (
  id integer generated by default as identity not null,
  id_pedido_compra integer,
  id_proveedor integer,
  proveedor_nombre character varying(255) not null,
  numero_documento character varying(100),
  monto_total numeric(15,2) not null,
  monto_pagado numeric(15,2) not null,
  monto_pendiente numeric(15,2) not null,
  fecha_emision date not null,
  fecha_vencimiento date,
  estado character varying(50) not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.deuda_cc_proveedores (
  id integer generated by default as identity not null,
  proveedor_codigo character varying(20) not null,
  proveedor_nombre text not null,
  fecha_corte date not null,
  tipo_comprobante character varying(10) not null,
  numero_comprobante character varying(50) not null,
  fecha_comprobante date,
  fecha_vencimiento date,
  total numeric(15,2) not null,
  pagado numeric(15,2) not null,
  deuda numeric(15,2) not null,
  dias_vencido integer,
  total_moneda_origen text,
  total_actualizado numeric(15,2) not null,
  id_proveedor integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.deudas_proveedores (
  id integer generated by default as identity not null,
  codigo character varying(20) not null,
  razon_social text not null,
  telefono character varying(80),
  saldo numeric(15,2) not null,
  id_proveedor integer,
  fecha_corte date not null,
  notas text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  cuenta_reset_at timestamp with time zone,
  cuenta_reset_por text
);

create table public.enlaces_adjuntos (
  id integer generated by default as identity not null,
  id_orden integer not null,
  titulo character varying(255) not null,
  url text not null,
  creado_en timestamp with time zone not null,
  es_evidencia_campo boolean not null,
  origen_relevamiento boolean not null
);

create table public.envios_archivos_qr (
  id bigint not null,
  codigo text not null,
  archivos jsonb not null,
  cantidad integer not null,
  bytes bigint not null,
  estado text not null,
  atendido_por integer,
  atendido_at timestamp with time zone,
  created_at timestamp with time zone not null
);

create table public.erp_alertas_cxp (
  id bigint generated by default as identity not null,
  id_cuenta_por_pagar integer not null,
  nivel character varying(20) not null,
  dias_restantes integer,
  mensaje text,
  leida boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_asientos_modelo (
  id integer generated by default as identity not null,
  nombre text not null,
  concepto text not null,
  tipo_asiento text not null,
  activo boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_asientos_modelo_detalle (
  id integer generated by default as identity not null,
  id_modelo integer not null,
  id_cuenta integer not null,
  lado text not null,
  porcentaje numeric(7,3) not null,
  concepto text,
  orden integer not null
);

create table public.erp_cheques (
  id integer generated by default as identity not null,
  tipo text not null,
  es_echeq boolean not null,
  numero text not null,
  banco text,
  sucursal text,
  librador_nombre text,
  librador_cuit text,
  importe numeric(15,2) not null,
  fecha_emision date not null,
  fecha_pago date not null,
  estado text not null,
  id_cliente integer,
  id_proveedor integer,
  tercero_nombre text,
  id_cuenta_bancaria integer,
  motivo_rechazo text,
  fecha_estado date,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_cheques_historial (
  id integer generated by default as identity not null,
  id_cheque integer not null,
  estado_anterior text,
  estado_nuevo text not null,
  fecha date not null,
  detalle text,
  id_usuario integer,
  created_at timestamp with time zone not null
);

create table public.erp_clientes_relacionados (
  id integer generated by default as identity not null,
  id_cliente_principal integer not null,
  id_cliente_relacionado integer not null,
  observaciones text,
  created_at timestamp with time zone not null
);

create table public.erp_cobrador_clientes (
  id integer generated by default as identity not null,
  id_cobrador integer not null,
  id_cliente integer not null,
  created_at timestamp with time zone not null
);

create table public.erp_cobradores (
  id integer generated by default as identity not null,
  nombre text not null,
  documento text,
  telefono text,
  email text,
  comision_pct numeric(5,2) not null,
  activo boolean not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_compromisos (
  id integer generated by default as identity not null,
  sentido text not null,
  tipo text not null,
  descripcion text,
  numero text,
  banco text,
  contraparte_tipo text not null,
  id_cliente integer,
  id_proveedor integer,
  contraparte_nombre text,
  dias_aviso smallint not null,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_compromisos_vencimientos (
  id integer generated by default as identity not null,
  id_compromiso integer not null,
  nro_cuota smallint not null,
  fecha date not null,
  importe numeric(15,2) not null,
  numero_cheque text,
  estado text not null,
  fecha_cumplido date,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_gastos (
  id bigint not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  fecha_gasto date not null,
  proveedor text,
  categoria text,
  descripcion text,
  total numeric(14,2) not null,
  iva numeric(14,2),
  neto numeric(14,2),
  moneda text,
  metodo_pago text,
  ticket_url text,
  ticket_raw jsonb,
  origen text not null,
  id_factura_compra bigint,
  proveedor_cuit text,
  numero_comprobante text,
  punto_venta integer,
  letra text,
  observaciones text,
  iva_porcentaje numeric(6,2),
  tipo_comprobante text,
  cae text,
  centro_costo text,
  id_gasto_fijo integer,
  periodo_fijo text,
  anulado boolean not null,
  anulado_motivo text,
  anulado_at timestamp with time zone,
  anulado_por integer,
  percepcion_iva numeric(14,2),
  percepcion_otros_nac numeric(14,2),
  percepcion_iibb numeric(14,2),
  percepcion_municipal numeric(14,2),
  impuestos_internos numeric(14,2),
  otros_tributos numeric(14,2)
);

create table public.erp_gastos_categorias (
  id bigint not null,
  created_at timestamp with time zone not null,
  nombre text not null
);

create table public.erp_gastos_fijos (
  id integer generated by default as identity not null,
  concepto text not null,
  categoria text,
  proveedor text,
  proveedor_cuit text,
  monto numeric(14,2) not null,
  moneda text not null,
  frecuencia text not null,
  mes_inicio text not null,
  mes_fin text,
  dia_vencimiento smallint not null,
  metodo_pago text,
  centro_costo text,
  activo boolean not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  numero_suministro text
);

create table public.erp_gastos_movimientos (
  id bigint not null,
  id_gasto integer not null,
  accion text not null,
  motivo text not null,
  id_usuario integer,
  id_factura_compra integer,
  snapshot jsonb,
  created_at timestamp with time zone not null
);

create table public.erp_indices_inflacion (
  periodo character(7) not null,
  indice numeric(18,6) not null,
  fuente text,
  updated_at timestamp with time zone not null
);

create table public.erp_liquidaciones_iva (
  id integer generated by default as identity not null,
  periodo character(7) not null,
  estado text not null,
  debito_fiscal numeric(15,2) not null,
  credito_fiscal numeric(15,2) not null,
  saldo_tecnico_anterior numeric(15,2) not null,
  saldo_libre_disp_anterior numeric(15,2) not null,
  retenciones_sufridas numeric(15,2) not null,
  percepciones_sufridas numeric(15,2) not null,
  saldo_tecnico_resultante numeric(15,2) not null,
  saldo_libre_disp_resultante numeric(15,2) not null,
  saldo_a_pagar numeric(15,2) not null,
  detalle jsonb,
  observaciones text,
  fecha_cierre timestamp with time zone,
  fecha_presentacion date,
  id_usuario_cierre integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_periodos_contables (
  periodo character(7) not null,
  estado text not null,
  fecha_cierre timestamp with time zone,
  id_usuario integer,
  observaciones text,
  updated_at timestamp with time zone not null
);

create table public.erp_presupuestos (
  id integer generated by default as identity not null,
  anio smallint not null,
  mes smallint not null,
  tipo text not null,
  categoria text not null,
  monto numeric(15,2) not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.erp_retenciones (
  id integer generated by default as identity not null,
  naturaleza text not null,
  sentido text not null,
  impuesto text not null,
  regimen text,
  jurisdiccion text,
  fecha date not null,
  tercero_tipo text not null,
  id_proveedor integer,
  id_cliente integer,
  tercero_nombre text not null,
  tercero_cuit text,
  base_imponible numeric(15,2) not null,
  alicuota numeric(7,4) not null,
  importe numeric(15,2) not null,
  numero_certificado text,
  id_factura_compra integer,
  id_factura_venta integer,
  id_asiento_contable integer,
  estado text not null,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.etiquetas_disponibles (
  id integer generated by default as identity not null,
  nombre text not null,
  veces_usada integer not null,
  ultima_uso timestamp with time zone,
  color character varying(7),
  created_at timestamp with time zone not null
);

create table public.evaluaciones (
  id integer generated by default as identity not null,
  id_usuario_evaluado integer not null,
  id_usuario_evaluador integer not null,
  tipo_evaluacion character varying(50) not null,
  periodo_evaluacion character varying(100) not null,
  fecha_evaluacion date not null,
  fecha_inicio_periodo date,
  fecha_fin_periodo date,
  calificacion_general numeric(4,2),
  estado character varying(50),
  comentarios_evaluador text,
  comentarios_evaluado text,
  objetivos_cumplidos text,
  areas_mejora text,
  recomendaciones text,
  aprobado_por integer,
  fecha_aprobacion timestamp with time zone,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.evaluaciones_criterios (
  id integer generated by default as identity not null,
  id_evaluacion integer not null,
  criterio character varying(255) not null,
  descripcion text,
  calificacion numeric(4,2) not null,
  peso numeric(4,2),
  comentarios text,
  created_at timestamp with time zone
);

create table public.facturas_compra (
  id integer generated by default as identity not null,
  tipo_comprobante character varying(50) not null,
  letra character varying(2) not null,
  punto_venta integer not null,
  numero_comprobante integer not null,
  numero_factura character varying(50) not null,
  fecha_emision date not null,
  id_proveedor integer,
  proveedor_nombre character varying(255) not null,
  proveedor_cuit character varying(50),
  subtotal numeric(15,2) not null,
  iva numeric(15,2) not null,
  total numeric(15,2) not null,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  id_pedido_compra integer,
  id_cuenta_por_pagar integer,
  no_gravado numeric(15,2) not null,
  exento numeric(15,2) not null,
  percepcion_iva numeric(15,2) not null,
  percepcion_otros_nac numeric(15,2) not null,
  percepcion_iibb numeric(15,2) not null,
  percepcion_municipal numeric(15,2) not null,
  impuestos_internos numeric(15,2) not null,
  otros_tributos numeric(15,2) not null
);

create table public.facturas_compra_items (
  id integer generated by default as identity not null,
  id_factura integer not null,
  item_numero integer not null,
  descripcion text not null,
  cantidad numeric(10,2) not null,
  precio_unitario numeric(15,2) not null,
  descuento numeric(15,2) not null,
  iva_porcentaje numeric(5,2) not null,
  iva_monto numeric(15,2) not null,
  subtotal numeric(15,2) not null,
  total numeric(15,2) not null,
  created_at timestamp with time zone not null
);

create table public.facturas_items (
  id integer generated by default as identity not null,
  id_factura integer not null,
  item_numero integer not null,
  descripcion text not null,
  cantidad numeric(10,2) not null,
  unidad_medida character varying(20),
  precio_unitario numeric(15,2) not null,
  descuento numeric(15,2) not null,
  iva_porcentaje numeric(5,2) not null,
  iva_monto numeric(15,2) not null,
  subtotal numeric(15,2) not null,
  total numeric(15,2) not null,
  id_articulo integer,
  created_at timestamp with time zone not null
);

create table public.facturas_venta (
  id integer generated by default as identity not null,
  numero_factura character varying(50) not null,
  punto_venta integer not null,
  numero_comprobante integer not null,
  tipo_comprobante character varying(50) not null,
  fecha_emision date not null,
  fecha_vencimiento date,
  id_cliente integer,
  cliente_nombre character varying(255) not null,
  cliente_dni_cuit character varying(50),
  cliente_direccion text,
  cliente_condicion_iva character varying(50),
  id_op integer,
  numero_op character varying(255),
  id_venta integer,
  subtotal numeric(15,2) not null,
  descuento numeric(15,2) not null,
  iva numeric(15,2) not null,
  total numeric(15,2) not null,
  estado character varying(50) not null,
  estado_afip character varying(50),
  cae character varying(50),
  fecha_vencimiento_cae date,
  numero_cae character varying(50),
  resultado_afip text,
  codigo_resultado_afip character varying(10),
  fecha_autorizacion_afip timestamp with time zone,
  id_asiento_contable integer,
  id_usuario integer,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  id_factura_referencia integer,
  afip_numero_intento integer,
  efectos_aplicados_at timestamp with time zone,
  concepto smallint not null,
  fecha_servicio_desde date,
  fecha_servicio_hasta date
);

create table public.firmas_entrega_cliente (
  id bigint generated by default as identity not null,
  numero_op text not null,
  firma_data_url text not null,
  entregado_a text not null,
  dni_retira text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.galeria_trabajos (
  id integer generated by default as identity not null,
  id_orden integer not null,
  numero_op character varying(255) not null,
  cliente character varying(255) not null,
  titulo text,
  descripcion text,
  imagen_url text not null,
  categoria text,
  tags text[],
  fecha_completado date not null,
  usuario_subio_id integer,
  usuario_subio_nombre character varying(100),
  visible_publico boolean,
  destacado boolean,
  created_at timestamp with time zone
);

create table public.historial_etapas_instalaciones (
  id bigint generated by default as identity not null,
  id_orden integer not null,
  etapa_anterior character varying(100),
  etapa_nueva character varying(100) not null,
  id_usuario integer,
  nombre_usuario character varying(255),
  comentario text,
  fecha_cambio timestamp with time zone not null,
  fecha_inicio_etapa timestamp with time zone not null,
  fecha_fin_etapa timestamp with time zone,
  tiempo_en_etapa_seg integer
);

create table public.historial_etapas_metalurgica (
  id bigint generated by default as identity not null,
  id_orden integer not null,
  etapa_anterior character varying(100),
  etapa_nueva character varying(100) not null,
  id_usuario integer,
  nombre_usuario character varying(255),
  comentario text,
  fecha_cambio timestamp with time zone not null,
  fecha_inicio_etapa timestamp with time zone not null,
  fecha_fin_etapa timestamp with time zone,
  tiempo_en_etapa_seg integer
);

create table public.historial_etapas_taller_grafico (
  id bigint generated by default as identity not null,
  id_orden integer not null,
  etapa_anterior character varying(100),
  etapa_nueva character varying(100) not null,
  id_usuario integer,
  nombre_usuario character varying(255),
  comentario text,
  fecha_cambio timestamp with time zone not null,
  fecha_inicio_etapa timestamp with time zone not null,
  fecha_fin_etapa timestamp with time zone,
  tiempo_en_etapa_seg integer
);

create table public.historial_etapas_taller_imprenta (
  id bigint generated by default as identity not null,
  id_orden integer not null,
  etapa_anterior character varying(100),
  etapa_nueva character varying(100) not null,
  id_usuario integer,
  nombre_usuario character varying(255),
  comentario text,
  fecha_cambio timestamp with time zone not null,
  fecha_inicio_etapa timestamp with time zone not null,
  fecha_fin_etapa timestamp with time zone,
  tiempo_en_etapa_seg integer
);

create table public.historial_movimientos (
  id integer generated by default as identity not null,
  id_orden integer not null,
  id_usuario integer not null,
  nombre_usuario character varying(100) not null,
  estado_anterior character varying(50),
  estado_nuevo character varying(50),
  duracion_estado_anterior_seg integer,
  "timestamp" timestamp with time zone not null,
  comentario text,
  ip_address character varying(45),
  user_agent text,
  accion_tipo character varying(50),
  cambios_detallados jsonb,
  metadata jsonb
);

create table public.horarios_empleados (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  tipo_horario character varying(50) not null,
  dia_semana integer,
  hora_entrada time without time zone,
  hora_salida time without time zone,
  horas_semanales numeric(5,2),
  activo boolean,
  fecha_inicio date,
  fecha_fin date,
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  trabaja_sabado boolean,
  sabado_entrada time without time zone,
  sabado_salida time without time zone
);

create table public.ia_acciones_confirmadas (
  token_hash text not null,
  usuario_id integer,
  agente text not null,
  herramienta text not null,
  resultado jsonb,
  created_at timestamp with time zone not null
);

create table public.ia_uso (
  id bigint generated by default as identity not null,
  created_at timestamp with time zone not null,
  usuario_id integer,
  usuario_nombre text,
  origen text not null,
  agente text,
  modelo text not null,
  input_tokens integer not null,
  output_tokens integer not null,
  cache_read_tokens integer not null,
  cache_write_tokens integer not null,
  costo_usd numeric(12,6) not null,
  ip text
);

create table public.impresora_historial_estado (
  id integer generated by default as identity not null,
  id_impresora integer not null,
  estado_anterior character varying(50),
  estado_nuevo character varying(50) not null,
  motivo text,
  usuario_id integer,
  usuario_nombre character varying(100),
  created_at timestamp with time zone
);

create table public.impresora_uso (
  id integer generated by default as identity not null,
  id_impresora integer not null,
  id_orden integer not null,
  fecha_inicio timestamp with time zone not null,
  fecha_fin timestamp with time zone,
  horas_usadas numeric(10,2),
  estado character varying(50) not null,
  operario character varying(100),
  created_at timestamp with time zone,
  metros_cuadrados numeric(10,2)
);

create table public.impresoras (
  id integer generated by default as identity not null,
  nombre character varying(100) not null,
  modelo character varying(100),
  estado character varying(50) not null,
  capacidad_maxima_horas_dia numeric(10,2),
  activa boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.inventario_sector (
  id bigint generated by default as identity not null,
  sector text not null,
  categoria text,
  marca text,
  descripcion text,
  ancho numeric,
  largo numeric,
  cantidad_unidades numeric,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.inventario_taller_grafico (
  id integer not null,
  sector text,
  categoria text,
  marca text,
  descripcion text,
  ancho numeric,
  largo numeric,
  cantidad_unidades integer,
  created_at timestamp with time zone
);

create table public.legajos_empleados (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  nombre character varying(255),
  apellido character varying(255),
  telefono character varying(50),
  ubicacion text,
  foto_url text,
  sector character varying(100),
  funciones text,
  fecha_ingreso date,
  fecha_nacimiento date,
  dni character varying(20),
  direccion text,
  email character varying(255),
  estado_civil character varying(50),
  contacto_emergencia_nombre character varying(255),
  contacto_emergencia_telefono character varying(50),
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  id_puesto bigint,
  id_jefe integer,
  cuil character varying(20),
  n_legajo integer,
  banco text,
  cbu text,
  conyuge boolean,
  hijos integer,
  obra_social text,
  codigo_os text,
  tipo_servicio text,
  categoria text,
  puesto text,
  retribucion_pactada numeric(14,2),
  modo_liquidacion text,
  modalidad_contrato text,
  convenio_cct text,
  conyuge_detalle jsonb,
  personas_a_cargo jsonb
);

create table public.libro_actas_sectores (
  id integer generated by default as identity not null,
  id_sector integer,
  sector_nombre text not null,
  fecha timestamp with time zone not null,
  usuario_id integer,
  usuario_nombre text not null,
  titulo text not null,
  contenido text not null,
  tipo_novedad text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.materiales (
  id integer generated by default as identity not null,
  codigo text,
  descripcion text not null
);

create table public.mensajes_pedidos_clientes (
  id integer not null,
  id_pedido_cliente integer not null,
  id_cliente integer not null,
  id_usuario integer,
  mensaje text not null,
  es_del_cliente boolean not null,
  leido boolean,
  fecha_creacion timestamp without time zone
);

create table public.menu_descuentos_beneficio_comida (
  id bigint generated always as identity not null,
  id_usuario integer not null,
  id_menu integer not null,
  id_seleccion bigint,
  id_novedad bigint,
  fecha date not null,
  monto integer not null,
  nombre_plato text,
  created_at timestamp with time zone not null
);

create table public.menu_intercambios_turno (
  id bigint generated by default as identity not null,
  id_menu integer not null,
  id_solicita integer not null,
  id_destino integer not null,
  estado text not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.menu_platos (
  id integer generated by default as identity not null,
  id_menu integer not null,
  nombre_plato character varying(255) not null,
  orden integer,
  created_at timestamp with time zone,
  activo boolean not null
);

create table public.menu_selecciones (
  id integer generated by default as identity not null,
  id_menu integer not null,
  id_usuario integer not null,
  id_plato integer not null,
  fecha_seleccion timestamp with time zone,
  created_at timestamp with time zone,
  turno_almuerzo smallint not null,
  emoji_estado text not null
);

create table public.menus_diarios (
  id integer generated by default as identity not null,
  fecha date not null,
  creado_por integer not null,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.metalurgica_inventario_herramientas (
  id bigint generated by default as identity not null,
  cantidad integer not null,
  herramienta text not null,
  tipo_marca text,
  descripcion text,
  foto_url text,
  "slot_pañol" text,
  umbral_minimo integer not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  codigo_interno text,
  estado text not null,
  prestado_a text,
  fecha_prestamo timestamp with time zone,
  proveedor text,
  fecha_compra date,
  observaciones text,
  fotos_urls jsonb not null
);

create table public.metalurgica_inventario_movimientos (
  id bigint generated by default as identity not null,
  herramienta_id bigint,
  herramienta_nombre text not null,
  cantidad_anterior integer,
  cantidad_nueva integer,
  usuario_nombre text,
  detalle text,
  created_at timestamp with time zone not null,
  metadata jsonb
);

create table public.movimientos_bancarios (
  id integer generated by default as identity not null,
  fecha_movimiento date not null,
  fecha_valor date,
  tipo character varying(20) not null,
  concepto text not null,
  monto numeric(15,2) not null,
  moneda character varying(10) not null,
  banco character varying(100) not null,
  cuenta_bancaria character varying(100) not null,
  numero_comprobante character varying(100),
  referencia character varying(255),
  id_pago_asociado integer,
  conciliado boolean not null,
  fecha_conciliacion timestamp with time zone,
  id_usuario_conciliacion integer,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.movimientos_proveedores (
  id integer generated by default as identity not null,
  proveedor_nombre text not null,
  moneda character varying(20) not null,
  fecha_desde date,
  fecha_hasta date,
  fecha_hora timestamp with time zone not null,
  fecha_comprobante date,
  tipo_movimiento text not null,
  comprobante character varying(120) not null,
  debe numeric(15,2) not null,
  haber numeric(15,2) not null,
  saldo numeric(15,2) not null,
  es_saldo_inicial boolean not null,
  id_proveedor integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  url_adjunto text,
  url_adjuntos jsonb not null,
  fecha_vencimiento date
);

create table public.mp_checkouts (
  id uuid not null,
  created_at timestamp with time zone not null,
  expires_at timestamp with time zone not null,
  tipo text not null,
  estado text not null,
  payload jsonb not null,
  amount numeric(10,2) not null,
  mp_preference_id character varying(80),
  mp_init_point text,
  mp_payment_id character varying(80),
  resultado_id bigint,
  resultado_extra jsonb,
  fulfillment_at timestamp with time zone
);

create table public.notificaciones (
  id integer generated by default as identity not null,
  usuario_destino character varying(255) not null,
  tipo character varying(50) not null,
  mensaje text not null,
  id_orden integer,
  leida boolean,
  "timestamp" timestamp with time zone
);

create table public.notificaciones_clientes (
  id bigint not null,
  id_cliente integer not null,
  tipo character varying(50) not null,
  titulo character varying(255),
  mensaje text not null,
  id_pedido integer,
  id_reclamo bigint,
  leida boolean,
  created_at timestamp with time zone
);

create table public.notificaciones_vistas (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  id_historial integer not null,
  "timestamp" timestamp with time zone not null
);

create table public.online_users (
  user_id integer not null,
  user_nombre character varying(255) not null,
  last_seen timestamp with time zone not null
);

create table public.oportunidades_venta (
  id integer generated by default as identity not null,
  numero_oportunidad character varying(50) not null,
  cliente_nombre character varying(255) not null,
  cliente_telefono character varying(50),
  cliente_email character varying(255),
  cliente_dni_cuit character varying(50),
  cliente_empresa character varying(255),
  cliente_direccion text,
  descripcion text,
  valor_estimado numeric(10,2),
  probabilidad_cierre integer,
  etapa character varying(50) not null,
  fecha_cierre_estimada date,
  id_vendedor integer not null,
  nombre_vendedor character varying(100) not null,
  id_op integer,
  numero_op character varying(255),
  observaciones text,
  activo boolean,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  id_cliente integer,
  id_atencion_conversacion integer,
  origen character varying(40)
);

create table public.orden_lineas_m2 (
  id integer generated by default as identity not null,
  id_orden integer not null,
  tipo character varying(200) not null,
  metros_cuadrados numeric(12,2) not null,
  sort_order integer not null,
  created_at timestamp with time zone
);

create table public.orden_materiales (
  id integer generated by default as identity not null,
  id_orden integer not null,
  id_material integer not null,
  cantidad numeric(10,3) not null
);

create table public.orden_relevamiento (
  id_orden integer not null,
  notas text not null,
  actualizado_en timestamp with time zone not null,
  actualizado_por character varying(255)
);

create table public.orden_sectores (
  id integer generated by default as identity not null,
  id_orden integer not null,
  id_sector integer not null,
  fecha_asignacion timestamp with time zone
);

create table public.ordenes_trabajo (
  id integer generated by default as identity not null,
  numero_op character varying(255) not null,
  cliente character varying(255) not null,
  descripcion text,
  fecha_entrega date not null,
  estado character varying(50) not null,
  prioridad character varying(50) not null,
  fecha_creacion timestamp with time zone not null,
  fecha_ingreso timestamp with time zone not null,
  operario_asignado character varying(100),
  complejidad text not null,
  sector text,
  materiales text,
  hora_estimada_entrega time without time zone,
  hora_entrega_efectiva time without time zone,
  id_usuario_creador integer,
  nombre_creador character varying(100),
  foto_url text,
  usuario_trabajando_id integer,
  usuario_trabajando_nombre character varying(100),
  timestamp_inicio_trabajo timestamp with time zone,
  dni_cuit character varying(32),
  telefono_cliente text,
  email_cliente text,
  direccion_cliente text,
  whatsapp_link text,
  ubicacion_link text,
  drive_link text,
  sectores text[],
  sector_inicial text,
  es_duplicado boolean,
  id_orden_original integer,
  entregado boolean,
  ubicacion_final text,
  etiquetas text[],
  brief_publico text,
  objetivo_proyecto text,
  publico_objetivo text,
  estilo_diseno text,
  referencias text,
  deadline_brief date,
  brief_token character varying(255),
  firma_data_url text,
  entregado_a character varying(255),
  dni_retira character varying(50),
  observaciones_entrega text,
  fecha_entrega_efectiva timestamp with time zone,
  estado_revision text,
  cliente_nombre_completo text,
  cliente_empresa text,
  tipo_producto_servicio text[],
  tipo_producto_otro text,
  necesita_asesoramiento boolean,
  donde_colocados text,
  digital_o_impresion text,
  cantidades text,
  material_logo text,
  material_textos text,
  material_imagenes text,
  tiene_referencias boolean,
  referencias_links text,
  fecha_limite_brief date,
  es_urgencia boolean,
  etapa_instalaciones character varying(100),
  etapa_metalurgica character varying(100),
  etapa_taller_grafico character varying(100),
  etapa_taller_imprenta character varying(100),
  etapa_instalaciones_fecha_inicio timestamp with time zone,
  etapa_metalurgica_fecha_inicio timestamp with time zone,
  etapa_taller_grafico_fecha_inicio timestamp with time zone,
  etapa_taller_imprenta_fecha_inicio timestamp with time zone,
  id_pedido_cliente integer,
  origen_pedido_web boolean,
  visible_en_tablero boolean not null,
  numero_ficha_original text,
  ficha_tecnica_incompleta boolean not null,
  presupuesto_armado boolean,
  presupuesto_en_espera boolean,
  reclamo_motivo text,
  op_bloqueada boolean not null,
  en_reclamo boolean not null,
  tipo_impresion text,
  es_ficha_no_op boolean,
  galeria_carrusel jsonb not null,
  reclamo_costo_monto numeric(14,2),
  reclamo_etiquetas text[] not null,
  eliminada boolean not null,
  motivo_eliminacion text,
  fecha_eliminacion timestamp with time zone,
  espejo_sectores_op boolean not null,
  seguimiento_token uuid,
  fecha_ultimo_movimiento timestamp with time zone,
  hora_estimada text,
  marcada_pagada boolean not null,
  sin_pago boolean not null,
  monto_pago_parcial numeric,
  panol_slot text,
  pago_cuenta_corriente boolean not null,
  monto_saldo_pendiente numeric,
  metros_cuadrados numeric(10,2),
  ficha_tecnica_cargada boolean,
  presupuesto_enviado_cliente boolean,
  ficha_tecnica_pdf_url text,
  planilla_preliminar boolean,
  etapa_impresion_digital character varying(100),
  etapa_impresion_digital_fecha_inicio timestamp with time zone
);

create table public.pagos (
  id integer generated by default as identity not null,
  numero_pago character varying(50) not null,
  id_pedido_compra integer,
  id_proveedor integer,
  monto_total numeric(15,2) not null,
  monto_pagado numeric(15,2) not null,
  moneda character varying(10) not null,
  fecha_vencimiento date,
  fecha_pago timestamp with time zone,
  metodo_pago character varying(50),
  numero_comprobante character varying(100),
  banco character varying(100),
  cuenta_bancaria character varying(100),
  estado character varying(50) not null,
  observaciones text,
  id_usuario_registro integer,
  nombre_usuario_registro character varying(100),
  fecha_conciliacion timestamp with time zone,
  id_usuario_conciliacion integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.pagos_cobros (
  id integer generated by default as identity not null,
  tipo character varying(10) not null,
  id_cuenta_por_cobrar integer,
  id_cuenta_por_pagar integer,
  monto numeric(15,2) not null,
  fecha_pago date not null,
  metodo_pago character varying(50) not null,
  numero_comprobante character varying(100),
  id_cuenta_bancaria integer,
  id_asiento_contable integer,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  url_comprobante text
);

create table public.pagos_proveedores (
  id integer generated by default as identity not null,
  fecha date not null,
  numero_pago character varying(50) not null,
  numero_recibo character varying(50) not null,
  proveedor_nombre text not null,
  usuario character varying(80),
  monto numeric(15,2) not null,
  id_proveedor integer,
  id_pago_cobro integer,
  fecha_desde date,
  fecha_hasta date,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.pedidos_clientes (
  id integer generated by default as identity not null,
  id_cliente integer not null,
  numero_pedido character varying(50) not null,
  estado character varying(50) not null,
  id_op_asociada integer,
  fecha_pedido timestamp with time zone not null,
  fecha_limite_deseada date,
  observaciones_cliente text,
  observaciones_internas text,
  precio_total numeric(10,2),
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  tipo_intencion text not null,
  id_venta_asociada integer,
  es_urgente boolean,
  requiere_delivery boolean,
  direccion_delivery text,
  tipo_producto_servicio text[],
  tipo_producto_otro text,
  necesita_asesoramiento boolean,
  donde_colocados text,
  digital_o_impresion text,
  cantidades text,
  objetivo_proyecto text,
  material_logo text,
  material_textos text,
  material_imagenes text,
  tiene_referencias boolean,
  referencias_links text,
  brief_publico text,
  estilo_diseno text,
  referencias text
);

create table public.pedidos_clientes_archivos (
  id integer generated by default as identity not null,
  id_pedido integer not null,
  id_item integer,
  url text not null,
  nombre_archivo character varying(255) not null,
  tipo character varying(100),
  "tamaño" bigint,
  uploaded_at timestamp with time zone
);

create table public.pedidos_clientes_items (
  id integer generated by default as identity not null,
  id_pedido integer not null,
  id_articulo integer not null,
  cantidad integer not null,
  precio_unitario numeric(10,2) not null,
  precio_total numeric(10,2) not null,
  descripcion_personalizada text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.pedidos_compras (
  id integer generated by default as identity not null,
  numero_pedido character varying(50) not null,
  id_solicitante integer not null,
  nombre_solicitante character varying(100) not null,
  sector_solicitante character varying(100),
  estado character varying(50) not null,
  prioridad character varying(50) not null,
  motivo text,
  observaciones text,
  fecha_solicitud timestamp with time zone not null,
  fecha_aprobacion timestamp with time zone,
  fecha_rechazo timestamp with time zone,
  fecha_completado timestamp with time zone,
  id_aprobador integer,
  nombre_aprobador character varying(100),
  motivo_rechazo text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  fecha_entrega_estimada timestamp with time zone,
  fecha_entrega_real timestamp with time zone,
  estado_entrega character varying(50),
  tracking_number character varying(100),
  transportista character varying(100),
  visto_por_compras_at timestamp with time zone,
  visto_por_compras_id_usuario integer,
  id_proveedor integer
);

create table public.pedidos_compras_comentarios (
  id integer generated by default as identity not null,
  id_pedido integer not null,
  id_usuario integer not null,
  nombre_usuario character varying(100) not null,
  comentario text not null,
  es_interno boolean,
  created_at timestamp with time zone not null
);

create table public.pedidos_compras_items (
  id integer generated by default as identity not null,
  id_pedido integer not null,
  id_articulo_stock integer,
  codigo_articulo character varying(100),
  descripcion text not null,
  cantidad_solicitada numeric(10,3) not null,
  cantidad_aprobada numeric(10,3),
  cantidad_comprada numeric(10,3),
  unidad character varying(50),
  precio_unitario numeric(10,2),
  precio_total numeric(10,2),
  proveedor character varying(255),
  observaciones text,
  created_at timestamp with time zone not null
);

create table public.plan_cuentas (
  id integer generated by default as identity not null,
  codigo character varying(20) not null,
  nombre character varying(255) not null,
  tipo character varying(50) not null,
  nivel integer not null,
  cuenta_padre_id integer,
  naturaleza character varying(10) not null,
  activa boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  clave_sistema text,
  descripcion text
);

create table public.platform_page_views (
  id bigint generated by default as identity not null,
  session_id uuid not null,
  usuario_id integer not null,
  path text not null,
  title text,
  referrer_path text,
  viewed_at timestamp with time zone not null,
  visibility text,
  viewport_w integer,
  viewport_h integer,
  meta jsonb not null
);

create table public.platform_sessions (
  id uuid not null,
  usuario_id integer not null,
  client_session_id text not null,
  started_at timestamp with time zone not null,
  last_seen_at timestamp with time zone not null,
  ended_at timestamp with time zone,
  entry_path text,
  user_agent text,
  ip_address text,
  device_info jsonb not null,
  kind text not null,
  page_view_count integer not null,
  created_at timestamp with time zone not null
);

create table public.plotai_memoria (
  id integer generated by default as identity not null,
  tipo text not null,
  categoria text,
  contenido text not null,
  contexto jsonb,
  importancia integer not null,
  fecha_creacion timestamp with time zone not null,
  fecha_actualizacion timestamp with time zone not null,
  veces_usado integer
);

create table public.plotai_sprint_snapshots (
  id bigint generated by default as identity not null,
  created_at timestamp with time zone not null,
  source character varying(50) not null,
  sprint_key character varying(120),
  task_count integer not null,
  completed_count integer not null,
  remaining_count integer not null,
  payload jsonb not null
);

create table public.precios_historial (
  id integer generated by default as identity not null,
  id_proveedor_producto integer,
  id_proveedor integer,
  codigo_producto character varying(100),
  descripcion text not null,
  precio_anterior numeric(10,2),
  precio_nuevo numeric(10,2) not null,
  fecha_cambio timestamp with time zone not null,
  id_usuario integer,
  motivo text,
  created_at timestamp with time zone not null
);

create table public.prediction_metrics (
  id integer generated by default as identity not null,
  orden_id integer not null,
  numero_op character varying(50),
  tiempo_predicho_horas numeric(10,2),
  tiempo_real_horas numeric(10,2),
  confianza_prediccion integer,
  error_absoluto numeric(10,2),
  error_porcentual numeric(10,2),
  factores_aplicados text,
  fecha_prediccion timestamp with time zone,
  fecha_completado timestamp with time zone
);

create table public.preferencias_clientes (
  id integer generated by default as identity not null,
  dni_cuit character varying(50) not null,
  preferencias text,
  notas_internas text,
  es_vip boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.presupuestos (
  id integer generated by default as identity not null,
  numero_presupuesto character varying(50) not null,
  id_pedido_compra integer,
  id_proveedor integer not null,
  estado character varying(50) not null,
  fecha_solicitud timestamp with time zone not null,
  fecha_envio timestamp with time zone,
  fecha_recepcion timestamp with time zone,
  fecha_vencimiento date,
  fecha_aceptacion timestamp with time zone,
  monto_total numeric(15,2),
  moneda character varying(10),
  condiciones_pago text,
  tiempo_entrega_dias integer,
  observaciones text,
  archivo_adjunto_url text,
  id_usuario_solicitante integer,
  nombre_usuario_solicitante character varying(100),
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.presupuestos_clientes (
  id integer generated by default as identity not null,
  id_cliente integer not null,
  numero_presupuesto character varying(50) not null,
  estado character varying(50) not null,
  fecha_creacion timestamp with time zone not null,
  fecha_envio timestamp with time zone,
  fecha_respuesta timestamp with time zone,
  fecha_vencimiento date,
  observaciones_cliente text,
  observaciones_internas text,
  precio_total numeric(10,2),
  id_pedido_asociado integer,
  id_op_asociada integer,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.presupuestos_clientes_items (
  id integer generated by default as identity not null,
  id_presupuesto integer not null,
  id_articulo integer not null,
  cantidad integer not null,
  precio_unitario numeric(10,2) not null,
  precio_total numeric(10,2) not null,
  descripcion_personalizada text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.presupuestos_items (
  id integer generated by default as identity not null,
  id_presupuesto integer not null,
  id_item_pedido integer,
  codigo_producto character varying(100),
  descripcion text not null,
  cantidad numeric(10,3) not null,
  unidad character varying(50),
  precio_unitario numeric(10,2) not null,
  precio_total numeric(10,2) not null,
  observaciones text,
  created_at timestamp with time zone not null
);

create table public.presupuestos_ventas (
  id integer generated by default as identity not null,
  id_cliente integer,
  numero_presupuesto character varying(50) not null,
  estado character varying(50) not null,
  fecha_creacion timestamp with time zone not null,
  fecha_envio timestamp with time zone,
  fecha_respuesta timestamp with time zone,
  fecha_vencimiento date,
  observaciones_cliente text,
  observaciones_internas text,
  precio_total numeric(10,2),
  id_op_asociada integer,
  id_venta_asociada integer,
  id_vendedor integer,
  nombre_vendedor character varying(100),
  cliente_nombre character varying(255),
  cliente_telefono character varying(50),
  cliente_email character varying(255),
  cliente_dni_cuit character varying(50),
  cliente_empresa character varying(255),
  cliente_direccion text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  tipo_lista_precio character varying(20),
  formas_pago text[] not null,
  motivo_perdida text
);

create table public.presupuestos_ventas_auditoria (
  id integer not null,
  id_presupuesto integer not null,
  accion text not null,
  motivo text,
  actor_id integer,
  actor_nombre text,
  detalle jsonb,
  created_at timestamp with time zone not null
);

create table public.presupuestos_ventas_items (
  id integer generated by default as identity not null,
  id_presupuesto integer not null,
  id_articulo_stock integer,
  codigo_articulo character varying(100),
  descripcion text not null,
  cantidad numeric(10,3) not null,
  precio_unitario numeric(10,2) not null,
  descuento numeric(10,2),
  precio_total numeric(10,2) not null,
  observaciones text,
  created_at timestamp with time zone
);

create table public.protocolos_bases (
  id uuid not null,
  titulo text not null,
  categoria text,
  tipo text not null,
  tags text[],
  archivo_url text,
  archivo_nombre text,
  file_mime text,
  contenido_texto text,
  creado_por integer,
  creado_por_nombre text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.proveedores (
  id integer generated by default as identity not null,
  nombre character varying(255) not null,
  razon_social character varying(255),
  cuit character varying(50),
  contacto_nombre character varying(255),
  telefono character varying(50),
  email character varying(255),
  direccion text,
  ciudad character varying(100),
  provincia character varying(100),
  codigo_postal character varying(20),
  sitio_web character varying(255),
  notas text,
  activo boolean,
  calificacion numeric(3,2),
  total_compras integer,
  monto_total_compras numeric(15,2),
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  banco text,
  sucursal text,
  tipo_cuenta text,
  numero_cuenta text,
  cbu text,
  alias_cbu text,
  titular_cuenta text,
  cuit_titular text,
  condicion_iva character varying(80)
);

create table public.proveedores_productos (
  id integer generated by default as identity not null,
  id_proveedor integer not null,
  codigo_producto character varying(100),
  descripcion text not null,
  unidad character varying(50),
  precio_unitario numeric(10,2),
  moneda character varying(10),
  stock_disponible numeric(10,3),
  tiempo_entrega_dias integer,
  observaciones text,
  activo boolean,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.pruebas_asignaciones (
  id uuid not null,
  id_prueba uuid not null,
  id_usuario integer not null,
  estado text not null,
  iniciado_at timestamp with time zone,
  finalizado_at timestamp with time zone,
  tiempo_limite_fin timestamp with time zone,
  created_at timestamp with time zone not null,
  puntaje_obtenido numeric(12,2),
  puntaje_maximo numeric(12,2),
  aprobado boolean,
  calificacion_pendiente boolean not null
);

create table public.pruebas_conocimiento (
  id uuid not null,
  titulo text not null,
  descripcion text,
  tiempo_total_segundos integer,
  id_creador integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  porcentaje_aprobacion integer not null
);

create table public.pruebas_preguntas (
  id uuid not null,
  id_prueba uuid not null,
  orden integer not null,
  texto text not null,
  tipo text not null,
  tiempo_segundos integer,
  opciones jsonb not null,
  indice_correcto integer,
  created_at timestamp with time zone not null,
  puntos numeric(10,2) not null
);

create table public.pruebas_respuestas (
  id uuid not null,
  id_asignacion uuid not null,
  id_pregunta uuid not null,
  respuesta_texto text,
  opcion_elegida integer,
  created_at timestamp with time zone not null,
  puntos_obtenidos numeric(10,2)
);

create table public.registros_salidas_vehiculos (
  id integer not null,
  id_vehiculo integer not null,
  id_usuario integer,
  nombre_usuario character varying(255) not null,
  sector character varying(100) not null,
  km_aproximado integer,
  numero_op character varying(255),
  motivo_salida text not null,
  hora_salida timestamp with time zone,
  hora_estimada_llegada timestamp with time zone,
  hora_llegada_real timestamp with time zone,
  litros_combustible_llegada numeric(10,2),
  ubicacion_destino text,
  latitud numeric(10,8),
  longitud numeric(11,8),
  estado character varying(50),
  llave_entregada boolean,
  id_usuario_caja_entrego_llave integer,
  nombre_usuario_caja_entrego_llave character varying(255),
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  acompanantes jsonb,
  objetivo_cumplido boolean,
  observaciones_llegada text
);

create table public.relevamiento_subitems (
  id integer generated by default as identity not null,
  id_orden integer not null,
  titulo character varying(500) not null,
  done boolean not null,
  creado_en timestamp with time zone not null,
  actualizado_en timestamp with time zone not null
);

create table public.remitos (
  id bigint not null,
  tipo text not null,
  punto_venta integer not null,
  numero integer not null,
  estado text not null,
  id_venta integer,
  numero_venta text,
  id_op integer,
  numero_op text,
  id_cliente integer,
  cliente_nombre text not null,
  cliente_documento text,
  cliente_domicilio text,
  cliente_telefono text,
  fecha_emision date not null,
  fecha_entrega date,
  entregado_a text,
  dni_retira text,
  transportista text,
  observaciones text,
  id_usuario integer,
  usuario_nombre text,
  anulado_motivo text,
  anulado_at timestamp with time zone,
  anulado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  clase text not null,
  cai text,
  cai_vencimiento date,
  cliente_condicion_iva text,
  domicilio_entrega text,
  transportista_cuit text,
  deposito_origen text,
  deposito_destino text
);

create table public.remitos_cai (
  id bigint not null,
  punto_venta integer not null,
  cai text not null,
  fecha_vencimiento date not null,
  numero_desde integer not null,
  numero_hasta integer not null,
  activo boolean not null,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.remitos_items (
  id bigint not null,
  id_remito bigint not null,
  orden integer not null,
  id_venta_item integer,
  id_op_linea integer,
  codigo_articulo text,
  descripcion text not null,
  unidad text,
  cantidad numeric(12,3) not null,
  cantidad_pedida numeric(12,3),
  cantidad_previa numeric(12,3),
  observaciones text
);

create table public.reservas_vehiculos_flota (
  id integer not null,
  id_vehiculo integer not null,
  id_usuario integer,
  nombre_usuario text not null,
  fecha date not null,
  estado text not null,
  motivo text,
  id_usuario_reviso integer,
  nombre_revisor text,
  revisado_at timestamp with time zone,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  hora_desde time without time zone not null,
  hora_hasta time without time zone not null
);

create table public.revisiones_orden (
  id integer generated by default as identity not null,
  id_orden integer not null,
  usuario_revisor_id integer not null,
  usuario_revisor_nombre character varying(100) not null,
  estado_revision text not null,
  comentarios text,
  fecha_revision timestamp with time zone,
  fecha_aprobacion timestamp with time zone,
  created_at timestamp with time zone
);

create table public.rrhh_clima_encuestas (
  id bigint not null,
  titulo text not null,
  estado text not null,
  anonima boolean not null,
  fecha_cierre date,
  created_by integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_clima_preguntas (
  id bigint not null,
  id_encuesta bigint not null,
  texto text not null,
  tipo text not null,
  orden integer not null
);

create table public.rrhh_clima_respuestas (
  id bigint not null,
  id_encuesta bigint not null,
  id_pregunta bigint not null,
  valor_num numeric(8,2),
  valor_texto text,
  token_anon text not null,
  created_at timestamp with time zone not null
);

create table public.rrhh_doc_items (
  id bigint not null,
  id_lote bigint not null,
  id_usuario integer not null,
  archivo_url text not null,
  archivo_nombre text,
  estado text not null,
  firma_data_url text,
  firmado_at timestamp with time zone,
  created_at timestamp with time zone not null
);

create table public.rrhh_doc_lotes (
  id bigint not null,
  periodo text not null,
  tipo text not null,
  estado text not null,
  titulo text not null,
  created_by integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_eventos_laborales (
  id bigint not null,
  id_usuario integer not null,
  tipo text not null,
  fecha date not null,
  titulo text not null,
  descripcion text,
  sector_anterior text,
  sector_nuevo text,
  registrado_por integer,
  created_at timestamp with time zone not null
);

create table public.rrhh_facial_descriptores (
  id_usuario integer not null,
  nombre text not null,
  foto_url text not null,
  foto_key text not null,
  descriptor jsonb not null,
  indexed_at timestamp with time zone not null,
  id bigint not null
);

create table public.rrhh_facial_fotos_extra (
  id bigint not null,
  id_usuario integer not null,
  foto_url text not null,
  foto_key text not null,
  created_at timestamp with time zone not null,
  created_by integer
);

create table public.rrhh_facial_indice_meta (
  id integer not null,
  signature text not null,
  indexed_count integer not null,
  failed_count integer not null,
  total_fotos integer not null,
  built_at timestamp with time zone,
  built_by integer
);

create table public.rrhh_libro_sueldos (
  id bigint not null,
  periodo text not null,
  estado text not null,
  empresa_nombre text not null,
  empresa_domicilio text not null,
  empresa_cuit text not null,
  jurisdiccion text not null,
  cct_default text not null,
  art_codigo text not null,
  scvo_cia text not null,
  banco text,
  fecha_pago date,
  scvo_default numeric(14,2) not null,
  os_base_mult numeric(6,2) not null,
  nro_liquidacion integer not null,
  dias_base integer not null,
  tipo_empleador text not null,
  codigo_actividad text not null,
  codigo_localidad text not null,
  codigo_os_default text,
  importe_detraer numeric(14,2) not null,
  alicuotas jsonb not null,
  notas text,
  id_lote_recibos bigint,
  created_by integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_libro_sueldos_items (
  id bigint not null,
  id_libro bigint not null,
  id_usuario integer not null,
  incluido boolean not null,
  n_legajo integer not null,
  apellido_nombre text not null,
  cuil text not null,
  categoria text,
  fecha_ingreso date,
  antiguedad_reconocida integer not null,
  anios_antiguedad integer not null,
  dias integer not null,
  etiqueta_basico text not null,
  sueldo_basico numeric(14,2) not null,
  adicional_antiguedad numeric(14,2) not null,
  scvo numeric(14,2) not null,
  banco text,
  cbu text,
  forma_pago text not null,
  conyuge boolean not null,
  hijos integer not null,
  cct boolean not null,
  cct_codigo text,
  cobertura_scvo boolean not null,
  situacion_revista text not null,
  condicion text not null,
  actividad text,
  modalidad text not null,
  codigo_os text,
  horas_trabajadas integer not null,
  extras jsonb not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_liquidacion_deudas (
  id bigint not null,
  id_usuario integer not null,
  tipo text not null,
  concepto text,
  monto numeric(14,2) not null,
  monto_pendiente numeric(14,2) not null,
  periodo_origen text,
  periodo_destino text,
  id_periodo_origen bigint,
  activa boolean not null,
  registrado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_liquidacion_lineas (
  id bigint not null,
  id_periodo bigint not null,
  id_usuario integer not null,
  nombre text not null,
  dias_trabajados integer not null,
  tardanzas integer not null,
  minutos_tarde integer not null,
  ausencias integer not null,
  he50 numeric(12,2) not null,
  he100 numeric(12,2) not null,
  costo_he numeric(14,2) not null,
  faltas_injustificadas integer not null,
  anticipacion_sueldo numeric(14,2) not null,
  descuento_comida numeric(14,2) not null,
  detalle_json jsonb not null,
  created_at timestamp with time zone not null
);

create table public.rrhh_liquidacion_pagos (
  id bigint not null,
  id_periodo bigint not null,
  id_usuario integer not null,
  fecha date not null,
  monto numeric(14,2) not null,
  url_recibo text,
  notas text,
  registrado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_liquidacion_periodos (
  id bigint not null,
  periodo text not null,
  estado text not null,
  valor_hora_default numeric(12,2) not null,
  notas text,
  cerrado_por integer,
  cerrado_at timestamp with time zone,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  config_json jsonb not null
);

create table public.rrhh_medicina_registros (
  id bigint not null,
  id_usuario integer not null,
  tipo text not null,
  fecha date not null,
  resultado text not null,
  proxima_revision date,
  proveedor text,
  observaciones text,
  adjuntos jsonb not null,
  registrado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_novedades (
  id bigint generated by default as identity not null,
  id_usuario integer not null,
  id_solicitud_permiso integer,
  grupo text not null,
  codigo text not null,
  fecha_desde date not null,
  fecha_hasta date not null,
  duracion_minutos integer,
  horas_extra_cantidad numeric(12,2),
  observaciones text,
  adjuntos jsonb not null,
  registrado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  firma_data_url text,
  firmado_at timestamp with time zone
);

create table public.rrhh_onboarding_instancias (
  id bigint not null,
  id_usuario integer not null,
  id_plantilla bigint not null,
  estado text not null,
  started_at timestamp with time zone not null,
  completed_at timestamp with time zone,
  created_at timestamp with time zone not null
);

create table public.rrhh_onboarding_items (
  id bigint not null,
  id_plantilla bigint not null,
  titulo text not null,
  orden integer not null,
  obligatorio boolean not null,
  responsable_rol text,
  created_at timestamp with time zone not null
);

create table public.rrhh_onboarding_plantillas (
  id bigint not null,
  nombre text not null,
  activo boolean not null,
  created_at timestamp with time zone not null
);

create table public.rrhh_onboarding_progreso (
  id bigint not null,
  id_instancia bigint not null,
  id_item bigint not null,
  hecho boolean not null,
  hecho_por integer,
  hecho_at timestamp with time zone,
  nota text
);

create table public.rrhh_postulaciones (
  id bigint generated by default as identity not null,
  nombre text not null,
  email text not null,
  telefono text,
  puesto text not null,
  categoria_puesto text,
  mensaje text,
  cv_url text,
  cv_nombre text,
  cv_mime text,
  estado text not null,
  metadata_ia jsonb not null,
  score_ia numeric(5,2),
  notas_rrhh text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  revisado_por integer,
  revisado_at timestamp with time zone,
  legacy_id integer,
  entrevista_at timestamp with time zone,
  oferta_at timestamp with time zone,
  ingresado_at timestamp with time zone,
  id_usuario integer
);

create table public.rrhh_puestos (
  id bigint not null,
  nombre text not null,
  sector text,
  id_puesto_padre bigint,
  activo boolean not null,
  descripcion text,
  created_at timestamp with time zone not null
);

create table public.rrhh_reloj_reportes_semanales (
  id bigint not null,
  periodo_desde date not null,
  periodo_hasta date not null,
  archivo_nombre text,
  payload jsonb not null,
  registrado_por integer,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_reloj_tablet_marcaciones (
  id bigint generated by default as identity not null,
  id_usuario integer not null,
  tipo character varying(10) not null,
  marcado_at timestamp with time zone not null,
  foto_url text,
  verificacion_confianza numeric(5,2),
  verificacion_detalle text,
  dispositivo_id text,
  created_at timestamp with time zone not null
);

create table public.rrhh_sabado_medio (
  id_usuario integer not null,
  modo text not null,
  updated_at timestamp with time zone not null,
  updated_by integer
);

create table public.rrhh_solicitudes_he (
  id bigint generated by default as identity not null,
  id_usuario integer not null,
  fecha date not null,
  tipo text not null,
  horas numeric(6,2) not null,
  observaciones text not null,
  adjuntos jsonb not null,
  estado text not null,
  motivo_rechazo text,
  aprobado_por integer,
  aprobado_at timestamp with time zone,
  id_novedad bigint,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_sueldo_fichas (
  id_usuario integer not null,
  n_legajo integer,
  cuil text,
  categoria text,
  etiqueta_basico text,
  sueldo_basico numeric(14,2),
  adicional_antiguedad numeric(14,2),
  antiguedad_reconocida integer,
  scvo numeric(14,2),
  banco text,
  cbu text,
  forma_pago text,
  conyuge boolean,
  hijos integer,
  cct boolean,
  cct_codigo text,
  cobertura_scvo boolean,
  situacion_revista text,
  condicion text,
  actividad text,
  modalidad text,
  codigo_os text,
  updated_at timestamp with time zone not null
);

create table public.rrhh_turnos_rotacion (
  id integer not null,
  nombre text not null,
  ciclo_dias integer not null,
  fecha_ancla date not null,
  color text not null,
  activo boolean not null,
  notas text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_turnos_rotacion_asignados (
  id integer not null,
  id_rotacion integer not null,
  id_usuario integer not null,
  fase_offset integer not null,
  fecha_desde date not null,
  fecha_hasta date,
  activo boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.rrhh_turnos_rotacion_slots (
  id integer not null,
  id_rotacion integer not null,
  dia_offset integer not null,
  etiqueta text not null,
  hora_entrada time without time zone,
  hora_salida time without time zone,
  es_franco boolean not null
);

create table public.rrhh_vacaciones_ajustes (
  id bigint not null,
  id_usuario integer not null,
  anio integer not null,
  dias_ajuste numeric(8,2) not null,
  motivo text,
  registrado_por integer,
  created_at timestamp with time zone not null
);

create table public.saldos_favor_clientes (
  id bigint generated by default as identity not null,
  id_cliente integer,
  cliente_nombre text,
  id_nota_credito integer not null,
  id_factura_origen integer,
  monto numeric(14,2) not null,
  disponible numeric(14,2) not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.saldos_favor_movimientos (
  id bigint generated by default as identity not null,
  id_saldo bigint not null,
  tipo text not null,
  monto numeric(14,2) not null,
  fecha date not null,
  metodo_pago text,
  id_cuenta_por_cobrar integer,
  id_asiento integer,
  id_cc_movimiento bigint,
  observaciones text,
  id_usuario integer,
  created_at timestamp with time zone not null
);

create table public.sectores (
  id integer generated by default as identity not null,
  nombre character varying(100) not null,
  color character varying(7),
  activo boolean,
  orden_visualizacion integer,
  created_at timestamp with time zone
);

create table public.seguimientos_venta (
  id integer generated by default as identity not null,
  id_oportunidad integer not null,
  tipo_seguimiento character varying(50) not null,
  descripcion text not null,
  fecha_seguimiento timestamp with time zone not null,
  proxima_accion text,
  fecha_proxima_accion date,
  id_usuario integer not null,
  nombre_usuario character varying(100) not null,
  created_at timestamp with time zone not null,
  notas text not null
);

create table public.smart_alerts (
  id integer generated by default as identity not null,
  tipo_alerta text not null,
  prioridad text not null,
  titulo character varying(255) not null,
  descripcion text,
  datos_contexto jsonb,
  fecha_creacion timestamp with time zone,
  fecha_resuelto timestamp with time zone,
  resuelto boolean
);

create table public.solicitudes_alta_cliente (
  id bigint not null,
  nombre text not null,
  apellido text not null,
  dni_cuit text not null,
  telefono text not null,
  direccion text not null,
  email text not null,
  condicion_iva text not null,
  razon_social text,
  observaciones text,
  estado text not null,
  motivo_rechazo text,
  id_cliente integer,
  cliente_existente boolean not null,
  revisado_por integer,
  revisado_at timestamp with time zone,
  created_at timestamp with time zone not null
);

create table public.solicitudes_atencion_chat (
  id bigint generated by default as identity not null,
  cliente_nombre text,
  cliente_email text,
  cliente_telefono text,
  sector_solicitado text not null,
  rol_solicitado text,
  mensaje_cliente text,
  estado text,
  created_at timestamp with time zone not null,
  historial_mensajes jsonb,
  respuestas_staff jsonb,
  atencion_conversacion_id bigint,
  visto_por_staff_at timestamp with time zone
);

create table public.solicitudes_permisos (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  tipo_solicitud character varying(50) not null,
  titulo character varying(255) not null,
  descripcion text,
  fecha_solicitud date not null,
  fecha_inicio date,
  fecha_fin date,
  dias_solicitados integer,
  estado character varying(50),
  aprobado_por integer,
  fecha_aprobacion timestamp with time zone,
  motivo_rechazo text,
  observaciones text,
  archivo_adjunto_url text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.stats_cache (
  id integer generated by default as identity not null,
  cache_key character varying(255) not null,
  cache_data jsonb not null,
  created_at timestamp with time zone,
  expires_at timestamp with time zone not null
);

create table public.stock_depositos (
  id integer generated by default as identity not null,
  nombre character varying(120) not null,
  codigo character varying(40),
  activo boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.stock_movimientos (
  id integer generated by default as identity not null,
  id_articulo_stock integer not null,
  codigo_articulo character varying(100),
  descripcion text not null,
  tipo_movimiento character varying(50) not null,
  cantidad numeric(10,3) not null,
  cantidad_anterior numeric(10,3),
  cantidad_nueva numeric(10,3),
  motivo text,
  id_orden_trabajo integer,
  id_pedido_compra integer,
  id_usuario integer,
  nombre_usuario character varying(100),
  created_at timestamp with time zone not null,
  id_deposito_origen integer,
  id_deposito_destino integer,
  id_pedido_cliente integer,
  id_venta_item integer,
  id_venta integer
);

create table public.stock_saldo_deposito (
  id bigint generated by default as identity not null,
  id_articulo_stock integer not null,
  id_deposito integer not null,
  cantidad numeric(12,3) not null,
  updated_at timestamp with time zone not null
);

create table public.subcategorias_articulos (
  id integer not null,
  categoria character varying(100) not null,
  subcategoria character varying(100) not null,
  created_at timestamp without time zone
);

create table public.tarea_subitems (
  id bigint generated by default as identity not null,
  id_orden integer not null,
  titulo text not null,
  done boolean not null,
  duracion_estimada_min integer not null,
  tiempo_invertido_seg integer not null,
  iniciado_en timestamp with time zone,
  completado_en timestamp with time zone,
  creado_en timestamp with time zone not null,
  actualizado_en timestamp with time zone not null
);

create table public.tareas (
  id integer generated by default as identity not null,
  id_orden integer not null,
  descripcion_tarea character varying(255) not null,
  estado_kanban text not null,
  sector text,
  es_sub_tarea boolean
);

create table public.tiempo_trabajo (
  id integer generated by default as identity not null,
  id_orden integer not null,
  usuario_id integer not null,
  usuario_nombre character varying(100) not null,
  fecha date not null,
  hora_inicio time without time zone not null,
  hora_fin time without time zone,
  tiempo_minutos integer,
  descripcion text,
  tipo_trabajo text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.totem_impresion_checkouts (
  id uuid not null,
  created_at timestamp with time zone not null,
  expires_at timestamp with time zone not null,
  estado text not null,
  payload jsonb not null,
  amount numeric(10,2) not null,
  mp_preference_id character varying(80),
  mp_init_point text,
  mp_payment_id character varying(80),
  solicitud_id bigint
);

create table public.totem_impresion_solicitudes (
  id bigint generated by default as identity not null,
  cliente_nombre character varying(255) not null,
  cliente_dni character varying(80) not null,
  cliente_telefono character varying(80) not null,
  cantidad_hojas integer not null,
  tipo_impresion text not null,
  origen_archivo character varying(40) not null,
  archivo_url text not null,
  archivo_nombre character varying(512) not null,
  orden_id integer,
  numero_op character varying(80),
  id_venta integer,
  estado_pago text not null,
  created_at timestamp with time zone not null,
  pagado_at timestamp with time zone,
  impreso_at timestamp with time zone,
  impreso_por_usuario_id integer,
  mp_preference_id character varying(80),
  mp_payment_id character varying(80),
  mp_init_point text,
  detalle jsonb
);

create table public.totem_qr_upload_sessions (
  id uuid not null,
  created_at timestamp with time zone not null,
  expires_at timestamp with time zone not null,
  archivo_url text,
  archivo_nombre character varying(512),
  archivo_bytes bigint,
  estado text not null
);

create table public.trending_metrics (
  id integer generated by default as identity not null,
  fecha date not null,
  metrica character varying(100) not null,
  valor numeric(15,4) not null,
  categoria character varying(100),
  subcategoria character varying(100),
  created_at timestamp with time zone
);

create table public.turnos (
  id integer generated by default as identity not null,
  id_usuario integer not null,
  fecha date not null,
  hora_entrada time without time zone not null,
  hora_salida time without time zone not null,
  tipo_turno character varying(50),
  observaciones text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

create table public.user_notifications (
  id integer generated by default as identity not null,
  user_id integer not null,
  title character varying(255) not null,
  description text,
  type character varying(50),
  orden_id integer,
  is_read boolean,
  "timestamp" timestamp with time zone,
  origen text not null,
  related_id text,
  chat_canal text,
  brief_id integer,
  pedido_id integer,
  capacitacion_id integer,
  solicitud_id integer,
  solicitud_chat_id bigint,
  oportunidad_id integer,
  venta_id integer,
  reclamo_id bigint,
  buzon boolean not null
);

create table public.usuario_sectores (
  id integer generated always as identity not null,
  usuario_id integer not null,
  sector_id integer not null,
  created_at timestamp with time zone
);

create table public.usuarios (
  id integer generated by default as identity not null,
  nombre character varying(100) not null,
  password_hash character varying(255) not null,
  rol text not null,
  last_seen timestamp with time zone,
  activo boolean not null
);

create table public.usuarios_bajas_log (
  id bigint generated by default as identity not null,
  id_usuario integer not null,
  nombre_snapshot text not null,
  motivo text not null,
  registrado_por integer,
  created_at timestamp with time zone not null,
  fecha_desvinculacion date,
  tipo_desvinculacion text,
  observaciones_finales text,
  adjuntos jsonb not null,
  rol_snapshot text
);

create table public.vehiculos (
  id integer not null,
  nombre character varying(100) not null,
  patente character varying(20),
  activo boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  estado_parque text not null,
  estado_parque_detalle text
);

create table public.venta_cobros (
  id bigint not null,
  id_venta integer not null,
  monto numeric(14,2) not null,
  fecha_pago date not null,
  metodo_pago text,
  caja_slug text,
  id_usuario integer,
  usuario_nombre text,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.ventas (
  id integer generated by default as identity not null,
  numero_venta character varying(50) not null,
  id_oportunidad integer,
  cliente_nombre character varying(255) not null,
  cliente_telefono character varying(50),
  cliente_email character varying(255),
  cliente_dni_cuit character varying(50),
  cliente_empresa character varying(255),
  cliente_direccion text,
  id_op integer,
  numero_op character varying(255),
  valor_total numeric(15,2) not null,
  metodo_pago character varying(50),
  estado_pago character varying(50) not null,
  fecha_venta date not null,
  id_vendedor integer not null,
  nombre_vendedor character varying(100) not null,
  observaciones text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  comprobante_pago_url text,
  id_cliente integer,
  id_pedido_cliente integer,
  monto_pagado numeric(12,2),
  caja_slug_cobro text,
  mp_preference_id character varying(80),
  mp_payment_id character varying(80),
  comprobante_pago_ia jsonb,
  comprobante_pago_texto text,
  detalle_pago jsonb,
  origen text
);

create table public.ventas_actividades (
  id bigint generated by default as identity not null,
  id_cliente integer,
  cliente_nombre text,
  tipo text not null,
  descripcion text not null,
  ref_tipo text,
  ref_id bigint,
  ref_numero text,
  id_usuario integer,
  usuario_nombre text,
  metadata jsonb not null,
  created_at timestamp with time zone not null
);

create table public.ventas_auditoria (
  id integer not null,
  id_venta integer not null,
  id_item integer,
  accion text not null,
  motivo text,
  actor_id integer,
  actor_nombre text,
  detalle jsonb,
  created_at timestamp with time zone not null
);

create table public.ventas_campana_destinatarios (
  id bigint generated by default as identity not null,
  id_campana bigint not null,
  id_cliente integer,
  cliente_nombre text not null,
  telefono text,
  contexto text,
  mensaje text,
  estado text not null,
  enviado_por integer,
  enviado_at timestamp with time zone
);

create table public.ventas_campanas (
  id bigint generated by default as identity not null,
  nombre text not null,
  objetivo text,
  segmento jsonb not null,
  creada_por integer,
  creada_por_nombre text,
  created_at timestamp with time zone not null
);

create table public.ventas_items (
  id integer generated by default as identity not null,
  id_venta integer not null,
  id_articulo_stock integer,
  codigo_articulo character varying(100),
  descripcion text not null,
  cantidad numeric(15,3) not null,
  precio_unitario numeric(15,2) not null,
  precio_total numeric(15,2) not null,
  descuento numeric(15,2),
  observaciones text,
  created_at timestamp with time zone not null
);

create table public.ventas_metas (
  id bigint generated by default as identity not null,
  periodo text not null,
  id_vendedor integer,
  monto_meta numeric(14,2) not null,
  actualizada_por integer,
  actualizada_at timestamp with time zone not null
);

create table public.ventas_tareas_ia (
  id bigint generated by default as identity not null,
  clave text not null,
  tipo text not null,
  prioridad integer not null,
  id_vendedor integer,
  vendedor_nombre text,
  id_cliente integer,
  cliente_nombre text,
  telefono text,
  ref_tipo text,
  ref_id bigint,
  ref_numero text,
  monto numeric(14,2),
  titulo text not null,
  motivo text,
  accion_sugerida text,
  mensaje_whatsapp text,
  estado text not null,
  posponer_hasta date,
  resuelta_por integer,
  resuelta_por_nombre text,
  resuelta_at timestamp with time zone,
  nota text,
  metadata jsonb not null,
  creada_at timestamp with time zone not null,
  actualizada_at timestamp with time zone not null,
  redactada_at timestamp with time zone
);

create table public.work_pool_job_events (
  id integer not null,
  id_job integer not null,
  tipo text not null,
  detalle text,
  id_usuario integer,
  created_at timestamp with time zone not null
);

create table public.work_pool_jobs (
  id integer not null,
  sector text not null,
  id_orden integer,
  numero_op character varying(50),
  titulo text not null,
  descripcion text,
  modo text not null,
  estado text not null,
  prioridad text not null,
  plazo date,
  monto_presupuestado numeric(12,2) not null,
  monto_final numeric(12,2),
  moneda text not null,
  id_usuario_asignado integer,
  id_usuario_creador integer,
  codigo_tarifa text,
  metadata jsonb not null,
  notas_entrega text,
  motivo_rechazo text,
  tomado_at timestamp with time zone,
  entregado_at timestamp with time zone,
  aprobado_at timestamp with time zone,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  id_pedido_cliente integer,
  numero_pedido text
);

create table public.work_pool_ledger (
  id integer not null,
  id_usuario integer not null,
  id_job integer,
  sector text,
  tipo text not null,
  monto numeric(12,2) not null,
  estado text not null,
  notas text,
  registrado_por integer,
  created_at timestamp with time zone not null
);

create table public.work_pool_operario_notas (
  id integer not null,
  id_usuario integer not null,
  tipo text not null,
  titulo text,
  detalle text not null,
  hecho boolean not null,
  id_job integer,
  numero_op text,
  id_orden integer,
  id_venta integer,
  numero_venta text,
  id_oportunidad integer,
  numero_oportunidad text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  adjuntos jsonb not null,
  hora_inicio time without time zone,
  hora_fin time without time zone
);

create table public.work_pool_pricing_rules (
  id integer not null,
  sector text not null,
  codigo text not null,
  nombre text not null,
  monto_base numeric(12,2) not null,
  activo boolean not null,
  metadata jsonb not null,
  created_at timestamp with time zone not null
);

create table public.work_pool_profiles (
  id integer not null,
  id_usuario integer not null,
  sector text not null,
  skills text[] not null,
  zona_cobertura text,
  activo boolean not null,
  aprobado boolean not null,
  notas_admin text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.work_pool_solicitudes (
  id integer not null,
  tipo text not null,
  nombre_completo text not null,
  email text not null,
  telefono text,
  documento text,
  portfolio_url text,
  mensaje text,
  skills text[] not null,
  zona_cobertura text,
  estado text not null,
  id_usuario_creado integer,
  revisado_por integer,
  notas_admin text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  rubro text,
  nivel text,
  titulo_texto text,
  experiencia text,
  referencias text,
  cv_url text,
  cv_nombre text,
  titulo_url text,
  titulo_nombre text,
  titulo_universitario_url text,
  titulo_universitario_nombre text,
  libreta_url text,
  libreta_nombre text,
  portfolio_archivo_url text,
  portfolio_archivo_nombre text,
  origen text not null,
  id_rrhh_postulacion bigint
);

create table public.work_pool_valoraciones (
  id bigint generated by default as identity not null,
  id_usuario integer not null,
  id_job integer,
  numero_op text,
  rating smallint not null,
  comentario text,
  id_usuario_autor integer,
  created_at timestamp with time zone not null
);

alter sequence public.alertas_vencimiento_id_seq owned by public.alertas_vencimiento.id;

alter sequence public.articulos_empresa_imagenes_id_seq owned by public.articulos_empresa_imagenes.id;

alter sequence public.atencion_conversaciones_id_seq owned by public.atencion_conversaciones.id;

alter sequence public.atencion_reclamos_id_seq owned by public.atencion_reclamos.id;

alter sequence public.briefs_publicos_id_seq owned by public.briefs_publicos.id;

alter sequence public.briefs_publicos_archivos_id_seq owned by public.briefs_publicos_archivos.id;

alter sequence public.briefs_tokens_pendientes_id_seq owned by public.briefs_tokens_pendientes.id;

alter sequence public.categorias_articulos_id_seq owned by public.categorias_articulos.id;

alter sequence public.cc_cuenta_movimientos_id_seq owned by public.cc_cuenta_movimientos.id;

alter sequence public.cc_scoring_historial_id_seq owned by public.cc_scoring_historial.id;

alter sequence public.cliente_solicitudes_registro_id_seq owned by public.cliente_solicitudes_registro.id;

alter sequence public.clientes_notificaciones_id_seq owned by public.clientes_notificaciones.id;

alter sequence public.clientes_web_id_seq owned by public.clientes_web.id;

alter sequence public.envios_archivos_qr_id_seq owned by public.envios_archivos_qr.id;

alter sequence public.erp_alertas_cxp_id_seq owned by public.erp_alertas_cxp.id;

alter sequence public.erp_gastos_id_seq owned by public.erp_gastos.id;

alter sequence public.erp_gastos_categorias_id_seq owned by public.erp_gastos_categorias.id;

alter sequence public.erp_gastos_movimientos_id_seq owned by public.erp_gastos_movimientos.id;

alter sequence public.inventario_taller_grafico_id_seq owned by public.inventario_taller_grafico.id;

alter sequence public.mensajes_pedidos_clientes_id_seq owned by public.mensajes_pedidos_clientes.id;

alter sequence public.notificaciones_clientes_id_seq owned by public.notificaciones_clientes.id;

alter sequence public.presupuestos_ventas_auditoria_id_seq owned by public.presupuestos_ventas_auditoria.id;

alter sequence public.registros_salidas_vehiculos_id_seq owned by public.registros_salidas_vehiculos.id;

alter sequence public.remitos_id_seq owned by public.remitos.id;

alter sequence public.remitos_cai_id_seq owned by public.remitos_cai.id;

alter sequence public.remitos_items_id_seq owned by public.remitos_items.id;

alter sequence public.reservas_vehiculos_flota_id_seq owned by public.reservas_vehiculos_flota.id;

alter sequence public.rrhh_clima_encuestas_id_seq owned by public.rrhh_clima_encuestas.id;

alter sequence public.rrhh_clima_preguntas_id_seq owned by public.rrhh_clima_preguntas.id;

alter sequence public.rrhh_clima_respuestas_id_seq owned by public.rrhh_clima_respuestas.id;

alter sequence public.rrhh_doc_items_id_seq owned by public.rrhh_doc_items.id;

alter sequence public.rrhh_doc_lotes_id_seq owned by public.rrhh_doc_lotes.id;

alter sequence public.rrhh_eventos_laborales_id_seq owned by public.rrhh_eventos_laborales.id;

alter sequence public.rrhh_facial_descriptores_id_seq owned by public.rrhh_facial_descriptores.id;

alter sequence public.rrhh_facial_fotos_extra_id_seq owned by public.rrhh_facial_fotos_extra.id;

alter sequence public.rrhh_libro_sueldos_id_seq owned by public.rrhh_libro_sueldos.id;

alter sequence public.rrhh_libro_sueldos_items_id_seq owned by public.rrhh_libro_sueldos_items.id;

alter sequence public.rrhh_liquidacion_deudas_id_seq owned by public.rrhh_liquidacion_deudas.id;

alter sequence public.rrhh_liquidacion_lineas_id_seq owned by public.rrhh_liquidacion_lineas.id;

alter sequence public.rrhh_liquidacion_pagos_id_seq owned by public.rrhh_liquidacion_pagos.id;

alter sequence public.rrhh_liquidacion_periodos_id_seq owned by public.rrhh_liquidacion_periodos.id;

alter sequence public.rrhh_medicina_registros_id_seq owned by public.rrhh_medicina_registros.id;

alter sequence public.rrhh_onboarding_instancias_id_seq owned by public.rrhh_onboarding_instancias.id;

alter sequence public.rrhh_onboarding_items_id_seq owned by public.rrhh_onboarding_items.id;

alter sequence public.rrhh_onboarding_plantillas_id_seq owned by public.rrhh_onboarding_plantillas.id;

alter sequence public.rrhh_onboarding_progreso_id_seq owned by public.rrhh_onboarding_progreso.id;

alter sequence public.rrhh_puestos_id_seq owned by public.rrhh_puestos.id;

alter sequence public.rrhh_reloj_reportes_semanales_id_seq owned by public.rrhh_reloj_reportes_semanales.id;

alter sequence public.rrhh_turnos_rotacion_id_seq owned by public.rrhh_turnos_rotacion.id;

alter sequence public.rrhh_turnos_rotacion_asignados_id_seq owned by public.rrhh_turnos_rotacion_asignados.id;

alter sequence public.rrhh_turnos_rotacion_slots_id_seq owned by public.rrhh_turnos_rotacion_slots.id;

alter sequence public.rrhh_vacaciones_ajustes_id_seq owned by public.rrhh_vacaciones_ajustes.id;

alter sequence public.solicitudes_alta_cliente_id_seq owned by public.solicitudes_alta_cliente.id;

alter sequence public.solicitudes_atencion_chat_id_seq owned by public.solicitudes_atencion_chat.id;

alter sequence public.subcategorias_articulos_id_seq owned by public.subcategorias_articulos.id;

alter sequence public.vehiculos_id_seq owned by public.vehiculos.id;

alter sequence public.venta_cobros_id_seq owned by public.venta_cobros.id;

alter sequence public.ventas_auditoria_id_seq owned by public.ventas_auditoria.id;

alter sequence public.work_pool_job_events_id_seq owned by public.work_pool_job_events.id;

alter sequence public.work_pool_jobs_id_seq owned by public.work_pool_jobs.id;

alter sequence public.work_pool_ledger_id_seq owned by public.work_pool_ledger.id;

alter sequence public.work_pool_operario_notas_id_seq owned by public.work_pool_operario_notas.id;

alter sequence public.work_pool_pricing_rules_id_seq owned by public.work_pool_pricing_rules.id;

alter sequence public.work_pool_profiles_id_seq owned by public.work_pool_profiles.id;

alter sequence public.work_pool_solicitudes_id_seq owned by public.work_pool_solicitudes.id;

alter table public.alertas_enviadas add constraint alerta_unica UNIQUE (id_orden, tipo_alerta);

alter table public.alertas_enviadas add constraint alertas_enviadas_pkey PRIMARY KEY (id);

alter table public.alertas_vencimiento add constraint alertas_vencimiento_id_orden_tipo_alerta_fecha_alerta_key UNIQUE (id_orden, tipo_alerta, fecha_alerta);

alter table public.alertas_vencimiento add constraint alertas_vencimiento_pkey PRIMARY KEY (id);

alter table public.archivos_adjuntos add constraint archivos_adjuntos_pkey PRIMARY KEY (id);

alter table public.articulos_empresa add constraint articulos_empresa_codigo_key UNIQUE (codigo);

alter table public.articulos_empresa add constraint articulos_empresa_pkey PRIMARY KEY (id);

alter table public.articulos_empresa_composicion add constraint articulos_empresa_composicion_unica UNIQUE (id_articulo, id_articulo_stock);

alter table public.articulos_empresa_composicion add constraint articulos_empresa_composicion_pkey PRIMARY KEY (id);

alter table public.articulos_empresa_imagenes add constraint articulos_empresa_imagenes_pkey PRIMARY KEY (id);

alter table public.asientos_contables add constraint asientos_contables_numero_asiento_key UNIQUE (numero_asiento);

alter table public.asientos_contables add constraint asientos_contables_pkey PRIMARY KEY (id);

alter table public.asientos_detalle add constraint asientos_detalle_pkey PRIMARY KEY (id);

alter table public.asistencia add constraint asistencia_pkey PRIMARY KEY (id);

alter table public.asistencia add constraint asistencia_id_usuario_fecha_key UNIQUE (id_usuario, fecha);

alter table public.atencion_conversaciones add constraint atencion_conversaciones_pkey PRIMARY KEY (id);

alter table public.atencion_reclamos add constraint atencion_reclamos_pkey PRIMARY KEY (id);

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_pkey PRIMARY KEY (id);

alter table public.atencion_satisfaccion_entrega add constraint atencion_satisfaccion_entrega_pkey PRIMARY KEY (id);

alter table public.atencion_satisfaccion_entrega add constraint atencion_satisfaccion_entrega_numero_op_key UNIQUE (numero_op);

alter table public.atencion_staff_presence add constraint atencion_staff_presence_pkey PRIMARY KEY (user_id);

alter table public.atenciones_mostrador add constraint atenciones_mostrador_pkey PRIMARY KEY (id);

alter table public.ausencias add constraint ausencias_pkey PRIMARY KEY (id);

alter table public.briefs_publicos add constraint briefs_publicos_pkey PRIMARY KEY (id);

alter table public.briefs_publicos add constraint briefs_publicos_token_key UNIQUE (token);

alter table public.briefs_publicos_archivos add constraint briefs_publicos_archivos_pkey PRIMARY KEY (id);

alter table public.briefs_tokens_pendientes add constraint briefs_tokens_pendientes_token_key UNIQUE (token);

alter table public.briefs_tokens_pendientes add constraint briefs_tokens_pendientes_pkey PRIMARY KEY (id);

alter table public.cafes_registros add constraint cafes_registros_pkey PRIMARY KEY (id);

alter table public.capacitaciones add constraint capacitaciones_pkey PRIMARY KEY (id);

alter table public.capacitaciones_inscripciones add constraint capacitaciones_inscripciones_id_capacitacion_id_usuario_key UNIQUE (id_capacitacion, id_usuario);

alter table public.capacitaciones_inscripciones add constraint capacitaciones_inscripciones_pkey PRIMARY KEY (id);

alter table public.carritos_clientes add constraint carritos_clientes_pkey PRIMARY KEY (id);

alter table public.carritos_clientes add constraint carritos_clientes_id_cliente_key UNIQUE (id_cliente);

alter table public.carritos_clientes_items add constraint carritos_clientes_items_id_carrito_id_articulo_key UNIQUE (id_carrito, id_articulo);

alter table public.carritos_clientes_items add constraint carritos_clientes_items_pkey PRIMARY KEY (id);

alter table public.categorias_articulos add constraint categorias_articulos_pkey PRIMARY KEY (id);

alter table public.categorias_articulos add constraint categorias_articulos_categoria_key UNIQUE (categoria);

alter table public.cc_config add constraint cc_config_pkey PRIMARY KEY (clave);

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_pkey PRIMARY KEY (id);

alter table public.cc_scoring_historial add constraint cc_scoring_historial_pkey PRIMARY KEY (id);

alter table public.chat_last_seen add constraint chat_last_seen_pkey PRIMARY KEY (user_id, room_id);

alter table public.chat_message_proof_tokens add constraint chat_message_proof_tokens_pkey PRIMARY KEY (id);

alter table public.chat_message_proof_tokens add constraint chat_message_proof_tokens_token_unique UNIQUE (proof_token);

alter table public.chat_messages add constraint chat_messages_pkey PRIMARY KEY (id);

alter table public.chat_rooms add constraint chat_rooms_pkey PRIMARY KEY (id);

alter table public.citas_asesor_tecnico add constraint citas_asesor_tecnico_pkey PRIMARY KEY (id);

alter table public.clasificaciones_ia add constraint clasificaciones_ia_pkey PRIMARY KEY (id);

alter table public.clasificaciones_ia add constraint clasificaciones_ia_tipo_entidad_key UNIQUE (tipo, entidad_id);

alter table public.cliente_solicitudes_registro add constraint cliente_solicitudes_registro_pkey PRIMARY KEY (id);

alter table public.clientes add constraint clientes_pkey PRIMARY KEY (id);

alter table public.clientes add constraint clientes_usuario_key UNIQUE (usuario);

alter table public.clientes_cuenta_corriente add constraint clientes_cuenta_corriente_id_cliente_key UNIQUE (id_cliente);

alter table public.clientes_cuenta_corriente add constraint clientes_cuenta_corriente_pkey PRIMARY KEY (id);

alter table public.clientes_notificaciones add constraint clientes_notificaciones_pkey PRIMARY KEY (id);

alter table public.clientes_web add constraint clientes_web_pkey PRIMARY KEY (id);

alter table public.clientes_web add constraint clientes_web_usuario_key UNIQUE (usuario);

alter table public.comentarios_orden add constraint comentarios_orden_pkey PRIMARY KEY (id);

alter table public.comisiones_config add constraint comisiones_config_pkey PRIMARY KEY (id);

alter table public.comisiones_liquidacion_items add constraint comisiones_liquidacion_items_pkey PRIMARY KEY (id);

alter table public.comisiones_liquidaciones add constraint comisiones_liquidaciones_pkey PRIMARY KEY (id);

alter table public.comisiones_liquidaciones add constraint comisiones_liquidaciones_periodo_vendedor_key UNIQUE (periodo, id_vendedor);

alter table public.comisiones_vendedores add constraint comisiones_vendedores_pkey PRIMARY KEY (id_usuario);

alter table public.comisiones_ventas add constraint comisiones_ventas_id_venta_key UNIQUE (id_venta);

alter table public.comisiones_ventas add constraint comisiones_ventas_pkey PRIMARY KEY (id);

alter table public.comparacion_presupuestos add constraint comparacion_presupuestos_pkey PRIMARY KEY (id);

alter table public.conciliacion_mp_ai_runs add constraint conciliacion_mp_ai_runs_pkey PRIMARY KEY (id);

alter table public.conciliacion_mp_sessions add constraint conciliacion_mp_sessions_pkey PRIMARY KEY (id);

alter table public.conciliacion_plotai_reportes add constraint conciliacion_plotai_reportes_pkey PRIMARY KEY (id);

alter table public.conciliaciones_bancarias add constraint conciliaciones_bancarias_pkey PRIMARY KEY (id);

alter table public.configuracion_afip add constraint configuracion_afip_pkey PRIMARY KEY (id);

alter table public.configuracion_condiciones_venta add constraint configuracion_condiciones_venta_pkey PRIMARY KEY (id);

alter table public.configuracion_precios_ventas add constraint configuracion_precios_ventas_pkey PRIMARY KEY (id);

alter table public.configuracion_sistema add constraint configuracion_sistema_pkey PRIMARY KEY (clave);

alter table public.configuracion_sistema_historial add constraint configuracion_sistema_historial_pkey PRIMARY KEY (id);

alter table public.control_caja_arqueos add constraint control_caja_arqueos_pkey PRIMARY KEY (id);

alter table public.control_caja_cajas add constraint control_caja_cajas_pkey PRIMARY KEY (slug);

alter table public.control_caja_cierres add constraint control_caja_cierres_pkey PRIMARY KEY (id);

alter table public.control_caja_concil_banco add constraint control_caja_concil_banco_pkey PRIMARY KEY (id);

alter table public.control_caja_concil_mp add constraint control_caja_concil_mp_pkey PRIMARY KEY (id);

alter table public.control_caja_diferencias add constraint control_caja_diferencias_pkey PRIMARY KEY (id);

alter table public.control_caja_egreso_solicitudes add constraint control_caja_egreso_solicitudes_pkey PRIMARY KEY (id);

alter table public.control_caja_movimientos add constraint control_caja_movimientos_pkey PRIMARY KEY (id);

alter table public.control_caja_planillas add constraint control_caja_planillas_pkey PRIMARY KEY (id);

alter table public.control_caja_transferencia_lotes add constraint control_caja_transferencia_lotes_pkey PRIMARY KEY (id);

alter table public.control_caja_traspasos add constraint control_caja_traspasos_pkey PRIMARY KEY (id);

alter table public.costos_op add constraint costos_op_pkey PRIMARY KEY (id);

alter table public.cuentas_bancarias add constraint cuentas_bancarias_pkey PRIMARY KEY (id);

alter table public.cuentas_por_cobrar add constraint cuentas_por_cobrar_pkey PRIMARY KEY (id);

alter table public.cuentas_por_pagar add constraint cuentas_por_pagar_pkey PRIMARY KEY (id);

alter table public.deuda_cc_proveedores add constraint deuda_cc_proveedores_proveedor_nombre_tipo_comprobante_nume_key UNIQUE (proveedor_nombre, tipo_comprobante, numero_comprobante, fecha_comprobante);

alter table public.deuda_cc_proveedores add constraint deuda_cc_proveedores_pkey PRIMARY KEY (id);

alter table public.deudas_proveedores add constraint deudas_proveedores_codigo_key UNIQUE (codigo);

alter table public.deudas_proveedores add constraint deudas_proveedores_pkey PRIMARY KEY (id);

alter table public.enlaces_adjuntos add constraint enlaces_adjuntos_pkey PRIMARY KEY (id);

alter table public.envios_archivos_qr add constraint envios_archivos_qr_pkey PRIMARY KEY (id);

alter table public.erp_alertas_cxp add constraint erp_alertas_cxp_pkey PRIMARY KEY (id);

alter table public.erp_alertas_cxp add constraint erp_alertas_cxp_id_cuenta_por_pagar_key UNIQUE (id_cuenta_por_pagar);

alter table public.erp_asientos_modelo add constraint erp_asientos_modelo_pkey PRIMARY KEY (id);

alter table public.erp_asientos_modelo_detalle add constraint erp_asientos_modelo_detalle_pkey PRIMARY KEY (id);

alter table public.erp_cheques add constraint erp_cheques_pkey PRIMARY KEY (id);

alter table public.erp_cheques_historial add constraint erp_cheques_historial_pkey PRIMARY KEY (id);

alter table public.erp_clientes_relacionados add constraint erp_clientes_relacionados_pkey PRIMARY KEY (id);

alter table public.erp_clientes_relacionados add constraint erp_clientes_relacionados_id_cliente_relacionado_key UNIQUE (id_cliente_relacionado);

alter table public.erp_cobrador_clientes add constraint erp_cobrador_clientes_pkey PRIMARY KEY (id);

alter table public.erp_cobrador_clientes add constraint erp_cobrador_clientes_id_cliente_key UNIQUE (id_cliente);

alter table public.erp_cobradores add constraint erp_cobradores_pkey PRIMARY KEY (id);

alter table public.erp_compromisos add constraint erp_compromisos_pkey PRIMARY KEY (id);

alter table public.erp_compromisos_vencimientos add constraint erp_compromisos_vencimientos_pkey PRIMARY KEY (id);

alter table public.erp_gastos add constraint erp_gastos_pkey PRIMARY KEY (id);

alter table public.erp_gastos_categorias add constraint erp_gastos_categorias_pkey PRIMARY KEY (id);

alter table public.erp_gastos_categorias add constraint erp_gastos_categorias_nombre_key UNIQUE (nombre);

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_pkey PRIMARY KEY (id);

alter table public.erp_gastos_movimientos add constraint erp_gastos_movimientos_pkey PRIMARY KEY (id);

alter table public.erp_indices_inflacion add constraint erp_indices_inflacion_pkey PRIMARY KEY (periodo);

alter table public.erp_liquidaciones_iva add constraint erp_liquidaciones_iva_pkey PRIMARY KEY (id);

alter table public.erp_liquidaciones_iva add constraint erp_liquidaciones_iva_periodo_key UNIQUE (periodo);

alter table public.erp_periodos_contables add constraint erp_periodos_contables_pkey PRIMARY KEY (periodo);

alter table public.erp_presupuestos add constraint erp_presupuestos_unico UNIQUE (anio, mes, tipo, categoria);

alter table public.erp_presupuestos add constraint erp_presupuestos_pkey PRIMARY KEY (id);

alter table public.erp_retenciones add constraint erp_retenciones_pkey PRIMARY KEY (id);

alter table public.etiquetas_disponibles add constraint etiquetas_disponibles_pkey PRIMARY KEY (id);

alter table public.etiquetas_disponibles add constraint etiquetas_disponibles_nombre_key UNIQUE (nombre);

alter table public.evaluaciones add constraint evaluaciones_pkey PRIMARY KEY (id);

alter table public.evaluaciones_criterios add constraint evaluaciones_criterios_pkey PRIMARY KEY (id);

alter table public.facturas_compra add constraint facturas_compra_num_unique UNIQUE (punto_venta, numero_comprobante, letra, tipo_comprobante);

alter table public.facturas_compra add constraint facturas_compra_pkey PRIMARY KEY (id);

alter table public.facturas_compra_items add constraint facturas_compra_items_pkey PRIMARY KEY (id);

alter table public.facturas_items add constraint facturas_items_pkey PRIMARY KEY (id);

alter table public.facturas_venta add constraint facturas_venta_pkey PRIMARY KEY (id);

alter table public.facturas_venta add constraint facturas_venta_numero_factura_key UNIQUE (numero_factura);

alter table public.firmas_entrega_cliente add constraint firmas_entrega_cliente_numero_op_key UNIQUE (numero_op);

alter table public.firmas_entrega_cliente add constraint firmas_entrega_cliente_pkey PRIMARY KEY (id);

alter table public.galeria_trabajos add constraint galeria_trabajos_pkey PRIMARY KEY (id);

alter table public.historial_etapas_instalaciones add constraint historial_etapas_instalaciones_pkey PRIMARY KEY (id);

alter table public.historial_etapas_metalurgica add constraint historial_etapas_metalurgica_pkey PRIMARY KEY (id);

alter table public.historial_etapas_taller_grafico add constraint historial_etapas_taller_grafico_pkey PRIMARY KEY (id);

alter table public.historial_etapas_taller_imprenta add constraint historial_etapas_taller_imprenta_pkey PRIMARY KEY (id);

alter table public.historial_movimientos add constraint historial_movimientos_pkey PRIMARY KEY (id);

alter table public.horarios_empleados add constraint horarios_empleados_pkey PRIMARY KEY (id);

alter table public.ia_acciones_confirmadas add constraint ia_acciones_confirmadas_pkey PRIMARY KEY (token_hash);

alter table public.ia_uso add constraint ia_uso_pkey PRIMARY KEY (id);

alter table public.impresora_historial_estado add constraint impresora_historial_estado_pkey PRIMARY KEY (id);

alter table public.impresora_uso add constraint impresora_uso_pkey PRIMARY KEY (id);

alter table public.impresoras add constraint impresoras_pkey PRIMARY KEY (id);

alter table public.impresoras add constraint impresoras_nombre_key UNIQUE (nombre);

alter table public.inventario_sector add constraint inventario_sector_pkey PRIMARY KEY (id);

alter table public.inventario_taller_grafico add constraint inventario_taller_grafico_pkey PRIMARY KEY (id);

alter table public.legajos_empleados add constraint legajos_empleados_pkey PRIMARY KEY (id);

alter table public.legajos_empleados add constraint legajos_empleados_id_usuario_key UNIQUE (id_usuario);

alter table public.libro_actas_sectores add constraint libro_actas_sectores_pkey PRIMARY KEY (id);

alter table public.materiales add constraint materiales_codigo_key UNIQUE (codigo);

alter table public.materiales add constraint materiales_pkey PRIMARY KEY (id);

alter table public.mensajes_pedidos_clientes add constraint mensajes_pedidos_clientes_pkey PRIMARY KEY (id);

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_pkey PRIMARY KEY (id);

alter table public.menu_intercambios_turno add constraint menu_intercambios_turno_pkey PRIMARY KEY (id);

alter table public.menu_platos add constraint menu_platos_pkey PRIMARY KEY (id);

alter table public.menu_selecciones add constraint menu_selecciones_id_menu_id_usuario_key UNIQUE (id_menu, id_usuario);

alter table public.menu_selecciones add constraint menu_selecciones_pkey PRIMARY KEY (id);

alter table public.menus_diarios add constraint menus_diarios_pkey PRIMARY KEY (id);

alter table public.menus_diarios add constraint menus_diarios_fecha_key UNIQUE (fecha);

alter table public.metalurgica_inventario_herramientas add constraint metalurgica_inventario_herramientas_pkey PRIMARY KEY (id);

alter table public.metalurgica_inventario_movimientos add constraint metalurgica_inventario_movimientos_pkey PRIMARY KEY (id);

alter table public.movimientos_bancarios add constraint movimientos_bancarios_pkey PRIMARY KEY (id);

alter table public.movimientos_proveedores add constraint movimientos_proveedores_pkey PRIMARY KEY (id);

alter table public.movimientos_proveedores add constraint movimientos_proveedores_proveedor_nombre_fecha_hora_comprob_key UNIQUE (proveedor_nombre, fecha_hora, comprobante, tipo_movimiento);

alter table public.mp_checkouts add constraint mp_checkouts_pkey PRIMARY KEY (id);

alter table public.notificaciones add constraint notificaciones_pkey PRIMARY KEY (id);

alter table public.notificaciones_clientes add constraint notificaciones_clientes_pkey PRIMARY KEY (id);

alter table public.notificaciones_vistas add constraint notificaciones_vistas_pkey PRIMARY KEY (id);

alter table public.notificaciones_vistas add constraint usuario_historial UNIQUE (id_usuario, id_historial);

alter table public.online_users add constraint online_users_pkey PRIMARY KEY (user_id);

alter table public.oportunidades_venta add constraint oportunidades_venta_numero_oportunidad_key UNIQUE (numero_oportunidad);

alter table public.oportunidades_venta add constraint oportunidades_venta_pkey PRIMARY KEY (id);

alter table public.orden_lineas_m2 add constraint orden_lineas_m2_pkey PRIMARY KEY (id);

alter table public.orden_materiales add constraint orden_materiales_pkey PRIMARY KEY (id);

alter table public.orden_materiales add constraint orden_material_unica UNIQUE (id_orden, id_material);

alter table public.orden_relevamiento add constraint orden_relevamiento_pkey PRIMARY KEY (id_orden);

alter table public.orden_sectores add constraint orden_sectores_pkey PRIMARY KEY (id);

alter table public.orden_sectores add constraint unique_orden_sector UNIQUE (id_orden, id_sector);

alter table public.ordenes_trabajo add constraint ordenes_trabajo_brief_token_key UNIQUE (brief_token);

alter table public.ordenes_trabajo add constraint ordenes_trabajo_pkey PRIMARY KEY (id);

alter table public.pagos add constraint pagos_pkey PRIMARY KEY (id);

alter table public.pagos add constraint pagos_numero_pago_key UNIQUE (numero_pago);

alter table public.pagos_cobros add constraint pagos_cobros_pkey PRIMARY KEY (id);

alter table public.pagos_proveedores add constraint pagos_proveedores_numero_pago_numero_recibo_key UNIQUE (numero_pago, numero_recibo);

alter table public.pagos_proveedores add constraint pagos_proveedores_pkey PRIMARY KEY (id);

alter table public.pedidos_clientes add constraint pedidos_clientes_pkey PRIMARY KEY (id);

alter table public.pedidos_clientes add constraint pedidos_clientes_numero_pedido_key UNIQUE (numero_pedido);

alter table public.pedidos_clientes_archivos add constraint pedidos_clientes_archivos_pkey PRIMARY KEY (id);

alter table public.pedidos_clientes_items add constraint pedidos_clientes_items_pkey PRIMARY KEY (id);

alter table public.pedidos_compras add constraint pedidos_compras_pkey PRIMARY KEY (id);

alter table public.pedidos_compras add constraint pedidos_compras_numero_pedido_key UNIQUE (numero_pedido);

alter table public.pedidos_compras_comentarios add constraint pedidos_compras_comentarios_pkey PRIMARY KEY (id);

alter table public.pedidos_compras_items add constraint pedidos_compras_items_pkey PRIMARY KEY (id);

alter table public.plan_cuentas add constraint plan_cuentas_pkey PRIMARY KEY (id);

alter table public.plan_cuentas add constraint plan_cuentas_codigo_key UNIQUE (codigo);

alter table public.platform_page_views add constraint platform_page_views_pkey PRIMARY KEY (id);

alter table public.platform_sessions add constraint platform_sessions_pkey PRIMARY KEY (id);

alter table public.plotai_memoria add constraint plotai_memoria_pkey PRIMARY KEY (id);

alter table public.plotai_sprint_snapshots add constraint plotai_sprint_snapshots_pkey PRIMARY KEY (id);

alter table public.precios_historial add constraint precios_historial_pkey PRIMARY KEY (id);

alter table public.prediction_metrics add constraint prediction_metrics_pkey PRIMARY KEY (id);

alter table public.preferencias_clientes add constraint preferencias_clientes_dni_cuit_key UNIQUE (dni_cuit);

alter table public.preferencias_clientes add constraint preferencias_clientes_pkey PRIMARY KEY (id);

alter table public.presupuestos add constraint presupuestos_pkey PRIMARY KEY (id);

alter table public.presupuestos add constraint presupuestos_numero_presupuesto_key UNIQUE (numero_presupuesto);

alter table public.presupuestos_clientes add constraint presupuestos_clientes_pkey PRIMARY KEY (id);

alter table public.presupuestos_clientes add constraint presupuestos_clientes_numero_presupuesto_key UNIQUE (numero_presupuesto);

alter table public.presupuestos_clientes_items add constraint presupuestos_clientes_items_pkey PRIMARY KEY (id);

alter table public.presupuestos_items add constraint presupuestos_items_pkey PRIMARY KEY (id);

alter table public.presupuestos_ventas add constraint presupuestos_ventas_numero_presupuesto_key UNIQUE (numero_presupuesto);

alter table public.presupuestos_ventas add constraint presupuestos_ventas_pkey PRIMARY KEY (id);

alter table public.presupuestos_ventas_auditoria add constraint presupuestos_ventas_auditoria_pkey PRIMARY KEY (id);

alter table public.presupuestos_ventas_items add constraint presupuestos_ventas_items_pkey PRIMARY KEY (id);

alter table public.protocolos_bases add constraint protocolos_bases_pkey PRIMARY KEY (id);

alter table public.proveedores add constraint proveedores_pkey PRIMARY KEY (id);

alter table public.proveedores add constraint proveedores_cuit_key UNIQUE (cuit);

alter table public.proveedores_productos add constraint proveedores_productos_id_proveedor_codigo_producto_descripc_key UNIQUE (id_proveedor, codigo_producto, descripcion);

alter table public.proveedores_productos add constraint proveedores_productos_pkey PRIMARY KEY (id);

alter table public.pruebas_asignaciones add constraint pruebas_asignaciones_id_prueba_id_usuario_key UNIQUE (id_prueba, id_usuario);

alter table public.pruebas_asignaciones add constraint pruebas_asignaciones_pkey PRIMARY KEY (id);

alter table public.pruebas_conocimiento add constraint pruebas_conocimiento_pkey PRIMARY KEY (id);

alter table public.pruebas_preguntas add constraint pruebas_preguntas_pkey PRIMARY KEY (id);

alter table public.pruebas_respuestas add constraint pruebas_respuestas_pkey PRIMARY KEY (id);

alter table public.pruebas_respuestas add constraint pruebas_respuestas_id_asignacion_id_pregunta_key UNIQUE (id_asignacion, id_pregunta);

alter table public.registros_salidas_vehiculos add constraint registros_salidas_vehiculos_pkey PRIMARY KEY (id);

alter table public.relevamiento_subitems add constraint relevamiento_subitems_pkey PRIMARY KEY (id);

alter table public.remitos add constraint uq_remitos_numero UNIQUE (tipo, punto_venta, numero);

alter table public.remitos add constraint remitos_pkey PRIMARY KEY (id);

alter table public.remitos_cai add constraint uq_remitos_cai UNIQUE (cai);

alter table public.remitos_cai add constraint remitos_cai_pkey PRIMARY KEY (id);

alter table public.remitos_items add constraint remitos_items_pkey PRIMARY KEY (id);

alter table public.reservas_vehiculos_flota add constraint reservas_vehiculos_flota_pkey PRIMARY KEY (id);

alter table public.revisiones_orden add constraint revisiones_orden_pkey PRIMARY KEY (id);

alter table public.rrhh_clima_encuestas add constraint rrhh_clima_encuestas_pkey PRIMARY KEY (id);

alter table public.rrhh_clima_preguntas add constraint rrhh_clima_preguntas_pkey PRIMARY KEY (id);

alter table public.rrhh_clima_respuestas add constraint rrhh_clima_respuestas_pkey PRIMARY KEY (id);

alter table public.rrhh_clima_respuestas add constraint rrhh_clima_respuestas_token_pregunta_uq UNIQUE (id_pregunta, token_anon);

alter table public.rrhh_doc_items add constraint rrhh_doc_items_lote_usuario_uq UNIQUE (id_lote, id_usuario);

alter table public.rrhh_doc_items add constraint rrhh_doc_items_pkey PRIMARY KEY (id);

alter table public.rrhh_doc_lotes add constraint rrhh_doc_lotes_pkey PRIMARY KEY (id);

alter table public.rrhh_eventos_laborales add constraint rrhh_eventos_laborales_pkey PRIMARY KEY (id);

alter table public.rrhh_facial_descriptores add constraint rrhh_facial_descriptores_pkey PRIMARY KEY (id);

alter table public.rrhh_facial_fotos_extra add constraint rrhh_facial_fotos_extra_pkey PRIMARY KEY (id);

alter table public.rrhh_facial_fotos_extra add constraint uq_rrhh_facial_fotos_extra_usuario_key UNIQUE (id_usuario, foto_key);

alter table public.rrhh_facial_indice_meta add constraint rrhh_facial_indice_meta_pkey PRIMARY KEY (id);

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_periodo_key UNIQUE (periodo);

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_pkey PRIMARY KEY (id);

alter table public.rrhh_libro_sueldos_items add constraint rrhh_libro_sueldos_items_libro_usuario_uq UNIQUE (id_libro, id_usuario);

alter table public.rrhh_libro_sueldos_items add constraint rrhh_libro_sueldos_items_pkey PRIMARY KEY (id);

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_pkey PRIMARY KEY (id);

alter table public.rrhh_liquidacion_lineas add constraint rrhh_liquidacion_lineas_pkey PRIMARY KEY (id);

alter table public.rrhh_liquidacion_lineas add constraint rrhh_liquidacion_lineas_periodo_usuario_uq UNIQUE (id_periodo, id_usuario);

alter table public.rrhh_liquidacion_pagos add constraint rrhh_liquidacion_pagos_pkey PRIMARY KEY (id);

alter table public.rrhh_liquidacion_periodos add constraint rrhh_liquidacion_periodos_periodo_uq UNIQUE (periodo);

alter table public.rrhh_liquidacion_periodos add constraint rrhh_liquidacion_periodos_pkey PRIMARY KEY (id);

alter table public.rrhh_medicina_registros add constraint rrhh_medicina_registros_pkey PRIMARY KEY (id);

alter table public.rrhh_novedades add constraint rrhh_novedades_pkey PRIMARY KEY (id);

alter table public.rrhh_onboarding_instancias add constraint rrhh_onboarding_instancias_pkey PRIMARY KEY (id);

alter table public.rrhh_onboarding_instancias add constraint rrhh_onboarding_instancias_usuario_uq UNIQUE (id_usuario);

alter table public.rrhh_onboarding_items add constraint rrhh_onboarding_items_pkey PRIMARY KEY (id);

alter table public.rrhh_onboarding_plantillas add constraint rrhh_onboarding_plantillas_pkey PRIMARY KEY (id);

alter table public.rrhh_onboarding_progreso add constraint rrhh_onboarding_progreso_uq UNIQUE (id_instancia, id_item);

alter table public.rrhh_onboarding_progreso add constraint rrhh_onboarding_progreso_pkey PRIMARY KEY (id);

alter table public.rrhh_postulaciones add constraint rrhh_postulaciones_pkey PRIMARY KEY (id);

alter table public.rrhh_puestos add constraint rrhh_puestos_pkey PRIMARY KEY (id);

alter table public.rrhh_reloj_reportes_semanales add constraint rrhh_reloj_reportes_semanales_pkey PRIMARY KEY (id);

alter table public.rrhh_reloj_tablet_marcaciones add constraint rrhh_reloj_tablet_marcaciones_pkey PRIMARY KEY (id);

alter table public.rrhh_sabado_medio add constraint rrhh_sabado_medio_pkey PRIMARY KEY (id_usuario);

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_pkey PRIMARY KEY (id);

alter table public.rrhh_sueldo_fichas add constraint rrhh_sueldo_fichas_pkey PRIMARY KEY (id_usuario);

alter table public.rrhh_turnos_rotacion add constraint rrhh_turnos_rotacion_pkey PRIMARY KEY (id);

alter table public.rrhh_turnos_rotacion_asignados add constraint rrhh_turnos_rotacion_asignados_pkey PRIMARY KEY (id);

alter table public.rrhh_turnos_rotacion_slots add constraint rrhh_turnos_rotacion_slots_pkey PRIMARY KEY (id);

alter table public.rrhh_turnos_rotacion_slots add constraint rrhh_turnos_rotacion_slots_id_rotacion_dia_offset_key UNIQUE (id_rotacion, dia_offset);

alter table public.rrhh_vacaciones_ajustes add constraint rrhh_vacaciones_ajustes_pkey PRIMARY KEY (id);

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_id_nota_credito_key UNIQUE (id_nota_credito);

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_pkey PRIMARY KEY (id);

alter table public.saldos_favor_movimientos add constraint saldos_favor_movimientos_pkey PRIMARY KEY (id);

alter table public.sectores add constraint sectores_pkey PRIMARY KEY (id);

alter table public.sectores add constraint sectores_nombre_key UNIQUE (nombre);

alter table public.seguimientos_venta add constraint seguimientos_venta_pkey PRIMARY KEY (id);

alter table public.smart_alerts add constraint smart_alerts_pkey PRIMARY KEY (id);

alter table public.solicitudes_alta_cliente add constraint solicitudes_alta_cliente_pkey PRIMARY KEY (id);

alter table public.solicitudes_atencion_chat add constraint solicitudes_atencion_chat_pkey PRIMARY KEY (id);

alter table public.solicitudes_permisos add constraint solicitudes_permisos_pkey PRIMARY KEY (id);

alter table public.stats_cache add constraint stats_cache_pkey PRIMARY KEY (id);

alter table public.stats_cache add constraint cache_key_unique UNIQUE (cache_key);

alter table public.stock_depositos add constraint stock_depositos_pkey PRIMARY KEY (id);

alter table public.stock_depositos add constraint stock_depositos_codigo_unique UNIQUE (codigo);

alter table public.stock_movimientos add constraint stock_movimientos_pkey PRIMARY KEY (id);

alter table public.stock_saldo_deposito add constraint stock_saldo_deposito_pkey PRIMARY KEY (id);

alter table public.stock_saldo_deposito add constraint stock_saldo_deposito_unique UNIQUE (id_articulo_stock, id_deposito);

alter table public.subcategorias_articulos add constraint subcategorias_articulos_categoria_subcategoria_key UNIQUE (categoria, subcategoria);

alter table public.subcategorias_articulos add constraint subcategorias_articulos_pkey PRIMARY KEY (id);

alter table public.tarea_subitems add constraint tarea_subitems_pkey PRIMARY KEY (id);

alter table public.tareas add constraint tareas_pkey PRIMARY KEY (id);

alter table public.tiempo_trabajo add constraint tiempo_trabajo_pkey PRIMARY KEY (id);

alter table public.totem_impresion_checkouts add constraint totem_impresion_checkouts_pkey PRIMARY KEY (id);

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_pkey PRIMARY KEY (id);

alter table public.totem_qr_upload_sessions add constraint totem_qr_upload_sessions_pkey PRIMARY KEY (id);

alter table public.trending_metrics add constraint unique_metric_date UNIQUE (fecha, metrica, categoria, subcategoria);

alter table public.trending_metrics add constraint trending_metrics_pkey PRIMARY KEY (id);

alter table public.turnos add constraint turnos_id_usuario_fecha_key UNIQUE (id_usuario, fecha);

alter table public.turnos add constraint turnos_pkey PRIMARY KEY (id);

alter table public.user_notifications add constraint user_notifications_pkey PRIMARY KEY (id);

alter table public.usuario_sectores add constraint usuario_sectores_pkey PRIMARY KEY (id);

alter table public.usuario_sectores add constraint unique_usuario_sector UNIQUE (usuario_id, sector_id);

alter table public.usuarios add constraint usuarios_pkey PRIMARY KEY (id);

alter table public.usuarios add constraint usuarios_nombre_key UNIQUE (nombre);

alter table public.usuarios_bajas_log add constraint usuarios_bajas_log_pkey PRIMARY KEY (id);

alter table public.vehiculos add constraint vehiculos_pkey PRIMARY KEY (id);

alter table public.vehiculos add constraint vehiculos_nombre_key UNIQUE (nombre);

alter table public.venta_cobros add constraint venta_cobros_pkey PRIMARY KEY (id);

alter table public.ventas add constraint ventas_pkey PRIMARY KEY (id);

alter table public.ventas add constraint ventas_numero_venta_key UNIQUE (numero_venta);

alter table public.ventas_actividades add constraint ventas_actividades_pkey PRIMARY KEY (id);

alter table public.ventas_auditoria add constraint ventas_auditoria_pkey PRIMARY KEY (id);

alter table public.ventas_campana_destinatarios add constraint ventas_campana_destinatarios_pkey PRIMARY KEY (id);

alter table public.ventas_campanas add constraint ventas_campanas_pkey PRIMARY KEY (id);

alter table public.ventas_items add constraint ventas_items_pkey PRIMARY KEY (id);

alter table public.ventas_metas add constraint ventas_metas_pkey PRIMARY KEY (id);

alter table public.ventas_tareas_ia add constraint ventas_tareas_ia_pkey PRIMARY KEY (id);

alter table public.ventas_tareas_ia add constraint ventas_tareas_ia_clave_key UNIQUE (clave);

alter table public.work_pool_job_events add constraint work_pool_job_events_pkey PRIMARY KEY (id);

alter table public.work_pool_jobs add constraint work_pool_jobs_pkey PRIMARY KEY (id);

alter table public.work_pool_ledger add constraint work_pool_ledger_pkey PRIMARY KEY (id);

alter table public.work_pool_operario_notas add constraint work_pool_operario_notas_pkey PRIMARY KEY (id);

alter table public.work_pool_pricing_rules add constraint work_pool_pricing_rules_pkey PRIMARY KEY (id);

alter table public.work_pool_pricing_rules add constraint work_pool_pricing_rules_sector_codigo_key UNIQUE (sector, codigo);

alter table public.work_pool_profiles add constraint work_pool_profiles_pkey PRIMARY KEY (id);

alter table public.work_pool_profiles add constraint work_pool_profiles_id_usuario_sector_key UNIQUE (id_usuario, sector);

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_pkey PRIMARY KEY (id);

alter table public.work_pool_valoraciones add constraint work_pool_valoraciones_pkey PRIMARY KEY (id);

alter table public.alertas_enviadas add constraint alertas_enviadas_tipo_alerta_check CHECK ((tipo_alerta = ANY (ARRAY['estancada'::text, 'plazo'::text])));

alter table public.alertas_vencimiento add constraint alertas_vencimiento_tipo_alerta_check CHECK (((tipo_alerta)::text = ANY (ARRAY[('3_dias'::character varying)::text, ('1_dia'::character varying)::text, ('vencida'::character varying)::text])));

alter table public.articulos_empresa add constraint articulos_empresa_modo_venta_check CHECK ((modo_venta = ANY (ARRAY['compra'::text, 'cotizacion'::text, 'ambos'::text])));

alter table public.articulos_empresa_composicion add constraint articulos_empresa_composicion_cantidad_check CHECK ((cantidad > (0)::numeric));

alter table public.asientos_contables add constraint asientos_contables_tipo_asiento_check CHECK (((tipo_asiento)::text = ANY ((ARRAY['Manual'::character varying, 'Automático'::character varying, 'Facturación'::character varying, 'Compra'::character varying, 'Pago'::character varying, 'Cobro'::character varying, 'Ajuste'::character varying])::text[])));

alter table public.asientos_contables add constraint asientos_contables_estado_check CHECK (((estado)::text = ANY ((ARRAY['Borrador'::character varying, 'Contabilizado'::character varying, 'Anulado'::character varying])::text[])));

alter table public.asientos_contables add constraint check_partida_doble CHECK ((total_debe = total_haber));

alter table public.asientos_detalle add constraint check_debe_haber CHECK ((((debe > (0)::numeric) AND (haber = (0)::numeric)) OR ((debe = (0)::numeric) AND (haber > (0)::numeric))));

alter table public.atencion_conversaciones add constraint atencion_conversaciones_estado_check CHECK ((estado = ANY (ARRAY['abierto'::text, 'en_curso'::text, 'cerrado'::text])));

alter table public.atencion_reclamos add constraint atencion_reclamos_prioridad_check CHECK ((prioridad = ANY (ARRAY['baja'::text, 'media'::text, 'alta'::text])));

alter table public.atencion_reclamos add constraint atencion_reclamos_estado_check CHECK ((estado = ANY (ARRAY['nuevo'::text, 'en_revision'::text, 'resuelto'::text, 'cerrado'::text])));

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_edad_check CHECK (((edad >= 12) AND (edad <= 110)));

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_lng_check CHECK (((lng >= ('-180'::integer)::double precision) AND (lng <= (180)::double precision)));

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_lat_check CHECK (((lat >= ('-90'::integer)::double precision) AND (lat <= (90)::double precision)));

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_sexo_check CHECK ((sexo = ANY (ARRAY['f'::text, 'm'::text, 'x'::text, 'prefiero_no_decir'::text])));

alter table public.atencion_satisfaccion_encuestas add constraint atencion_satisfaccion_encuestas_rating_check CHECK (((rating >= 1) AND (rating <= 5)));

alter table public.atencion_satisfaccion_entrega add constraint atencion_satisfaccion_entrega_rating_check CHECK (((rating >= 1) AND (rating <= 5)));

alter table public.atenciones_mostrador add constraint atenciones_mostrador_tipo_check CHECK ((tipo = ANY (ARRAY['virtual'::text, 'consulta'::text, 'venta'::text])));

alter table public.briefs_publicos add constraint briefs_publicos_material_logo_check CHECK ((material_logo = ANY (ARRAY['si_pdf_eps_ai'::text, 'si_solo_imagen'::text, 'no'::text, 'necesito_diseno'::text])));

alter table public.briefs_publicos add constraint briefs_publicos_material_textos_check CHECK ((material_textos = ANY (ARRAY['si_definitivos'::text, 'no'::text, 'necesito_redacten'::text])));

alter table public.briefs_publicos add constraint briefs_publicos_material_imagenes_check CHECK ((material_imagenes = ANY (ARRAY['si_material_propio'::text, 'no'::text, 'usar_banco_imagenes'::text])));

alter table public.cafes_registros add constraint cafes_registros_precio_check CHECK ((precio >= (0)::numeric));

alter table public.carritos_clientes_items add constraint carritos_clientes_items_cantidad_check CHECK (((cantidad > 0) AND (cantidad <= 999)));

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_haber_check CHECK ((haber >= (0)::numeric));

alter table public.cc_cuenta_movimientos add constraint cc_mov_debe_o_haber CHECK ((((debe > (0)::numeric) AND (haber = (0)::numeric)) OR ((haber > (0)::numeric) AND (debe = (0)::numeric)) OR (tipo = 'ajuste'::text)));

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_tipo_check CHECK ((tipo = ANY (ARRAY['venta'::text, 'pago'::text, 'ajuste'::text, 'interes'::text])));

alter table public.cc_cuenta_movimientos add constraint cc_cuenta_movimientos_debe_check CHECK ((debe >= (0)::numeric));

alter table public.chat_rooms add constraint chat_rooms_tipo_check CHECK ((tipo = ANY (ARRAY['publico'::text, 'privado'::text])));

alter table public.clasificaciones_ia add constraint clasificaciones_ia_fuente_check CHECK ((fuente = ANY (ARRAY['catalogo'::text, 'regla'::text, 'ia'::text, 'manual'::text])));

alter table public.clasificaciones_ia add constraint clasificaciones_ia_tipo_check CHECK ((tipo = ANY (ARRAY['rubro_venta_item'::text, 'motivo_falla_entrega'::text])));

alter table public.clientes add constraint clientes_condicion_iva_check CHECK (((condicion_iva IS NULL) OR (condicion_iva = ANY (ARRAY['Responsable Inscripto'::text, 'Monotributista'::text, 'Exento'::text, 'Consumidor Final'::text, 'No Responsable'::text]))));

alter table public.comisiones_config add constraint comisiones_config_base_check CHECK ((base = ANY (ARRAY['neto'::text, 'total'::text])));

alter table public.comisiones_config add constraint comisiones_config_id_check CHECK ((id = 1));

alter table public.comisiones_config add constraint comisiones_config_momento_check CHECK ((momento = ANY (ARRAY['cobro'::text, 'venta'::text, 'factura'::text])));

alter table public.comisiones_config add constraint comisiones_config_porcentaje_default_check CHECK (((porcentaje_default >= (0)::numeric) AND (porcentaje_default <= (100)::numeric)));

alter table public.comisiones_config add constraint comisiones_config_alicuota_iva_check CHECK (((alicuota_iva >= (0)::numeric) AND (alicuota_iva < (100)::numeric)));

alter table public.comisiones_liquidaciones add constraint comisiones_liquidaciones_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'aprobada'::text, 'pagada'::text, 'anulada'::text])));

alter table public.comisiones_vendedores add constraint comisiones_vendedores_porcentaje_check CHECK (((porcentaje >= (0)::numeric) AND (porcentaje <= (100)::numeric)));

alter table public.comisiones_ventas add constraint comisiones_ventas_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'parcial'::text, 'liquidada'::text, 'anulada'::text])));

alter table public.conciliacion_mp_sessions add constraint conciliacion_mp_sessions_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'ready'::text, 'error'::text])));

alter table public.conciliacion_plotai_reportes add constraint conciliacion_plotai_reportes_estado_check CHECK ((estado = ANY (ARRAY['saldado'::text, 'incongruencias'::text])));

alter table public.configuracion_afip add constraint configuracion_afip_webservice_check CHECK (((webservice)::text = ANY ((ARRAY['wsfev1'::character varying, 'wsmtxca'::character varying, 'wsfexv1'::character varying])::text[])));

alter table public.configuracion_afip add constraint configuracion_afip_ambiente_check CHECK (((ambiente)::text = ANY ((ARRAY['Testing'::character varying, 'Homologación'::character varying, 'Producción'::character varying])::text[])));

alter table public.configuracion_condiciones_venta add constraint configuracion_condiciones_venta_id_check CHECK ((id = 1));

alter table public.configuracion_precios_ventas add constraint configuracion_precios_ventas_id_check CHECK ((id = 1));

alter table public.control_caja_arqueos add constraint control_caja_arqueos_estado_arqueo_check CHECK (((estado_arqueo IS NULL) OR (estado_arqueo = ANY (ARRAY['correcto'::text, 'sobrante'::text, 'faltante'::text]))));

alter table public.control_caja_cierres add constraint control_caja_cierres_estado_check CHECK ((estado = ANY (ARRAY['OK'::text, 'REVISAR'::text])));

alter table public.control_caja_cierres add constraint control_caja_cierres_estado_cierre_check CHECK ((estado_cierre = ANY (ARRAY['abierto'::text, 'cerrado'::text, 'observado'::text, 'anulado'::text])));

alter table public.control_caja_concil_banco add constraint control_caja_concil_banco_estado_check CHECK ((estado = ANY (ARRAY['OK'::text, 'REVISAR'::text])));

alter table public.control_caja_concil_mp add constraint control_caja_concil_mp_estado_check CHECK ((estado = ANY (ARRAY['OK'::text, 'REVISAR'::text])));

alter table public.control_caja_diferencias add constraint control_caja_diferencias_estado_check CHECK ((estado = ANY (ARRAY['Pendiente'::text, 'Resuelto'::text])));

alter table public.control_caja_diferencias add constraint control_caja_diferencias_tipo_check CHECK ((tipo = ANY (ARRAY['Faltante'::text, 'Sobrante'::text])));

alter table public.control_caja_egreso_solicitudes add constraint control_caja_egreso_solicitudes_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'aprobado'::text, 'rechazado'::text])));

alter table public.control_caja_movimientos add constraint control_caja_movimientos_subtipo_pase_check CHECK (((subtipo_pase IS NULL) OR (subtipo_pase = ANY (ARRAY['fondo'::text, 'resto_admin'::text, 'libre'::text]))));

alter table public.control_caja_movimientos add constraint control_caja_movimientos_tipo_movimiento_check CHECK (((tipo_movimiento IS NULL) OR (tipo_movimiento = ANY (ARRAY['ingreso'::text, 'egreso'::text, 'traspaso'::text, 'ajuste'::text]))));

alter table public.control_caja_movimientos add constraint control_caja_movimientos_origen_importacion_check CHECK ((origen_importacion = ANY (ARRAY['manual'::text, 'excel'::text, 'planilla_pdf'::text, 'comprobante'::text, 'plotlab_venta'::text])));

alter table public.control_caja_traspasos add constraint control_caja_traspasos_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'confirmado'::text, 'anulado'::text])));

alter table public.control_caja_traspasos add constraint control_caja_traspasos_cajas_distintas CHECK ((caja_origen_slug <> caja_destino_slug));

alter table public.costos_op add constraint costos_op_tipo_costo_check CHECK (((tipo_costo)::text = ANY ((ARRAY['Materiales'::character varying, 'Mano de Obra'::character varying, 'Gastos Generales'::character varying, 'Subcontratación'::character varying, 'Otros'::character varying])::text[])));

alter table public.cuentas_por_cobrar add constraint cuentas_por_cobrar_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Parcial'::character varying, 'Pagado'::character varying, 'Vencido'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.cuentas_por_pagar add constraint cuentas_por_pagar_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Parcial'::character varying, 'Pagado'::character varying, 'Vencido'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.envios_archivos_qr add constraint envios_archivos_qr_estado_check CHECK ((estado = ANY (ARRAY['nuevo'::text, 'recibido'::text, 'archivado'::text])));

alter table public.erp_alertas_cxp add constraint erp_alertas_cxp_nivel_check CHECK (((nivel)::text = ANY (ARRAY[('proximo'::character varying)::text, ('vencido'::character varying)::text])));

alter table public.erp_asientos_modelo add constraint erp_asientos_modelo_tipo_asiento_check CHECK ((tipo_asiento = ANY (ARRAY['Manual'::text, 'Automático'::text, 'Facturación'::text, 'Compra'::text, 'Pago'::text, 'Cobro'::text, 'Ajuste'::text])));

alter table public.erp_asientos_modelo_detalle add constraint erp_asientos_modelo_detalle_lado_check CHECK ((lado = ANY (ARRAY['Debe'::text, 'Haber'::text])));

alter table public.erp_asientos_modelo_detalle add constraint erp_asientos_modelo_detalle_porcentaje_check CHECK ((porcentaje > (0)::numeric));

alter table public.erp_cheques add constraint erp_cheques_importe_check CHECK ((importe > (0)::numeric));

alter table public.erp_cheques add constraint erp_cheques_tipo_check CHECK ((tipo = ANY (ARRAY['Tercero'::text, 'Propio'::text])));

alter table public.erp_cheques add constraint erp_cheques_estado_check CHECK ((estado = ANY (ARRAY['En cartera'::text, 'Depositado'::text, 'Endosado'::text, 'Cobrado'::text, 'Rechazado'::text, 'Emitido'::text, 'Entregado'::text, 'Debitado'::text, 'Anulado'::text])));

alter table public.erp_clientes_relacionados add constraint erp_clientes_relacionados_distintos CHECK ((id_cliente_principal <> id_cliente_relacionado));

alter table public.erp_cobradores add constraint erp_cobradores_comision_pct_check CHECK (((comision_pct >= (0)::numeric) AND (comision_pct <= (100)::numeric)));

alter table public.erp_compromisos add constraint erp_compromisos_tipo_check CHECK ((tipo = ANY (ARRAY['Cheque'::text, 'E-cheq'::text, 'Pagaré'::text, 'Préstamo'::text, 'Plan de pagos'::text, 'Tarjeta'::text, 'Otro'::text])));

alter table public.erp_compromisos add constraint erp_compromisos_contraparte_tipo_check CHECK ((contraparte_tipo = ANY (ARRAY['cliente'::text, 'proveedor'::text, 'otro'::text])));

alter table public.erp_compromisos add constraint erp_compromisos_dias_aviso_check CHECK (((dias_aviso >= 0) AND (dias_aviso <= 90)));

alter table public.erp_compromisos add constraint erp_compromisos_sentido_check CHECK ((sentido = ANY (ARRAY['cobrar'::text, 'pagar'::text])));

alter table public.erp_compromisos_vencimientos add constraint erp_compromisos_vencimientos_importe_check CHECK ((importe > (0)::numeric));

alter table public.erp_compromisos_vencimientos add constraint erp_compromisos_vencimientos_estado_check CHECK ((estado = ANY (ARRAY['Pendiente'::text, 'Cumplido'::text, 'Anulado'::text])));

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_frecuencia_check CHECK ((frecuencia = ANY (ARRAY['mensual'::text, 'bimestral'::text, 'trimestral'::text, 'semestral'::text, 'anual'::text])));

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_monto_check CHECK ((monto >= (0)::numeric));

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_mes_fin_check CHECK (((mes_fin IS NULL) OR (mes_fin ~ '^\d{4}-(0[1-9]|1[0-2])$'::text)));

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_mes_inicio_check CHECK ((mes_inicio ~ '^\d{4}-(0[1-9]|1[0-2])$'::text));

alter table public.erp_gastos_fijos add constraint erp_gastos_fijos_dia_vencimiento_check CHECK (((dia_vencimiento >= 1) AND (dia_vencimiento <= 31)));

alter table public.erp_indices_inflacion add constraint erp_indices_inflacion_indice_check CHECK ((indice > (0)::numeric));

alter table public.erp_liquidaciones_iva add constraint erp_liquidaciones_iva_estado_check CHECK ((estado = ANY (ARRAY['Abierta'::text, 'Cerrada'::text, 'Presentada'::text])));

alter table public.erp_periodos_contables add constraint erp_periodos_contables_estado_check CHECK ((estado = ANY (ARRAY['Abierto'::text, 'Cerrado'::text])));

alter table public.erp_presupuestos add constraint erp_presupuestos_anio_check CHECK (((anio >= 2000) AND (anio <= 2100)));

alter table public.erp_presupuestos add constraint erp_presupuestos_monto_check CHECK ((monto >= (0)::numeric));

alter table public.erp_presupuestos add constraint erp_presupuestos_tipo_check CHECK ((tipo = ANY (ARRAY['ingreso'::text, 'gasto'::text])));

alter table public.erp_presupuestos add constraint erp_presupuestos_categoria_check CHECK ((length(TRIM(BOTH FROM categoria)) > 0));

alter table public.erp_presupuestos add constraint erp_presupuestos_mes_check CHECK (((mes >= 1) AND (mes <= 12)));

alter table public.erp_retenciones add constraint erp_retenciones_naturaleza_check CHECK ((naturaleza = ANY (ARRAY['Retención'::text, 'Percepción'::text])));

alter table public.erp_retenciones add constraint erp_retenciones_impuesto_check CHECK ((impuesto = ANY (ARRAY['Ganancias'::text, 'IVA'::text, 'IIBB'::text, 'SUSS'::text, 'SIRCREB'::text, 'SIRTAC'::text, 'Municipal'::text, 'Otro'::text])));

alter table public.erp_retenciones add constraint erp_retenciones_tercero_tipo_check CHECK ((tercero_tipo = ANY (ARRAY['Proveedor'::text, 'Cliente'::text, 'Otro'::text])));

alter table public.erp_retenciones add constraint erp_retenciones_estado_check CHECK ((estado = ANY (ARRAY['Vigente'::text, 'Anulada'::text])));

alter table public.erp_retenciones add constraint erp_retenciones_sentido_check CHECK ((sentido = ANY (ARRAY['Efectuada'::text, 'Sufrida'::text])));

alter table public.erp_retenciones add constraint erp_retenciones_importe_check CHECK ((importe >= (0)::numeric));

alter table public.facturas_compra add constraint facturas_compra_letra_check CHECK (((letra)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying, 'C'::character varying])::text[])));

alter table public.facturas_compra add constraint facturas_compra_tipo_comprobante_check CHECK (((tipo_comprobante)::text = ANY ((ARRAY['Factura'::character varying, 'Nota de Crédito'::character varying, 'Nota de Débito'::character varying])::text[])));

alter table public.facturas_venta add constraint facturas_venta_tipo_comprobante_check CHECK (((tipo_comprobante)::text = ANY ((ARRAY['Factura A'::character varying, 'Factura B'::character varying, 'Factura C'::character varying, 'Nota de Crédito A'::character varying, 'Nota de Crédito B'::character varying, 'Nota de Crédito C'::character varying, 'Nota de Débito A'::character varying, 'Nota de Débito B'::character varying, 'Nota de Débito C'::character varying])::text[])));

alter table public.facturas_venta add constraint facturas_venta_periodo_servicio_check CHECK (((fecha_servicio_desde IS NULL) OR (fecha_servicio_hasta IS NULL) OR (fecha_servicio_desde <= fecha_servicio_hasta)));

alter table public.facturas_venta add constraint facturas_venta_concepto_check CHECK ((concepto = ANY (ARRAY[1, 2, 3])));

alter table public.facturas_venta add constraint facturas_venta_estado_check CHECK (((estado)::text = ANY ((ARRAY['Borrador'::character varying, 'Emitida'::character varying, 'Anulada'::character varying, 'Cancelada'::character varying])::text[])));

alter table public.facturas_venta add constraint facturas_venta_cliente_condicion_iva_check CHECK (((cliente_condicion_iva)::text = ANY ((ARRAY['Responsable Inscripto'::character varying, 'Monotributista'::character varying, 'Exento'::character varying, 'Consumidor Final'::character varying, 'No Responsable'::character varying])::text[])));

alter table public.impresora_uso add constraint impresora_uso_estado_check CHECK (((estado)::text = ANY ((ARRAY['En Proceso'::character varying, 'Completado'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.impresoras add constraint impresoras_estado_check CHECK (((estado)::text = ANY ((ARRAY['Disponible'::character varying, 'En Uso'::character varying, 'Mantenimiento'::character varying, 'Fuera de Servicio'::character varying])::text[])));

alter table public.inventario_sector add constraint inventario_sector_sector_check CHECK ((sector = ANY (ARRAY['Taller de Imprenta'::text, 'Mostrador'::text])));

alter table public.libro_actas_sectores add constraint libro_actas_sectores_tipo_novedad_check CHECK ((tipo_novedad = ANY (ARRAY['general'::text, 'problema'::text, 'mejora'::text, 'incidente'::text, 'reunion'::text, 'capacitacion'::text, 'otro'::text])));

alter table public.menu_descuentos_beneficio_comida add constraint menu_descuentos_beneficio_comida_monto_check CHECK ((monto > 0));

alter table public.menu_intercambios_turno add constraint menu_intercambios_turno_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'aceptada'::text, 'rechazada'::text, 'cancelada'::text])));

alter table public.menu_intercambios_turno add constraint menu_intercambios_distintos CHECK ((id_solicita <> id_destino));

alter table public.menu_selecciones add constraint menu_selecciones_turno_almuerzo_check CHECK ((turno_almuerzo = ANY (ARRAY[1, 2, 3])));

alter table public.metalurgica_inventario_herramientas add constraint metalurgica_inventario_herramientas_umbral_minimo_check CHECK ((umbral_minimo >= 0));

alter table public.metalurgica_inventario_herramientas add constraint metalurgica_inventario_herramientas_estado_check CHECK ((estado = ANY (ARRAY['ok'::text, 'reparacion'::text, 'fuera'::text, 'baja'::text])));

alter table public.metalurgica_inventario_herramientas add constraint metalurgica_inventario_herramientas_cantidad_check CHECK ((cantidad >= 0));

alter table public.movimientos_bancarios add constraint movimientos_bancarios_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Ingreso'::character varying, 'Egreso'::character varying])::text[])));

alter table public.mp_checkouts add constraint mp_checkouts_amount_check CHECK ((amount >= (1)::numeric));

alter table public.mp_checkouts add constraint mp_checkouts_tipo_check CHECK ((tipo = ANY (ARRAY['venta'::text, 'pedido_portal'::text])));

alter table public.mp_checkouts add constraint mp_checkouts_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'procesado'::text, 'expirado'::text])));

alter table public.oportunidades_venta add constraint oportunidades_venta_probabilidad_cierre_check CHECK (((probabilidad_cierre >= 0) AND (probabilidad_cierre <= 100)));

alter table public.oportunidades_venta add constraint oportunidades_venta_etapa_check CHECK (((etapa)::text = ANY ((ARRAY['Prospecto'::character varying, 'Calificación'::character varying, 'Propuesta'::character varying, 'Negociación'::character varying, 'Cerrado'::character varying, 'Perdido'::character varying])::text[])));

alter table public.orden_lineas_m2 add constraint orden_lineas_m2_metros_cuadrados_check CHECK ((metros_cuadrados >= (0)::numeric));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_sector_check CHECK (((sector IS NULL) OR (sector = ANY (ARRAY['Claude'::text, 'Diseño Gráfico'::text, 'Diseño en Proceso'::text, 'En Espera'::text, 'Imprenta (Área de Impresión)'::text, 'Taller de Imprenta'::text, 'Taller Gráfico'::text, 'Instalaciones'::text, 'Metalúrgica'::text, 'Mostrador'::text, 'Caja'::text, 'Finalizado en Taller'::text, 'Almacén de Entrega'::text, 'Visitas a coordinar'::text, 'Asesor Técnico'::text, 'Presupuestos'::text, 'Armados/Enviados'::text, 'No Aprobados'::text, 'Finalizado'::text]))));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_material_imagenes_check CHECK ((material_imagenes = ANY (ARRAY['si_material_propio'::text, 'no'::text, 'usar_banco_imagenes'::text])));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_complejidad_check CHECK ((complejidad = ANY (ARRAY['Baja'::text, 'Media'::text, 'Alta'::text])));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_material_logo_check CHECK ((material_logo = ANY (ARRAY['si_pdf_eps_ai'::text, 'si_solo_imagen'::text, 'no'::text, 'necesito_diseno'::text])));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_estado_revision_check CHECK ((estado_revision = ANY (ARRAY['pendiente'::text, 'en_revision'::text, 'aprobado'::text, 'requiere_cambios'::text, NULL::text])));

alter table public.ordenes_trabajo add constraint ordenes_trabajo_material_textos_check CHECK ((material_textos = ANY (ARRAY['si_definitivos'::text, 'no'::text, 'necesito_redacten'::text])));

alter table public.pagos add constraint pagos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Parcial'::character varying, 'Completado'::character varying, 'Vencido'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.pagos_cobros add constraint pagos_cobros_metodo_pago_check CHECK (((metodo_pago)::text = ANY ((ARRAY['Efectivo'::character varying, 'Transferencia'::character varying, 'Tarjeta'::character varying, 'Cheque'::character varying, 'Depósito'::character varying, 'Otro'::character varying])::text[])));

alter table public.pagos_cobros add constraint pagos_cobros_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Pago'::character varying, 'Cobro'::character varying])::text[])));

alter table public.pedidos_clientes add constraint pedidos_clientes_estado_check CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'en_revision'::character varying, 'aprobado'::character varying, 'rechazado'::character varying, 'convertido_parcial'::character varying, 'convertido_completo'::character varying, 'cancelado'::character varying])::text[])));

alter table public.pedidos_clientes add constraint pedidos_clientes_tipo_intencion_check CHECK ((tipo_intencion = ANY (ARRAY['compra'::text, 'cotizacion'::text])));

alter table public.pedidos_compras add constraint pedidos_compras_prioridad_check CHECK (((prioridad)::text = ANY ((ARRAY['Baja'::character varying, 'Normal'::character varying, 'Alta'::character varying, 'Urgente'::character varying])::text[])));

alter table public.pedidos_compras add constraint pedidos_compras_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'En Revisión'::character varying, 'Aprobado'::character varying, 'Rechazado'::character varying, 'En Compra'::character varying, 'Completado'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.plan_cuentas add constraint plan_cuentas_nivel_check CHECK (((nivel >= 1) AND (nivel <= 5)));

alter table public.plan_cuentas add constraint plan_cuentas_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Activo'::character varying, 'Pasivo'::character varying, 'Patrimonio'::character varying, 'Ingreso'::character varying, 'Costo'::character varying, 'Gasto'::character varying, 'Cuenta de Orden'::character varying])::text[])));

alter table public.plan_cuentas add constraint plan_cuentas_naturaleza_check CHECK (((naturaleza)::text = ANY ((ARRAY['Deudora'::character varying, 'Acreedora'::character varying])::text[])));

alter table public.plotai_memoria add constraint plotai_memoria_importancia_check CHECK (((importancia >= 1) AND (importancia <= 10)));

alter table public.plotai_memoria add constraint plotai_memoria_tipo_check CHECK ((tipo = ANY (ARRAY['conversacion'::text, 'patron'::text, 'conocimiento'::text, 'preferencia'::text])));

alter table public.presupuestos add constraint presupuestos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Enviado'::character varying, 'Recibido'::character varying, 'Aceptado'::character varying, 'Rechazado'::character varying, 'Vencido'::character varying])::text[])));

alter table public.presupuestos_clientes add constraint presupuestos_clientes_estado_check CHECK (((estado)::text = ANY ((ARRAY['borrador'::character varying, 'enviado'::character varying, 'aceptado'::character varying, 'rechazado'::character varying, 'cancelado'::character varying, 'convertido'::character varying])::text[])));

alter table public.presupuestos_ventas add constraint presupuestos_ventas_estado_check CHECK (((estado)::text = ANY ((ARRAY['borrador'::character varying, 'enviado'::character varying, 'aceptado'::character varying, 'rechazado'::character varying, 'cancelado'::character varying, 'convertido'::character varying])::text[])));

alter table public.presupuestos_ventas add constraint presupuestos_ventas_tipo_lista_precio_check CHECK (((tipo_lista_precio IS NULL) OR ((tipo_lista_precio)::text = ANY ((ARRAY['lista_1'::character varying, 'lista_2'::character varying])::text[]))));

alter table public.proveedores add constraint proveedores_calificacion_check CHECK (((calificacion >= (0)::numeric) AND (calificacion <= (5)::numeric)));

alter table public.pruebas_asignaciones add constraint pruebas_asignaciones_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'en_progreso'::text, 'finalizada'::text, 'vencida'::text])));

alter table public.pruebas_conocimiento add constraint pruebas_conocimiento_tiempo_total_segundos_check CHECK (((tiempo_total_segundos IS NULL) OR (tiempo_total_segundos > 0)));

alter table public.pruebas_conocimiento add constraint pruebas_conocimiento_porcentaje_aprobacion_check CHECK (((porcentaje_aprobacion >= 1) AND (porcentaje_aprobacion <= 100)));

alter table public.pruebas_preguntas add constraint pruebas_preguntas_tiempo_segundos_check CHECK (((tiempo_segundos IS NULL) OR (tiempo_segundos > 0)));

alter table public.pruebas_preguntas add constraint pruebas_preguntas_puntos_check CHECK ((puntos > (0)::numeric));

alter table public.pruebas_preguntas add constraint pruebas_preguntas_tipo_check CHECK ((tipo = ANY (ARRAY['multiple_choice'::text, 'desarrollo'::text, 'verdadero_falso'::text])));

alter table public.pruebas_respuestas add constraint pruebas_respuestas_puntos_obtenidos_check CHECK (((puntos_obtenidos IS NULL) OR (puntos_obtenidos >= (0)::numeric)));

alter table public.registros_salidas_vehiculos add constraint registros_salidas_vehiculos_estado_check CHECK (((estado)::text = ANY ((ARRAY['pendiente_autorizacion'::character varying, 'en_uso'::character varying, 'retrasado'::character varying, 'finalizado'::character varying])::text[])));

alter table public.remitos add constraint remitos_cliente_nombre_check CHECK ((btrim(cliente_nombre) <> ''::text));

alter table public.remitos add constraint remitos_estado_check CHECK ((estado = ANY (ARRAY['Emitido'::text, 'Anulado'::text])));

alter table public.remitos add constraint remitos_numero_check CHECK ((numero > 0));

alter table public.remitos add constraint remitos_punto_venta_check CHECK (((punto_venta >= 1) AND (punto_venta <= 99999)));

alter table public.remitos add constraint remitos_clase_valida CHECK ((clase = ANY (ARRAY['Entrega'::text, 'Devolucion'::text, 'Traslado'::text])));

alter table public.remitos add constraint remitos_r_con_cai CHECK (((tipo <> 'R'::text) OR ((cai IS NOT NULL) AND (cai ~ '^\d{14}$'::text) AND (cai_vencimiento IS NOT NULL))));

alter table public.remitos add constraint remitos_tipo_valido CHECK ((tipo = ANY (ARRAY['X'::text, 'R'::text])));

alter table public.remitos add constraint remitos_traslado_sin_venta CHECK (((clase <> 'Traslado'::text) OR ((id_venta IS NULL) AND (id_op IS NULL))));

alter table public.remitos add constraint remitos_anulado_con_motivo CHECK (((estado <> 'Anulado'::text) OR (btrim(COALESCE(anulado_motivo, ''::text)) <> ''::text)));

alter table public.remitos_cai add constraint remitos_cai_check CHECK ((numero_hasta >= numero_desde));

alter table public.remitos_cai add constraint remitos_cai_numero_desde_check CHECK ((numero_desde > 0));

alter table public.remitos_cai add constraint remitos_cai_cai_check CHECK ((cai ~ '^\d{14}$'::text));

alter table public.remitos_cai add constraint remitos_cai_punto_venta_check CHECK (((punto_venta >= 1) AND (punto_venta <= 9999)));

alter table public.remitos_items add constraint remitos_items_cantidad_check CHECK ((cantidad > (0)::numeric));

alter table public.remitos_items add constraint remitos_items_descripcion_check CHECK ((btrim(descripcion) <> ''::text));

alter table public.remitos_items add constraint remitos_items_una_fuente CHECK (((id_venta_item IS NULL) OR (id_op_linea IS NULL)));

alter table public.reservas_vehiculos_flota add constraint reservas_flota_horario_coherente CHECK ((hora_desde <= hora_hasta));

alter table public.reservas_vehiculos_flota add constraint reservas_vehiculos_flota_estado_check CHECK ((estado = ANY (ARRAY['pendiente_aprobacion'::text, 'aprobada'::text, 'rechazada'::text, 'cancelada'::text])));

alter table public.revisiones_orden add constraint revisiones_orden_estado_revision_check CHECK ((estado_revision = ANY (ARRAY['pendiente'::text, 'en_revision'::text, 'aprobado'::text, 'requiere_cambios'::text])));

alter table public.rrhh_clima_encuestas add constraint rrhh_clima_encuestas_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'activa'::text, 'cerrada'::text])));

alter table public.rrhh_clima_preguntas add constraint rrhh_clima_preguntas_tipo_check CHECK ((tipo = ANY (ARRAY['likert_1_5'::text, 'texto'::text, 'enps'::text])));

alter table public.rrhh_doc_items add constraint rrhh_doc_items_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'firmado'::text, 'rechazado'::text])));

alter table public.rrhh_doc_lotes add constraint rrhh_doc_lotes_periodo_check CHECK ((periodo ~ '^\d{4}-\d{2}$'::text));

alter table public.rrhh_doc_lotes add constraint rrhh_doc_lotes_tipo_check CHECK ((tipo = ANY (ARRAY['recibo_sueldo'::text, 'otro'::text])));

alter table public.rrhh_doc_lotes add constraint rrhh_doc_lotes_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'enviado'::text, 'cerrado'::text])));

alter table public.rrhh_eventos_laborales add constraint rrhh_eventos_laborales_tipo_check CHECK ((tipo = ANY (ARRAY['cambio_puesto'::text, 'reconocimiento'::text, 'sancion'::text, 'reactivacion'::text])));

alter table public.rrhh_facial_descriptores add constraint rrhh_facial_descriptores_descriptor_array CHECK ((jsonb_typeof(descriptor) = 'array'::text));

alter table public.rrhh_facial_indice_meta add constraint rrhh_facial_indice_meta_id_check CHECK ((id = 1));

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_periodo_check CHECK ((periodo ~ '^\d{4}-\d{2}$'::text));

alter table public.rrhh_libro_sueldos add constraint rrhh_libro_sueldos_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'cerrado'::text])));

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_monto_pendiente_check CHECK ((monto_pendiente >= (0)::numeric));

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_tipo_check CHECK ((tipo = ANY (ARRAY['mes_anterior'::text, 'especial'::text, 'arrastre'::text])));

alter table public.rrhh_liquidacion_deudas add constraint rrhh_liquidacion_deudas_monto_check CHECK ((monto > (0)::numeric));

alter table public.rrhh_liquidacion_pagos add constraint rrhh_liquidacion_pagos_monto_check CHECK ((monto > (0)::numeric));

alter table public.rrhh_liquidacion_periodos add constraint rrhh_liquidacion_periodos_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'cerrado'::text])));

alter table public.rrhh_liquidacion_periodos add constraint rrhh_liquidacion_periodos_periodo_fmt CHECK ((periodo ~ '^\d{4}-\d{2}$'::text));

alter table public.rrhh_medicina_registros add constraint rrhh_medicina_registros_tipo_check CHECK ((tipo = ANY (ARRAY['preocupacional'::text, 'periodico'::text, 'egreso'::text, 'accidente'::text, 'otro'::text])));

alter table public.rrhh_medicina_registros add constraint rrhh_medicina_registros_resultado_check CHECK ((resultado = ANY (ARRAY['apto'::text, 'apto_con_restricciones'::text, 'no_apto'::text, 'pendiente'::text])));

alter table public.rrhh_novedades add constraint rrhh_novedades_fechas_ok CHECK ((fecha_hasta >= fecha_desde));

alter table public.rrhh_novedades add constraint rrhh_novedades_grupo_check CHECK ((grupo = ANY (ARRAY['falta'::text, 'tardanza_retiro'::text, 'licencia'::text, 'horas_extra'::text, 'beneficio_comida'::text, 'parte_diario'::text, 'anticipacion_sueldo'::text, 'suspension'::text])));

alter table public.rrhh_onboarding_instancias add constraint rrhh_onboarding_instancias_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'en_curso'::text, 'completo'::text])));

alter table public.rrhh_postulaciones add constraint rrhh_postulaciones_estado_check CHECK ((estado = ANY (ARRAY['nuevo'::text, 'en_revision'::text, 'entrevista'::text, 'oferta'::text, 'ingresado'::text, 'descartado'::text])));

alter table public.rrhh_reloj_reportes_semanales add constraint rrhh_reloj_reportes_periodo_check CHECK ((periodo_hasta >= periodo_desde));

alter table public.rrhh_reloj_tablet_marcaciones add constraint rrhh_reloj_tablet_marcaciones_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['entrada'::character varying, 'salida'::character varying])::text[])));

alter table public.rrhh_sabado_medio add constraint rrhh_sabado_medio_modo_check CHECK ((modo = ANY (ARRAY['todos'::text, 'par'::text, 'impar'::text])));

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'aprobado'::text, 'rechazado'::text, 'cancelado'::text])));

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_horas_check CHECK (((horas > (0)::numeric) AND (horas <= (24)::numeric)));

alter table public.rrhh_solicitudes_he add constraint rrhh_solicitudes_he_tipo_check CHECK ((tipo = ANY (ARRAY['horas_extra_50'::text, 'horas_extra_100'::text])));

alter table public.rrhh_turnos_rotacion add constraint rrhh_turnos_rotacion_ciclo_dias_check CHECK (((ciclo_dias >= 2) AND (ciclo_dias <= 56)));

alter table public.rrhh_turnos_rotacion_slots add constraint rrhh_turnos_rotacion_slots_dia_offset_check CHECK ((dia_offset >= 0));

alter table public.rrhh_vacaciones_ajustes add constraint rrhh_vacaciones_ajustes_anio_check CHECK (((anio >= 2000) AND (anio <= 2100)));

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_monto_check CHECK ((monto > (0)::numeric));

alter table public.saldos_favor_clientes add constraint saldos_favor_clientes_check CHECK (((disponible >= (0)::numeric) AND (disponible <= monto)));

alter table public.saldos_favor_movimientos add constraint saldos_favor_movimientos_tipo_check CHECK ((tipo = ANY (ARRAY['devolucion'::text, 'aplicacion'::text, 'cuenta_corriente'::text])));

alter table public.saldos_favor_movimientos add constraint saldos_favor_movimientos_monto_check CHECK ((monto > (0)::numeric));

alter table public.seguimientos_venta add constraint seguimientos_venta_tipo_seguimiento_check CHECK (((tipo_seguimiento)::text = ANY ((ARRAY['Llamada'::character varying, 'Email'::character varying, 'Reunión'::character varying, 'WhatsApp'::character varying, 'Visita'::character varying, 'Propuesta'::character varying, 'Otro'::character varying])::text[])));

alter table public.smart_alerts add constraint smart_alerts_tipo_alerta_check CHECK ((tipo_alerta = ANY (ARRAY['retraso_predicho'::text, 'sobrecarga_operario'::text, 'cuello_botella'::text, 'eficiencia_baja'::text])));

alter table public.smart_alerts add constraint smart_alerts_prioridad_check CHECK ((prioridad = ANY (ARRAY['baja'::text, 'media'::text, 'alta'::text, 'critica'::text])));

alter table public.solicitudes_alta_cliente add constraint solicitudes_alta_cliente_condicion_iva_check CHECK ((condicion_iva = ANY (ARRAY['Responsable Inscripto'::text, 'Monotributista'::text, 'Exento'::text, 'Consumidor Final'::text, 'No Responsable'::text])));

alter table public.solicitudes_alta_cliente add constraint solicitudes_alta_cliente_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'aceptada'::text, 'rechazada'::text])));

alter table public.solicitudes_atencion_chat add constraint solicitudes_atencion_chat_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'visto'::text, 'contactado'::text, 'cerrado'::text])));

alter table public.stock_movimientos add constraint stock_movimientos_tipo_movimiento_check CHECK (((tipo_movimiento)::text = ANY ((ARRAY['Entrada'::character varying, 'Salida'::character varying, 'Ajuste'::character varying, 'Pedido'::character varying, 'Venta'::character varying, 'Devolución'::character varying])::text[])));

alter table public.tareas add constraint tareas_estado_kanban_check CHECK ((estado_kanban = ANY (ARRAY['Pendiente'::text, 'En Proceso'::text, 'Finalizado'::text])));

alter table public.tiempo_trabajo add constraint tiempo_trabajo_tipo_trabajo_check CHECK ((tipo_trabajo = ANY (ARRAY['diseno'::text, 'revision'::text, 'correccion'::text, 'consulta'::text, 'otro'::text])));

alter table public.totem_impresion_checkouts add constraint totem_impresion_checkouts_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'pagado'::text, 'procesado'::text, 'expirado'::text])));

alter table public.totem_impresion_checkouts add constraint totem_impresion_checkouts_amount_check CHECK ((amount >= (1)::numeric));

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_cantidad_hojas_check CHECK (((cantidad_hojas > 0) AND (cantidad_hojas <= 9999)));

alter table public.totem_impresion_solicitudes add constraint totem_impresion_solicitudes_estado_pago_check CHECK ((estado_pago = ANY (ARRAY['pendiente'::text, 'pagado'::text])));

alter table public.totem_qr_upload_sessions add constraint totem_qr_upload_sessions_estado_check CHECK ((estado = ANY (ARRAY['abierta'::text, 'completada'::text, 'expirada'::text])));

alter table public.usuarios add constraint usuarios_rol_check CHECK ((rol = ANY (ARRAY['administracion'::text, 'gerencia'::text, 'recursos-humanos'::text, 'diseno'::text, 'imprenta'::text, 'taller-grafico'::text, 'instalaciones'::text, 'metalurgica'::text, 'caja'::text, 'mostrador'::text, 'compras'::text, 'asesor-tecnico'::text, 'presupuestos'::text, 'operario-diseno'::text, 'operario-bolsa'::text])));

alter table public.vehiculos add constraint vehiculos_estado_parque_check CHECK ((estado_parque = ANY (ARRAY['disponible'::text, 'fuera_servicio'::text, 'en_taller'::text, 'otro'::text])));

alter table public.venta_cobros add constraint venta_cobros_monto_check CHECK ((monto > (0)::numeric));

alter table public.ventas add constraint ventas_metodo_pago_check CHECK (((metodo_pago IS NULL) OR ((metodo_pago)::text = ANY ((ARRAY['Efectivo'::character varying, 'Transferencia'::character varying, 'Tarjeta'::character varying, 'Cheque'::character varying, 'Cuenta Corriente'::character varying, 'Mercado Pago'::character varying, 'Pago mixto'::character varying, 'Otro'::character varying])::text[]))));

alter table public.ventas add constraint ventas_origen_check CHECK (((origen IS NULL) OR (origen = ANY (ARRAY['claude'::text, 'equipo'::text]))));

alter table public.ventas add constraint ventas_estado_pago_check CHECK (((estado_pago)::text = ANY ((ARRAY['Pendiente'::character varying, 'Parcial'::character varying, 'Pagado'::character varying, 'Cancelado'::character varying])::text[])));

alter table public.ventas_campana_destinatarios add constraint ventas_campana_destinatarios_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'enviado'::text, 'descartado'::text])));

alter table public.ventas_metas add constraint ventas_metas_monto_meta_check CHECK ((monto_meta >= (0)::numeric));

alter table public.ventas_metas add constraint ventas_metas_periodo_check CHECK ((periodo ~ '^\d{4}-\d{2}$'::text));

alter table public.ventas_tareas_ia add constraint ventas_tareas_ia_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'hecha'::text, 'descartada'::text, 'pospuesta'::text, 'resuelta_sola'::text])));

alter table public.work_pool_jobs add constraint work_pool_jobs_prioridad_check CHECK ((prioridad = ANY (ARRAY['baja'::text, 'normal'::text, 'alta'::text, 'urgente'::text])));

alter table public.work_pool_jobs add constraint work_pool_jobs_estado_check CHECK ((estado = ANY (ARRAY['borrador'::text, 'disponible'::text, 'asignado'::text, 'en_curso'::text, 'entregado'::text, 'en_revision'::text, 'aprobado'::text, 'cambios'::text, 'cancelado'::text])));

alter table public.work_pool_jobs add constraint work_pool_jobs_modo_check CHECK ((modo = ANY (ARRAY['bolsa'::text, 'asignado'::text])));

alter table public.work_pool_jobs add constraint work_pool_jobs_sector_check CHECK ((sector = ANY (ARRAY['diseno'::text, 'instalaciones'::text, 'metalurgica'::text])));

alter table public.work_pool_ledger add constraint work_pool_ledger_sector_check CHECK ((sector = ANY (ARRAY['diseno'::text, 'instalaciones'::text, 'metalurgica'::text])));

alter table public.work_pool_ledger add constraint work_pool_ledger_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'confirmado'::text, 'anulado'::text])));

alter table public.work_pool_ledger add constraint work_pool_ledger_tipo_check CHECK ((tipo = ANY (ARRAY['acreditacion'::text, 'pago'::text, 'ajuste'::text, 'reverso'::text])));

alter table public.work_pool_operario_notas add constraint work_pool_operario_notas_tipo_check CHECK ((tipo = ANY (ARRAY['bitacora'::text, 'anotador'::text, 'checklist'::text])));

alter table public.work_pool_pricing_rules add constraint work_pool_pricing_rules_sector_check CHECK ((sector = ANY (ARRAY['diseno'::text, 'instalaciones'::text, 'metalurgica'::text])));

alter table public.work_pool_profiles add constraint work_pool_profiles_sector_check CHECK ((sector = ANY (ARRAY['diseno'::text, 'instalaciones'::text, 'metalurgica'::text])));

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_nivel_check CHECK (((nivel IS NULL) OR (nivel = ANY (ARRAY['estudiante'::text, 'junior'::text, 'semi_senior'::text, 'titulado'::text, 'experto'::text]))));

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_origen_check CHECK ((origen = ANY (ARRAY['formulario'::text, 'rrhh'::text])));

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_rubro_check CHECK (((rubro IS NULL) OR (rubro = ANY (ARRAY['diseno'::text, 'instalaciones'::text, 'metalurgica'::text]))));

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_tipo_check CHECK ((tipo = ANY (ARRAY['diseno'::text, 'bolsa'::text])));

alter table public.work_pool_solicitudes add constraint work_pool_solicitudes_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'aprobada'::text, 'rechazada'::text])));

alter table public.work_pool_valoraciones add constraint work_pool_valoraciones_rating_check CHECK (((rating >= 1) AND (rating <= 5)));

CREATE OR REPLACE FUNCTION public._cc_es_venta_corriente(p_metodo text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT lower(trim(coalesce(p_metodo, ''))) LIKE '%cuenta%corriente%'
    OR trim(coalesce(p_metodo, '')) = 'Cuenta Corriente';
$function$
;

CREATE OR REPLACE FUNCTION public._cc_estado_efectivo(p_estado text, p_alta_completa boolean)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN p_estado IN ('aprobada', 'pendiente', 'rechazada') THEN p_estado
    WHEN coalesce(p_alta_completa, false) THEN 'aprobada'
    ELSE 'pendiente'
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._cc_nivel_desde_score(p_score integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN coalesce(p_score, 0) >= 80 THEN 'excelente'
    WHEN coalesce(p_score, 0) >= 65 THEN 'bueno'
    WHEN coalesce(p_score, 0) >= 50 THEN 'regular'
    WHEN coalesce(p_score, 0) >= 35 THEN 'riesgo'
    ELSE 'critico'
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._cc_notificar_admins_cc(p_title text, p_description text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin record;
BEGIN
  FOR v_admin IN
    SELECT u.id FROM public.usuarios u
    WHERE u.rol IN ('administracion', 'gerencia')
  LOOP
    BEGIN
      INSERT INTO public.user_notifications (user_id, type, title, description, is_read)
      VALUES (v_admin.id, 'info', p_title, p_description, false);
    EXCEPTION WHEN undefined_table THEN
      NULL;
    WHEN OTHERS THEN
      NULL;
    END;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public._cc_usuario_es_admin(p_id_usuario integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_id_usuario
      AND u.rol IN ('administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public._cc_validar_condicion_iva(p text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT public.normalizar_condicion_iva_cliente(p) IS NOT NULL;
$function$
;

CREATE OR REPLACE FUNCTION public._fusionar_try_update_id_cliente(p_table text, p_from integer, p_to integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  EXECUTE format(
    'UPDATE public.%I SET id_cliente = $1 WHERE id_cliente = $2',
    p_table
  )
  USING p_to, p_from;
EXCEPTION
  WHEN undefined_table OR undefined_column OR unique_violation THEN
    NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public._prueba_aplicar_autocalificacion_mc(p_id_asignacion uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.pruebas_respuestas r
  SET puntos_obtenidos = CASE
    WHEN pq.tipo = 'multiple_choice' AND r.opcion_elegida IS NOT NULL AND r.opcion_elegida = pq.indice_correcto
      THEN pq.puntos
    WHEN pq.tipo = 'multiple_choice' THEN 0
    ELSE r.puntos_obtenidos
  END
  FROM public.pruebas_preguntas pq
  WHERE r.id_pregunta = pq.id
    AND r.id_asignacion = p_id_asignacion
    AND pq.tipo = 'multiple_choice';
END;
$function$
;

CREATE OR REPLACE FUNCTION public._prueba_recalcular_asignacion(p_id_asignacion uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id_prueba uuid;
  v_porc integer;
  v_max numeric;
  v_sum numeric;
  v_pending boolean;
BEGIN
  SELECT a.id_prueba INTO v_id_prueba
  FROM public.pruebas_asignaciones a
  WHERE a.id = p_id_asignacion;

  IF v_id_prueba IS NULL THEN
    RETURN;
  END IF;

  SELECT p.porcentaje_aprobacion INTO v_porc
  FROM public.pruebas_conocimiento p
  WHERE p.id = v_id_prueba;

  SELECT COALESCE(SUM(pq.puntos), 0) INTO v_max
  FROM public.pruebas_preguntas pq
  WHERE pq.id_prueba = v_id_prueba;

  SELECT EXISTS (
    SELECT 1
    FROM public.pruebas_respuestas r
    JOIN public.pruebas_preguntas pq ON pq.id = r.id_pregunta
    WHERE r.id_asignacion = p_id_asignacion
      AND pq.tipo = 'desarrollo'
      AND r.puntos_obtenidos IS NULL
  ) INTO v_pending;

  SELECT COALESCE(SUM(r.puntos_obtenidos), 0) INTO v_sum
  FROM public.pruebas_respuestas r
  WHERE r.id_asignacion = p_id_asignacion
    AND r.puntos_obtenidos IS NOT NULL;

  UPDATE public.pruebas_asignaciones
  SET
    puntaje_maximo = v_max,
    puntaje_obtenido = v_sum,
    calificacion_pendiente = v_pending,
    aprobado = CASE
      WHEN v_pending THEN NULL::boolean
      WHEN v_max IS NULL OR v_max <= 0 THEN NULL::boolean
      ELSE ((v_sum / v_max) * 100) >= v_porc::numeric
    END
  WHERE id = p_id_asignacion;
END;
$function$
;

CREATE OR REPLACE FUNCTION public._rrhh_es_gestor_postulaciones(p_usuario_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND COALESCE(u.activo, true) = true
      AND u.rol IN ('recursos-humanos', 'administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public._rrhh_es_gestor_pruebas(p_usuario_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('recursos-humanos', 'administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public._rrhh_metadata_ia_lista(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN p IS NULL OR p = '{}'::jsonb THEN '{}'::jsonb
    ELSE jsonb_strip_nulls(
      jsonb_build_object(
        'resumen', left(nullif(trim(p->>'resumen'), ''), 400),
        'habilidades',
          CASE
            WHEN jsonb_typeof(p->'habilidades') = 'array' THEN p->'habilidades'
            ELSE NULL
          END,
        'score_plot', p->'score_plot',
        'tipo', nullif(p->>'tipo', ''),
        'slug', nullif(p->>'slug', ''),
        'respuestas',
          CASE
            WHEN p->>'tipo' = 'formulario_externo' THEN jsonb_strip_nulls(
              jsonb_build_object(
                'motivacion_plot', left(nullif(p#>>'{respuestas,motivacion_plot}', ''), 400)
              )
            )
            ELSE NULL
          END
      )
    )
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._saldo_favor_tomar(p_id_saldo bigint, p_monto numeric)
 RETURNS saldos_favor_clientes
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_s public.saldos_favor_clientes%ROWTYPE;
BEGIN
  SELECT * INTO v_s FROM public.saldos_favor_clientes WHERE id = p_id_saldo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Saldo a favor % no encontrado', p_id_saldo; END IF;
  IF p_monto IS NULL OR round(p_monto, 2) <= 0 THEN RAISE EXCEPTION 'El monto debe ser mayor a cero'; END IF;
  IF round(p_monto, 2) > v_s.disponible THEN
    RAISE EXCEPTION 'El monto ($%) supera el saldo disponible ($%)', round(p_monto, 2), v_s.disponible;
  END IF;
  UPDATE public.saldos_favor_clientes
  SET disponible = disponible - round(p_monto, 2), updated_at = now()
  WHERE id = p_id_saldo
  RETURNING * INTO v_s;
  RETURN v_s;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.abrir_sesion_plataforma(p_usuario_id integer, p_client_session_id text, p_entry_path text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text, p_ip_address text DEFAULT NULL::text, p_device_info jsonb DEFAULT '{}'::jsonb, p_kind text DEFAULT 'staff'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF p_usuario_id IS NULL OR p_client_session_id IS NULL OR length(trim(p_client_session_id)) = 0 THEN
    RAISE EXCEPTION 'usuario y client_session_id requeridos';
  END IF;

  INSERT INTO public.platform_sessions (
    usuario_id, client_session_id, entry_path, user_agent, ip_address, device_info, kind,
    started_at, last_seen_at
  )
  VALUES (
    p_usuario_id, trim(p_client_session_id), p_entry_path, p_user_agent, p_ip_address,
    COALESCE(p_device_info, '{}'::jsonb), COALESCE(NULLIF(trim(p_kind), ''), 'staff'),
    now(), now()
  )
  ON CONFLICT (usuario_id, client_session_id) WHERE ended_at IS NULL
  DO UPDATE SET
    last_seen_at = now(),
    user_agent = COALESCE(EXCLUDED.user_agent, platform_sessions.user_agent),
    ip_address = COALESCE(EXCLUDED.ip_address, platform_sessions.ip_address),
    device_info = CASE
      WHEN EXCLUDED.device_info IS NULL OR EXCLUDED.device_info = '{}'::jsonb THEN platform_sessions.device_info
      ELSE EXCLUDED.device_info
    END,
    entry_path = COALESCE(platform_sessions.entry_path, EXCLUDED.entry_path)
  RETURNING platform_sessions.id INTO v_id;

  BEGIN
    UPDATE public.usuarios u SET last_seen = now() WHERE u.id = p_usuario_id;
  EXCEPTION WHEN undefined_column THEN
    NULL;
  END;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aceptar_solicitud_alta_cliente(p_id bigint, p_actor_id integer, p_vincular_cliente_id integer DEFAULT NULL::integer, p_nombre text DEFAULT NULL::text, p_apellido text DEFAULT NULL::text, p_dni_cuit text DEFAULT NULL::text, p_telefono text DEFAULT NULL::text, p_direccion text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_condicion_iva text DEFAULT NULL::text, p_razon_social text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  s public.solicitudes_alta_cliente;
  v_cliente integer;
  v_existente boolean := false;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;
  SELECT * INTO s FROM public.solicitudes_alta_cliente WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud no encontrada';
  END IF;
  IF s.estado <> 'pendiente' THEN
    RAISE EXCEPTION 'La solicitud ya fue %', s.estado;
  END IF;

  IF p_vincular_cliente_id IS NOT NULL THEN
    -- Ya era cliente: se vincula y se completan los datos que la ficha no tenía.
    IF NOT EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = p_vincular_cliente_id) THEN
      RAISE EXCEPTION 'Cliente a vincular no encontrado';
    END IF;
    UPDATE public.clientes c SET
      apellido = COALESCE(NULLIF(c.apellido, ''), COALESCE(p_apellido, s.apellido)),
      dni_cuit = COALESCE(NULLIF(c.dni_cuit, ''), COALESCE(p_dni_cuit, s.dni_cuit)),
      telefono = COALESCE(NULLIF(c.telefono, ''), COALESCE(p_telefono, s.telefono)),
      direccion = COALESCE(NULLIF(c.direccion, ''), COALESCE(p_direccion, s.direccion)),
      email = COALESCE(NULLIF(c.email, ''),
        CASE WHEN EXISTS (SELECT 1 FROM public.clientes x WHERE lower(x.email) = lower(COALESCE(p_email, s.email)) AND x.id <> c.id)
             THEN NULL ELSE COALESCE(p_email, s.email) END),
      condicion_iva = COALESCE(c.condicion_iva, public.normalizar_condicion_iva_cliente(COALESCE(p_condicion_iva, s.condicion_iva))),
      empresa = COALESCE(NULLIF(c.empresa, ''), NULLIF(COALESCE(p_razon_social, s.razon_social), '')),
      updated_at = now()
    WHERE c.id = p_vincular_cliente_id;
    v_cliente := p_vincular_cliente_id;
    v_existente := true;
  ELSE
    SELECT r.id INTO v_cliente
    FROM public.crear_cliente_sin_acceso(
      (trim(COALESCE(p_nombre, s.nombre)))::varchar,
      (trim(COALESCE(p_apellido, s.apellido)))::varchar,
      (NULLIF(trim(COALESCE(p_razon_social, s.razon_social, '')), ''))::varchar,
      (trim(COALESCE(p_telefono, s.telefono)))::varchar,
      (lower(trim(COALESCE(p_email, s.email))))::varchar,
      (public.solo_digitos(COALESCE(p_dni_cuit, s.dni_cuit)))::varchar,
      trim(COALESCE(p_direccion, s.direccion)),
      p_actor_id,
      COALESCE(p_condicion_iva, s.condicion_iva)
    ) r;
  END IF;

  UPDATE public.solicitudes_alta_cliente SET
    estado = 'aceptada',
    id_cliente = v_cliente,
    cliente_existente = v_existente,
    revisado_por = p_actor_id,
    revisado_at = now()
  WHERE id = p_id;

  RETURN v_cliente;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actor_es_admin_caja(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
      AND u.rol IN ('administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_es_admin_cc(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
      AND u.rol IN ('administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_asignar_rol(p_actor_id integer, p_rol text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actor_rol text;
BEGIN
  SELECT u.rol INTO v_actor_rol
  FROM public.usuarios u
  WHERE u.id = p_actor_id
    AND COALESCE(u.activo, true) = true;

  IF v_actor_rol IS NULL THEN
    RETURN false;
  END IF;

  IF v_actor_rol = 'administracion' THEN
    RETURN true;
  END IF;

  IF v_actor_rol = 'gerencia' THEN
    RETURN p_rol IS DISTINCT FROM 'administracion';
  END IF;

  IF v_actor_rol = 'recursos-humanos' THEN
    RETURN p_rol IS DISTINCT FROM 'administracion'
       AND p_rol IS DISTINCT FROM 'gerencia';
  END IF;

  RETURN false;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_comisiones(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
      AND u.rol IN ('administracion', 'gerencia')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_cuenta_proveedor(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) IS TRUE
      AND (
        u.rol IN ('administracion', 'gerencia')
      )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_escribir_comercial(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_gestionar_clientes(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
      AND COALESCE(u.rol, '') <> 'operario-externo'
      AND trim(COALESCE(u.rol, '')) <> ''
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_gestionar_usuarios(p_actor_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_actor_id
      AND COALESCE(u.activo, true) = true
      AND u.rol IN ('administracion', 'gerencia', 'recursos-humanos')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_grabar_movimiento_caja(p_actor_id integer, p_origen_slug text, p_destino_slug text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_origen_op boolean;
  v_destino_op boolean;
BEGIN
  IF public.actor_es_admin_caja(p_actor_id) THEN
    RETURN true;
  END IF;

  v_origen_op :=
    p_origen_slug IS NOT NULL
    AND p_origen_slug NOT IN ('admin', 'vuelto')
    AND (
      p_origen_slug ~ '^u-[0-9]+$'
      OR EXISTS (SELECT 1 FROM public.control_caja_cajas c WHERE c.slug = p_origen_slug AND c.id_usuario IS NOT NULL)
    );

  v_destino_op :=
    p_destino_slug IS NOT NULL
    AND p_destino_slug NOT IN ('admin', 'vuelto')
    AND (
      p_destino_slug ~ '^u-[0-9]+$'
      OR EXISTS (SELECT 1 FROM public.control_caja_cajas c WHERE c.slug = p_destino_slug AND c.id_usuario IS NOT NULL)
    );

  IF v_origen_op THEN
    RETURN public.actor_puede_operar_caja_slug(p_actor_id, p_origen_slug);
  END IF;

  IF v_destino_op THEN
    RETURN public.actor_puede_operar_caja_slug(p_actor_id, p_destino_slug);
  END IF;

  -- Solo cajas sistema ↔ sistema: requiere admin (ya cubierto arriba) o actor activo.
  RETURN EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_actor_id AND COALESCE(u.activo, true) = true
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actor_puede_operar_caja_slug(p_actor_id integer, p_caja_slug text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_titular integer;
BEGIN
  IF p_actor_id IS NULL OR p_caja_slug IS NULL OR btrim(p_caja_slug) = '' THEN
    RETURN false;
  END IF;

  IF public.actor_es_admin_caja(p_actor_id) THEN
    RETURN true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_actor_id AND COALESCE(u.activo, true) = true
  ) THEN
    RETURN false;
  END IF;

  IF p_caja_slug IN ('admin', 'vuelto') THEN
    RETURN false;
  END IF;

  IF p_caja_slug ~ '^u-[0-9]+$' AND substring(p_caja_slug from 3)::integer = p_actor_id THEN
    RETURN true;
  END IF;

  SELECT c.id_usuario INTO v_titular
  FROM public.control_caja_cajas c
  WHERE c.slug = p_caja_slug;

  RETURN v_titular IS NOT NULL AND v_titular = p_actor_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_acta_sector(p_id_acta integer, p_titulo text DEFAULT NULL::text, p_contenido text DEFAULT NULL::text, p_tipo_novedad text DEFAULT NULL::text, p_fecha timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id integer, mensaje text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  acta_existe boolean;
BEGIN
  -- Verificar que la acta existe
  SELECT EXISTS(SELECT 1 FROM public.libro_actas_sectores WHERE id = p_id_acta) INTO acta_existe;
  
  IF NOT acta_existe THEN
    RAISE EXCEPTION 'Acta no encontrada';
  END IF;

  -- Validar tipo de novedad si se proporciona
  IF p_tipo_novedad IS NOT NULL AND p_tipo_novedad NOT IN ('general', 'problema', 'mejora', 'incidente', 'reunion', 'capacitacion', 'otro') THEN
    RAISE EXCEPTION 'Tipo de novedad inválido';
  END IF;

  -- Actualizar solo los campos proporcionados
  UPDATE public.libro_actas_sectores
  SET 
    titulo = COALESCE(trim(p_titulo), titulo),
    contenido = COALESCE(trim(p_contenido), contenido),
    tipo_novedad = COALESCE(p_tipo_novedad, tipo_novedad),
    fecha = COALESCE(p_fecha, fecha),
    updated_at = now()
  WHERE id = p_id_acta;

  RETURN QUERY
  SELECT p_id_acta, 'Acta actualizada exitosamente';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_articulo_empresa(p_id integer, p_codigo character varying DEFAULT NULL::character varying, p_nombre character varying DEFAULT NULL::character varying, p_descripcion text DEFAULT NULL::text, p_categoria character varying DEFAULT NULL::character varying, p_subcategoria character varying DEFAULT NULL::character varying, p_precio_base numeric DEFAULT NULL::numeric, p_imagen_url text DEFAULT NULL::text, p_tiempo_estimado_dias integer DEFAULT NULL::integer, p_requiere_archivos boolean DEFAULT NULL::boolean, p_visible_clientes boolean DEFAULT NULL::boolean, p_activo boolean DEFAULT NULL::boolean)
 RETURNS TABLE(id integer, codigo character varying, nombre character varying, activo boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Validar que el artículo existe
  IF NOT EXISTS (SELECT 1 FROM public.articulos_empresa WHERE articulos_empresa.id = p_id) THEN
    RAISE EXCEPTION 'Artículo no encontrado';
  END IF;

  -- Validar código único si se está cambiando
  IF p_codigo IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.articulos_empresa 
    WHERE articulos_empresa.codigo = p_codigo AND articulos_empresa.id != p_id
  ) THEN
    RAISE EXCEPTION 'El código "%" ya existe', p_codigo;
  END IF;

  -- Guardar categoría automáticamente si se proporciona
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' THEN
    INSERT INTO public.categorias_articulos (categoria)
    VALUES (TRIM(p_categoria))
    ON CONFLICT (categoria) DO NOTHING;
  END IF;

  -- Guardar subcategoría automáticamente si se proporciona
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' AND
     p_subcategoria IS NOT NULL AND TRIM(p_subcategoria) != '' THEN
    INSERT INTO public.subcategorias_articulos (categoria, subcategoria)
    VALUES (TRIM(p_categoria), TRIM(p_subcategoria))
    ON CONFLICT (categoria, subcategoria) DO NOTHING;
  END IF;

  -- Actualizar artículo
  UPDATE public.articulos_empresa
  SET
    codigo = COALESCE(p_codigo, articulos_empresa.codigo),
    nombre = COALESCE(p_nombre, articulos_empresa.nombre),
    descripcion = COALESCE(p_descripcion, articulos_empresa.descripcion),
    categoria = COALESCE(p_categoria, articulos_empresa.categoria),
    subcategoria = COALESCE(p_subcategoria, articulos_empresa.subcategoria),
    precio_base = COALESCE(p_precio_base, articulos_empresa.precio_base),
    imagen_url = COALESCE(p_imagen_url, articulos_empresa.imagen_url),
    tiempo_estimado_dias = COALESCE(p_tiempo_estimado_dias, articulos_empresa.tiempo_estimado_dias),
    requiere_archivos = COALESCE(p_requiere_archivos, articulos_empresa.requiere_archivos),
    visible_clientes = COALESCE(p_visible_clientes, articulos_empresa.visible_clientes),
    activo = COALESCE(p_activo, articulos_empresa.activo),
    updated_at = NOW()
  WHERE articulos_empresa.id = p_id;

  RETURN QUERY
  SELECT a.id, a.codigo, a.nombre, a.activo
  FROM public.articulos_empresa a
  WHERE a.id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_brief_publico(p_token character varying, p_brief_publico text, p_objetivo_proyecto text DEFAULT NULL::text, p_publico_objetivo text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.ordenes_trabajo
  SET 
    brief_publico = p_brief_publico,
    objetivo_proyecto = COALESCE(p_objetivo_proyecto, objetivo_proyecto),
    publico_objetivo = COALESCE(p_publico_objetivo, publico_objetivo),
    estilo_diseno = COALESCE(p_estilo_diseno, estilo_diseno),
    referencias = COALESCE(p_referencias, referencias)
  WHERE brief_token = p_token;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token de brief no válido';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_brief_publico(p_token character varying, p_cliente_nombre_completo text DEFAULT NULL::text, p_cliente_empresa text DEFAULT NULL::text, p_telefono_cliente text DEFAULT NULL::text, p_email_cliente text DEFAULT NULL::text, p_tipo_producto_servicio text[] DEFAULT NULL::text[], p_tipo_producto_otro text DEFAULT NULL::text, p_necesita_asesoramiento boolean DEFAULT false, p_donde_colocados text DEFAULT NULL::text, p_digital_o_impresion text DEFAULT NULL::text, p_cantidades text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_material_logo text DEFAULT NULL::text, p_material_textos text DEFAULT NULL::text, p_material_imagenes text DEFAULT NULL::text, p_tiene_referencias boolean DEFAULT false, p_referencias_links text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_fecha_limite_brief date DEFAULT NULL::date, p_es_urgencia boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.ordenes_trabajo
  SET 
    cliente_nombre_completo = COALESCE(p_cliente_nombre_completo, cliente_nombre_completo),
    cliente_empresa = COALESCE(p_cliente_empresa, cliente_empresa),
    telefono_cliente = COALESCE(p_telefono_cliente, telefono_cliente),
    email_cliente = COALESCE(p_email_cliente, email_cliente),
    tipo_producto_servicio = COALESCE(p_tipo_producto_servicio, tipo_producto_servicio),
    tipo_producto_otro = COALESCE(p_tipo_producto_otro, tipo_producto_otro),
    necesita_asesoramiento = COALESCE(p_necesita_asesoramiento, necesita_asesoramiento),
    donde_colocados = COALESCE(p_donde_colocados, donde_colocados),
    digital_o_impresion = COALESCE(p_digital_o_impresion, digital_o_impresion),
    cantidades = COALESCE(p_cantidades, cantidades),
    objetivo_proyecto = COALESCE(p_objetivo_proyecto, objetivo_proyecto),
    material_logo = COALESCE(p_material_logo, material_logo),
    material_textos = COALESCE(p_material_textos, material_textos),
    material_imagenes = COALESCE(p_material_imagenes, material_imagenes),
    tiene_referencias = COALESCE(p_tiene_referencias, tiene_referencias),
    referencias_links = COALESCE(p_referencias_links, referencias_links),
    brief_publico = COALESCE(p_brief_publico, brief_publico),
    estilo_diseno = COALESCE(p_estilo_diseno, estilo_diseno),
    referencias = COALESCE(p_referencias, referencias),
    fecha_limite_brief = COALESCE(p_fecha_limite_brief, fecha_limite_brief),
    es_urgencia = COALESCE(p_es_urgencia, es_urgencia)
  WHERE brief_token = p_token;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token de brief no válido';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_brief_publico_completo(p_token character varying, p_cliente_nombre_completo text DEFAULT NULL::text, p_cliente_empresa text DEFAULT NULL::text, p_telefono_cliente text DEFAULT NULL::text, p_email_cliente text DEFAULT NULL::text, p_tipo_producto_servicio text[] DEFAULT NULL::text[], p_tipo_producto_otro text DEFAULT NULL::text, p_necesita_asesoramiento boolean DEFAULT false, p_donde_colocados text DEFAULT NULL::text, p_digital_o_impresion text DEFAULT NULL::text, p_cantidades text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_material_logo text DEFAULT NULL::text, p_material_textos text DEFAULT NULL::text, p_material_imagenes text DEFAULT NULL::text, p_tiene_referencias boolean DEFAULT false, p_referencias_links text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_fecha_limite_brief date DEFAULT NULL::date, p_es_urgencia boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_token_pendiente_id integer;
  v_creado_por integer;
  v_brief_exists boolean;
BEGIN
  -- Verificar si el token está en pendientes
  SELECT id, creado_por INTO v_token_pendiente_id, v_creado_por
  FROM public.briefs_tokens_pendientes
  WHERE token = p_token;
  
  -- Verificar si el brief ya existe
  SELECT EXISTS(SELECT 1 FROM public.briefs_publicos WHERE token = p_token) INTO v_brief_exists;
  
  IF v_token_pendiente_id IS NOT NULL THEN
    -- Token está pendiente: crear el brief completo
    INSERT INTO public.briefs_publicos (
      token,
      creado_por,
      cliente_nombre_completo,
      cliente_empresa,
      telefono_cliente,
      email_cliente,
      tipo_producto_servicio,
      tipo_producto_otro,
      necesita_asesoramiento,
      donde_colocados,
      digital_o_impresion,
      cantidades,
      objetivo_proyecto,
      material_logo,
      material_textos,
      material_imagenes,
      tiene_referencias,
      referencias_links,
      brief_publico,
      estilo_diseno,
      referencias,
      fecha_limite_brief,
      es_urgencia,
      completado,
      fecha_creacion,
      fecha_completado,
      fecha_actualizacion
    ) VALUES (
      p_token,
      v_creado_por,
      p_cliente_nombre_completo,
      p_cliente_empresa,
      p_telefono_cliente,
      p_email_cliente,
      p_tipo_producto_servicio,
      p_tipo_producto_otro,
      p_necesita_asesoramiento,
      p_donde_colocados,
      p_digital_o_impresion,
      p_cantidades,
      p_objetivo_proyecto,
      p_material_logo,
      p_material_textos,
      p_material_imagenes,
      p_tiene_referencias,
      p_referencias_links,
      p_brief_publico,
      p_estilo_diseno,
      p_referencias,
      p_fecha_limite_brief,
      p_es_urgencia,
      true, -- Completado
      NOW(), -- fecha_creacion
      NOW(), -- fecha_completado
      NOW()  -- fecha_actualizacion
    );
    
    -- Eliminar el token de pendientes
    DELETE FROM public.briefs_tokens_pendientes WHERE id = v_token_pendiente_id;
    
  ELSIF v_brief_exists THEN
    -- Brief ya existe: actualizar normalmente
    UPDATE public.briefs_publicos
    SET 
      cliente_nombre_completo = COALESCE(p_cliente_nombre_completo, cliente_nombre_completo),
      cliente_empresa = COALESCE(p_cliente_empresa, cliente_empresa),
      telefono_cliente = COALESCE(p_telefono_cliente, telefono_cliente),
      email_cliente = COALESCE(p_email_cliente, email_cliente),
      tipo_producto_servicio = COALESCE(p_tipo_producto_servicio, tipo_producto_servicio),
      tipo_producto_otro = COALESCE(p_tipo_producto_otro, tipo_producto_otro),
      necesita_asesoramiento = COALESCE(p_necesita_asesoramiento, necesita_asesoramiento),
      donde_colocados = COALESCE(p_donde_colocados, donde_colocados),
      digital_o_impresion = COALESCE(p_digital_o_impresion, digital_o_impresion),
      cantidades = COALESCE(p_cantidades, cantidades),
      objetivo_proyecto = COALESCE(p_objetivo_proyecto, objetivo_proyecto),
      material_logo = COALESCE(p_material_logo, material_logo),
      material_textos = COALESCE(p_material_textos, material_textos),
      material_imagenes = COALESCE(p_material_imagenes, material_imagenes),
      tiene_referencias = COALESCE(p_tiene_referencias, tiene_referencias),
      referencias_links = COALESCE(p_referencias_links, referencias_links),
      brief_publico = COALESCE(p_brief_publico, brief_publico),
      estilo_diseno = COALESCE(p_estilo_diseno, estilo_diseno),
      referencias = COALESCE(p_referencias, referencias),
      fecha_limite_brief = COALESCE(p_fecha_limite_brief, fecha_limite_brief),
      es_urgencia = COALESCE(p_es_urgencia, es_urgencia),
      completado = true,
      fecha_completado = COALESCE(fecha_completado, NOW()),
      fecha_actualizacion = NOW()
    WHERE token = p_token;
  ELSE
    -- Token no existe en ninguna tabla
    RAISE EXCEPTION 'Token de brief no válido';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_brief_publico_completo(p_token character varying, p_cliente_nombre_completo text DEFAULT NULL::text, p_cliente_empresa text DEFAULT NULL::text, p_telefono_cliente text DEFAULT NULL::text, p_email_cliente text DEFAULT NULL::text, p_tipo_producto_servicio text[] DEFAULT NULL::text[], p_tipo_producto_otro text DEFAULT NULL::text, p_necesita_asesoramiento boolean DEFAULT false, p_donde_colocados text DEFAULT NULL::text, p_digital_o_impresion text DEFAULT NULL::text, p_cantidades text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_material_logo text DEFAULT NULL::text, p_material_textos text DEFAULT NULL::text, p_material_imagenes text DEFAULT NULL::text, p_tiene_referencias boolean DEFAULT false, p_referencias_links text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_fecha_limite_brief date DEFAULT NULL::date, p_es_urgencia boolean DEFAULT false, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_token_pendiente_id integer;
  v_creado_por integer;
  v_id_cliente integer;
  v_brief_exists boolean;
BEGIN
  SELECT tp.id, tp.creado_por, tp.id_cliente 
  INTO v_token_pendiente_id, v_creado_por, v_id_cliente
  FROM public.briefs_tokens_pendientes tp
  WHERE tp.token = p_token;
  
  IF v_id_cliente IS NULL THEN
    v_id_cliente := p_id_cliente;
  END IF;
  
  SELECT EXISTS(SELECT 1 FROM public.briefs_publicos WHERE token = p_token) INTO v_brief_exists;
  
  IF v_token_pendiente_id IS NOT NULL THEN
    INSERT INTO public.briefs_publicos (
      token, creado_por, id_cliente,
      cliente_nombre_completo, cliente_empresa, telefono_cliente, email_cliente,
      tipo_producto_servicio, tipo_producto_otro, necesita_asesoramiento,
      donde_colocados, digital_o_impresion, cantidades, objetivo_proyecto,
      material_logo, material_textos, material_imagenes, tiene_referencias,
      referencias_links, brief_publico, estilo_diseno, referencias,
      fecha_limite_brief, es_urgencia, completado, fecha_creacion, fecha_completado, fecha_actualizacion
    ) VALUES (
      p_token, v_creado_por, v_id_cliente,
      p_cliente_nombre_completo, p_cliente_empresa, p_telefono_cliente, p_email_cliente,
      p_tipo_producto_servicio, p_tipo_producto_otro, p_necesita_asesoramiento,
      p_donde_colocados, p_digital_o_impresion, p_cantidades, p_objetivo_proyecto,
      p_material_logo, p_material_textos, p_material_imagenes, p_tiene_referencias,
      p_referencias_links, p_brief_publico, p_estilo_diseno, p_referencias,
      p_fecha_limite_brief, p_es_urgencia, true, NOW(), NOW(), NOW()
    );
    
    DELETE FROM public.briefs_tokens_pendientes WHERE id = v_token_pendiente_id;
    
  ELSIF v_brief_exists THEN
    UPDATE public.briefs_publicos
    SET 
      id_cliente = COALESCE(v_id_cliente, p_id_cliente, id_cliente),
      cliente_nombre_completo = COALESCE(p_cliente_nombre_completo, cliente_nombre_completo),
      cliente_empresa = COALESCE(p_cliente_empresa, cliente_empresa),
      telefono_cliente = COALESCE(p_telefono_cliente, telefono_cliente),
      email_cliente = COALESCE(p_email_cliente, email_cliente),
      tipo_producto_servicio = COALESCE(p_tipo_producto_servicio, tipo_producto_servicio),
      tipo_producto_otro = COALESCE(p_tipo_producto_otro, tipo_producto_otro),
      necesita_asesoramiento = COALESCE(p_necesita_asesoramiento, necesita_asesoramiento),
      donde_colocados = COALESCE(p_donde_colocados, donde_colocados),
      digital_o_impresion = COALESCE(p_digital_o_impresion, digital_o_impresion),
      cantidades = COALESCE(p_cantidades, cantidades),
      objetivo_proyecto = COALESCE(p_objetivo_proyecto, objetivo_proyecto),
      material_logo = COALESCE(p_material_logo, material_logo),
      material_textos = COALESCE(p_material_textos, material_textos),
      material_imagenes = COALESCE(p_material_imagenes, material_imagenes),
      tiene_referencias = COALESCE(p_tiene_referencias, tiene_referencias),
      referencias_links = COALESCE(p_referencias_links, referencias_links),
      brief_publico = COALESCE(p_brief_publico, brief_publico),
      estilo_diseno = COALESCE(p_estilo_diseno, estilo_diseno),
      referencias = COALESCE(p_referencias, referencias),
      fecha_limite_brief = COALESCE(p_fecha_limite_brief, fecha_limite_brief),
      es_urgencia = COALESCE(p_es_urgencia, es_urgencia),
      completado = true,
      fecha_completado = COALESCE(fecha_completado, NOW()),
      fecha_actualizacion = NOW()
    WHERE token = p_token;
  ELSE
    RAISE EXCEPTION 'Token de brief no válido';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_capacitacion(p_id integer, p_titulo character varying DEFAULT NULL::character varying, p_descripcion text DEFAULT NULL::text, p_tipo_capacitacion character varying DEFAULT NULL::character varying, p_categoria character varying DEFAULT NULL::character varying, p_duracion_horas numeric DEFAULT NULL::numeric, p_fecha_inicio date DEFAULT NULL::date, p_fecha_fin date DEFAULT NULL::date, p_fecha_limite_inscripcion date DEFAULT NULL::date, p_cupo_maximo integer DEFAULT NULL::integer, p_lugar character varying DEFAULT NULL::character varying, p_link_virtual text DEFAULT NULL::text, p_instructor character varying DEFAULT NULL::character varying, p_estado character varying DEFAULT NULL::character varying, p_es_obligatoria boolean DEFAULT NULL::boolean, p_requiere_aprobacion boolean DEFAULT NULL::boolean, p_material_adjunto_url text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text)
 RETURNS capacitaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.capacitaciones;
BEGIN
  UPDATE public.capacitaciones
  SET
    titulo = COALESCE(p_titulo, titulo),
    descripcion = COALESCE(p_descripcion, descripcion),
    tipo_capacitacion = COALESCE(p_tipo_capacitacion, tipo_capacitacion),
    categoria = COALESCE(p_categoria, categoria),
    duracion_horas = COALESCE(p_duracion_horas, duracion_horas),
    fecha_inicio = COALESCE(p_fecha_inicio, fecha_inicio),
    fecha_fin = COALESCE(p_fecha_fin, fecha_fin),
    fecha_limite_inscripcion = COALESCE(p_fecha_limite_inscripcion, fecha_limite_inscripcion),
    cupo_maximo = COALESCE(p_cupo_maximo, cupo_maximo),
    lugar = COALESCE(p_lugar, lugar),
    link_virtual = COALESCE(p_link_virtual, link_virtual),
    instructor = COALESCE(p_instructor, instructor),
    estado = COALESCE(p_estado, estado),
    es_obligatoria = COALESCE(p_es_obligatoria, es_obligatoria),
    requiere_aprobacion = COALESCE(p_requiere_aprobacion, requiere_aprobacion),
    material_adjunto_url = COALESCE(p_material_adjunto_url, material_adjunto_url),
    observaciones = COALESCE(p_observaciones, observaciones),
    updated_at = now()
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.capacitaciones WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_categoria_articulo(p_categoria_antigua character varying, p_categoria_nueva character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Actualizar categoría
  UPDATE public.categorias_articulos
  SET categoria = p_categoria_nueva
  WHERE categoria = p_categoria_antigua;
  
  -- Actualizar subcategorías asociadas
  UPDATE public.subcategorias_articulos
  SET categoria = p_categoria_nueva
  WHERE categoria = p_categoria_antigua;
  
  -- Actualizar artículos que usan esta categoría
  UPDATE public.articulos_empresa
  SET categoria = p_categoria_nueva
  WHERE categoria = p_categoria_antigua;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_cita_asesor(p_id integer, p_titulo character varying DEFAULT NULL::character varying, p_descripcion text DEFAULT NULL::text, p_fecha_cita timestamp with time zone DEFAULT NULL::timestamp with time zone, p_duracion_minutos integer DEFAULT NULL::integer, p_direccion text DEFAULT NULL::text, p_ubicacion_link text DEFAULT NULL::text, p_estado character varying DEFAULT NULL::character varying, p_notas text DEFAULT NULL::text, p_telefono_contacto text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.citas_asesor_tecnico
  SET
    titulo = COALESCE(p_titulo, titulo),
    descripcion = COALESCE(p_descripcion, descripcion),
    fecha_cita = COALESCE(p_fecha_cita, fecha_cita),
    duracion_minutos = COALESCE(p_duracion_minutos, duracion_minutos),
    direccion = COALESCE(p_direccion, direccion),
    ubicacion_link = COALESCE(p_ubicacion_link, ubicacion_link),
    estado = COALESCE(p_estado, estado),
    notas = COALESCE(p_notas, notas),
    telefono_contacto = CASE
      WHEN p_telefono_contacto IS NULL THEN telefono_contacto
      ELSE NULLIF(trim(p_telefono_contacto), '')
    END,
    updated_at = now()
  WHERE id = p_id;

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_cliente(p_id integer, p_password text DEFAULT NULL::text, p_nombre character varying DEFAULT NULL::character varying, p_apellido character varying DEFAULT NULL::character varying, p_empresa character varying DEFAULT NULL::character varying, p_telefono character varying DEFAULT NULL::character varying, p_email character varying DEFAULT NULL::character varying, p_dni_cuit character varying DEFAULT NULL::character varying, p_direccion text DEFAULT NULL::text, p_activo boolean DEFAULT NULL::boolean, p_actor_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, usuario character varying, nombre character varying, apellido character varying, empresa character varying, email character varying, telefono character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  cliente_id integer;
  cliente_usuario varchar;
  cliente_nombre varchar;
  cliente_apellido varchar;
  cliente_empresa varchar;
  cliente_email varchar;
  cliente_telefono varchar;
  v_password_hash text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;

  SELECT c.id, c.usuario INTO cliente_id, cliente_usuario
  FROM public.clientes c
  WHERE c.id = p_id AND c.es_cliente_web = true;

  IF cliente_id IS NULL THEN
    RAISE EXCEPTION 'Cliente web no encontrado';
  END IF;

  IF p_email IS NOT NULL AND p_email IS DISTINCT FROM (SELECT c2.email FROM public.clientes c2 WHERE c2.id = p_id) THEN
    IF EXISTS (SELECT 1 FROM public.clientes c3 WHERE c3.email = p_email AND c3.id != p_id) THEN
      RAISE EXCEPTION 'El email "%" ya está registrado', p_email;
    END IF;
  END IF;

  IF p_password IS NOT NULL AND length(p_password) > 0 THEN
    IF length(p_password) < 6 THEN
      RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
    END IF;
    v_password_hash := crypt(p_password, gen_salt('bf'));
  END IF;

  UPDATE public.clientes
  SET
    password_hash = COALESCE(v_password_hash, clientes.password_hash),
    nombre = COALESCE(p_nombre, clientes.nombre),
    apellido = COALESCE(p_apellido, clientes.apellido),
    empresa = COALESCE(p_empresa, clientes.empresa),
    telefono = COALESCE(p_telefono, clientes.telefono),
    email = COALESCE(p_email, clientes.email),
    dni_cuit = COALESCE(p_dni_cuit, clientes.dni_cuit),
    direccion = COALESCE(p_direccion, clientes.direccion),
    activo = COALESCE(p_activo, clientes.activo),
    updated_at = now()
  WHERE clientes.id = p_id;

  SELECT
    c.id, c.usuario, c.nombre, c.apellido, c.empresa, c.email, c.telefono
  INTO
    cliente_id, cliente_usuario, cliente_nombre, cliente_apellido,
    cliente_empresa, cliente_email, cliente_telefono
  FROM public.clientes c
  WHERE c.id = p_id;

  RETURN QUERY
  SELECT
    cliente_id,
    cliente_usuario,
    cliente_nombre,
    cliente_apellido,
    cliente_empresa,
    cliente_email,
    cliente_telefono;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_condiciones_credito_cc(p_id_cliente integer, p_id_usuario integer, p_porcentaje_interes_mensual numeric DEFAULT NULL::numeric, p_porcentaje_interes_mora_mensual numeric DEFAULT NULL::numeric, p_dias_gracia integer DEFAULT NULL::integer, p_limite_credito numeric DEFAULT NULL::numeric, p_ajuste_manual integer DEFAULT NULL::integer, p_notas text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._cc_usuario_es_admin(p_id_usuario) THEN
    RAISE EXCEPTION 'Solo administración puede modificar condiciones' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.clientes_cuenta_corriente SET
    porcentaje_interes_mensual = CASE
      WHEN p_porcentaje_interes_mensual IS NOT NULL THEN greatest(0, least(100, p_porcentaje_interes_mensual))
      ELSE porcentaje_interes_mensual END,
    porcentaje_interes_mora_mensual = CASE
      WHEN p_porcentaje_interes_mora_mensual IS NOT NULL THEN greatest(0, least(100, p_porcentaje_interes_mora_mensual))
      ELSE porcentaje_interes_mora_mensual END,
    dias_gracia = CASE
      WHEN p_dias_gracia IS NOT NULL THEN greatest(0, p_dias_gracia)
      ELSE dias_gracia END,
    limite_credito = CASE WHEN p_limite_credito IS NOT NULL THEN p_limite_credito ELSE limite_credito END,
    score_ajuste_manual = CASE
      WHEN p_ajuste_manual IS NOT NULL THEN greatest(-30, least(30, p_ajuste_manual))
      ELSE score_ajuste_manual END,
    score_notas_internas = CASE WHEN p_notas IS NOT NULL THEN nullif(trim(p_notas), '') ELSE score_notas_internas END,
    updated_at = now()
  WHERE id_cliente = p_id_cliente;

  IF NOT FOUND THEN RAISE EXCEPTION 'Cliente sin ficha CC' USING ERRCODE = 'P0001'; END IF;
  RETURN public.calcular_scoring_cuenta_corriente(p_id_cliente, p_id_usuario, 'condiciones');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_criterio_evaluacion(p_id integer, p_criterio character varying DEFAULT NULL::character varying, p_descripcion text DEFAULT NULL::text, p_calificacion numeric DEFAULT NULL::numeric, p_peso numeric DEFAULT NULL::numeric, p_comentarios text DEFAULT NULL::text)
 RETURNS evaluaciones_criterios
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id_evaluacion integer;
  v_result public.evaluaciones_criterios;
BEGIN
  SELECT id_evaluacion INTO v_id_evaluacion FROM public.evaluaciones_criterios WHERE id = p_id;

  UPDATE public.evaluaciones_criterios
  SET
    criterio = COALESCE(p_criterio, criterio),
    descripcion = COALESCE(p_descripcion, descripcion),
    calificacion = COALESCE(p_calificacion, calificacion),
    peso = COALESCE(p_peso, peso),
    comentarios = COALESCE(p_comentarios, comentarios)
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.evaluaciones_criterios WHERE id = p_id;

  -- Actualizar calificación general
  IF v_id_evaluacion IS NOT NULL THEN
    UPDATE public.evaluaciones
    SET calificacion_general = (
      SELECT COALESCE(SUM(calificacion * peso) / NULLIF(SUM(peso), 0), 0)
      FROM public.evaluaciones_criterios
      WHERE id_evaluacion = v_id_evaluacion
    ),
    updated_at = now()
    WHERE id = v_id_evaluacion;
  END IF;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_cxc_pendiente()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_cxc_id integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.tipo IS DISTINCT FROM 'Cobro' OR OLD.id_cuenta_por_cobrar IS NULL THEN
      RETURN OLD;
    END IF;
    v_cxc_id := OLD.id_cuenta_por_cobrar;
  ELSE
    IF NEW.tipo IS DISTINCT FROM 'Cobro' OR NEW.id_cuenta_por_cobrar IS NULL THEN
      RETURN NEW;
    END IF;
    v_cxc_id := NEW.id_cuenta_por_cobrar;
  END IF;

  UPDATE public.cuentas_por_cobrar
  SET 
    monto_pagado = (
      SELECT COALESCE(SUM(monto), 0)
      FROM public.pagos_cobros
      WHERE id_cuenta_por_cobrar = v_cxc_id
        AND tipo = 'Cobro'
    ),
    monto_pendiente = monto_total - (
      SELECT COALESCE(SUM(monto), 0)
      FROM public.pagos_cobros
      WHERE id_cuenta_por_cobrar = v_cxc_id
        AND tipo = 'Cobro'
    ),
    estado = CASE
      WHEN monto_total - (
        SELECT COALESCE(SUM(monto), 0)
        FROM public.pagos_cobros
        WHERE id_cuenta_por_cobrar = v_cxc_id
          AND tipo = 'Cobro'
      ) <= 0 THEN 'Pagado'
      WHEN monto_total - (
        SELECT COALESCE(SUM(monto), 0)
        FROM public.pagos_cobros
        WHERE id_cuenta_por_cobrar = v_cxc_id
          AND tipo = 'Cobro'
      ) < monto_total THEN 'Parcial'
      WHEN fecha_vencimiento < CURRENT_DATE THEN 'Vencido'
      ELSE 'Pendiente'
    END,
    updated_at = now()
  WHERE id = v_cxc_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_cxp_pendiente()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_cxp_id integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.tipo IS DISTINCT FROM 'Pago' OR OLD.id_cuenta_por_pagar IS NULL THEN
      RETURN OLD;
    END IF;
    v_cxp_id := OLD.id_cuenta_por_pagar;
  ELSE
    IF NEW.tipo IS DISTINCT FROM 'Pago' OR NEW.id_cuenta_por_pagar IS NULL THEN
      RETURN NEW;
    END IF;
    v_cxp_id := NEW.id_cuenta_por_pagar;
  END IF;

  UPDATE public.cuentas_por_pagar
  SET 
    monto_pagado = (
      SELECT COALESCE(SUM(monto), 0)
      FROM public.pagos_cobros
      WHERE id_cuenta_por_pagar = v_cxp_id
        AND tipo = 'Pago'
    ),
    monto_pendiente = monto_total - (
      SELECT COALESCE(SUM(monto), 0)
      FROM public.pagos_cobros
      WHERE id_cuenta_por_pagar = v_cxp_id
        AND tipo = 'Pago'
    ),
    estado = CASE
      WHEN monto_total - (
        SELECT COALESCE(SUM(monto), 0)
        FROM public.pagos_cobros
        WHERE id_cuenta_por_pagar = v_cxp_id
          AND tipo = 'Pago'
      ) <= 0 THEN 'Pagado'
      WHEN monto_total - (
        SELECT COALESCE(SUM(monto), 0)
        FROM public.pagos_cobros
        WHERE id_cuenta_por_pagar = v_cxp_id
          AND tipo = 'Pago'
      ) < monto_total THEN 'Parcial'
      WHEN fecha_vencimiento < CURRENT_DATE THEN 'Vencido'
      ELSE 'Pendiente'
    END,
    updated_at = now()
  WHERE id = v_cxp_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_estadisticas_proveedor()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.estado = 'Aceptado' AND (OLD.estado IS NULL OR OLD.estado != 'Aceptado') THEN
    UPDATE public.proveedores
    SET 
      total_compras = total_compras + 1,
      monto_total_compras = monto_total_compras + COALESCE(NEW.monto_total, 0)
    WHERE id = NEW.id_proveedor;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_estado_presupuesto_venta(p_id_presupuesto integer, p_estado character varying, p_observaciones_internas text DEFAULT NULL::text, p_actor_id integer DEFAULT NULL::integer, p_actor_nombre text DEFAULT NULL::text, p_motivo text DEFAULT NULL::text)
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  presupuesto_record RECORD;
  estado_previo character varying;
BEGIN
  IF p_estado NOT IN ('borrador', 'enviado', 'aceptado', 'rechazado', 'cancelado', 'convertido') THEN
    RAISE EXCEPTION 'Estado inválido: %', p_estado;
  END IF;

  SELECT pv.estado INTO estado_previo
  FROM public.presupuestos_ventas AS pv
  WHERE pv.id = p_id_presupuesto;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Presupuesto no encontrado';
  END IF;

  UPDATE public.presupuestos_ventas AS pv
  SET
    estado = p_estado,
    observaciones_internas = COALESCE(p_observaciones_internas, pv.observaciones_internas),
    fecha_envio = CASE
      WHEN p_estado = 'enviado' AND pv.fecha_envio IS NULL THEN NOW()
      ELSE pv.fecha_envio
    END,
    fecha_respuesta = CASE
      WHEN p_estado IN ('aceptado', 'rechazado') THEN NOW()
      ELSE pv.fecha_respuesta
    END,
    updated_at = NOW()
  WHERE pv.id = p_id_presupuesto
  RETURNING * INTO presupuesto_record;

  IF estado_previo IS DISTINCT FROM p_estado THEN
    INSERT INTO public.presupuestos_ventas_auditoria (
      id_presupuesto, accion, actor_id, actor_nombre, motivo, detalle
    ) VALUES (
      p_id_presupuesto,
      'estado',
      p_actor_id,
      NULLIF(btrim(COALESCE(p_actor_nombre, '')), ''),
      NULLIF(btrim(COALESCE(p_motivo, '')), ''),
      jsonb_build_object('desde', estado_previo, 'hasta', p_estado)
    );
  END IF;

  RETURN QUERY
  SELECT
    presupuesto_record.id,
    presupuesto_record.numero_presupuesto,
    presupuesto_record.estado;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_estado_vehiculos_retrasados()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- Marcar como retrasados los vehículos que pasaron la hora estimada
  UPDATE public.registros_salidas_vehiculos
  SET estado = 'retrasado',
      updated_at = now()
  WHERE estado = 'en_uso'
    AND hora_estimada_llegada IS NOT NULL
    AND hora_estimada_llegada < now()
    AND hora_llegada_real IS NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_etapa_impresion_digital(p_id_orden integer, p_nueva_etapa character varying, p_nombre_usuario character varying)
 RETURNS TABLE(etapa_impresion_digital character varying, etapa_impresion_digital_fecha_inicio timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.ordenes_trabajo
  SET etapa_impresion_digital = p_nueva_etapa,
      etapa_impresion_digital_fecha_inicio = now()
  WHERE id = p_id_orden;
  
  RETURN QUERY
  SELECT ot.etapa_impresion_digital, ot.etapa_impresion_digital_fecha_inicio
  FROM public.ordenes_trabajo ot
  WHERE ot.id = p_id_orden;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_etapa_instalaciones(p_id_orden integer, p_nueva_etapa character varying, p_nombre_usuario character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
BEGIN
  -- Obtener etapa anterior
  SELECT etapa_instalaciones INTO etapa_anterior_val
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  -- Obtener ID del usuario
  SELECT id INTO usuario_actual_id
  FROM public.usuarios
  WHERE nombre = p_nombre_usuario
  LIMIT 1;

  -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
  IF etapa_anterior_val IS NOT NULL AND etapa_anterior_val != '' THEN
    -- Obtener fecha de inicio de la etapa anterior
    SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
    FROM public.historial_etapas_instalaciones
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL
    ORDER BY fecha_cambio DESC
    LIMIT 1;
    
    -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
    IF fecha_inicio_anterior IS NULL THEN
      SELECT etapa_instalaciones_fecha_inicio INTO fecha_inicio_anterior
      FROM public.ordenes_trabajo
      WHERE id = p_id_orden;
      
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := now();
      END IF;
    END IF;
    
    -- Calcular tiempo en segundos
    tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
    
    -- Cerrar el registro de la etapa anterior
    UPDATE public.historial_etapas_instalaciones
    SET fecha_fin_etapa = now(),
        tiempo_en_etapa_seg = tiempo_segundos
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL;
  END IF;
  
  -- Actualizar la orden
  UPDATE public.ordenes_trabajo
  SET etapa_instalaciones = p_nueva_etapa,
      etapa_instalaciones_fecha_inicio = now()
  WHERE id = p_id_orden;
  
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
    p_id_orden,
    etapa_anterior_val,
    p_nueva_etapa,
    usuario_actual_id,
    p_nombre_usuario,
    now(),
    now()
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_etapa_metalurgica(p_id_orden integer, p_nueva_etapa character varying, p_nombre_usuario character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
BEGIN
  -- Obtener etapa anterior
  SELECT etapa_metalurgica INTO etapa_anterior_val
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  -- Obtener ID del usuario
  SELECT id INTO usuario_actual_id
  FROM public.usuarios
  WHERE nombre = p_nombre_usuario
  LIMIT 1;

  -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
  IF etapa_anterior_val IS NOT NULL AND etapa_anterior_val != '' THEN
    -- Obtener fecha de inicio de la etapa anterior
    SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
    FROM public.historial_etapas_metalurgica
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL
    ORDER BY fecha_cambio DESC
    LIMIT 1;
    
    -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
    IF fecha_inicio_anterior IS NULL THEN
      SELECT etapa_metalurgica_fecha_inicio INTO fecha_inicio_anterior
      FROM public.ordenes_trabajo
      WHERE id = p_id_orden;
      
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := now();
      END IF;
    END IF;
    
    -- Calcular tiempo en segundos
    tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
    
    -- Cerrar el registro de la etapa anterior
    UPDATE public.historial_etapas_metalurgica
    SET fecha_fin_etapa = now(),
        tiempo_en_etapa_seg = tiempo_segundos
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL;
  END IF;
  
  -- Actualizar la orden
  UPDATE public.ordenes_trabajo
  SET etapa_metalurgica = p_nueva_etapa,
      etapa_metalurgica_fecha_inicio = now()
  WHERE id = p_id_orden;
  
  -- Registrar el nuevo cambio de etapa
  INSERT INTO public.historial_etapas_metalurgica (
    id_orden,
    etapa_anterior,
    etapa_nueva,
    id_usuario,
    nombre_usuario,
    fecha_cambio,
    fecha_inicio_etapa
  ) VALUES (
    p_id_orden,
    etapa_anterior_val,
    p_nueva_etapa,
    usuario_actual_id,
    p_nombre_usuario,
    now(),
    now()
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_etapa_taller_grafico(p_id_orden integer, p_nueva_etapa character varying, p_nombre_usuario character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
BEGIN
  -- Obtener etapa anterior
  SELECT etapa_taller_grafico INTO etapa_anterior_val
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  -- Obtener ID del usuario
  SELECT id INTO usuario_actual_id
  FROM public.usuarios
  WHERE nombre = p_nombre_usuario
  LIMIT 1;

  -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
  IF etapa_anterior_val IS NOT NULL AND etapa_anterior_val != '' THEN
    -- Obtener fecha de inicio de la etapa anterior
    SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
    FROM public.historial_etapas_taller_grafico
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL
    ORDER BY fecha_cambio DESC
    LIMIT 1;
    
    -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
    IF fecha_inicio_anterior IS NULL THEN
      SELECT etapa_taller_grafico_fecha_inicio INTO fecha_inicio_anterior
      FROM public.ordenes_trabajo
      WHERE id = p_id_orden;
      
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := now();
      END IF;
    END IF;
    
    -- Calcular tiempo en segundos
    tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
    
    -- Cerrar el registro de la etapa anterior
    UPDATE public.historial_etapas_taller_grafico
    SET fecha_fin_etapa = now(),
        tiempo_en_etapa_seg = tiempo_segundos
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL;
  END IF;
  
  -- Actualizar la orden
  UPDATE public.ordenes_trabajo
  SET etapa_taller_grafico = p_nueva_etapa,
      etapa_taller_grafico_fecha_inicio = now()
  WHERE id = p_id_orden;
  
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
    p_id_orden,
    etapa_anterior_val,
    p_nueva_etapa,
    usuario_actual_id,
    p_nombre_usuario,
    now(),
    now()
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_etapa_taller_imprenta(p_id_orden integer, p_nueva_etapa character varying, p_nombre_usuario character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  etapa_anterior_val varchar(100);
  fecha_inicio_anterior timestamptz;
  tiempo_segundos integer;
  usuario_actual_id integer;
BEGIN
  -- Obtener etapa anterior
  SELECT etapa_taller_imprenta INTO etapa_anterior_val
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  -- Obtener ID del usuario
  SELECT id INTO usuario_actual_id
  FROM public.usuarios
  WHERE nombre = p_nombre_usuario
  LIMIT 1;

  -- Si hay una etapa anterior, cerrar su registro y calcular tiempo
  IF etapa_anterior_val IS NOT NULL AND etapa_anterior_val != '' THEN
    -- Obtener fecha de inicio de la etapa anterior
    SELECT fecha_inicio_etapa INTO fecha_inicio_anterior
    FROM public.historial_etapas_taller_imprenta
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL
    ORDER BY fecha_cambio DESC
    LIMIT 1;
    
    -- Si no se encontró fecha_inicio, usar la fecha de cambio más reciente
    IF fecha_inicio_anterior IS NULL THEN
      SELECT etapa_taller_imprenta_fecha_inicio INTO fecha_inicio_anterior
      FROM public.ordenes_trabajo
      WHERE id = p_id_orden;
      
      IF fecha_inicio_anterior IS NULL THEN
        fecha_inicio_anterior := now();
      END IF;
    END IF;
    
    -- Calcular tiempo en segundos
    tiempo_segundos := EXTRACT(EPOCH FROM (now() - fecha_inicio_anterior))::integer;
    
    -- Cerrar el registro de la etapa anterior
    UPDATE public.historial_etapas_taller_imprenta
    SET fecha_fin_etapa = now(),
        tiempo_en_etapa_seg = tiempo_segundos
    WHERE id_orden = p_id_orden
      AND etapa_nueva = etapa_anterior_val
      AND fecha_fin_etapa IS NULL;
  END IF;
  
  -- Actualizar la orden
  UPDATE public.ordenes_trabajo
  SET etapa_taller_imprenta = p_nueva_etapa,
      etapa_taller_imprenta_fecha_inicio = now()
  WHERE id = p_id_orden;
  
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
    p_id_orden,
    etapa_anterior_val,
    p_nueva_etapa,
    usuario_actual_id,
    p_nombre_usuario,
    now(),
    now()
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_evaluacion(p_id integer, p_tipo_evaluacion character varying DEFAULT NULL::character varying, p_periodo_evaluacion character varying DEFAULT NULL::character varying, p_fecha_evaluacion date DEFAULT NULL::date, p_fecha_inicio_periodo date DEFAULT NULL::date, p_fecha_fin_periodo date DEFAULT NULL::date, p_estado character varying DEFAULT NULL::character varying, p_comentarios_evaluador text DEFAULT NULL::text, p_comentarios_evaluado text DEFAULT NULL::text, p_objetivos_cumplidos text DEFAULT NULL::text, p_areas_mejora text DEFAULT NULL::text, p_recomendaciones text DEFAULT NULL::text)
 RETURNS evaluaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.evaluaciones;
BEGIN
  UPDATE public.evaluaciones
  SET
    tipo_evaluacion = COALESCE(p_tipo_evaluacion, tipo_evaluacion),
    periodo_evaluacion = COALESCE(p_periodo_evaluacion, periodo_evaluacion),
    fecha_evaluacion = COALESCE(p_fecha_evaluacion, fecha_evaluacion),
    fecha_inicio_periodo = COALESCE(p_fecha_inicio_periodo, fecha_inicio_periodo),
    fecha_fin_periodo = COALESCE(p_fecha_fin_periodo, fecha_fin_periodo),
    estado = COALESCE(p_estado, estado),
    comentarios_evaluador = COALESCE(p_comentarios_evaluador, comentarios_evaluador),
    comentarios_evaluado = COALESCE(p_comentarios_evaluado, comentarios_evaluado),
    objetivos_cumplidos = COALESCE(p_objetivos_cumplidos, objetivos_cumplidos),
    areas_mejora = COALESCE(p_areas_mejora, areas_mejora),
    recomendaciones = COALESCE(p_recomendaciones, recomendaciones),
    updated_at = now()
  WHERE id = p_id;

  -- Recalcular calificación general
  UPDATE public.evaluaciones
  SET calificacion_general = (
    SELECT COALESCE(SUM(calificacion * peso) / NULLIF(SUM(peso), 0), 0)
    FROM public.evaluaciones_criterios
    WHERE id_evaluacion = p_id
  )
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.evaluaciones WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_oportunidad_venta(p_id integer, p_cliente_nombre character varying DEFAULT NULL::character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT NULL::integer, p_etapa character varying DEFAULT NULL::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_id_op integer DEFAULT NULL::integer, p_numero_op character varying DEFAULT NULL::character varying, p_observaciones text DEFAULT NULL::text, p_activo boolean DEFAULT NULL::boolean, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.oportunidades_venta
  SET
    cliente_nombre = COALESCE(p_cliente_nombre, cliente_nombre),
    cliente_telefono = COALESCE(p_cliente_telefono, cliente_telefono),
    cliente_email = COALESCE(p_cliente_email, cliente_email),
    cliente_dni_cuit = COALESCE(p_cliente_dni_cuit, cliente_dni_cuit),
    cliente_empresa = COALESCE(p_cliente_empresa, cliente_empresa),
    cliente_direccion = COALESCE(p_cliente_direccion, cliente_direccion),
    descripcion = COALESCE(p_descripcion, descripcion),
    valor_estimado = COALESCE(p_valor_estimado, valor_estimado),
    probabilidad_cierre = COALESCE(p_probabilidad_cierre, probabilidad_cierre),
    etapa = COALESCE(p_etapa, etapa),
    fecha_cierre_estimada = COALESCE(p_fecha_cierre_estimada, fecha_cierre_estimada),
    id_op = COALESCE(p_id_op, id_op),
    numero_op = COALESCE(p_numero_op, numero_op),
    observaciones = COALESCE(p_observaciones, observaciones),
    activo = COALESCE(p_activo, activo),
    id_cliente = COALESCE(p_id_cliente, id_cliente),
    updated_at = now()
  WHERE id = p_id;

  RETURN json_build_object('success', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_orden_imagenes_articulo_empresa(p_id_articulo integer, p_imagenes_orden jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  imagen_item jsonb;
BEGIN
  FOR imagen_item IN SELECT * FROM jsonb_array_elements(p_imagenes_orden)
  LOOP
    UPDATE public.articulos_empresa_imagenes
    SET orden = (imagen_item->>'orden')::integer
    WHERE articulos_empresa_imagenes.id = (imagen_item->>'id')::integer
      AND articulos_empresa_imagenes.id_articulo = p_id_articulo;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_pedido_cliente(p_id_pedido integer, p_id_cliente integer, p_fecha_limite_deseada date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_es_urgente boolean DEFAULT NULL::boolean, p_requiere_delivery boolean DEFAULT NULL::boolean, p_direccion_delivery text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_referencias_links text DEFAULT NULL::text)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Verificar que el pedido pertenece al cliente y está en estado editable
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes 
    WHERE id = p_id_pedido 
      AND id_cliente = p_id_cliente
      AND estado IN ('pendiente', 'en_revision')
  ) THEN
    RAISE EXCEPTION 'El pedido no existe, no pertenece al cliente o no se puede editar';
  END IF;

  -- Actualizar solo los campos proporcionados
  UPDATE public.pedidos_clientes
  SET
    fecha_limite_deseada = COALESCE(p_fecha_limite_deseada, fecha_limite_deseada),
    observaciones_cliente = COALESCE(p_observaciones_cliente, observaciones_cliente),
    es_urgente = COALESCE(p_es_urgente, es_urgente),
    requiere_delivery = COALESCE(p_requiere_delivery, requiere_delivery),
    direccion_delivery = COALESCE(p_direccion_delivery, direccion_delivery),
    brief_publico = COALESCE(p_brief_publico, brief_publico),
    objetivo_proyecto = COALESCE(p_objetivo_proyecto, objetivo_proyecto),
    estilo_diseno = COALESCE(p_estilo_diseno, estilo_diseno),
    referencias = COALESCE(p_referencias, referencias),
    referencias_links = COALESCE(p_referencias_links, referencias_links),
    updated_at = NOW()
  WHERE id = p_id_pedido;

  RETURN QUERY
  SELECT p.id, p.numero_pedido, p.estado
  FROM public.pedidos_clientes p
  WHERE p.id = p_id_pedido;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_presupuesto_cliente(p_id_presupuesto integer, p_items jsonb DEFAULT NULL::jsonb, p_fecha_vencimiento date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_estado character varying DEFAULT NULL::character varying)
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying, precio_total numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  item_record jsonb;
  precio_total_calculado numeric(10,2);
  presupuesto_existe boolean;
  estado_actual varchar(50);
BEGIN
  -- Verificar que el presupuesto existe y obtener su estado actual con referencia explícita
  SELECT EXISTS(SELECT 1 FROM public.presupuestos_clientes WHERE presupuestos_clientes.id = p_id_presupuesto),
         (SELECT presupuestos_clientes.estado FROM public.presupuestos_clientes WHERE presupuestos_clientes.id = p_id_presupuesto)
  INTO presupuesto_existe, estado_actual;
  
  IF NOT presupuesto_existe THEN
    RAISE EXCEPTION 'Presupuesto no encontrado';
  END IF;

  -- Si se proporcionan items, actualizar items
  IF p_items IS NOT NULL THEN
    -- Eliminar items existentes
    DELETE FROM public.presupuestos_clientes_items WHERE id_presupuesto = p_id_presupuesto;
    
    -- Insertar nuevos items
    precio_total_calculado := 0;
    FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO public.presupuestos_clientes_items (
        id_presupuesto,
        id_articulo,
        cantidad,
        precio_unitario,
        precio_total,
        descripcion_personalizada
      ) VALUES (
        p_id_presupuesto,
        (item_record->>'id_articulo')::integer,
        COALESCE((item_record->>'cantidad')::integer, 1),
        (item_record->>'precio_unitario')::numeric,
        (item_record->>'precio_total')::numeric,
        item_record->>'descripcion_personalizada'
      );

      precio_total_calculado := precio_total_calculado + ((item_record->>'precio_total')::numeric);
    END LOOP;
  ELSE
    -- Calcular precio total de items existentes
    SELECT COALESCE(SUM(precio_total), 0)
    INTO precio_total_calculado
    FROM public.presupuestos_clientes_items
    WHERE id_presupuesto = p_id_presupuesto;
  END IF;

  -- Actualizar presupuesto con referencias explícitas
  UPDATE public.presupuestos_clientes
  SET
    fecha_vencimiento = COALESCE(p_fecha_vencimiento, public.presupuestos_clientes.fecha_vencimiento),
    observaciones_cliente = COALESCE(p_observaciones_cliente, public.presupuestos_clientes.observaciones_cliente),
    precio_total = precio_total_calculado,
    estado = COALESCE(p_estado, public.presupuestos_clientes.estado),
    fecha_envio = CASE 
      WHEN p_estado = 'enviado' AND estado_actual != 'enviado' THEN NOW()
      WHEN p_estado != 'enviado' THEN public.presupuestos_clientes.fecha_envio
      ELSE public.presupuestos_clientes.fecha_envio
    END,
    fecha_respuesta = CASE 
      WHEN p_estado IN ('aceptado', 'rechazado') AND estado_actual NOT IN ('aceptado', 'rechazado') THEN NOW()
      ELSE public.presupuestos_clientes.fecha_respuesta
    END,
    updated_at = NOW()
  WHERE presupuestos_clientes.id = p_id_presupuesto;

  RETURN QUERY
  SELECT p.id, p.numero_presupuesto, p.estado, p.precio_total
  FROM public.presupuestos_clientes p
  WHERE p.id = p_id_presupuesto;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_presupuesto_venta(p_id_presupuesto integer, p_actor_id integer DEFAULT NULL::integer, p_actor_nombre text DEFAULT NULL::text, p_cliente_nombre text DEFAULT NULL::text, p_cliente_telefono text DEFAULT NULL::text, p_cliente_email text DEFAULT NULL::text, p_cliente_dni_cuit text DEFAULT NULL::text, p_cliente_empresa text DEFAULT NULL::text, p_cliente_direccion text DEFAULT NULL::text, p_fecha_vencimiento date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_observaciones_internas text DEFAULT NULL::text, p_tipo_lista_precio text DEFAULT NULL::text, p_items jsonb DEFAULT NULL::jsonb, p_formas_pago text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_prev presupuestos_ventas%ROWTYPE;
  v_items_prev jsonb;
  v_item jsonb;
  v_id integer;
  v_keep integer[] := ARRAY[]::integer[];
  v_cant numeric;
  v_unit numeric;
  v_desc numeric;
  v_line numeric;
  v_total numeric := 0;
  v_new_id integer;
  v_lista text;
BEGIN
  SELECT * INTO v_prev
  FROM public.presupuestos_ventas
  WHERE id = p_id_presupuesto
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Presupuesto no encontrado';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(i) ORDER BY i.id), '[]'::jsonb)
  INTO v_items_prev
  FROM public.presupuestos_ventas_items i
  WHERE i.id_presupuesto = p_id_presupuesto;

  v_lista := NULLIF(btrim(COALESCE(p_tipo_lista_precio, '')), '');
  IF v_lista IS NOT NULL AND v_lista NOT IN ('lista_1', 'lista_2') THEN
    v_lista := v_prev.tipo_lista_precio;
  END IF;

  UPDATE public.presupuestos_ventas
  SET
    cliente_nombre = COALESCE(NULLIF(btrim(COALESCE(p_cliente_nombre, '')), ''), cliente_nombre),
    cliente_telefono = NULLIF(btrim(COALESCE(p_cliente_telefono, '')), ''),
    cliente_email = NULLIF(btrim(COALESCE(p_cliente_email, '')), ''),
    cliente_dni_cuit = NULLIF(btrim(COALESCE(p_cliente_dni_cuit, '')), ''),
    cliente_empresa = NULLIF(btrim(COALESCE(p_cliente_empresa, '')), ''),
    cliente_direccion = NULLIF(btrim(COALESCE(p_cliente_direccion, '')), ''),
    fecha_vencimiento = p_fecha_vencimiento,
    observaciones_cliente = NULLIF(btrim(COALESCE(p_observaciones_cliente, '')), ''),
    observaciones_internas = COALESCE(p_observaciones_internas, observaciones_internas),
    tipo_lista_precio = COALESCE(v_lista, tipo_lista_precio),
    formas_pago = COALESCE(p_formas_pago, formas_pago),
    updated_at = now()
  WHERE id = p_id_presupuesto;

  IF p_items IS NOT NULL THEN
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
      v_id := NULLIF(v_item->>'id', '')::integer;
      v_cant := COALESCE(NULLIF(replace(v_item->>'cantidad', ',', '.'), '')::numeric, 0);
      v_unit := COALESCE(NULLIF(replace(v_item->>'precio_unitario', ',', '.'), '')::numeric, 0);
      v_desc := COALESCE(NULLIF(replace(v_item->>'descuento', ',', '.'), '')::numeric, 0);
      IF v_cant < 0 THEN v_cant := 0; END IF;
      IF v_unit < 0 THEN v_unit := 0; END IF;
      IF v_desc < 0 THEN v_desc := 0; END IF;
      v_line := GREATEST(round(v_cant * v_unit - v_desc, 2), 0);
      v_total := v_total + v_line;

      IF v_id IS NOT NULL AND v_id > 0 AND EXISTS (
        SELECT 1 FROM public.presupuestos_ventas_items
        WHERE id = v_id AND id_presupuesto = p_id_presupuesto
      ) THEN
        UPDATE public.presupuestos_ventas_items
        SET
          descripcion = COALESCE(NULLIF(btrim(COALESCE(v_item->>'descripcion', '')), ''), descripcion),
          cantidad = v_cant,
          precio_unitario = v_unit,
          descuento = v_desc,
          precio_total = v_line,
          codigo_articulo = NULLIF(btrim(COALESCE(v_item->>'codigo_articulo', '')), ''),
          observaciones = NULLIF(btrim(COALESCE(v_item->>'observaciones', '')), '')
        WHERE id = v_id;
        v_keep := array_append(v_keep, v_id);
      ELSE
        INSERT INTO public.presupuestos_ventas_items (
          id_presupuesto, descripcion, cantidad, precio_unitario, descuento, precio_total,
          codigo_articulo, id_articulo_stock, observaciones
        ) VALUES (
          p_id_presupuesto,
          COALESCE(NULLIF(btrim(COALESCE(v_item->>'descripcion', '')), ''), 'Ítem'),
          v_cant,
          v_unit,
          v_desc,
          v_line,
          NULLIF(btrim(COALESCE(v_item->>'codigo_articulo', '')), ''),
          NULLIF(v_item->>'id_articulo_stock', '')::integer,
          NULLIF(btrim(COALESCE(v_item->>'observaciones', '')), '')
        )
        RETURNING id INTO v_new_id;
        v_keep := array_append(v_keep, v_new_id);
      END IF;
    END LOOP;

    DELETE FROM public.presupuestos_ventas_items
    WHERE id_presupuesto = p_id_presupuesto
      AND (cardinality(v_keep) = 0 OR NOT (id = ANY (v_keep)));

    UPDATE public.presupuestos_ventas
    SET precio_total = v_total, updated_at = now()
    WHERE id = p_id_presupuesto;
  END IF;

  INSERT INTO public.presupuestos_ventas_auditoria (
    id_presupuesto, accion, actor_id, actor_nombre, detalle
  ) VALUES (
    p_id_presupuesto,
    'editar',
    p_actor_id,
    NULLIF(btrim(COALESCE(p_actor_nombre, '')), ''),
    jsonb_build_object(
      'antes', jsonb_build_object(
        'cliente_nombre', v_prev.cliente_nombre,
        'precio_total', v_prev.precio_total,
        'formas_pago', v_prev.formas_pago,
        'items', v_items_prev
      ),
      'precio_total_nuevo', (SELECT precio_total FROM public.presupuestos_ventas WHERE id = p_id_presupuesto),
      'formas_pago', (SELECT formas_pago FROM public.presupuestos_ventas WHERE id = p_id_presupuesto)
    )
  );

  RETURN jsonb_build_object(
    'id', p_id_presupuesto,
    'precio_total', (SELECT precio_total FROM public.presupuestos_ventas WHERE id = p_id_presupuesto)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_scoring_cc(p_id_cliente integer, p_id_usuario integer, p_ajuste_manual integer DEFAULT NULL::integer, p_limite_credito numeric DEFAULT NULL::numeric, p_notas text DEFAULT NULL::text, p_recalcular boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._cc_usuario_es_admin(p_id_usuario) THEN
    RAISE EXCEPTION 'Solo administración puede modificar el scoring' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.clientes_cuenta_corriente SET
    score_ajuste_manual = CASE
      WHEN p_ajuste_manual IS NOT NULL THEN greatest(-30, least(30, p_ajuste_manual))
      ELSE score_ajuste_manual
    END,
    limite_credito = CASE WHEN p_limite_credito IS NOT NULL THEN p_limite_credito ELSE limite_credito END,
    score_notas_internas = CASE WHEN p_notas IS NOT NULL THEN nullif(trim(p_notas), '') ELSE score_notas_internas END,
    updated_at = now()
  WHERE id_cliente = p_id_cliente;

  IF NOT FOUND THEN RAISE EXCEPTION 'Cliente sin ficha CC' USING ERRCODE = 'P0001'; END IF;

  IF coalesce(p_recalcular, true) THEN
    RETURN public.calcular_scoring_cuenta_corriente(p_id_cliente, p_id_usuario, 'manual');
  END IF;

  RETURN (SELECT jsonb_build_object('id_cliente', id_cliente, 'score', score, 'score_nivel', score_nivel) FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_solo_turno_menu(p_id_menu integer, p_id_usuario integer, p_turno_almuerzo smallint)
 RETURNS menu_selecciones
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_menu public.menus_diarios;
  v_fecha_argentina date;
  v_result public.menu_selecciones;
  v_otros_en_turno integer;
BEGIN
  IF p_turno_almuerzo IS NULL OR p_turno_almuerzo NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Turno de almuerzo inválido (debe ser 1, 2 o 3)';
  END IF;

  SELECT * INTO v_menu FROM public.menus_diarios WHERE id = p_id_menu;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menú no encontrado';
  END IF;

  v_fecha_argentina := public.get_argentina_date();
  IF v_menu.fecha != v_fecha_argentina THEN
    RAISE EXCEPTION 'Solo se puede modificar el menú del día actual';
  END IF;

  SELECT * INTO v_result
  FROM public.menu_selecciones
  WHERE id_menu = p_id_menu AND id_usuario = p_id_usuario;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No tenés pedido registrado para el menú de hoy';
  END IF;

  IF v_result.turno_almuerzo = p_turno_almuerzo THEN
    RETURN v_result;
  END IF;

  SELECT COUNT(*)::integer INTO v_otros_en_turno
  FROM public.menu_selecciones ms
  WHERE ms.id_menu = p_id_menu
    AND ms.turno_almuerzo = p_turno_almuerzo
    AND ms.id_usuario != p_id_usuario;

  IF v_otros_en_turno >= 10 THEN
    RAISE EXCEPTION 'Ese turno de almuerzo ya está completo (máximo 10 personas)';
  END IF;

  UPDATE public.menu_selecciones
  SET turno_almuerzo = p_turno_almuerzo, fecha_seleccion = now()
  WHERE id_menu = p_id_menu AND id_usuario = p_id_usuario
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_sub_tareas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  sector_nombre text;
  tarea_existente boolean;
BEGIN
  -- Solo procesar si los sectores cambiaron
  IF OLD.sectores IS DISTINCT FROM NEW.sectores OR OLD.sector_inicial IS DISTINCT FROM NEW.sector_inicial THEN
    -- Eliminar sub-tareas de sectores que ya no están en la lista
    DELETE FROM public.tareas
    WHERE id_orden = NEW.id
      AND es_sub_tarea = true
      AND sector != ALL(NEW.sectores);
    
    -- Crear sub-tareas para sectores nuevos (excepto sector inicial)
    IF NEW.sectores IS NOT NULL AND array_length(NEW.sectores, 1) > 1 THEN
      FOREACH sector_nombre IN ARRAY NEW.sectores
      LOOP
        IF sector_nombre != NEW.sector_inicial THEN
          SELECT EXISTS (
            SELECT 1 FROM public.tareas
            WHERE id_orden = NEW.id
              AND sector = sector_nombre
              AND es_sub_tarea = true
          ) INTO tarea_existente;
          
          IF NOT tarea_existente THEN
            INSERT INTO public.tareas (
              id_orden,
              descripcion_tarea,
              estado_kanban,
              sector,
              es_sub_tarea
            ) VALUES (
              NEW.id,
              format('Tarea para sector %s - OP #%s', sector_nombre, NEW.numero_op),
              'Pendiente',
              sector_nombre,
              true
            );
          END IF;
        END IF;
      END LOOP;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_subcategoria_articulo(p_categoria character varying, p_subcategoria_antigua character varying, p_subcategoria_nueva character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Actualizar subcategoría
  UPDATE public.subcategorias_articulos
  SET subcategoria = p_subcategoria_nueva
  WHERE categoria = p_categoria AND subcategoria = p_subcategoria_antigua;
  
  -- Actualizar artículos que usan esta subcategoría
  UPDATE public.articulos_empresa
  SET subcategoria = p_subcategoria_nueva
  WHERE categoria = p_categoria AND subcategoria = p_subcategoria_antigua;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.actualizar_usuario(p_id integer, p_nombre text DEFAULT NULL::text, p_rol text DEFAULT NULL::text, p_password text DEFAULT NULL::text, p_actor_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  usuario_existente record;
  v_password_hash text;
  autentificacion_exists boolean;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_usuarios(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para actualizar usuarios';
  END IF;

  SELECT * INTO usuario_existente
  FROM public.usuarios usr
  WHERE usr.id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario con ID % no encontrado', p_id;
  END IF;

  IF p_rol IS NOT NULL THEN
    IF p_rol NOT IN (
      'administracion',
      'gerencia',
      'recursos-humanos',
      'diseno',
      'imprenta',
      'taller-grafico',
      'instalaciones',
      'metalurgica',
      'caja',
      'mostrador',
      'compras',
      'asesor-tecnico',
      'presupuestos'
    ) THEN
      RAISE EXCEPTION 'Rol inválido: %', p_rol;
    END IF;

    IF NOT public.actor_puede_asignar_rol(p_actor_id, p_rol) THEN
      RAISE EXCEPTION 'No autorizado para asignar el rol %', p_rol;
    END IF;
  END IF;

  IF p_nombre IS NOT NULL AND trim(p_nombre) = '' THEN
    RAISE EXCEPTION 'El nombre de usuario no puede estar vacío';
  END IF;

  IF p_password IS NOT NULL AND length(p_password) < 6 THEN
    RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
  END IF;

  IF p_nombre IS NOT NULL AND lower(trim(p_nombre)) != lower(usuario_existente.nombre) THEN
    IF EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE lower(u.nombre) = lower(trim(p_nombre))
        AND u.id != p_id
    ) THEN
      RAISE EXCEPTION 'El usuario "%" ya existe', trim(p_nombre);
    END IF;
  END IF;

  IF p_password IS NOT NULL THEN
    v_password_hash := crypt(p_password, gen_salt('bf'));
  ELSE
    v_password_hash := usuario_existente.password_hash;
  END IF;

  UPDATE public.usuarios u
  SET
    nombre = COALESCE(trim(p_nombre), usuario_existente.nombre),
    rol = COALESCE(p_rol, usuario_existente.rol),
    password_hash = v_password_hash
  WHERE u.id = p_id;

  SELECT EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'autentificacion'
  ) INTO autentificacion_exists;

  IF autentificacion_exists THEN
    BEGIN
      EXECUTE format('
        UPDATE public.autentificacion a
        SET nombre = %L,
            rol = %L,
            password_hash = %L
        WHERE a.nombre = %L
      ',
        COALESCE(trim(p_nombre), usuario_existente.nombre),
        COALESCE(p_rol, usuario_existente.rol),
        v_password_hash,
        usuario_existente.nombre
      );
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'No se pudo sincronizar con autentificacion: %', SQLERRM;
    END;
  END IF;

  RETURN QUERY
  SELECT
    p_id,
    (COALESCE(trim(p_nombre), usuario_existente.nombre))::text,
    (COALESCE(p_rol, usuario_existente.rol))::text;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.adjuntar_archivo_solicitud_permiso(p_id integer, p_id_usuario integer, p_archivo_adjunto_url text)
 RETURNS solicitudes_permisos
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result public.solicitudes_permisos;
  v_rol text;
BEGIN
  IF p_archivo_adjunto_url IS NULL OR length(trim(p_archivo_adjunto_url)) = 0 THEN
    RAISE EXCEPTION 'URL de adjunto vacía';
  END IF;

  SELECT rol::text INTO v_rol FROM public.usuarios WHERE id = p_id_usuario;

  UPDATE public.solicitudes_permisos s
  SET
    archivo_adjunto_url = trim(p_archivo_adjunto_url),
    updated_at = now()
  WHERE s.id = p_id
    AND (
      s.id_usuario = p_id_usuario
      OR v_rol IN ('recursos-humanos', 'administracion', 'gerencia')
    )
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'No se pudo adjuntar el archivo a la solicitud';
  END IF;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_cliente_cuenta_corriente(p_id_cliente integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.cliente_habilitado_cuenta_corriente(p_id_cliente) THEN
    RAISE EXCEPTION 'El cliente no cumple los requisitos de cuenta corriente. Completá el alta con documentación.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.clientes_cuenta_corriente (id_cliente)
  VALUES (p_id_cliente)
  ON CONFLICT (id_cliente) DO NOTHING;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_criterio_evaluacion(p_id_evaluacion integer, p_criterio character varying, p_calificacion numeric, p_descripcion text DEFAULT NULL::text, p_peso numeric DEFAULT 1.0, p_comentarios text DEFAULT NULL::text)
 RETURNS evaluaciones_criterios
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.evaluaciones_criterios;
BEGIN
  INSERT INTO public.evaluaciones_criterios (
    id_evaluacion, criterio, descripcion, calificacion, peso, comentarios
  )
  VALUES (
    p_id_evaluacion, p_criterio, p_descripcion, p_calificacion, p_peso, p_comentarios
  )
  RETURNING * INTO v_result;

  -- Actualizar calificación general de la evaluación
  UPDATE public.evaluaciones
  SET calificacion_general = (
    SELECT COALESCE(SUM(calificacion * peso) / NULLIF(SUM(peso), 0), 0)
    FROM public.evaluaciones_criterios
    WHERE id_evaluacion = p_id_evaluacion
  ),
  updated_at = now()
  WHERE id = p_id_evaluacion;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_etiqueta_disponible(p_nombre text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_nombre text := lower(trim(p_nombre));
  v_color varchar(7);
BEGIN
  IF v_nombre IS NULL OR v_nombre = '' THEN
    RETURN;
  END IF;

  v_color := public.generar_color_aleatorio();

  INSERT INTO public.etiquetas_disponibles (nombre, veces_usada, ultima_uso, color)
  VALUES (v_nombre, 1, now(), v_color)
  ON CONFLICT (nombre) DO UPDATE SET
    veces_usada = public.etiquetas_disponibles.veces_usada + 1,
    ultima_uso = now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_imagen_articulo_empresa(p_id_articulo integer, p_imagen_url text, p_orden integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, id_articulo integer, imagen_url text, orden integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_orden integer;
  nuevo_id integer;
  nuevo_id_articulo integer;
  nuevo_imagen_url text;
  nuevo_orden_val integer;
BEGIN
  -- Si no se proporciona orden, usar el máximo + 1
  IF p_orden IS NULL THEN
    SELECT COALESCE(MAX(orden), 0) + 1
    INTO nuevo_orden
    FROM public.articulos_empresa_imagenes
    WHERE id_articulo = p_id_articulo;
  ELSE
    nuevo_orden := p_orden;
  END IF;

  -- Insertar imagen
  INSERT INTO public.articulos_empresa_imagenes (id_articulo, imagen_url, orden)
  VALUES (p_id_articulo, p_imagen_url, nuevo_orden)
  RETURNING 
    articulos_empresa_imagenes.id,
    articulos_empresa_imagenes.id_articulo,
    articulos_empresa_imagenes.imagen_url,
    articulos_empresa_imagenes.orden
  INTO 
    nuevo_id,
    nuevo_id_articulo,
    nuevo_imagen_url,
    nuevo_orden_val;

  -- Retornar resultado usando variables en lugar de columna ambigua
  RETURN QUERY
  SELECT 
    nuevo_id,
    nuevo_id_articulo,
    nuevo_imagen_url,
    nuevo_orden_val;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_item_venta(p_id_venta integer, p_descripcion text, p_precio_unitario numeric, p_cantidad numeric DEFAULT 1.000, p_id_articulo_stock integer DEFAULT NULL::integer, p_codigo_articulo character varying DEFAULT NULL::character varying, p_descuento numeric DEFAULT 0, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id integer;
  v_precio_total numeric(15,2);
  v_result json;
BEGIN
  -- Validar que la venta existe
  IF NOT EXISTS (SELECT 1 FROM public.ventas WHERE id = p_id_venta) THEN
    SELECT json_build_object(
      'success', false,
      'error', 'Venta no encontrada'
    ) INTO v_result;
    RETURN v_result;
  END IF;

  -- Calcular precio total
  v_precio_total := (p_precio_unitario * p_cantidad) - COALESCE(p_descuento, 0);

  -- Insertar item
  INSERT INTO public.ventas_items (
    id_venta,
    id_articulo_stock,
    codigo_articulo,
    descripcion,
    cantidad,
    precio_unitario,
    precio_total,
    descuento,
    observaciones
  ) VALUES (
    p_id_venta,
    p_id_articulo_stock,
    p_codigo_articulo,
    p_descripcion,
    p_cantidad,
    p_precio_unitario,
    v_precio_total,
    p_descuento,
    p_observaciones
  ) RETURNING id INTO v_id;

  -- Actualizar valor total de la venta
  UPDATE public.ventas
  SET valor_total = (
    SELECT COALESCE(SUM(precio_total), 0)
    FROM public.ventas_items
    WHERE id_venta = p_id_venta
  ),
  updated_at = now()
  WHERE id = p_id_venta;

  SELECT json_build_object(
    'success', true,
    'data', json_build_object('id', v_id)
  ) INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.agregar_trabajo_galeria(p_id_orden integer, p_numero_op character varying, p_cliente character varying, p_imagen_url text, p_titulo text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_categoria text DEFAULT NULL::text, p_tags text[] DEFAULT NULL::text[], p_fecha_completado date DEFAULT CURRENT_DATE, p_usuario_subio_id integer DEFAULT NULL::integer, p_usuario_subio_nombre character varying DEFAULT NULL::character varying, p_visible_publico boolean DEFAULT true, p_destacado boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_new_id integer;
BEGIN
  INSERT INTO public.galeria_trabajos (
    id_orden,
    numero_op,
    cliente,
    titulo,
    descripcion,
    imagen_url,
    categoria,
    tags,
    fecha_completado,
    usuario_subio_id,
    usuario_subio_nombre,
    visible_publico,
    destacado
  )
  VALUES (
    p_id_orden,
    p_numero_op,
    p_cliente,
    p_titulo,
    p_descripcion,
    p_imagen_url,
    p_categoria,
    p_tags,
    p_fecha_completado,
    p_usuario_subio_id,
    p_usuario_subio_nombre,
    p_visible_publico,
    p_destacado
  )
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aplicar_efectos_factura(p_id_factura integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_f public.facturas_venta%ROWTYPE;
  v_cxc public.cuentas_por_cobrar%ROWTYPE;
  v_estado_pago text;
  v_venta_pagado numeric;
  v_total numeric;
  v_pagado numeric := 0;
  v_nuevo_total numeric;
  v_excedente numeric := 0;
  v_out jsonb := '{}'::jsonb;
BEGIN
  SELECT * INTO v_f FROM public.facturas_venta WHERE id = p_id_factura FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura % no encontrada', p_id_factura;
  END IF;
  IF v_f.estado <> 'Emitida' OR COALESCE(v_f.estado_afip, '') <> 'Autorizada' THEN
    RAISE EXCEPTION 'El comprobante % no está emitido y autorizado en AFIP', v_f.numero_factura;
  END IF;
  IF v_f.efectos_aplicados_at IS NOT NULL THEN
    RETURN jsonb_build_object('ya_aplicado', true);
  END IF;

  v_total := ABS(COALESCE(v_f.total, 0));

  IF v_f.tipo_comprobante LIKE 'Nota de Crédito%' THEN
    IF v_f.id_factura_referencia IS NOT NULL THEN
      SELECT * INTO v_cxc
      FROM public.cuentas_por_cobrar
      WHERE id_factura = v_f.id_factura_referencia
      ORDER BY id DESC
      LIMIT 1
      FOR UPDATE;

      IF FOUND THEN
        v_nuevo_total := GREATEST(COALESCE(v_cxc.monto_pagado, 0), COALESCE(v_cxc.monto_total, 0) - v_total);
        v_excedente := v_total - (COALESCE(v_cxc.monto_total, 0) - v_nuevo_total);

        UPDATE public.cuentas_por_cobrar SET
          monto_total = v_nuevo_total,
          monto_pendiente = GREATEST(0, v_nuevo_total - COALESCE(monto_pagado, 0)),
          estado = CASE
            WHEN v_nuevo_total - COALESCE(monto_pagado, 0) > 0 THEN estado
            WHEN COALESCE(monto_pagado, 0) > 0 THEN 'Pagado'
            ELSE 'Cancelado'
          END,
          observaciones = concat_ws(
            E'\n',
            NULLIF(observaciones, ''),
            format('%s %s: -$%s', v_f.tipo_comprobante, v_f.numero_factura, to_char(v_total, 'FM999999999990.00'))
              || CASE WHEN v_excedente > 0
                   THEN format(' (saldo a favor del cliente $%s)', to_char(v_excedente, 'FM999999999990.00'))
                   ELSE '' END
          ),
          updated_at = now()
        WHERE id = v_cxc.id;

        IF v_excedente > 0.005 THEN
          INSERT INTO public.saldos_favor_clientes (
            id_cliente, cliente_nombre, id_nota_credito, id_factura_origen, monto, disponible
          ) VALUES (
            COALESCE(v_f.id_cliente, v_cxc.id_cliente), COALESCE(NULLIF(v_f.cliente_nombre, ''), v_cxc.cliente_nombre),
            v_f.id, v_f.id_factura_referencia, round(v_excedente, 2), round(v_excedente, 2)
          )
          ON CONFLICT (id_nota_credito) DO NOTHING;
        END IF;

        v_out := v_out || jsonb_build_object('cxc_ajustada', v_cxc.id, 'saldo_a_favor', v_excedente);
      END IF;
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.cuentas_por_cobrar WHERE id_factura = v_f.id) THEN
    IF v_f.id_venta IS NOT NULL AND v_f.tipo_comprobante LIKE 'Factura%' THEN
      SELECT estado_pago, monto_pagado INTO v_estado_pago, v_venta_pagado
      FROM public.ventas
      WHERE id = v_f.id_venta;

      IF v_estado_pago = 'Pagado' THEN
        v_pagado := v_total;
      ELSIF v_estado_pago = 'Parcial' THEN
        v_pagado := LEAST(v_total, GREATEST(0, COALESCE(v_venta_pagado, 0)));
      END IF;
    END IF;

    INSERT INTO public.cuentas_por_cobrar (
      id_factura, id_cliente, cliente_nombre, monto_total, monto_pagado, monto_pendiente,
      fecha_emision, fecha_vencimiento, estado, observaciones
    ) VALUES (
      v_f.id,
      v_f.id_cliente,
      COALESCE(NULLIF(v_f.cliente_nombre, ''), 'Cliente'),
      v_total,
      v_pagado,
      v_total - v_pagado,
      v_f.fecha_emision,
      v_f.fecha_vencimiento,
      CASE WHEN v_total - v_pagado <= 0 THEN 'Pagado' WHEN v_pagado > 0 THEN 'Parcial' ELSE 'Pendiente' END,
      CASE WHEN v_pagado > 0 THEN format('Cobrado en la venta #%s', v_f.id_venta) END
    );
    v_out := v_out || jsonb_build_object('cxc_creada', true, 'monto_pagado_venta', v_pagado);
  END IF;

  BEGIN
    PERFORM public.crear_asiento_desde_factura(v_f.id);
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || jsonb_build_object('asiento_error', SQLERRM);
  END;

  -- Lo cobrado en la venta cancela Deudores contra Caja / Bancos
  BEGIN
    PERFORM public.crear_asiento_cobro_en_venta(v_f.id);
  EXCEPTION WHEN OTHERS THEN
    v_out := v_out || jsonb_build_object('asiento_error', 'Asiento del cobro en la venta: ' || SQLERRM);
  END;

  UPDATE public.facturas_venta SET efectos_aplicados_at = now() WHERE id = v_f.id;
  RETURN v_out || jsonb_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_evaluacion(p_id integer, p_id_aprobador integer)
 RETURNS evaluaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.evaluaciones;
BEGIN
  UPDATE public.evaluaciones
  SET
    estado = 'aprobada',
    aprobado_por = p_id_aprobador,
    fecha_aprobacion = now(),
    updated_at = now()
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.evaluaciones WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_rechazar_ausencia(p_id integer, p_estado character varying, p_id_aprobador integer, p_observaciones text DEFAULT NULL::text)
 RETURNS ausencias
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.ausencias;
BEGIN
  UPDATE public.ausencias
  SET
    estado = p_estado,
    aprobado_por = p_id_aprobador,
    fecha_aprobacion = CASE WHEN p_estado = 'aprobado' THEN now() ELSE NULL END,
    observaciones = COALESCE(p_observaciones, observaciones),
    updated_at = now()
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.ausencias WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_rechazar_inscripcion(p_id integer, p_estado character varying, p_id_aprobador integer, p_motivo_rechazo text)
 RETURNS capacitaciones_inscripciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.capacitaciones_inscripciones;
BEGIN
  IF p_estado NOT IN ('aprobado', 'rechazado') THEN
    RAISE EXCEPTION 'Estado inválido. Debe ser "aprobado" o "rechazado"';
  END IF;

  UPDATE public.capacitaciones_inscripciones
  SET
    estado = p_estado,
    aprobado_por = p_id_aprobador,
    fecha_aprobacion = now(),
    motivo_rechazo = CASE WHEN p_estado = 'rechazado' THEN p_motivo_rechazo ELSE NULL END,
    updated_at = now()
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.capacitaciones_inscripciones WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_rechazar_solicitud(p_id integer, p_estado character varying, p_id_aprobador integer, p_motivo_rechazo text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text)
 RETURNS solicitudes_permisos
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.solicitudes_permisos;
BEGIN
  UPDATE public.solicitudes_permisos
  SET
    estado = p_estado,
    aprobado_por = p_id_aprobador,
    fecha_aprobacion = CASE WHEN p_estado = 'aprobado' THEN now() ELSE NULL END,
    motivo_rechazo = CASE WHEN p_estado = 'rechazado' THEN p_motivo_rechazo ELSE NULL END,
    observaciones = COALESCE(p_observaciones, observaciones),
    updated_at = now()
  WHERE id = p_id;

  SELECT * INTO v_result FROM public.solicitudes_permisos WHERE id = p_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_rechazar_solicitud_he(p_id bigint, p_estado text, p_id_aprobador integer, p_motivo_rechazo text DEFAULT NULL::text)
 RETURNS rrhh_solicitudes_he
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.rrhh_solicitudes_he;
  v_novedad_id bigint;
  v_obs text;
BEGIN
  IF p_estado NOT IN ('aprobado', 'rechazado') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;
  IF p_id_aprobador IS NULL OR p_id_aprobador <= 0 THEN
    RAISE EXCEPTION 'Aprobador inválido';
  END IF;

  SELECT * INTO v_row FROM public.rrhh_solicitudes_he WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud no encontrada';
  END IF;
  IF v_row.estado <> 'pendiente' THEN
    RAISE EXCEPTION 'La solicitud ya fue procesada';
  END IF;
  IF v_row.id_usuario = p_id_aprobador THEN
    RAISE EXCEPTION 'No podés aprobar o rechazar tu propia solicitud';
  END IF;

  IF p_estado = 'rechazado' THEN
    IF p_motivo_rechazo IS NULL OR btrim(p_motivo_rechazo) = '' THEN
      RAISE EXCEPTION 'Indicá el motivo del rechazo';
    END IF;
    UPDATE public.rrhh_solicitudes_he
    SET estado = 'rechazado',
        motivo_rechazo = btrim(p_motivo_rechazo),
        aprobado_por = p_id_aprobador,
        aprobado_at = now(),
        updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_row;
    RETURN v_row;
  END IF;

  v_obs := '[HE declarada] ' || v_row.observaciones;
  v_novedad_id := nextval('public.rrhh_novedades_id_seq');

  INSERT INTO public.rrhh_novedades (
    id, id_usuario, id_solicitud_permiso, grupo, codigo,
    fecha_desde, fecha_hasta, duracion_minutos, horas_extra_cantidad,
    observaciones, adjuntos, registrado_por, created_at, updated_at
  ) VALUES (
    v_novedad_id,
    v_row.id_usuario,
    NULL,
    'horas_extra',
    v_row.tipo,
    v_row.fecha,
    v_row.fecha,
    NULL,
    v_row.horas,
    v_obs,
    COALESCE(v_row.adjuntos, '[]'::jsonb),
    p_id_aprobador,
    now(),
    now()
  );

  UPDATE public.rrhh_solicitudes_he
  SET estado = 'aprobado',
      aprobado_por = p_id_aprobador,
      aprobado_at = now(),
      id_novedad = v_novedad_id,
      motivo_rechazo = NULL,
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aprobar_revision_orden(p_id_revision integer, p_comentarios text DEFAULT NULL::text)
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
  SET estado_revision = 'aprobado',
      comentarios = COALESCE(p_comentarios, comentarios),
      fecha_aprobacion = now()
  WHERE id = p_id_revision;

  -- Actualizar estado de revisión en la orden
  UPDATE public.ordenes_trabajo
  SET estado_revision = 'aprobado'
  WHERE id = v_id_orden;

  -- 🔔 NOTIFICAR AL OPERARIO/CREADOR DE LA ORDEN (la otra parte)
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
        '✅ Revisión aprobada',
        format('La orden #%s (%s) del sector %s fue aprobada por %s%s', 
          v_orden_data.numero_op, 
          v_orden_data.cliente,
          COALESCE(v_orden_data.sector, 'Sin sector'),
          v_revision_data.usuario_revisor_nombre,
          CASE WHEN p_comentarios IS NOT NULL AND trim(p_comentarios) != '' 
            THEN format(E'\n\nComentarios: %s', p_comentarios)
            ELSE ''
          END),
        'success',
        v_id_orden,
        false
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación de aprobación: %', SQLERRM;
    END;
  END IF;

  -- 🔔 NOTIFICAR AL REVISOR (confirmación)
  BEGIN
    INSERT INTO public.user_notifications (
      user_id, title, description, type, orden_id, is_read
    ) VALUES (
      v_revision_data.usuario_revisor_id,
      '✅ Revisión aprobada',
      format('Aprobaste la revisión de la orden #%s (%s) del sector %s', 
        v_orden_data.numero_op, 
        v_orden_data.cliente,
        COALESCE(v_orden_data.sector, 'Sin sector')),
      'success',
      v_id_orden,
      false
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error creando notificación de confirmación para revisor: %', SQLERRM;
  END;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.asignar_usuario_a_sector(p_usuario_id integer, p_sector_nombre text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_sector_id integer;
BEGIN
  -- Obtener el ID del sector por nombre
  SELECT id INTO v_sector_id
  FROM public.sectores
  WHERE nombre = p_sector_nombre;
  
  IF v_sector_id IS NULL THEN
    RAISE EXCEPTION 'Sector "%" no encontrado', p_sector_nombre;
  END IF;
  
  -- Insertar relación si no existe
  INSERT INTO public.usuario_sectores (usuario_id, sector_id)
  VALUES (p_usuario_id, v_sector_id)
  ON CONFLICT (usuario_id, sector_id) DO NOTHING;
  
  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.asociar_brief_a_orden(p_token_brief character varying, p_id_orden integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_brief_id integer;
  v_email text;
  v_cliente_id integer;
  v_numero_op varchar(255);
  v_spec text := '';
  v_mockup_url text;
  archivo_record RECORD;
  b RECORD;
BEGIN
  SELECT bp.* INTO b
  FROM public.briefs_publicos bp
  WHERE bp.token = p_token_brief;

  IF b.id IS NULL THEN
    RAISE EXCEPTION 'Brief no encontrado';
  END IF;

  v_brief_id := b.id;
  v_email := b.email_cliente;

  UPDATE public.briefs_publicos
  SET id_orden_asociada = p_id_orden
  WHERE id = v_brief_id;

  IF b.tipo_producto_otro IS NOT NULL AND trim(b.tipo_producto_otro) <> '' THEN
    v_spec := v_spec || E'\n[Otro producto]\n' || trim(b.tipo_producto_otro);
  END IF;
  IF b.objetivo_proyecto IS NOT NULL AND trim(b.objetivo_proyecto) <> '' THEN
    v_spec := v_spec || E'\n[Objetivo]\n' || trim(b.objetivo_proyecto);
  END IF;
  IF b.brief_publico IS NOT NULL AND trim(b.brief_publico) <> '' THEN
    v_spec := v_spec || E'\n[Brief cliente]\n' || trim(b.brief_publico);
  END IF;
  IF b.donde_colocados IS NOT NULL AND trim(b.donde_colocados) <> '' THEN
    v_spec := v_spec || E'\n[Ubicación / uso]\n' || trim(b.donde_colocados);
  END IF;
  IF b.digital_o_impresion IS NOT NULL AND trim(b.digital_o_impresion) <> '' THEN
    v_spec := v_spec || E'\n[Formato]\n' || trim(b.digital_o_impresion);
  END IF;
  IF b.cantidades IS NOT NULL AND trim(b.cantidades) <> '' THEN
    v_spec := v_spec || E'\n[Cantidades]\n' || trim(b.cantidades);
  END IF;
  IF b.estilo_diseno IS NOT NULL AND trim(b.estilo_diseno) <> '' THEN
    v_spec := v_spec || E'\n[Estilo]\n' || trim(b.estilo_diseno);
  END IF;
  IF b.referencias IS NOT NULL AND trim(b.referencias) <> '' THEN
    v_spec := v_spec || E'\n[Referencias]\n' || trim(b.referencias);
  END IF;
  IF b.referencias_links IS NOT NULL AND trim(b.referencias_links) <> '' THEN
    v_spec := v_spec || E'\n[Links referencia]\n' || trim(b.referencias_links);
  END IF;

  v_mockup_url := public.brief_mockup_url(v_brief_id);
  IF v_mockup_url IS NOT NULL THEN
    v_spec := v_spec || E'\n[Mockup vista previa]\n' || v_mockup_url;
  END IF;

  UPDATE public.ordenes_trabajo ot
  SET
    cliente_nombre_completo = b.cliente_nombre_completo,
    cliente_empresa = b.cliente_empresa,
    telefono_cliente = COALESCE(b.telefono_cliente, ot.telefono_cliente),
    email_cliente = COALESCE(b.email_cliente, ot.email_cliente),
    tipo_producto_servicio = b.tipo_producto_servicio,
    tipo_producto_otro = b.tipo_producto_otro,
    necesita_asesoramiento = b.necesita_asesoramiento,
    donde_colocados = b.donde_colocados,
    digital_o_impresion = b.digital_o_impresion,
    cantidades = b.cantidades,
    objetivo_proyecto = COALESCE(b.objetivo_proyecto, ot.objetivo_proyecto),
    material_logo = b.material_logo,
    material_textos = b.material_textos,
    material_imagenes = b.material_imagenes,
    tiene_referencias = b.tiene_referencias,
    referencias_links = b.referencias_links,
    brief_publico = COALESCE(b.brief_publico, ot.brief_publico),
    estilo_diseno = COALESCE(b.estilo_diseno, ot.estilo_diseno),
    referencias = COALESCE(b.referencias, ot.referencias),
    fecha_limite_brief = b.fecha_limite_brief,
    es_urgencia = b.es_urgencia,
    descripcion = trim(
      COALESCE(ot.descripcion, '') ||
      CASE WHEN trim(v_spec) <> '' THEN E'\n\n--- Brief portal cliente ---' || v_spec ELSE '' END
    ),
    etiquetas = (
      SELECT array_agg(DISTINCT e)
      FROM unnest(COALESCE(ot.etiquetas, ARRAY[]::text[]) || ARRAY['Brief portal']::text[]) AS e
    )
  WHERE ot.id = p_id_orden;

  FOR archivo_record IN
    SELECT * FROM public.briefs_publicos_archivos ba
    WHERE ba.id_brief = v_brief_id
  LOOP
    INSERT INTO public.enlaces_adjuntos (id_orden, titulo, url)
    VALUES (
      p_id_orden,
      CASE
        WHEN archivo_record.tipo = 'mockup_vista_previa'
          OR lower(coalesce(archivo_record.nombre_archivo, '')) LIKE 'mockup-vista-previa%'
          THEN 'Mockup brief · ' || COALESCE(b.cliente_nombre_completo, 'Cliente')
        WHEN archivo_record.tipo = 'referencia_cliente'
          THEN 'Referencia brief · ' || coalesce(archivo_record.nombre_archivo, 'imagen')
        ELSE coalesce(archivo_record.nombre_archivo, 'Archivo brief')
      END,
      archivo_record.url
    );
  END LOOP;

  v_cliente_id := NULL;
  IF v_email IS NOT NULL AND length(trim(v_email)) > 0 THEN
    SELECT c.id INTO v_cliente_id
    FROM public.clientes c
    WHERE lower(c.email) = lower(trim(v_email))
    ORDER BY c.id DESC
    LIMIT 1;
  END IF;

  SELECT numero_op INTO v_numero_op
  FROM public.ordenes_trabajo
  WHERE id = p_id_orden;

  IF v_cliente_id IS NOT NULL THEN
    BEGIN
      PERFORM public.crear_notificacion_cliente(
        v_cliente_id,
        'op_desde_brief',
        'Tu brief ahora es una OP',
        'Creamos la OP ' || COALESCE(v_numero_op, p_id_orden::text) || ' a partir de tu brief.',
        NULL,
        NULL
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Error notificación asociar_brief_a_orden: %', SQLERRM;
    END;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.autenticar_cliente(p_usuario character varying, p_password text)
 RETURNS TABLE(id integer, usuario character varying, nombre character varying, apellido character varying, empresa character varying, email character varying, telefono character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  cliente_id integer;
  cliente_usuario varchar;
  cliente_nombre varchar;
  cliente_apellido varchar;
  cliente_empresa varchar;
  cliente_email varchar;
  cliente_telefono varchar;
  cliente_password_hash text;
  password_match boolean;
BEGIN
  -- Buscar cliente por usuario con es_cliente_web = true y activo = true
  SELECT 
    c.id,
    c.usuario,
    c.nombre,
    c.apellido,
    c.empresa,
    c.email,
    c.telefono,
    c.password_hash
  INTO 
    cliente_id,
    cliente_usuario,
    cliente_nombre,
    cliente_apellido,
    cliente_empresa,
    cliente_email,
    cliente_telefono,
    cliente_password_hash
  FROM public.clientes c
  WHERE c.usuario = p_usuario 
    AND c.es_cliente_web = true 
    AND c.activo = true;

  IF cliente_id IS NULL THEN
    RAISE EXCEPTION 'Usuario o contraseña incorrectos';
  END IF;

  -- Verificar contraseña
  password_match := (cliente_password_hash = crypt(p_password, cliente_password_hash));

  IF NOT password_match THEN
    RAISE EXCEPTION 'Usuario o contraseña incorrectos';
  END IF;

  -- Retornar datos del cliente
  RETURN QUERY
  SELECT
    cliente_id,
    cliente_usuario,
    cliente_nombre,
    cliente_apellido,
    cliente_empresa,
    cliente_email,
    cliente_telefono;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.auto_asignar_operario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  operario_asignado text;
BEGIN
  -- Solo auto-asignar si:
  -- 1. No hay operario asignado
  -- 2. Hay un sector asignado
  -- 3. No es una ficha duplicada
  IF NEW.operario_asignado IS NULL 
     AND NEW.sector IS NOT NULL 
     AND trim(NEW.sector) != ''
     AND NEW.es_duplicado = false THEN
    
    -- Obtener operario disponible
    operario_asignado := public.obtener_operario_disponible(NEW.sector);
    
    IF operario_asignado IS NOT NULL THEN
      NEW.operario_asignado := operario_asignado;
      RAISE NOTICE '✅ Operario % auto-asignado a orden #% (sector: %)', 
        operario_asignado, NEW.numero_op, NEW.sector;
    ELSE
      RAISE NOTICE '⚠️ No se encontró operario disponible para sector: %', NEW.sector;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.bloquear_pagos_proveedores_demo()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.numero_pago IN ('00000-00010447', '00000-00010621', '00000-00010774')
     AND upper(trim(COALESCE(NEW.proveedor_nombre, ''))) LIKE '%IGENAR%' THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.board_notification_recipients(sector_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY SELECT * FROM public.get_users_by_sector(NULLIF(trim(sector_nombre), ''));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.board_order_notification_recipients(p_sector text, p_operario_nombre text, p_creador_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT * FROM public.get_users_by_sector(NULLIF(trim(p_sector), ''))
  UNION ALL
  SELECT u.id, u.nombre FROM public.usuarios u
  WHERE u.id IN (
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_operario_nombre), ''))
    UNION
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_creador_nombre), ''))
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.brief_mockup_url(p_id_brief integer)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  SELECT a.url
  FROM public.briefs_publicos_archivos a
  WHERE a.id_brief = p_id_brief
    AND (
      a.tipo = 'mockup_vista_previa'
      OR lower(coalesce(a.nombre_archivo, '')) LIKE 'mockup-vista-previa%'
    )
  ORDER BY a.uploaded_at DESC NULLS LAST, a.id DESC
  LIMIT 1;
$function$
;

CREATE OR REPLACE FUNCTION public.buscar_clientes(p_query text)
 RETURNS TABLE(id integer, nombre text, dni_cuit text, telefono text, email text, direccion text, ubicacion_link text, drive_link text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT c.id, c.nombre, c.dni_cuit, c.telefono, c.email, c.direccion, c.ubicacion_link, c.drive_link
  FROM public.clientes c
  WHERE LOWER(c.nombre) LIKE LOWER('%' || p_query || '%')
     OR (c.dni_cuit IS NOT NULL AND c.dni_cuit LIKE '%' || p_query || '%')
  ORDER BY c.nombre
  LIMIT 20;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.buscar_o_crear_cliente(p_nombre text, p_dni_cuit text DEFAULT NULL::text, p_telefono text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_direccion text DEFAULT NULL::text, p_ubicacion_link text DEFAULT NULL::text, p_drive_link text DEFAULT NULL::text, p_condicion_iva text DEFAULT NULL::text)
 RETURNS TABLE(id integer, nombre text, dni_cuit text, telefono text, email text, direccion text, ubicacion_link text, drive_link text, condicion_iva text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cliente_id integer;
  v_dni_norm text;
  v_iva text;
BEGIN
  v_dni_norm := NULLIF(regexp_replace(upper(trim(COALESCE(p_dni_cuit, ''))), '[^0-9A-Z]', '', 'g'), '');
  v_iva := public.normalizar_condicion_iva_cliente(p_condicion_iva);

  IF v_dni_norm IS NOT NULL AND length(v_dni_norm) >= 8 THEN
    SELECT c.id INTO v_cliente_id
    FROM public.clientes c
    WHERE regexp_replace(upper(trim(COALESCE(c.dni_cuit, ''))), '[^0-9A-Z]', '', 'g') = v_dni_norm
    ORDER BY c.id
    LIMIT 1;
  END IF;

  IF v_cliente_id IS NULL AND NULLIF(trim(p_nombre), '') IS NOT NULL THEN
    SELECT c.id INTO v_cliente_id
    FROM public.clientes c
    WHERE lower(trim(c.nombre)) = lower(trim(p_nombre))
    ORDER BY c.id
    LIMIT 1;
  END IF;

  IF v_cliente_id IS NOT NULL THEN
    UPDATE public.clientes AS c
    SET
      dni_cuit = COALESCE(NULLIF(trim(p_dni_cuit), ''), c.dni_cuit),
      telefono = COALESCE(NULLIF(trim(p_telefono), ''), c.telefono),
      email = COALESCE(NULLIF(trim(p_email), ''), c.email),
      direccion = COALESCE(NULLIF(trim(p_direccion), ''), c.direccion),
      ubicacion_link = COALESCE(NULLIF(trim(p_ubicacion_link), ''), c.ubicacion_link),
      drive_link = COALESCE(NULLIF(trim(p_drive_link), ''), c.drive_link),
      condicion_iva = COALESCE(v_iva, c.condicion_iva)
    WHERE c.id = v_cliente_id;

    RETURN QUERY
    SELECT c.id, c.nombre, c.dni_cuit, c.telefono, c.email, c.direccion, c.ubicacion_link, c.drive_link, c.condicion_iva
    FROM public.clientes c
    WHERE c.id = v_cliente_id;
  ELSE
    IF v_iva IS NULL THEN
      RAISE EXCEPTION 'La condición de IVA es obligatoria';
    END IF;

    INSERT INTO public.clientes (nombre, dni_cuit, telefono, email, direccion, ubicacion_link, drive_link, condicion_iva)
    VALUES (
      trim(p_nombre),
      NULLIF(trim(p_dni_cuit), ''),
      NULLIF(trim(p_telefono), ''),
      NULLIF(trim(p_email), ''),
      NULLIF(trim(p_direccion), ''),
      NULLIF(trim(p_ubicacion_link), ''),
      NULLIF(trim(p_drive_link), ''),
      v_iva
    )
    RETURNING public.clientes.id INTO v_cliente_id;

    RETURN QUERY
    SELECT c.id, c.nombre, c.dni_cuit, c.telefono, c.email, c.direccion, c.ubicacion_link, c.drive_link, c.condicion_iva
    FROM public.clientes c
    WHERE c.id = v_cliente_id;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.buscar_reclamos_publico(p_email text, p_telefono text)
 RETURNS TABLE(id bigint, descripcion text, estado text, numero_op text, foto_producto_url text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_telefono_norm text;
BEGIN
  IF (p_email IS NULL OR trim(p_email) = '') AND (p_telefono IS NULL OR trim(p_telefono) = '') THEN
    RETURN;
  END IF;

  v_telefono_norm := NULL;
  IF p_telefono IS NOT NULL AND trim(p_telefono) <> '' THEN
    v_telefono_norm := regexp_replace(trim(p_telefono), '[^0-9]', '', 'g');
  END IF;

  RETURN QUERY
  SELECT r.id, r.descripcion, r.estado, r.numero_op, r.foto_producto_url, r.created_at
  FROM atencion_reclamos r
  WHERE
    (p_email IS NOT NULL AND trim(p_email) <> '' AND lower(trim(r.cliente_email)) = lower(trim(p_email)))
    OR
    (v_telefono_norm IS NOT NULL AND v_telefono_norm <> '' AND regexp_replace(coalesce(r.cliente_telefono, ''), '[^0-9]', '', 'g') = v_telefono_norm)
  ORDER BY r.created_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_delete_arqueo(p_actor_id integer, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slug text;
BEGIN
  IF p_actor_id IS NULL OR p_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado para borrar arqueos de caja';
  END IF;

  SELECT a.caja_slug INTO v_slug
  FROM public.control_caja_arqueos a
  WHERE a.id = p_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug) THEN
    RAISE EXCEPTION 'No autorizado para borrar arqueos de caja';
  END IF;

  DELETE FROM public.control_caja_arqueos WHERE id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_delete_cierre(p_actor_id integer, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slug text;
BEGIN
  IF p_actor_id IS NULL OR p_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado para borrar cierres de caja';
  END IF;

  SELECT c.caja_slug INTO v_slug
  FROM public.control_caja_cierres c
  WHERE c.id = p_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug) THEN
    RAISE EXCEPTION 'No autorizado para borrar cierres de caja';
  END IF;

  -- Desvincular movimientos del cierre (mismo actor)
  UPDATE public.control_caja_movimientos m
  SET cierre_id = NULL, updated_at = now()
  WHERE m.cierre_id = p_id
    AND public.actor_puede_grabar_movimiento_caja(p_actor_id, m.origen_slug, m.destino_slug);

  DELETE FROM public.control_caja_cierres WHERE id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_delete_movimiento(p_actor_id integer, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_origen text;
  v_destino text;
BEGIN
  IF p_actor_id IS NULL OR p_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado para borrar movimientos de caja';
  END IF;

  SELECT m.origen_slug, m.destino_slug INTO v_origen, v_destino
  FROM public.control_caja_movimientos m
  WHERE m.id = p_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF NOT public.actor_puede_grabar_movimiento_caja(p_actor_id, v_origen, v_destino) THEN
    RAISE EXCEPTION 'No autorizado para borrar movimientos de caja';
  END IF;

  DELETE FROM public.control_caja_movimientos WHERE id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_insert_movimientos(p_actor_id integer, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_elem jsonb;
  v_count integer := 0;
BEGIN
  IF p_actor_id IS NULL OR p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'No autorizado para importar movimientos de caja';
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_rows)
  LOOP
    PERFORM public.caja_upsert_movimiento(p_actor_id, v_elem);
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_upsert_arqueo(p_actor_id integer, p_row jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slug text := p_row->>'caja_slug';
  v_id uuid;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL THEN
    RAISE EXCEPTION 'No autorizado para escribir arqueos de caja';
  END IF;

  IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug) THEN
    RAISE EXCEPTION 'No autorizado para escribir arqueos de caja';
  END IF;

  v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());

  INSERT INTO public.control_caja_arqueos AS a (
    id, fecha, caja_slug, turno, id_usuario, usuario_nombre,
    billetes, total, diferencia, estado_arqueo, saldos, firma_data_url
  ) VALUES (
    v_id,
    (p_row->>'fecha')::date,
    v_slug,
    COALESCE(NULLIF(p_row->>'turno', ''), 'unico'),
    NULLIF(p_row->>'id_usuario', '')::integer,
    NULLIF(p_row->>'usuario_nombre', ''),
    COALESCE(p_row->'billetes', '{}'::jsonb),
    COALESCE((p_row->>'total')::numeric, 0),
    NULLIF(p_row->>'diferencia', '')::numeric,
    NULLIF(p_row->>'estado_arqueo', ''),
    CASE WHEN p_row ? 'saldos' AND p_row->'saldos' IS NOT NULL AND p_row->>'saldos' <> 'null'
      THEN p_row->'saldos' ELSE NULL END,
    NULLIF(p_row->>'firma_data_url', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    fecha = EXCLUDED.fecha,
    caja_slug = EXCLUDED.caja_slug,
    turno = EXCLUDED.turno,
    id_usuario = EXCLUDED.id_usuario,
    usuario_nombre = EXCLUDED.usuario_nombre,
    billetes = EXCLUDED.billetes,
    total = EXCLUDED.total,
    diferencia = EXCLUDED.diferencia,
    estado_arqueo = EXCLUDED.estado_arqueo,
    saldos = EXCLUDED.saldos,
    firma_data_url = EXCLUDED.firma_data_url;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_upsert_aux(p_actor_id integer, p_kind text, p_row jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slug text;
  v_id uuid;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL OR p_kind IS NULL THEN
    RAISE EXCEPTION 'No autorizado para escribir en caja';
  END IF;

  IF p_kind = 'caja' THEN
    v_slug := p_row->>'slug';
    IF v_slug IN ('admin', 'vuelto') THEN
      IF NOT public.actor_es_admin_caja(p_actor_id) THEN
        RAISE EXCEPTION 'No autorizado para escribir cajas de sistema';
      END IF;
    ELSIF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug)
      AND NOT public.actor_es_admin_caja(p_actor_id) THEN
      -- Titular creando su propia u-{id}
      IF NOT (v_slug ~ ('^u-' || p_actor_id || '$')) THEN
        RAISE EXCEPTION 'No autorizado para escribir registro de caja';
      END IF;
    END IF;

    INSERT INTO public.control_caja_cajas AS c (
      slug, nombre, fondo_fijo, activa, id_usuario, updated_at
    ) VALUES (
      v_slug,
      COALESCE(NULLIF(p_row->>'nombre', ''), v_slug),
      COALESCE((p_row->>'fondo_fijo')::numeric, 0),
      COALESCE((p_row->>'activa')::boolean, true),
      NULLIF(p_row->>'id_usuario', '')::integer,
      COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    )
    ON CONFLICT (slug) DO UPDATE SET
      nombre = EXCLUDED.nombre,
      fondo_fijo = EXCLUDED.fondo_fijo,
      activa = EXCLUDED.activa,
      id_usuario = COALESCE(EXCLUDED.id_usuario, c.id_usuario),
      updated_at = EXCLUDED.updated_at;
    RETURN;
  END IF;

  IF p_kind = 'traspaso' THEN
    v_slug := p_row->>'caja_origen_slug';
    IF NOT public.actor_puede_grabar_movimiento_caja(
      p_actor_id, v_slug, p_row->>'caja_destino_slug'
    ) THEN
      RAISE EXCEPTION 'No autorizado para escribir traspasos de caja';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    INSERT INTO public.control_caja_traspasos AS t (
      id, fecha, caja_origen_slug, caja_destino_slug,
      id_usuario, usuario_nombre, comprobante, monto_total,
      efectivo, tarjeta, transferencia_bancaria, cheque, documento, otros,
      estado, observacion, updated_at
    ) VALUES (
      v_id,
      (p_row->>'fecha')::date,
      v_slug,
      p_row->>'caja_destino_slug',
      NULLIF(p_row->>'id_usuario', '')::integer,
      NULLIF(p_row->>'usuario_nombre', ''),
      NULLIF(p_row->>'comprobante', ''),
      COALESCE((p_row->>'monto_total')::numeric, 0),
      COALESCE((p_row->>'efectivo')::numeric, 0),
      COALESCE((p_row->>'tarjeta')::numeric, 0),
      COALESCE((p_row->>'transferencia_bancaria')::numeric, 0),
      COALESCE((p_row->>'cheque')::numeric, 0),
      COALESCE((p_row->>'documento')::numeric, 0),
      COALESCE((p_row->>'otros')::numeric, 0),
      COALESCE(NULLIF(p_row->>'estado', ''), 'pendiente'),
      NULLIF(p_row->>'observacion', ''),
      COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    )
    ON CONFLICT (id) DO UPDATE SET
      fecha = EXCLUDED.fecha,
      caja_origen_slug = EXCLUDED.caja_origen_slug,
      caja_destino_slug = EXCLUDED.caja_destino_slug,
      id_usuario = EXCLUDED.id_usuario,
      usuario_nombre = EXCLUDED.usuario_nombre,
      comprobante = EXCLUDED.comprobante,
      monto_total = EXCLUDED.monto_total,
      efectivo = EXCLUDED.efectivo,
      tarjeta = EXCLUDED.tarjeta,
      transferencia_bancaria = EXCLUDED.transferencia_bancaria,
      cheque = EXCLUDED.cheque,
      documento = EXCLUDED.documento,
      otros = EXCLUDED.otros,
      estado = EXCLUDED.estado,
      observacion = EXCLUDED.observacion,
      updated_at = EXCLUDED.updated_at;
    RETURN;
  END IF;

  IF p_kind = 'egreso' THEN
    v_slug := p_row->>'caja_slug';
    IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug)
      AND NOT public.actor_es_admin_caja(p_actor_id) THEN
      RAISE EXCEPTION 'No autorizado para escribir egresos de caja';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    INSERT INTO public.control_caja_egreso_solicitudes AS e (
      id, fecha, caja_slug, concepto, monto_efectivo, monto_otros, estado,
      solicitante_id, solicitante_nombre, aprobador_id, aprobador_nombre,
      observacion, motivo_rechazo, id_movimiento, url_ticket, updated_at
    ) VALUES (
      v_id,
      (p_row->>'fecha')::date,
      v_slug,
      COALESCE(p_row->>'concepto', ''),
      COALESCE((p_row->>'monto_efectivo')::numeric, 0),
      COALESCE((p_row->>'monto_otros')::numeric, 0),
      COALESCE(NULLIF(p_row->>'estado', ''), 'pendiente'),
      NULLIF(p_row->>'solicitante_id', '')::integer,
      NULLIF(p_row->>'solicitante_nombre', ''),
      NULLIF(p_row->>'aprobador_id', '')::integer,
      NULLIF(p_row->>'aprobador_nombre', ''),
      NULLIF(p_row->>'observacion', ''),
      NULLIF(p_row->>'motivo_rechazo', ''),
      NULLIF(p_row->>'id_movimiento', '')::uuid,
      NULLIF(p_row->>'url_ticket', ''),
      COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    )
    ON CONFLICT (id) DO UPDATE SET
      fecha = EXCLUDED.fecha,
      caja_slug = EXCLUDED.caja_slug,
      concepto = EXCLUDED.concepto,
      monto_efectivo = EXCLUDED.monto_efectivo,
      monto_otros = EXCLUDED.monto_otros,
      estado = EXCLUDED.estado,
      solicitante_id = EXCLUDED.solicitante_id,
      solicitante_nombre = EXCLUDED.solicitante_nombre,
      aprobador_id = EXCLUDED.aprobador_id,
      aprobador_nombre = EXCLUDED.aprobador_nombre,
      observacion = EXCLUDED.observacion,
      motivo_rechazo = EXCLUDED.motivo_rechazo,
      id_movimiento = EXCLUDED.id_movimiento,
      url_ticket = EXCLUDED.url_ticket,
      updated_at = EXCLUDED.updated_at;
    RETURN;
  END IF;

  IF p_kind = 'lote' THEN
    v_slug := p_row->>'origen_slug';
    IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug)
      AND NOT public.actor_es_admin_caja(p_actor_id) THEN
      RAISE EXCEPTION 'No autorizado para escribir lotes de transferencia';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    INSERT INTO public.control_caja_transferencia_lotes AS l (
      id, fecha, hora, origen_slug, caja_fondo_destino_slug,
      arqueo_efectivo, arqueo_otros, fondo_monto, resto_efectivo, resto_otros,
      egresos_aprobados_ef, id_planilla, id_usuario, usuario_nombre,
      observacion, detalle
    ) VALUES (
      v_id,
      (p_row->>'fecha')::date,
      NULLIF(p_row->>'hora', '')::time,
      v_slug,
      COALESCE(p_row->>'caja_fondo_destino_slug', 'admin'),
      COALESCE((p_row->>'arqueo_efectivo')::numeric, 0),
      COALESCE((p_row->>'arqueo_otros')::numeric, 0),
      COALESCE((p_row->>'fondo_monto')::numeric, 0),
      COALESCE((p_row->>'resto_efectivo')::numeric, 0),
      COALESCE((p_row->>'resto_otros')::numeric, 0),
      COALESCE((p_row->>'egresos_aprobados_ef')::numeric, 0),
      NULLIF(p_row->>'id_planilla', '')::uuid,
      NULLIF(p_row->>'id_usuario', '')::integer,
      NULLIF(p_row->>'usuario_nombre', ''),
      NULLIF(p_row->>'observacion', ''),
      CASE WHEN p_row ? 'detalle' AND p_row->>'detalle' <> 'null' THEN p_row->'detalle' ELSE NULL END
    )
    ON CONFLICT (id) DO UPDATE SET
      fecha = EXCLUDED.fecha,
      hora = EXCLUDED.hora,
      origen_slug = EXCLUDED.origen_slug,
      caja_fondo_destino_slug = EXCLUDED.caja_fondo_destino_slug,
      arqueo_efectivo = EXCLUDED.arqueo_efectivo,
      arqueo_otros = EXCLUDED.arqueo_otros,
      fondo_monto = EXCLUDED.fondo_monto,
      resto_efectivo = EXCLUDED.resto_efectivo,
      resto_otros = EXCLUDED.resto_otros,
      egresos_aprobados_ef = EXCLUDED.egresos_aprobados_ef,
      id_planilla = EXCLUDED.id_planilla,
      id_usuario = EXCLUDED.id_usuario,
      usuario_nombre = EXCLUDED.usuario_nombre,
      observacion = EXCLUDED.observacion,
      detalle = EXCLUDED.detalle;
    RETURN;
  END IF;

  IF p_kind = 'planilla' THEN
    v_slug := NULLIF(p_row->>'caja_slug', '');
    IF v_slug IS NOT NULL THEN
      IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug)
        AND NOT public.actor_es_admin_caja(p_actor_id) THEN
        RAISE EXCEPTION 'No autorizado para escribir planillas de caja';
      END IF;
    ELSIF NOT public.actor_es_admin_caja(p_actor_id)
      AND NOT EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = p_actor_id AND COALESCE(u.activo, true)
      ) THEN
      RAISE EXCEPTION 'No autorizado para escribir planillas de caja';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    INSERT INTO public.control_caja_planillas AS p (
      id, archivo_nombre, fecha_desde, fecha_hasta, caja_nombre, caja_slug,
      totales, datos, id_usuario, usuario_nombre
    ) VALUES (
      v_id,
      COALESCE(p_row->>'archivo_nombre', ''),
      NULLIF(p_row->>'fecha_desde', '')::date,
      NULLIF(p_row->>'fecha_hasta', '')::date,
      COALESCE(p_row->>'caja_nombre', ''),
      v_slug,
      CASE WHEN p_row ? 'totales' AND p_row->>'totales' <> 'null' THEN p_row->'totales' ELSE NULL END,
      CASE WHEN p_row ? 'datos' AND p_row->>'datos' <> 'null' THEN p_row->'datos' ELSE NULL END,
      NULLIF(p_row->>'id_usuario', '')::integer,
      NULLIF(p_row->>'usuario_nombre', '')
    )
    ON CONFLICT (id) DO UPDATE SET
      archivo_nombre = EXCLUDED.archivo_nombre,
      fecha_desde = EXCLUDED.fecha_desde,
      fecha_hasta = EXCLUDED.fecha_hasta,
      caja_nombre = EXCLUDED.caja_nombre,
      caja_slug = EXCLUDED.caja_slug,
      totales = EXCLUDED.totales,
      datos = EXCLUDED.datos,
      id_usuario = EXCLUDED.id_usuario,
      usuario_nombre = EXCLUDED.usuario_nombre;
    RETURN;
  END IF;

  IF p_kind IN ('concil_mp', 'concil_banco') THEN
    IF NOT public.actor_es_admin_caja(p_actor_id) THEN
      RAISE EXCEPTION 'Solo admin/gerencia puede escribir conciliaciones';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    IF p_kind = 'concil_mp' THEN
      INSERT INTO public.control_caja_concil_mp AS m (
        id, fecha, sistema, dashboard, diferencia, estado, observacion
      ) VALUES (
        v_id,
        (p_row->>'fecha')::date,
        COALESCE((p_row->>'sistema')::numeric, 0),
        COALESCE((p_row->>'dashboard')::numeric, 0),
        COALESCE((p_row->>'diferencia')::numeric, 0),
        COALESCE(NULLIF(p_row->>'estado', ''), 'REVISAR'),
        NULLIF(p_row->>'observacion', '')
      )
      ON CONFLICT (id) DO UPDATE SET
        fecha = EXCLUDED.fecha,
        sistema = EXCLUDED.sistema,
        dashboard = EXCLUDED.dashboard,
        diferencia = EXCLUDED.diferencia,
        estado = EXCLUDED.estado,
        observacion = EXCLUDED.observacion;
    ELSE
      INSERT INTO public.control_caja_concil_banco AS b (
        id, fecha, sistema, extracto, diferencia, estado, observacion
      ) VALUES (
        v_id,
        (p_row->>'fecha')::date,
        COALESCE((p_row->>'sistema')::numeric, 0),
        COALESCE((p_row->>'extracto')::numeric, 0),
        COALESCE((p_row->>'diferencia')::numeric, 0),
        COALESCE(NULLIF(p_row->>'estado', ''), 'REVISAR'),
        NULLIF(p_row->>'observacion', '')
      )
      ON CONFLICT (id) DO UPDATE SET
        fecha = EXCLUDED.fecha,
        sistema = EXCLUDED.sistema,
        extracto = EXCLUDED.extracto,
        diferencia = EXCLUDED.diferencia,
        estado = EXCLUDED.estado,
        observacion = EXCLUDED.observacion;
    END IF;
    RETURN;
  END IF;

  IF p_kind = 'diferencia' THEN
    v_slug := NULLIF(p_row->>'caja_slug', '');
    IF v_slug IS NOT NULL THEN
      IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug)
        AND NOT public.actor_es_admin_caja(p_actor_id) THEN
        RAISE EXCEPTION 'No autorizado para escribir diferencias de caja';
      END IF;
    ELSIF NOT public.actor_es_admin_caja(p_actor_id) THEN
      RAISE EXCEPTION 'No autorizado para escribir diferencias de caja';
    END IF;
    v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());
    INSERT INTO public.control_caja_diferencias AS d (
      id, fecha, caja_slug, tipo, monto, motivo, responsable, estado, id_cierre
    ) VALUES (
      v_id,
      (p_row->>'fecha')::date,
      v_slug,
      COALESCE(NULLIF(p_row->>'tipo', ''), 'Faltante'),
      COALESCE((p_row->>'monto')::numeric, 0),
      NULLIF(p_row->>'motivo', ''),
      NULLIF(p_row->>'responsable', ''),
      COALESCE(NULLIF(p_row->>'estado', ''), 'Pendiente'),
      NULLIF(p_row->>'id_cierre', '')::uuid
    )
    ON CONFLICT (id) DO UPDATE SET
      fecha = EXCLUDED.fecha,
      caja_slug = EXCLUDED.caja_slug,
      tipo = EXCLUDED.tipo,
      monto = EXCLUDED.monto,
      motivo = EXCLUDED.motivo,
      responsable = EXCLUDED.responsable,
      estado = EXCLUDED.estado,
      id_cierre = EXCLUDED.id_cierre;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Tipo de escritura de caja desconocido: %', p_kind;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_upsert_cierre(p_actor_id integer, p_row jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slug text := p_row->>'caja_slug';
  v_id uuid;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL THEN
    RAISE EXCEPTION 'No autorizado para escribir cierres de caja';
  END IF;

  IF NOT public.actor_puede_operar_caja_slug(p_actor_id, v_slug) THEN
    RAISE EXCEPTION 'No autorizado para escribir cierres de caja';
  END IF;

  v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());

  INSERT INTO public.control_caja_cierres AS c (
    id, fecha, caja_slug, turno, cajera, email_ok, fondo_fijo,
    ing_ef, egr_ef, ef_teorico, ef_contado, dif_ef,
    tarj_sist, tarj_fis, dif_tarj, mp_qr, trans, cta_cte,
    total_ventas, dif_total, estado, observacion, id_planilla,
    estado_cierre, fecha_hasta, snapshot_totales, id_usuario, updated_at
  ) VALUES (
    v_id,
    (p_row->>'fecha')::date,
    v_slug,
    COALESCE(NULLIF(p_row->>'turno', ''), 'unico'),
    COALESCE(NULLIF(p_row->>'cajera', ''), ''),
    NULLIF(p_row->>'email_ok', ''),
    COALESCE((p_row->>'fondo_fijo')::numeric, 0),
    COALESCE((p_row->>'ing_ef')::numeric, 0),
    COALESCE((p_row->>'egr_ef')::numeric, 0),
    COALESCE((p_row->>'ef_teorico')::numeric, 0),
    COALESCE((p_row->>'ef_contado')::numeric, 0),
    COALESCE((p_row->>'dif_ef')::numeric, 0),
    COALESCE((p_row->>'tarj_sist')::numeric, 0),
    COALESCE((p_row->>'tarj_fis')::numeric, 0),
    COALESCE((p_row->>'dif_tarj')::numeric, 0),
    COALESCE((p_row->>'mp_qr')::numeric, 0),
    COALESCE((p_row->>'trans')::numeric, 0),
    COALESCE((p_row->>'cta_cte')::numeric, 0),
    COALESCE((p_row->>'total_ventas')::numeric, 0),
    COALESCE((p_row->>'dif_total')::numeric, 0),
    COALESCE(NULLIF(p_row->>'estado', ''), 'ok'),
    NULLIF(p_row->>'observacion', ''),
    NULLIF(p_row->>'id_planilla', '')::uuid,
    COALESCE(NULLIF(p_row->>'estado_cierre', ''), 'abierto'),
    COALESCE(NULLIF(p_row->>'fecha_hasta', '')::date, (p_row->>'fecha')::date),
    CASE WHEN p_row ? 'snapshot_totales' AND p_row->'snapshot_totales' IS NOT NULL
      AND p_row->>'snapshot_totales' <> 'null'
      THEN p_row->'snapshot_totales' ELSE NULL END,
    NULLIF(p_row->>'id_usuario', '')::integer,
    COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    fecha = EXCLUDED.fecha,
    caja_slug = EXCLUDED.caja_slug,
    turno = EXCLUDED.turno,
    cajera = EXCLUDED.cajera,
    email_ok = EXCLUDED.email_ok,
    fondo_fijo = EXCLUDED.fondo_fijo,
    ing_ef = EXCLUDED.ing_ef,
    egr_ef = EXCLUDED.egr_ef,
    ef_teorico = EXCLUDED.ef_teorico,
    ef_contado = EXCLUDED.ef_contado,
    dif_ef = EXCLUDED.dif_ef,
    tarj_sist = EXCLUDED.tarj_sist,
    tarj_fis = EXCLUDED.tarj_fis,
    dif_tarj = EXCLUDED.dif_tarj,
    mp_qr = EXCLUDED.mp_qr,
    trans = EXCLUDED.trans,
    cta_cte = EXCLUDED.cta_cte,
    total_ventas = EXCLUDED.total_ventas,
    dif_total = EXCLUDED.dif_total,
    estado = EXCLUDED.estado,
    observacion = EXCLUDED.observacion,
    id_planilla = EXCLUDED.id_planilla,
    estado_cierre = EXCLUDED.estado_cierre,
    fecha_hasta = EXCLUDED.fecha_hasta,
    snapshot_totales = EXCLUDED.snapshot_totales,
    id_usuario = EXCLUDED.id_usuario,
    updated_at = EXCLUDED.updated_at;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.caja_upsert_movimiento(p_actor_id integer, p_row jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_origen text := p_row->>'origen_slug';
  v_destino text := p_row->>'destino_slug';
  v_id uuid;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL THEN
    RAISE EXCEPTION 'No autorizado para escribir movimientos de caja';
  END IF;

  IF NOT public.actor_puede_grabar_movimiento_caja(p_actor_id, v_origen, v_destino) THEN
    RAISE EXCEPTION 'No autorizado para escribir movimientos de caja';
  END IF;

  v_id := COALESCE((p_row->>'id')::uuid, gen_random_uuid());

  INSERT INTO public.control_caja_movimientos AS m (
    id, fecha, hora, concepto, origen_slug, destino_slug,
    efectivo, otros, nro_comprobante, observacion,
    id_usuario, usuario_nombre, origen_importacion,
    origen_efectivo_antes, origen_otros_antes,
    destino_efectivo_antes, destino_otros_antes,
    origen_efectivo_despues, origen_otros_despues,
    destino_efectivo_despues, destino_otros_despues,
    id_lote, subtipo_pase, traspaso_id, medios,
    tipo_movimiento, categoria, tercero_nombre, monto_total,
    cuenta_corriente, cheque_propio, cheque_tercero, tarjeta,
    documento, cuenta_contable, transferencia_bancaria,
    cierre_id, anulado, updated_at
  ) VALUES (
    v_id,
    (p_row->>'fecha')::date,
    NULLIF(p_row->>'hora', '')::time,
    COALESCE(p_row->>'concepto', ''),
    v_origen,
    v_destino,
    COALESCE((p_row->>'efectivo')::numeric, 0),
    COALESCE((p_row->>'otros')::numeric, 0),
    NULLIF(p_row->>'nro_comprobante', ''),
    NULLIF(p_row->>'observacion', ''),
    NULLIF(p_row->>'id_usuario', '')::integer,
    NULLIF(p_row->>'usuario_nombre', ''),
    COALESCE(NULLIF(p_row->>'origen_importacion', ''), 'manual'),
    NULLIF(p_row->>'origen_efectivo_antes', '')::numeric,
    NULLIF(p_row->>'origen_otros_antes', '')::numeric,
    NULLIF(p_row->>'destino_efectivo_antes', '')::numeric,
    NULLIF(p_row->>'destino_otros_antes', '')::numeric,
    NULLIF(p_row->>'origen_efectivo_despues', '')::numeric,
    NULLIF(p_row->>'origen_otros_despues', '')::numeric,
    NULLIF(p_row->>'destino_efectivo_despues', '')::numeric,
    NULLIF(p_row->>'destino_otros_despues', '')::numeric,
    NULLIF(p_row->>'id_lote', '')::uuid,
    NULLIF(p_row->>'subtipo_pase', ''),
    NULLIF(p_row->>'traspaso_id', '')::uuid,
    CASE WHEN p_row ? 'medios' AND p_row->'medios' IS NOT NULL AND p_row->>'medios' <> 'null'
      THEN p_row->'medios' ELSE NULL END,
    NULLIF(p_row->>'tipo_movimiento', ''),
    NULLIF(p_row->>'categoria', ''),
    NULLIF(p_row->>'tercero_nombre', ''),
    NULLIF(p_row->>'monto_total', '')::numeric,
    COALESCE(NULLIF(p_row->>'cuenta_corriente', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'cheque_propio', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'cheque_tercero', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'tarjeta', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'documento', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'cuenta_contable', '')::numeric, 0),
    COALESCE(NULLIF(p_row->>'transferencia_bancaria', '')::numeric, 0),
    NULLIF(p_row->>'cierre_id', '')::uuid,
    COALESCE((p_row->>'anulado')::boolean, false),
    COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    fecha = EXCLUDED.fecha,
    hora = EXCLUDED.hora,
    concepto = EXCLUDED.concepto,
    origen_slug = EXCLUDED.origen_slug,
    destino_slug = EXCLUDED.destino_slug,
    efectivo = EXCLUDED.efectivo,
    otros = EXCLUDED.otros,
    nro_comprobante = EXCLUDED.nro_comprobante,
    observacion = EXCLUDED.observacion,
    id_usuario = EXCLUDED.id_usuario,
    usuario_nombre = EXCLUDED.usuario_nombre,
    origen_importacion = EXCLUDED.origen_importacion,
    origen_efectivo_antes = EXCLUDED.origen_efectivo_antes,
    origen_otros_antes = EXCLUDED.origen_otros_antes,
    destino_efectivo_antes = EXCLUDED.destino_efectivo_antes,
    destino_otros_antes = EXCLUDED.destino_otros_antes,
    origen_efectivo_despues = EXCLUDED.origen_efectivo_despues,
    origen_otros_despues = EXCLUDED.origen_otros_despues,
    destino_efectivo_despues = EXCLUDED.destino_efectivo_despues,
    destino_otros_despues = EXCLUDED.destino_otros_despues,
    id_lote = EXCLUDED.id_lote,
    subtipo_pase = EXCLUDED.subtipo_pase,
    traspaso_id = EXCLUDED.traspaso_id,
    medios = EXCLUDED.medios,
    tipo_movimiento = EXCLUDED.tipo_movimiento,
    categoria = EXCLUDED.categoria,
    tercero_nombre = EXCLUDED.tercero_nombre,
    monto_total = EXCLUDED.monto_total,
    cuenta_corriente = EXCLUDED.cuenta_corriente,
    cheque_propio = EXCLUDED.cheque_propio,
    cheque_tercero = EXCLUDED.cheque_tercero,
    tarjeta = EXCLUDED.tarjeta,
    documento = EXCLUDED.documento,
    cuenta_contable = EXCLUDED.cuenta_contable,
    transferencia_bancaria = EXCLUDED.transferencia_bancaria,
    cierre_id = EXCLUDED.cierre_id,
    anulado = EXCLUDED.anulado,
    updated_at = EXCLUDED.updated_at;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_carga_trabajo_operario(p_operario_id text, p_sector text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  carga_total integer;
BEGIN
  -- Contar órdenes activas asignadas al operario en el sector
  SELECT COUNT(*) INTO carga_total
  FROM public.ordenes_trabajo
  WHERE operario_asignado = p_operario_id
    AND sector = p_sector
    AND estado NOT IN ('Finalizado en Taller', 'Entregado', 'Cancelado')
    AND es_duplicado = false;
  
  RETURN COALESCE(carga_total, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_costos_op(p_id_op integer)
 RETURNS TABLE(costo_materiales numeric, costo_mano_obra numeric, costo_gastos_generales numeric, costo_total numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN tipo_costo = 'Materiales' THEN costo_total ELSE 0 END), 0) as costo_materiales,
    COALESCE(SUM(CASE WHEN tipo_costo = 'Mano de Obra' THEN costo_total ELSE 0 END), 0) as costo_mano_obra,
    COALESCE(SUM(CASE WHEN tipo_costo = 'Gastos Generales' THEN costo_total ELSE 0 END), 0) as costo_gastos_generales,
    COALESCE(SUM(costo_total), 0) as costo_total
  FROM public.costos_op
  WHERE id_op = p_id_op;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_horas_uso()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.fecha_fin IS NOT NULL AND NEW.fecha_inicio IS NOT NULL THEN
    NEW.horas_usadas := EXTRACT(EPOCH FROM (NEW.fecha_fin - NEW.fecha_inicio)) / 3600.0;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_metros_cuadrados(descripcion text, cantidad integer DEFAULT 1)
 RETURNS numeric
 LANGUAGE plpgsql
AS $function$
DECLARE
  dims record;
  metros_cuadrados numeric;
BEGIN
  -- Extraer dimensiones
  SELECT * INTO dims FROM public.extraer_dimensiones_cm(descripcion);
  
  IF dims IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Convertir de cm² a m² y multiplicar por cantidad
  -- (ancho_cm * alto_cm) / 10000 = metros cuadrados
  metros_cuadrados := (dims.ancho_cm * dims.alto_cm * cantidad) / 10000.0;
  
  RETURN metros_cuadrados;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_metros_uso_impresora()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  orden_descripcion text;
  orden_metros numeric;
  orden_cantidad integer;
  metros_calc numeric;
BEGIN
  -- Obtener descripción y metros de la orden
  SELECT descripcion, metros_cuadrados INTO orden_descripcion, orden_metros
  FROM public.ordenes_trabajo
  WHERE id = NEW.id_orden;
  
  -- Si la orden ya tiene metros cuadrados registrados, usarlos
  IF orden_metros IS NOT NULL AND orden_metros > 0 THEN
    NEW.metros_cuadrados := orden_metros;
    RETURN NEW;
  END IF;
  
  -- Si no, intentar calcular desde la descripción
  SELECT COALESCE(
    (
      SELECT (regexp_match(orden_descripcion, '[Xx](\d+)', 'i'))[1]::integer
    ),
    1
  ) INTO orden_cantidad;
  
  -- Calcular metros cuadrados
  metros_calc := public.calcular_metros_cuadrados(orden_descripcion, orden_cantidad);
  
  -- Si se pudo calcular, asignar
  IF metros_calc IS NOT NULL THEN
    NEW.metros_cuadrados := metros_calc;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_scoring_cuenta_corriente(p_id_cliente integer, p_id_usuario integer DEFAULT NULL::integer, p_origen text DEFAULT 'automatico'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cc public.clientes_cuenta_corriente%ROWTYPE;
  v_origen text := coalesce(nullif(trim(p_origen), ''), 'automatico');
  v_score_anterior integer;
  v_puntos integer := 0;
  v_ajuste integer;
  v_total integer;
  v_total_auto integer;
  v_nivel text;
  v_detalle jsonb;
  v_factores jsonb := '[]'::jsonb;
  v_p int;
  v_estado text;
  v_docs_ok boolean;
  v_meses_antig integer;
  v_dias_gracia integer;
  -- ventas CC (no canceladas), ordenadas FIFO
  v_ids integer[];
  v_fechas date[];
  v_vencs date[];
  v_rest numeric[];
  v_n integer;
  v_i integer;
  v_idx integer;
  v_aplica numeric;
  v_libre numeric;
  v_pago record;
  v_puntual boolean;
  v_total_ventas integer := 0;
  v_ventas_pagadas integer := 0;
  v_volumen numeric := 0;
  v_deuda_pendiente numeric := 0;
  v_limite_ref numeric;
  v_ratio_deuda numeric;
  v_pagos_puntuales integer := 0;
  v_pagos_con_fecha integer := 0;
  v_vencidas_abiertas integer := 0;
  v_ratio_puntual numeric;
  v_limite_sugerido numeric;
BEGIN
  PERFORM public.cc_actualizar_resumen_saldos(p_id_cliente);
  PERFORM public.cc_sincronizar_estados_ventas_cc(p_id_cliente);

  SELECT * INTO v_cc FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente sin ficha de cuenta corriente' USING ERRCODE = 'P0001';
  END IF;
  v_score_anterior := v_cc.score;
  v_dias_gracia := greatest(0, coalesce(v_cc.dias_gracia, 0));

  -- Estado de alta (efectivo)
  v_estado := public._cc_estado_efectivo(v_cc.estado, v_cc.alta_completa);
  v_p := CASE v_estado
    WHEN 'aprobada' THEN 30
    WHEN 'pendiente' THEN 12
    WHEN 'rechazada' THEN 0
    ELSE 8
  END;
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','estado','label','Estado de alta','puntos',v_p,'max',30));

  -- Documentación
  v_docs_ok := coalesce(trim(v_cc.url_constancia_afip),'') <> ''
    AND coalesce(trim(v_cc.url_comprobante_domicilio),'') <> ''
    AND (v_cc.tipo_cliente = 'persona_fisica' OR coalesce(trim(v_cc.url_estatuto),'') <> '')
    AND (v_cc.tipo_cliente = 'empresa' OR coalesce(trim(v_cc.url_documento_dni),'') <> '');
  v_p := CASE WHEN v_docs_ok THEN 20 WHEN v_cc.alta_completa THEN 10 ELSE 0 END;
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','documentacion','label','Documentación','puntos',v_p,'max',20));

  -- Pagaré (cualquier tipo de cliente)
  v_p := CASE WHEN coalesce(trim(v_cc.url_pagare),'') <> '' THEN 5 ELSE 0 END;
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','pagare','label','Pagaré firmado/archivado','puntos',v_p,'max',5));

  -- Condición IVA
  v_p := CASE lower(trim(coalesce(v_cc.condicion_iva,'')))
    WHEN 'responsable_inscripto' THEN 10
    WHEN 'monotributo' THEN 8
    WHEN 'exento' THEN 7
    WHEN 'consumidor_final' THEN 5
    ELSE 3
  END;
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','iva','label','Condición IVA','puntos',v_p,'max',10));

  -- Antigüedad
  v_meses_antig := greatest(0, extract(epoch FROM (now() - coalesce(v_cc.created_at, now())))::int / (30 * 24 * 3600));
  v_p := least(10, v_meses_antig);
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','antiguedad','label','Antigüedad en cuenta corriente (meses)','puntos',v_p,'max',10,'meses',v_meses_antig));

  -- Ventas CC no canceladas (vencimiento: movimiento de venta o fecha + 30, más gracia)
  SELECT
    coalesce(array_agg(x.id ORDER BY x.fecha, x.id), '{}'),
    coalesce(array_agg(x.fecha ORDER BY x.fecha, x.id), '{}'),
    coalesce(array_agg(x.venc ORDER BY x.fecha, x.id), '{}'),
    coalesce(array_agg(x.valor ORDER BY x.fecha, x.id), '{}'),
    coalesce(sum(x.valor), 0)
  INTO v_ids, v_fechas, v_vencs, v_rest, v_volumen
  FROM (
    SELECT
      v.id,
      coalesce(v.fecha_venta::date, CURRENT_DATE) AS fecha,
      coalesce(
        (SELECT max(mv.fecha_vencimiento)
           FROM public.cc_cuenta_movimientos mv
          WHERE mv.id_venta = v.id AND mv.tipo = 'venta'),
        coalesce(v.fecha_venta::date, CURRENT_DATE) + 30
      ) + v_dias_gracia AS venc,
      greatest(coalesce(v.valor_total, 0), 0) AS valor
    FROM public.ventas v
    WHERE v.id_cliente = p_id_cliente
      AND (
        lower(trim(coalesce(v.metodo_pago,''))) LIKE '%cuenta%corriente%'
        OR trim(coalesce(v.metodo_pago,'')) = 'Cuenta Corriente'
      )
      AND lower(trim(coalesce(v.estado_pago,''))) <> 'cancelado'
  ) x;
  v_n := coalesce(array_length(v_ids, 1), 0);
  v_total_ventas := v_n;

  -- Reproducción cronológica del ledger: puntualidad de cada pago + saldo por venta
  FOR v_pago IN
    SELECT p.id, p.fecha::date AS fecha, coalesce(p.haber, 0) AS monto, p.id_venta
    FROM public.cc_cuenta_movimientos p
    WHERE p.id_cliente = p_id_cliente
      AND p.tipo = 'pago'
      AND coalesce(p.haber, 0) > 0.009
    ORDER BY p.fecha, p.id
  LOOP
    v_idx := CASE WHEN v_pago.id_venta IS NULL THEN NULL ELSE array_position(v_ids, v_pago.id_venta) END;

    IF v_idx IS NOT NULL THEN
      -- Pago imputado a una venta: a tiempo si se pagó antes de su vencimiento
      v_puntual := v_pago.fecha <= v_vencs[v_idx];
    ELSE
      -- Pago a cuenta: a tiempo si en ese momento no había saldo vencido
      v_puntual := true;
      FOR v_i IN 1..v_n LOOP
        IF v_fechas[v_i] <= v_pago.fecha AND v_rest[v_i] > 0.009 AND v_pago.fecha > v_vencs[v_i] THEN
          v_puntual := false;
          EXIT;
        END IF;
      END LOOP;
    END IF;

    v_pagos_con_fecha := v_pagos_con_fecha + 1;
    IF v_puntual THEN v_pagos_puntuales := v_pagos_puntuales + 1; END IF;

    -- Aplicar monto: primero a la venta imputada, el resto FIFO
    v_libre := v_pago.monto;
    IF v_idx IS NOT NULL THEN
      v_aplica := least(v_rest[v_idx], v_libre);
      v_rest[v_idx] := v_rest[v_idx] - v_aplica;
      v_libre := v_libre - v_aplica;
    END IF;
    FOR v_i IN 1..v_n LOOP
      EXIT WHEN v_libre <= 0.009;
      IF v_rest[v_i] > 0.009 THEN
        v_aplica := least(v_rest[v_i], v_libre);
        v_rest[v_i] := v_rest[v_i] - v_aplica;
        v_libre := v_libre - v_aplica;
      END IF;
    END LOOP;
  END LOOP;

  FOR v_i IN 1..v_n LOOP
    IF v_rest[v_i] <= 0.009 THEN
      v_ventas_pagadas := v_ventas_pagadas + 1;
    ELSIF CURRENT_DATE > v_vencs[v_i] THEN
      v_vencidas_abiertas := v_vencidas_abiertas + 1;
    END IF;
  END LOOP;

  -- Comportamiento de pago: deuda real = saldo del ledger
  v_deuda_pendiente := greatest(0, coalesce(v_cc.saldo_actual, 0));
  IF v_deuda_pendiente <= 0.009 AND v_total_ventas > 0 THEN
    v_ventas_pagadas := v_total_ventas;
    v_vencidas_abiertas := 0;
  END IF;

  v_p := CASE
    WHEN v_total_ventas = 0 THEN 5
    WHEN v_ventas_pagadas::numeric / v_total_ventas >= 0.9 THEN 15
    WHEN v_ventas_pagadas::numeric / v_total_ventas >= 0.7 THEN 11
    WHEN v_ventas_pagadas::numeric / v_total_ventas >= 0.5 THEN 6
    ELSE 0
  END;

  v_limite_ref := nullif(coalesce(v_cc.limite_credito, 0), 0);
  IF v_deuda_pendiente <= 0.009 THEN
    IF v_total_ventas > 0 THEN v_p := v_p + 3; END IF; -- premio por cuenta saldada
  ELSIF v_limite_ref IS NOT NULL THEN
    v_ratio_deuda := v_deuda_pendiente / v_limite_ref;
    IF v_ratio_deuda > 1 THEN v_p := v_p - 15;
    ELSIF v_ratio_deuda > 0.8 THEN v_p := v_p - 8;
    ELSIF v_ratio_deuda > 0.5 THEN v_p := v_p - 4;
    END IF;
  ELSE
    IF v_deuda_pendiente > 500000 THEN v_p := v_p - 15;
    ELSIF v_deuda_pendiente > 150000 THEN v_p := v_p - 8;
    ELSIF v_deuda_pendiente > 50000 THEN v_p := v_p - 4;
    END IF;
  END IF;
  v_p := greatest(-10, least(15, v_p));
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object(
    'id','comportamiento_pago','label','Comportamiento de pago (CC)',
    'puntos',v_p,'max',15,
    'ventas_cc',v_total_ventas,'pagadas',v_ventas_pagadas,'deuda_pendiente',v_deuda_pendiente,
    'uso_limite_pct', CASE WHEN v_ratio_deuda IS NULL THEN NULL ELSE round(v_ratio_deuda * 100, 1) END
  ));

  -- Puntualidad
  v_ratio_puntual := CASE WHEN v_pagos_con_fecha > 0 THEN v_pagos_puntuales::numeric / v_pagos_con_fecha END;
  v_p := CASE
    WHEN v_pagos_con_fecha = 0 THEN 6
    WHEN v_ratio_puntual >= 0.95 THEN 20
    WHEN v_ratio_puntual >= 0.8 THEN 16
    WHEN v_ratio_puntual >= 0.6 THEN 12
    WHEN v_ratio_puntual >= 0.4 THEN 8
    ELSE 3
  END;
  IF v_pagos_con_fecha > 0 AND v_vencidas_abiertas = 0 AND v_ratio_puntual >= 0.7 THEN
    v_p := least(20, v_p + 2);
  END IF;
  IF v_vencidas_abiertas > 0 THEN
    v_p := greatest(0, v_p - least(12, v_vencidas_abiertas * 3));
  END IF;
  v_puntos := v_puntos + v_p;
  v_factores := v_factores || jsonb_build_array(jsonb_build_object(
    'id','puntualidad','label','Pagos a tiempo',
    'puntos',v_p,'max',20,
    'puntuales',v_pagos_puntuales,
    'con_fecha_pago',v_pagos_con_fecha,
    'vencidas_abiertas',v_vencidas_abiertas,
    'dias_gracia',v_dias_gracia,
    'ratio', round(coalesce(v_ratio_puntual, 0) * 100, 1)
  ));

  -- Ajuste manual
  v_total_auto := greatest(0, least(100, v_puntos));
  v_ajuste := greatest(-30, least(30, coalesce(v_cc.score_ajuste_manual, 0)));
  IF v_ajuste <> 0 THEN
    v_factores := v_factores || jsonb_build_array(jsonb_build_object('id','ajuste_manual','label','Ajuste manual administración','puntos',v_ajuste,'max',30));
  END IF;

  v_total := greatest(0, least(100, v_puntos + v_ajuste));
  v_nivel := public._cc_nivel_desde_score(v_total);
  v_limite_sugerido := round(greatest(50000, least(8000000, v_total * 80000::numeric))::numeric, 2);

  v_detalle := jsonb_build_object(
    'factores', v_factores,
    'total_automatico', v_total_auto,
    'ajuste_manual', v_ajuste,
    'total', v_total,
    'nivel', v_nivel,
    'limite_credito_sugerido', v_limite_sugerido,
    'limite_credito_asignado', v_cc.limite_credito,
    'ventas_cc', jsonb_build_object('total', v_total_ventas, 'pagadas', v_ventas_pagadas, 'deuda_pendiente', v_deuda_pendiente, 'volumen', v_volumen),
    'puntualidad', jsonb_build_object('puntuales', v_pagos_puntuales, 'con_fecha_pago', v_pagos_con_fecha, 'vencidas_abiertas', v_vencidas_abiertas, 'ratio', round(coalesce(v_ratio_puntual,0)*100,1)),
    'calculado_at', now()
  );

  UPDATE public.clientes_cuenta_corriente SET
    score = v_total,
    score_nivel = v_nivel,
    score_detalle = v_detalle,
    score_actualizado_at = now(),
    limite_credito_sugerido = v_limite_sugerido,
    updated_at = now()
  WHERE id_cliente = p_id_cliente;

  -- Recalculos automáticos sin cambio no ensucian el historial
  IF v_score_anterior IS DISTINCT FROM v_total
     OR v_origen NOT IN ('automatico', 'apertura', 'cron') THEN
    INSERT INTO public.cc_scoring_historial (id_cliente, score_anterior, score_nuevo, score_nivel, detalle, origen, id_usuario)
    VALUES (p_id_cliente, v_score_anterior, v_total, v_nivel, v_detalle, v_origen, p_id_usuario);
  END IF;

  RETURN jsonb_build_object(
    'id_cliente', p_id_cliente,
    'score', v_total,
    'score_nivel', v_nivel,
    'score_detalle', v_detalle,
    'limite_credito_sugerido', v_limite_sugerido,
    'limite_credito', v_cc.limite_credito
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cancelar_inscripcion(p_id_inscripcion integer, p_id_usuario integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.capacitaciones_inscripciones
  SET estado = 'cancelado', updated_at = now()
  WHERE id = p_id_inscripcion 
    AND id_usuario = p_id_usuario
    AND estado IN ('pendiente', 'inscrito', 'aprobado');

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cancelar_pedido_cliente(p_id_pedido integer, p_id_cliente integer)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Verificar que el pedido pertenece al cliente y puede ser cancelado
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes 
    WHERE id = p_id_pedido 
      AND id_cliente = p_id_cliente
      AND estado NOT IN ('cancelado', 'convertido_completo', 'convertido_parcial')
  ) THEN
    RAISE EXCEPTION 'El pedido no existe, no pertenece al cliente o no se puede cancelar';
  END IF;

  -- Cancelar pedido
  UPDATE public.pedidos_clientes
  SET
    estado = 'cancelado',
    updated_at = NOW()
  WHERE id = p_id_pedido;

  RETURN QUERY
  SELECT p.id, p.numero_pedido, p.estado
  FROM public.pedidos_clientes p
  WHERE p.id = p_id_pedido;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cancelar_seleccion_menu(p_id_menu integer, p_id_usuario integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_menu public.menus_diarios;
  v_hora_actual time;
  v_fecha_argentina date;
BEGIN
  SELECT * INTO v_menu FROM public.menus_diarios WHERE id = p_id_menu;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Menú no encontrado';
  END IF;

  v_fecha_argentina := public.get_argentina_date();

  IF v_menu.fecha != v_fecha_argentina THEN
    RAISE EXCEPTION 'Solo se puede cancelar la selección del menú del día actual';
  END IF;

  v_hora_actual := public.get_argentina_time();
  IF v_hora_actual > '10:15:00'::time THEN
    RAISE EXCEPTION 'El plazo para cancelar la selección ha expirado. Debes hacerlo antes de las 10:15 AM (hora Argentina)';
  END IF;

  DELETE FROM public.menu_selecciones
  WHERE id_menu = p_id_menu AND id_usuario = p_id_usuario;

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cancelar_solicitud(p_id integer, p_id_usuario integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.solicitudes_permisos
  SET
    estado = 'cancelado',
    updated_at = now()
  WHERE id = p_id AND id_usuario = p_id_usuario AND estado = 'pendiente';

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cancelar_solicitud_he(p_id bigint, p_id_usuario integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.rrhh_solicitudes_he
  SET estado = 'cancelado',
      updated_at = now()
  WHERE id = p_id
    AND id_usuario = p_id_usuario
    AND estado = 'pendiente';
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_actualizar_condiciones_credito(p_actor_id integer, p_id_cliente integer, p_porcentaje_interes_mensual numeric DEFAULT NULL::numeric, p_porcentaje_interes_mora_mensual numeric DEFAULT NULL::numeric, p_dias_gracia integer DEFAULT NULL::integer, p_limite_credito numeric DEFAULT NULL::numeric, p_ajuste_manual integer DEFAULT NULL::integer, p_notas text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede modificar las condiciones de crédito';
  END IF;

  RETURN to_jsonb(public.actualizar_condiciones_credito_cc(
    p_id_cliente => p_id_cliente,
    p_id_usuario => p_actor_id,
    p_porcentaje_interes_mensual => p_porcentaje_interes_mensual,
    p_porcentaje_interes_mora_mensual => p_porcentaje_interes_mora_mensual,
    p_dias_gracia => p_dias_gracia,
    p_limite_credito => p_limite_credito,
    p_ajuste_manual => p_ajuste_manual,
    p_notas => p_notas
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_actualizar_resumen_saldos(p_id_cliente integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cargos numeric;
  v_pagos numeric;
  v_ultimo_pago date;
BEGIN
  SELECT coalesce(sum(debe), 0), coalesce(sum(haber), 0),
    max(fecha) FILTER (WHERE tipo = 'pago' AND haber > 0)
  INTO v_cargos, v_pagos, v_ultimo_pago
  FROM public.cc_cuenta_movimientos
  WHERE id_cliente = p_id_cliente;

  UPDATE public.clientes_cuenta_corriente SET
    total_cargos = v_cargos,
    total_pagos = v_pagos,
    saldo_actual = v_cargos - v_pagos,
    ultimo_pago_at = v_ultimo_pago,
    ultimo_movimiento_at = now(),
    updated_at = now()
  WHERE id_cliente = p_id_cliente;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_actualizar_scoring(p_actor_id integer, p_id_cliente integer, p_ajuste_manual integer DEFAULT NULL::integer, p_limite_credito numeric DEFAULT NULL::numeric, p_notas text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede modificar scoring y límite de crédito';
  END IF;

  RETURN to_jsonb(public.actualizar_scoring_cc(
    p_id_cliente => p_id_cliente,
    p_id_usuario => p_actor_id,
    p_ajuste_manual => p_ajuste_manual,
    p_limite_credito => p_limite_credito,
    p_notas => p_notas,
    p_recalcular => true
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_calcular_intereses_devengados(p_id_cliente integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tasa numeric;
  v_gracia int;
  v_total numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_row record;
  v_dias int;
  v_monto numeric;
  v_periodo text := to_char(CURRENT_DATE, 'YYYY-MM');
BEGIN
  SELECT coalesce(dias_gracia, 0) INTO v_gracia FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente;
  v_tasa := public.cc_tasa_mora_cliente(p_id_cliente);

  FOR v_row IN
    SELECT m.id AS id_mov, m.id_venta, m.debe, m.fecha_vencimiento, m.concepto,
      coalesce(v.numero_venta, m.id_venta::text) AS numero_venta,
      lower(trim(coalesce(v.estado_pago, ''))) AS estado_pago
    FROM public.cc_cuenta_movimientos m
    LEFT JOIN public.ventas v ON v.id = m.id_venta
    WHERE m.id_cliente = p_id_cliente AND m.tipo = 'venta' AND m.debe > 0
      AND m.fecha_vencimiento IS NOT NULL
      AND (CURRENT_DATE - m.fecha_vencimiento) > v_gracia
      AND lower(trim(coalesce(v.estado_pago, m.metadata->>'estado_pago', ''))) NOT IN ('pagado', 'cancelado')
  LOOP
    v_dias := (CURRENT_DATE - v_row.fecha_vencimiento) - v_gracia;
    v_monto := round((v_row.debe * (v_tasa / 100.0) * (v_dias::numeric / 30.0))::numeric, 2);
    IF v_monto > 0 THEN
      v_total := v_total + v_monto;
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'id_movimiento', v_row.id_mov,
        'id_venta', v_row.id_venta,
        'numero_venta', v_row.numero_venta,
        'concepto', v_row.concepto,
        'debe', v_row.debe,
        'fecha_vencimiento', v_row.fecha_vencimiento,
        'dias_mora', v_dias,
        'tasa_mensual', v_tasa,
        'interes_calculado', v_monto,
        'ya_registrado', EXISTS (
          SELECT 1 FROM public.cc_cuenta_movimientos i
          WHERE i.id_cliente = p_id_cliente AND i.tipo = 'interes'
            AND i.id_venta = v_row.id_venta
            AND coalesce(i.metadata->>'periodo', '') = v_periodo
        )
      ));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'tasa_mora_mensual', v_tasa,
    'dias_gracia', v_gracia,
    'periodo', v_periodo,
    'total_devengado', v_total,
    'items', v_items
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_calcular_scoring(p_actor_id integer, p_id_cliente integer, p_origen text DEFAULT 'automatico'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para calcular scoring';
  END IF;

  RETURN to_jsonb(public.calcular_scoring_cuenta_corriente(
    p_id_cliente => p_id_cliente,
    p_id_usuario => CASE WHEN p_origen = 'apertura' THEN NULL ELSE p_actor_id END,
    p_origen => p_origen
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_compensar_con_proveedor(p_actor_id integer, p_id_cliente integer, p_id_proveedor integer, p_monto numeric, p_fecha date, p_notas text DEFAULT NULL::text, p_url_comprobante text DEFAULT NULL::text, p_referencia text DEFAULT NULL::text, p_actor_nombre text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cc json;
  v_prov json;
  v_id_cc integer;
  v_id_prov integer;
  v_ref text;
  v_notas text;
  v_nombre_prov text;
  v_usuario text;
BEGIN
  IF p_actor_id IS NULL OR p_id_cliente IS NULL OR p_id_proveedor IS NULL THEN
    RAISE EXCEPTION 'Actor, cliente y proveedor son obligatorios';
  END IF;
  IF p_monto IS NULL OR p_monto <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser mayor a 0';
  END IF;
  IF p_fecha IS NULL THEN
    RAISE EXCEPTION 'La fecha es obligatoria';
  END IF;
  -- Misma regla que escritura de cuenta proveedor
  IF NOT public.actor_puede_cuenta_proveedor(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado: solo administración, gerencia o el usuario autorizado pueden compensar con proveedor';
  END IF;

  SELECT COALESCE(NULLIF(trim(razon_social), ''), nombre)
    INTO v_nombre_prov
  FROM public.proveedores
  WHERE id = p_id_proveedor;
  IF v_nombre_prov IS NULL THEN
    RAISE EXCEPTION 'Proveedor no encontrado';
  END IF;

  v_usuario := COALESCE(
    NULLIF(trim(COALESCE(p_actor_nombre, '')), ''),
    public.proveedor_actor_nombre(p_actor_id),
    'CC #' || p_id_cliente::text
  );

  v_ref := COALESCE(NULLIF(trim(p_referencia), ''), 'COMP-PROV-' || p_id_proveedor::text || '-' || to_char(p_fecha, 'YYYYMMDD'));
  v_notas := trim(both E'\n' from concat_ws(E'\n',
    NULLIF(trim(COALESCE(p_notas, '')), ''),
    'Compensación con proveedor #' || p_id_proveedor::text || ' (' || v_nombre_prov || ')'
  ));

  v_cc := public.cc_registrar_pago_actor(
    p_actor_id,
    p_id_cliente,
    p_monto,
    p_fecha,
    'Compensación proveedor',
    NULLIF(trim(COALESCE(p_url_comprobante, '')), ''),
    v_ref,
    v_notas,
    NULL,
    NULL,
    jsonb_build_object(
      'compensacion', true,
      'id_proveedor', p_id_proveedor,
      'proveedor_nombre', v_nombre_prov
    )
  );
  v_id_cc := COALESCE((v_cc->>'id_movimiento')::integer, (v_cc->>'id')::integer);

  v_prov := public.proveedor_registrar_en_cuenta_core(
    p_id_proveedor,
    'pago',
    p_monto,
    p_fecha,
    v_ref,
    v_usuario,
    NULLIF(trim(COALESCE(p_url_comprobante, '')), ''),
    CASE
      WHEN NULLIF(trim(COALESCE(p_url_comprobante, '')), '') IS NULL THEN '[]'::jsonb
      ELSE jsonb_build_array(jsonb_build_object('url', trim(p_url_comprobante), 'nombre', 'Compensación CC'))
    END,
    NULL
  );

  IF v_prov IS NULL OR COALESCE((v_prov->>'success')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION '%', COALESCE(v_prov->>'error', 'No se pudo registrar el pago en cuenta proveedor');
  END IF;
  v_id_prov := (v_prov->>'id')::integer;

  UPDATE public.cc_cuenta_movimientos
  SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'compensacion', true,
    'id_proveedor', p_id_proveedor,
    'proveedor_nombre', v_nombre_prov,
    'id_movimiento_proveedor', v_id_prov
  ),
  metodo_pago = COALESCE(NULLIF(trim(metodo_pago), ''), 'Compensación proveedor')
  WHERE id = v_id_cc;

  RETURN json_build_object(
    'success', true,
    'id_movimiento_cc', v_id_cc,
    'id_movimiento_proveedor', v_id_prov,
    'id_cliente', p_id_cliente,
    'id_proveedor', p_id_proveedor,
    'monto', p_monto,
    'saldo_proveedor', (v_prov->>'saldo')::numeric,
    'referencia', v_ref
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_estado_efectivo(p_id_cliente integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN c.estado IN ('aprobada', 'pendiente', 'rechazada') THEN c.estado
    WHEN COALESCE(c.alta_completa, false) THEN 'aprobada'
    ELSE 'pendiente'
  END
  FROM public.clientes_cuenta_corriente c
  WHERE c.id_cliente = p_id_cliente;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_obtener_perfil_cliente(p_id_cliente integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ficha jsonb;
  v_movs jsonb;
  v_ventas jsonb;
  v_resumen jsonb;
  v_intereses jsonb;
BEGIN
  SELECT to_jsonb(cc.*) INTO v_ficha
  FROM public.clientes_cuenta_corriente cc
  WHERE cc.id_cliente = p_id_cliente;
  IF v_ficha IS NULL THEN RETURN NULL; END IF;

  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.fecha DESC, t.id DESC), '[]'::jsonb)
  INTO v_movs
  FROM (
    SELECT m.*,
      sum(m.debe - m.haber) OVER (ORDER BY m.fecha ASC, m.id ASC) AS saldo_acumulado
    FROM public.cc_cuenta_movimientos m
    WHERE m.id_cliente = p_id_cliente
  ) t;

  SELECT coalesce(jsonb_agg(row_to_json(v)::jsonb ORDER BY v.fecha_venta DESC), '[]'::jsonb)
  INTO v_ventas
  FROM (
    SELECT id, numero_venta, valor_total, estado_pago, metodo_pago,
      monto_pagado,
      fecha_venta::date AS fecha_venta, comprobante_pago_url, observaciones
    FROM public.ventas
    WHERE id_cliente = p_id_cliente AND public._cc_es_venta_corriente(metodo_pago)
  ) v;

  v_intereses := public.cc_calcular_intereses_devengados(p_id_cliente);

  SELECT jsonb_build_object(
    'saldo_actual', cc.saldo_actual,
    'total_cargos', cc.total_cargos,
    'total_pagos', cc.total_pagos,
    'ultimo_pago_at', cc.ultimo_pago_at,
    'limite_credito', cc.limite_credito,
    'limite_credito_sugerido', cc.limite_credito_sugerido,
    'score', cc.score,
    'score_nivel', cc.score_nivel,
    'porcentaje_interes_mensual', cc.porcentaje_interes_mensual,
    'porcentaje_interes_mora_mensual', cc.porcentaje_interes_mora_mensual,
    'dias_gracia', cc.dias_gracia,
    'tasa_mora_vigente', public.cc_tasa_mora_cliente(p_id_cliente),
    'intereses_devengados', v_intereses,
    'ventas_pendientes', (
      SELECT count(*)::int FROM public.ventas ve
      WHERE ve.id_cliente = p_id_cliente AND public._cc_es_venta_corriente(ve.metodo_pago)
        AND lower(trim(coalesce(ve.estado_pago,''))) NOT IN ('pagado','cancelado')
        AND greatest(coalesce(ve.valor_total,0) - coalesce(ve.monto_pagado,0), 0) > 0.009
    ),
    'monto_pendiente_ventas', (
      SELECT coalesce(sum(greatest(coalesce(ve.valor_total,0) - coalesce(ve.monto_pagado,0), 0)),0)
      FROM public.ventas ve
      WHERE ve.id_cliente = p_id_cliente AND public._cc_es_venta_corriente(ve.metodo_pago)
        AND lower(trim(coalesce(ve.estado_pago,''))) NOT IN ('pagado','cancelado')
    )
  ) INTO v_resumen
  FROM public.clientes_cuenta_corriente cc WHERE cc.id_cliente = p_id_cliente;

  RETURN jsonb_build_object(
    'ficha', v_ficha,
    'resumen', v_resumen,
    'movimientos', v_movs,
    'ventas_cc', v_ventas
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_quitar_cliente(p_actor_id integer, p_id_cliente integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_estado text;
  v_saldo numeric;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para quitar clientes de cuenta corriente';
  END IF;
  IF p_id_cliente IS NULL OR p_id_cliente <= 0 THEN
    RAISE EXCEPTION 'id_cliente inválido';
  END IF;

  -- Bloquea la ficha: un pago que entra en paralelo no queda huérfano.
  PERFORM 1 FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente FOR UPDATE;
  v_estado := public.cc_estado_efectivo(p_id_cliente);
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'El cliente no está registrado en cuenta corriente';
  END IF;

  IF v_estado = 'aprobada' AND NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede quitar una cuenta corriente aprobada';
  END IF;

  SELECT COALESCE(SUM(COALESCE(debe, 0) - COALESCE(haber, 0)), 0)
  INTO v_saldo
  FROM public.cc_cuenta_movimientos
  WHERE id_cliente = p_id_cliente;

  IF abs(v_saldo) > 0.009 THEN
    RAISE EXCEPTION 'La cuenta tiene saldo de $% — registrá el pago o un ajuste antes de quitarla', round(v_saldo, 2);
  END IF;

  DELETE FROM public.cc_cuenta_movimientos WHERE id_cliente = p_id_cliente;
  DELETE FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_recalcular_scoring_diario()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_ok integer := 0;
BEGIN
  FOR v_id IN SELECT id_cliente FROM public.clientes_cuenta_corriente LOOP
    BEGIN
      PERFORM public.calcular_scoring_cuenta_corriente(v_id, NULL, 'cron');
      v_ok := v_ok + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Scoring CC cliente %: %', v_id, SQLERRM;
    END;
  END LOOP;
  RETURN v_ok;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_recalcular_scoring_todos(p_actor_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede recalcular el scoring de toda la cartera';
  END IF;

  RETURN to_jsonb(public.recalcular_scoring_cc_todos(p_id_usuario => p_actor_id));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_alta(p_actor_id integer, p_cuit text, p_razon_social text, p_condicion_iva text, p_email text, p_whatsapp text, p_persona_contacto text, p_domicilio text, p_localidad text, p_provincia text, p_codigo_postal text, p_url_constancia_afip text, p_url_estatuto text, p_url_comprobante_domicilio text, p_id_cliente integer DEFAULT NULL::integer, p_tipo_cliente text DEFAULT 'empresa'::text, p_nombre text DEFAULT NULL::text, p_apellido text DEFAULT NULL::text, p_url_documento_dni text DEFAULT NULL::text, p_url_pagare text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar cuenta corriente';
  END IF;

  IF p_id_cliente IS NOT NULL
     AND public.cc_estado_efectivo(p_id_cliente) = 'aprobada'
     AND NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede modificar una cuenta corriente aprobada';
  END IF;

  RETURN public.registrar_alta_cuenta_corriente(
    p_cuit => p_cuit,
    p_razon_social => p_razon_social,
    p_condicion_iva => p_condicion_iva,
    p_email => p_email,
    p_whatsapp => p_whatsapp,
    p_persona_contacto => p_persona_contacto,
    p_domicilio => p_domicilio,
    p_localidad => p_localidad,
    p_provincia => p_provincia,
    p_codigo_postal => p_codigo_postal,
    p_url_constancia_afip => p_url_constancia_afip,
    p_url_estatuto => p_url_estatuto,
    p_url_comprobante_domicilio => p_url_comprobante_domicilio,
    p_id_cliente => p_id_cliente,
    p_id_usuario_solicita => p_actor_id,
    p_tipo_cliente => p_tipo_cliente,
    p_nombre => p_nombre,
    p_apellido => p_apellido,
    p_url_documento_dni => p_url_documento_dni,
    p_url_pagare => p_url_pagare
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_intereses(p_actor_id integer, p_id_cliente integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede registrar intereses';
  END IF;

  RETURN to_jsonb(public.cc_registrar_intereses_devengados(
    p_id_cliente => p_id_cliente,
    p_id_usuario => p_actor_id
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_intereses_devengados(p_id_cliente integer, p_id_usuario integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_calc jsonb;
  v_item jsonb;
  v_registrados int := 0;
  v_total numeric := 0;
  v_periodo text;
BEGIN
  IF NOT public._cc_usuario_es_admin(p_id_usuario) THEN
    RAISE EXCEPTION 'Solo administración' USING ERRCODE = 'P0001';
  END IF;

  v_calc := public.cc_calcular_intereses_devengados(p_id_cliente);
  v_periodo := v_calc->>'periodo';

  FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(v_calc->'items', '[]'::jsonb))
  LOOP
    IF (v_item->>'ya_registrado')::boolean THEN CONTINUE; END IF;
    IF coalesce((v_item->>'interes_calculado')::numeric, 0) <= 0 THEN CONTINUE; END IF;

    INSERT INTO public.cc_cuenta_movimientos (
      id_cliente, tipo, id_venta, fecha, concepto, debe, haber, id_usuario, metadata
    ) VALUES (
      p_id_cliente, 'interes', (v_item->>'id_venta')::int, CURRENT_DATE,
      'Interés mora ' || v_periodo || ' — ' || coalesce(v_item->>'numero_venta', '') ||
        ' (' || (v_item->>'tasa_mensual') || '% × ' || (v_item->>'dias_mora') || ' días)',
      (v_item->>'interes_calculado')::numeric, 0, p_id_usuario,
      jsonb_build_object('periodo', v_periodo, 'dias_mora', v_item->'dias_mora', 'tasa_mensual', v_item->'tasa_mensual')
    );
    v_registrados := v_registrados + 1;
    v_total := v_total + (v_item->>'interes_calculado')::numeric;
  END LOOP;

  PERFORM public.cc_actualizar_resumen_saldos(p_id_cliente);
  PERFORM public.calcular_scoring_cuenta_corriente(p_id_cliente, p_id_usuario, 'interes');

  RETURN jsonb_build_object('registrados', v_registrados, 'monto_total', v_total, 'periodo', v_periodo);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_pago(p_id_cliente integer, p_monto numeric, p_fecha_pago date, p_metodo_pago text, p_url_comprobante text, p_id_usuario integer, p_referencia text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_id_venta integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_mov_id bigint;
  v_v public.ventas%ROWTYPE;
  v_concepto text;
  v_pagado_venta numeric;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes_cuenta_corriente cc
    WHERE cc.id_cliente = p_id_cliente
      AND public._cc_estado_efectivo(cc.estado, cc.alta_completa) = 'aprobada'
  ) THEN
    RAISE EXCEPTION 'Cliente no habilitado en cuenta corriente' USING ERRCODE = 'P0001';
  END IF;
  IF coalesce(p_monto, 0) <= 0 THEN RAISE EXCEPTION 'Monto inválido' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(trim(p_url_comprobante), '') = '' THEN RAISE EXCEPTION 'Comprobante de pago obligatorio' USING ERRCODE = 'P0001'; END IF;

  v_concepto := 'Pago / remesa' || CASE WHEN coalesce(trim(p_referencia), '') <> '' THEN ' — Ref. ' || trim(p_referencia) ELSE '' END;

  INSERT INTO public.cc_cuenta_movimientos (
    id_cliente, tipo, id_venta, fecha, concepto, debe, haber,
    url_comprobante, metodo_pago, referencia, notas, id_usuario, metadata
  ) VALUES (
    p_id_cliente, 'pago', p_id_venta,
    coalesce(p_fecha_pago, CURRENT_DATE),
    v_concepto, 0, p_monto,
    trim(p_url_comprobante), nullif(trim(coalesce(p_metodo_pago, '')), ''),
    nullif(trim(coalesce(p_referencia, '')), ''),
    nullif(trim(coalesce(p_notas, '')), ''),
    p_id_usuario,
    jsonb_build_object('id_venta_imputada', p_id_venta)
  ) RETURNING id INTO v_mov_id;

  IF p_id_venta IS NOT NULL THEN
    SELECT * INTO v_v FROM public.ventas WHERE id = p_id_venta AND id_cliente = p_id_cliente;
    IF FOUND THEN
      SELECT coalesce(sum(haber), 0) INTO v_pagado_venta
      FROM public.cc_cuenta_movimientos
      WHERE id_cliente = p_id_cliente AND tipo = 'pago' AND id_venta = p_id_venta;

      IF v_pagado_venta >= greatest(coalesce(v_v.valor_total, 0), 0) THEN
        UPDATE public.ventas SET estado_pago = 'Pagado', updated_at = now() WHERE id = p_id_venta;
      ELSIF lower(trim(coalesce(v_v.estado_pago, ''))) = 'pagado' THEN
        UPDATE public.ventas SET estado_pago = 'Pendiente', updated_at = now() WHERE id = p_id_venta;
      END IF;
    END IF;
  END IF;

  PERFORM public.cc_actualizar_resumen_saldos(p_id_cliente);
  PERFORM public.calcular_scoring_cuenta_corriente(p_id_cliente, p_id_usuario, 'pago');

  RETURN jsonb_build_object('id_movimiento', v_mov_id, 'id_cliente', p_id_cliente);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_pago(p_id_cliente integer, p_monto numeric, p_fecha_pago date, p_metodo_pago text, p_url_comprobante text, p_id_usuario integer, p_referencia text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_id_venta integer DEFAULT NULL::integer, p_detalle_medios jsonb DEFAULT NULL::jsonb, p_detalle_pago jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_mov_id bigint;
  v_concepto text;
  v_meta jsonb;
  v_url text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes_cuenta_corriente cc
    WHERE cc.id_cliente = p_id_cliente
      AND public._cc_estado_efectivo(cc.estado, cc.alta_completa) = 'aprobada'
  ) THEN
    RAISE EXCEPTION 'Cliente no habilitado en cuenta corriente' USING ERRCODE = 'P0001';
  END IF;
  IF coalesce(p_monto, 0) <= 0 THEN RAISE EXCEPTION 'Monto inválido' USING ERRCODE = 'P0001'; END IF;

  v_url := nullif(trim(coalesce(p_url_comprobante, '')), '');

  v_concepto := 'Pago / remesa' || CASE WHEN coalesce(trim(p_referencia), '') <> '' THEN ' — Ref. ' || trim(p_referencia) ELSE '' END;
  v_meta := jsonb_build_object('id_venta_imputada', p_id_venta);
  IF p_detalle_medios IS NOT NULL AND jsonb_typeof(p_detalle_medios) = 'array' AND jsonb_array_length(p_detalle_medios) > 0 THEN
    v_meta := v_meta || jsonb_build_object('medios', p_detalle_medios);
  END IF;
  IF p_detalle_pago IS NOT NULL AND jsonb_typeof(p_detalle_pago) = 'object' AND p_detalle_pago <> '{}'::jsonb THEN
    v_meta := v_meta || jsonb_build_object('detalle_pago', p_detalle_pago);
  END IF;

  INSERT INTO public.cc_cuenta_movimientos (
    id_cliente, tipo, id_venta, fecha, concepto, debe, haber,
    url_comprobante, metodo_pago, referencia, notas, id_usuario, metadata
  ) VALUES (
    p_id_cliente, 'pago', p_id_venta,
    coalesce(p_fecha_pago, CURRENT_DATE),
    v_concepto, 0, p_monto,
    v_url, nullif(trim(coalesce(p_metodo_pago, '')), ''),
    nullif(trim(coalesce(p_referencia, '')), ''),
    nullif(trim(coalesce(p_notas, '')), ''),
    p_id_usuario,
    v_meta
  ) RETURNING id INTO v_mov_id;

  PERFORM public.cc_sincronizar_estados_ventas_cc(p_id_cliente);
  PERFORM public.cc_actualizar_resumen_saldos(p_id_cliente);
  PERFORM public.calcular_scoring_cuenta_corriente(p_id_cliente, p_id_usuario, 'pago');

  RETURN jsonb_build_object('id_movimiento', v_mov_id, 'id_cliente', p_id_cliente);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_registrar_pago_actor(p_actor_id integer, p_id_cliente integer, p_monto numeric, p_fecha_pago date, p_metodo_pago text DEFAULT NULL::text, p_url_comprobante text DEFAULT NULL::text, p_referencia text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_id_venta integer DEFAULT NULL::integer, p_detalle_medios jsonb DEFAULT NULL::jsonb, p_detalle_pago jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para registrar pagos';
  END IF;

  RETURN to_jsonb(public.cc_registrar_pago(
    p_id_cliente => p_id_cliente,
    p_monto => p_monto,
    p_fecha_pago => p_fecha_pago,
    p_metodo_pago => p_metodo_pago,
    p_url_comprobante => p_url_comprobante,
    p_id_usuario => p_actor_id,
    p_referencia => p_referencia,
    p_notas => p_notas,
    p_id_venta => p_id_venta,
    p_detalle_medios => p_detalle_medios,
    p_detalle_pago => p_detalle_pago
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_resolver_solicitud(p_actor_id integer, p_id_cliente integer, p_accion text, p_motivo_rechazo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_es_admin_cc(p_actor_id) THEN
    RAISE EXCEPTION 'Solo administración puede aprobar o rechazar cuentas corrientes';
  END IF;

  RETURN to_jsonb(public.resolver_solicitud_cuenta_corriente(
    p_id_cliente => p_id_cliente,
    p_accion => p_accion,
    p_id_usuario_revisor => p_actor_id,
    p_motivo_rechazo => p_motivo_rechazo
  ));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_sincronizar_estados_ventas_cc(p_id_cliente integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row record;
  v_libre numeric := 0;
  v_rest numeric;
  v_aplica numeric;
  v_pagado numeric;
BEGIN
  PERFORM set_config('plotlab.cc_skip_scoring', '1', true);

  SELECT coalesce(sum(haber), 0) INTO v_libre
  FROM public.cc_cuenta_movimientos
  WHERE id_cliente = p_id_cliente
    AND tipo = 'pago'
    AND id_venta IS NULL;

  FOR v_row IN
    SELECT
      v.id,
      greatest(coalesce(v.valor_total, 0), 0) AS valor_total,
      coalesce((
        SELECT sum(p.haber)
        FROM public.cc_cuenta_movimientos p
        WHERE p.id_cliente = p_id_cliente
          AND p.tipo = 'pago'
          AND p.id_venta = v.id
      ), 0) AS pagado_linked
    FROM public.ventas v
    WHERE v.id_cliente = p_id_cliente
      AND (
        lower(trim(coalesce(v.metodo_pago, ''))) LIKE '%cuenta%corriente%'
        OR trim(coalesce(v.metodo_pago, '')) = 'Cuenta Corriente'
      )
      AND lower(trim(coalesce(v.estado_pago, ''))) NOT IN ('cancelado')
    ORDER BY coalesce(v.fecha_venta::date, CURRENT_DATE), v.id
  LOOP
    v_rest := greatest(v_row.valor_total - v_row.pagado_linked, 0);
    v_aplica := 0;
    IF v_rest > 0.009 AND v_libre > 0.009 THEN
      v_aplica := least(v_rest, v_libre);
      v_libre := v_libre - v_aplica;
      v_rest := v_rest - v_aplica;
    END IF;
    v_pagado := least(v_row.valor_total, v_row.pagado_linked + v_aplica);

    IF v_rest <= 0.009 THEN
      UPDATE public.ventas
      SET estado_pago = 'Pagado',
          monto_pagado = v_row.valor_total,
          updated_at = now()
      WHERE id = v_row.id
        AND (
          lower(trim(coalesce(estado_pago, ''))) <> 'pagado'
          OR coalesce(monto_pagado, 0) < v_row.valor_total - 0.009
        );
    ELSIF v_pagado > 0.009 THEN
      UPDATE public.ventas
      SET estado_pago = 'Parcial',
          monto_pagado = v_pagado,
          updated_at = now()
      WHERE id = v_row.id
        AND lower(trim(coalesce(estado_pago, ''))) <> 'pagado';
    END IF;
  END LOOP;

  PERFORM set_config('plotlab.cc_skip_scoring', '0', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_sincronizar_ventas_cliente(p_id_cliente integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_v record;
  v_count integer := 0;
BEGIN
  FOR v_v IN
    SELECT id FROM public.ventas v
    WHERE v.id_cliente = p_id_cliente AND public._cc_es_venta_corriente(v.metodo_pago)
  LOOP
    PERFORM public.cc_upsert_movimiento_venta(v_v.id);
    v_count := v_count + 1;
  END LOOP;
  PERFORM public.cc_actualizar_resumen_saldos(p_id_cliente);
  PERFORM public.calcular_scoring_cuenta_corriente(p_id_cliente, NULL, 'sync');
  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_tasa_mora_cliente(p_id_cliente integer)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(
    NULLIF((SELECT porcentaje_interes_mora_mensual FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente), 0),
    (SELECT porcentaje_interes_mensual FROM public.clientes_cuenta_corriente WHERE id_cliente = p_id_cliente),
    (SELECT valor_numeric FROM public.cc_config WHERE clave = 'interes_mora_default'),
    (SELECT valor_numeric FROM public.cc_config WHERE clave = 'interes_mensual_default'),
    0
  );
$function$
;

CREATE OR REPLACE FUNCTION public.cc_trigger_venta_movimiento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    IF NEW.id_cliente IS NOT NULL AND public._cc_es_venta_corriente(NEW.metodo_pago) THEN
      PERFORM public.cc_upsert_movimiento_venta(NEW.id);
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    DELETE FROM public.cc_cuenta_movimientos WHERE id_venta = OLD.id AND tipo = 'venta';
    IF OLD.id_cliente IS NOT NULL THEN
      PERFORM public.cc_actualizar_resumen_saldos(OLD.id_cliente);
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_upsert_movimiento_venta(p_id_venta integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_v public.ventas%ROWTYPE;
  v_id_mov bigint;
  v_fecha_venc date;
BEGIN
  SELECT * INTO v_v FROM public.ventas WHERE id = p_id_venta;
  IF NOT FOUND OR v_v.id_cliente IS NULL THEN RETURN NULL; END IF;
  IF NOT public._cc_es_venta_corriente(v_v.metodo_pago) THEN RETURN NULL; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes_cuenta_corriente cc
    WHERE cc.id_cliente = v_v.id_cliente
      AND public._cc_estado_efectivo(cc.estado, cc.alta_completa) = 'aprobada'
  ) THEN
    RETURN NULL;
  END IF;

  v_fecha_venc := (coalesce(v_v.fecha_venta::date, CURRENT_DATE) + interval '30 days')::date;

  SELECT id INTO v_id_mov FROM public.cc_cuenta_movimientos WHERE id_venta = p_id_venta AND tipo = 'venta';

  IF v_id_mov IS NULL THEN
    INSERT INTO public.cc_cuenta_movimientos (
      id_cliente, tipo, id_venta, fecha, fecha_vencimiento, concepto, debe, haber,
      url_comprobante, metadata
    ) VALUES (
      v_v.id_cliente, 'venta', v_v.id,
      coalesce(v_v.fecha_venta::date, CURRENT_DATE), v_fecha_venc,
      'Venta CC N° ' || coalesce(v_v.numero_venta, v_v.id::text),
      greatest(coalesce(v_v.valor_total, 0), 0), 0,
      v_v.comprobante_pago_url,
      jsonb_build_object('estado_pago', v_v.estado_pago, 'numero_venta', v_v.numero_venta)
    ) RETURNING id INTO v_id_mov;
  ELSE
    UPDATE public.cc_cuenta_movimientos SET
      fecha = coalesce(v_v.fecha_venta::date, CURRENT_DATE),
      fecha_vencimiento = v_fecha_venc,
      debe = greatest(coalesce(v_v.valor_total, 0), 0),
      concepto = 'Venta CC N° ' || coalesce(v_v.numero_venta, v_v.id::text),
      metadata = jsonb_build_object('estado_pago', v_v.estado_pago, 'numero_venta', v_v.numero_venta),
      url_comprobante = coalesce(v_v.comprobante_pago_url, url_comprobante)
    WHERE id = v_id_mov;
  END IF;

  PERFORM public.cc_actualizar_resumen_saldos(v_v.id_cliente);
  PERFORM public.calcular_scoring_cuenta_corriente(v_v.id_cliente, NULL, 'venta');
  RETURN v_id_mov;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cc_verificar_alertas_vencimiento(p_dias_aviso integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row record;
  v_dias integer;
  v_tipo text;
  v_title text;
  v_desc text;
  v_notif_type text;
  v_related text;
  v_user record;
  v_creadas integer := 0;
  v_revisadas integer := 0;
  v_dias_aviso integer := greatest(0, coalesce(p_dias_aviso, 7));
BEGIN
  FOR v_row IN
    SELECT
      v.id AS id_venta,
      v.numero_venta,
      v.id_cliente,
      v.id_vendedor,
      coalesce(nullif(trim(v.cliente_empresa), ''), nullif(trim(v.cliente_nombre), ''), 'Cliente #' || v.id_cliente::text) AS cliente_nombre,
      greatest(
        coalesce(v.valor_total, 0) - coalesce(v.monto_pagado, 0),
        0
      ) AS monto_pendiente,
      coalesce(mv.fecha_vencimiento, (coalesce(v.fecha_venta::date, CURRENT_DATE) + 30))::date AS fecha_vencimiento
    FROM public.ventas v
    LEFT JOIN public.cc_cuenta_movimientos mv
      ON mv.id_venta = v.id AND mv.tipo = 'venta'
    WHERE v.id_cliente IS NOT NULL
      AND (
        lower(trim(coalesce(v.metodo_pago, ''))) LIKE '%cuenta%corriente%'
        OR trim(coalesce(v.metodo_pago, '')) = 'Cuenta Corriente'
      )
      AND lower(trim(coalesce(v.estado_pago, ''))) IN ('pendiente', 'parcial')
      AND greatest(coalesce(v.valor_total, 0) - coalesce(v.monto_pagado, 0), 0) > 0.009
      AND EXISTS (
        SELECT 1 FROM public.clientes_cuenta_corriente cc
        WHERE cc.id_cliente = v.id_cliente
          AND public._cc_estado_efectivo(cc.estado, cc.alta_completa) = 'aprobada'
      )
  LOOP
    v_revisadas := v_revisadas + 1;
    v_dias := (CURRENT_DATE - v_row.fecha_vencimiento);

    IF v_dias > 0 THEN
      v_tipo := 'vencido';
      v_title := 'CC vencida';
      v_desc := format(
        'Venta %s de %s venció hace %s día(s). Pendiente $ %s.',
        coalesce(v_row.numero_venta, v_row.id_venta::text),
        v_row.cliente_nombre,
        v_dias,
        to_char(v_row.monto_pendiente, 'FM999G999G999D00')
      );
      v_notif_type := 'error';
    ELSIF v_dias = 0 THEN
      v_tipo := 'vence_hoy';
      v_title := 'CC vence hoy';
      v_desc := format(
        'Venta %s de %s vence HOY. Pendiente $ %s.',
        coalesce(v_row.numero_venta, v_row.id_venta::text),
        v_row.cliente_nombre,
        to_char(v_row.monto_pendiente, 'FM999G999G999D00')
      );
      v_notif_type := 'warning';
    ELSIF v_dias >= -v_dias_aviso THEN
      v_tipo := 'por_vencer';
      v_title := 'CC por vencer';
      v_desc := format(
        'Venta %s de %s vence en %s día(s) (%s). Pendiente $ %s.',
        coalesce(v_row.numero_venta, v_row.id_venta::text),
        v_row.cliente_nombre,
        abs(v_dias),
        to_char(v_row.fecha_vencimiento, 'DD/MM/YYYY'),
        to_char(v_row.monto_pendiente, 'FM999G999G999D00')
      );
      v_notif_type := 'warning';
    ELSE
      CONTINUE;
    END IF;

    v_related := format('cc-venc-%s-%s-%s', v_row.id_venta, v_tipo, to_char(CURRENT_DATE, 'YYYYMMDD'));

    FOR v_user IN
      SELECT u.id
      FROM public.usuarios u
      WHERE coalesce(u.activo, true) = true
        AND (
          lower(trim(coalesce(u.rol, ''))) IN ('administracion', 'gerencia', 'caja', 'mostrador')
          OR (v_row.id_vendedor IS NOT NULL AND u.id = v_row.id_vendedor)
        )
    LOOP
      IF EXISTS (
        SELECT 1 FROM public.user_notifications n
        WHERE n.user_id = v_user.id
          AND n.origen = 'cc_vencimiento'
          AND n.related_id = v_related
      ) THEN
        CONTINUE;
      END IF;

      INSERT INTO public.user_notifications (
        user_id, title, description, type, venta_id, origen, related_id, is_read
      ) VALUES (
        v_user.id,
        v_title,
        v_desc,
        v_notif_type,
        v_row.id_venta,
        'cc_vencimiento',
        v_related,
        false
      );
      v_creadas := v_creadas + 1;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'revisadas', v_revisadas,
    'notificaciones_creadas', v_creadas,
    'dias_aviso', v_dias_aviso
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cerrar_sesion_plataforma(p_usuario_id integer, p_client_session_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.platform_sessions
  SET ended_at = now(), last_seen_at = now()
  WHERE usuario_id = p_usuario_id
    AND client_session_id = trim(p_client_session_id)
    AND ended_at IS NULL;
  RETURN FOUND;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.chat_last_seen_otros(p_room_id integer, p_user_id integer)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_last timestamptz;
BEGIN
  SELECT MAX(last_seen_at) INTO v_last
  FROM public.chat_last_seen
  WHERE room_id = p_room_id
    AND user_id <> p_user_id;

  RETURN v_last;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.chat_marcar_leido(p_user_id integer, p_room_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.chat_last_seen(user_id, room_id, last_seen_at)
  VALUES (p_user_id, p_room_id, now())
  ON CONFLICT (user_id, room_id) DO UPDATE
    SET last_seen_at = EXCLUDED.last_seen_at;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.chat_toggle_reaccion(p_room_id integer, p_message_id bigint, p_user_id integer, p_emoji text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_reacciones jsonb;
  v_key text := COALESCE(NULLIF(TRIM(p_emoji), ''), '👍');
  v_array jsonb;
BEGIN
  SELECT reacciones INTO v_reacciones
  FROM public.chat_messages
  WHERE id = p_message_id AND room_id = p_room_id
  FOR UPDATE;

  IF v_reacciones IS NULL THEN
    v_reacciones := '{}'::jsonb;
  END IF;

  v_array := v_reacciones -> v_key;

  IF v_array IS NULL OR jsonb_typeof(v_array) <> 'array' THEN
    v_array := '[]'::jsonb;
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(v_array) AS elem WHERE elem::int = p_user_id) THEN
    -- Quitar reacción
    v_array := (
      SELECT jsonb_agg(elem)
      FROM jsonb_array_elements_text(v_array) AS elem
      WHERE elem::int <> p_user_id
    );
    IF v_array IS NULL THEN
      v_array := '[]'::jsonb;
    END IF;
  ELSE
    -- Agregar reacción
    v_array := v_array || to_jsonb(p_user_id);
  END IF;

  v_reacciones := v_reacciones || jsonb_build_object(v_key, v_array);

  UPDATE public.chat_messages
  SET reacciones = v_reacciones
  WHERE id = p_message_id;

  RETURN v_reacciones;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.check_orden_deadlines()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  orden_record record;
  user_id_destino integer;
  days_until_deadline integer;
BEGIN
  -- Buscar órdenes con plazo en los próximos 3 días
  FOR orden_record IN
    SELECT id, numero_op, cliente, fecha_entrega, operario_asignado, nombre_creador
    FROM public.ordenes_trabajo
    WHERE estado NOT IN ('Entregado o Instalado', 'Finalizado en Taller', 'Almacén de Entrega')
      AND fecha_entrega IS NOT NULL
      AND fecha_entrega >= CURRENT_DATE
      AND fecha_entrega <= CURRENT_DATE + INTERVAL '3 days'
      AND NOT EXISTS (
        SELECT 1 FROM public.user_notifications
        WHERE orden_id = ordenes_trabajo.id
          AND title LIKE '%plazo%'
          AND timestamp > CURRENT_DATE - INTERVAL '1 day'
      )
  LOOP
    days_until_deadline := orden_record.fecha_entrega::date - CURRENT_DATE;
    
    -- Notificar al operario asignado
    IF orden_record.operario_asignado IS NOT NULL THEN
      user_id_destino := public.get_user_id_from_nombre(orden_record.operario_asignado);
      
      IF user_id_destino IS NOT NULL THEN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read
        ) VALUES (
          user_id_destino,
          CASE 
            WHEN days_until_deadline = 0 THEN '⚠️ Plazo vence HOY'
            WHEN days_until_deadline = 1 THEN '⚠️ Plazo vence mañana'
            ELSE format('⚠️ Plazo en %d días', days_until_deadline)
          END,
          format('La orden #%s (%s) tiene plazo el %s', 
            orden_record.numero_op, 
            orden_record.cliente,
            to_char(orden_record.fecha_entrega, 'DD/MM/YYYY')),
          CASE 
            WHEN days_until_deadline = 0 THEN 'error'
            WHEN days_until_deadline <= 1 THEN 'warning'
            ELSE 'warning'
          END,
          orden_record.id,
          false
        );
      END IF;
    END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.check_stalled_ordenes()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  orden_record record;
  days_stalled integer;
  notification_count integer;
BEGIN
  -- Buscar órdenes que no han cambiado de estado en más de 3 días
  FOR orden_record IN
    SELECT o.id, o.numero_op, o.cliente, o.estado, o.sector,
           MAX(h.timestamp) as last_change
    FROM public.ordenes_trabajo o
    LEFT JOIN public.historial_movimientos h ON h.id_orden = o.id
    WHERE o.estado NOT IN ('Entregado o Instalado', 'Finalizado en Taller', 'Almacén de Entrega', 'Entregado (Archivado)')
      AND (h.timestamp IS NULL OR h.timestamp < CURRENT_DATE - INTERVAL '3 days')
      AND o.fecha_creacion < CURRENT_DATE - INTERVAL '3 days'
      AND NOT EXISTS (
        SELECT 1 FROM public.user_notifications
        WHERE orden_id = o.id
          AND title LIKE '%estancada%'
          AND timestamp > CURRENT_DATE - INTERVAL '1 day'
      )
  LOOP
    days_stalled := CURRENT_DATE - COALESCE(orden_record.last_change::date, orden_record.fecha_creacion::date);
    
    -- Notificar a TODOS los usuarios sobre la orden estancada
    notification_count := public.notify_all_users(
      '⏸️ Orden estancada',
      format('La orden #%s (%s) en "%s" no ha cambiado en %d días', 
        orden_record.numero_op, 
        orden_record.cliente,
        orden_record.estado,
        days_stalled),
      'warning',
      orden_record.id
    );
    
    RAISE NOTICE '✅ Notificaciones de orden estancada enviadas a % usuarios para orden #%s', 
      notification_count, orden_record.numero_op;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.clasificacion_ia_contar_pendientes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'rubro_venta_item', (
      SELECT count(*)
      FROM public.ventas_items vi
      JOIN public.ventas v ON v.id = vi.id_venta
      LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'rubro_venta_item' AND c.entidad_id = vi.id
      WHERE c.id IS NULL AND COALESCE(v.estado_pago, '') <> 'Cancelado'
    ),
    'motivo_falla_entrega', (
      SELECT count(*)
      FROM public.atencion_satisfaccion_entrega s
      LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'motivo_falla_entrega' AND c.entidad_id = s.id
      WHERE c.id IS NULL AND s.rating <= 3
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.clasificacion_ia_pendientes(p_tipo text, p_limite integer DEFAULT 40)
 RETURNS TABLE(entidad_id bigint, texto text, codigo text, rating smallint, contexto text, rubro_catalogo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_tipo = 'rubro_venta_item' THEN
    -- rubro_catalogo: si el código del ítem existe en el catálogo, su rubro se usa sin IA
    RETURN QUERY
    SELECT vi.id::bigint, vi.descripcion::text, NULLIF(btrim(vi.codigo_articulo), '')::text, NULL::smallint, NULL::text,
           ae.categoria::text
    FROM public.ventas_items vi
    JOIN public.ventas v ON v.id = vi.id_venta
    LEFT JOIN LATERAL (
      SELECT a.categoria
      FROM public.articulos_empresa a
      WHERE NULLIF(btrim(vi.codigo_articulo), '') IS NOT NULL
        AND upper(btrim(a.codigo)) = upper(btrim(vi.codigo_articulo))
        AND NULLIF(btrim(a.categoria), '') IS NOT NULL
      LIMIT 1
    ) ae ON true
    LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'rubro_venta_item' AND c.entidad_id = vi.id
    WHERE c.id IS NULL
      AND COALESCE(v.estado_pago, '') <> 'Cancelado'
    -- Primero los que se resuelven por catálogo (no necesitan IA)
    ORDER BY (ae.categoria IS NULL), vi.id DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 40), 200));

  ELSIF p_tipo = 'motivo_falla_entrega' THEN
    -- Solo encuestas insatisfechas (1 a 3 sobre 5)
    RETURN QUERY
    SELECT s.id::bigint, s.comentario::text, NULL::text, s.rating, left(o.descripcion, 300)::text, NULL::text
    FROM public.atencion_satisfaccion_entrega s
    LEFT JOIN public.ordenes_trabajo o
      ON o.id = s.orden_id OR (s.orden_id IS NULL AND o.numero_op = s.numero_op)
    LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'motivo_falla_entrega' AND c.entidad_id = s.id
    WHERE c.id IS NULL
      AND s.rating <= 3
    -- Primero los sin comentario (se resuelven por regla)
    ORDER BY (NULLIF(btrim(s.comentario), '') IS NOT NULL), s.id DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 40), 200));

  ELSE
    RAISE EXCEPTION 'Tipo de clasificación desconocido: %', p_tipo;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.clasificacion_ia_rubros_catalogo()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('categoria', categoria, 'ejemplos', ejemplos) ORDER BY categoria), '[]'::jsonb)
  FROM (
    SELECT btrim(a.categoria) AS categoria,
           (array_agg(a.nombre ORDER BY a.nombre))[1:3] AS ejemplos
    FROM public.articulos_empresa a
    WHERE NULLIF(btrim(a.categoria), '') IS NOT NULL
      AND COALESCE(a.activo, true)
    GROUP BY btrim(a.categoria)
  ) r;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.comercial_delete(p_actor_id integer, p_kind text, p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_f public.facturas_venta%ROWTYPE;
BEGIN
  IF p_actor_id IS NULL OR p_id IS NULL OR NULLIF(btrim(p_kind), '') IS NULL
     OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para borrar comercial (% )', COALESCE(p_kind, '?');
  END IF;

  IF p_kind = 'factura' THEN
    SELECT * INTO v_f FROM public.facturas_venta WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;
    IF v_f.estado <> 'Borrador' OR COALESCE(v_f.estado_afip, '') IN ('Autorizada', 'Enviando') THEN
      RAISE EXCEPTION 'Solo se pueden borrar borradores sin autorizar (comprobante %)', v_f.numero_factura;
    END IF;
    IF v_f.afip_numero_intento IS NOT NULL THEN
      RAISE EXCEPTION 'El borrador % tuvo un envío a AFIP sin respuesta: reintentá "Emitir" para verificarlo antes de borrarlo', v_f.numero_factura;
    END IF;
    DELETE FROM public.facturas_items WHERE id_factura = p_id;
    DELETE FROM public.facturas_venta WHERE id = p_id;
    RETURN;
  END IF;

  IF p_kind = 'pago_cobro' THEN
    DELETE FROM public.pagos_cobros WHERE id = p_id;
    RETURN;
  END IF;

  IF p_kind = 'cxc' THEN
    DELETE FROM public.cuentas_por_cobrar WHERE id = p_id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'comercial_delete kind desconocido: %', p_kind;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comercial_upsert(p_actor_id integer, p_kind text, p_row jsonb)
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
  v_estado text;
  v_id_factura integer;
BEGIN
  IF p_actor_id IS NULL OR p_row IS NULL OR NULLIF(btrim(p_kind), '') IS NULL
     OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para escribir comercial (% )', COALESCE(p_kind, '?');
  END IF;

  IF p_kind = 'pago_cobro' THEN
    v_id := NULLIF(p_row->>'id', '')::integer;
    IF v_id IS NULL THEN
      INSERT INTO public.pagos_cobros (
        tipo, id_cuenta_por_cobrar, id_cuenta_por_pagar, monto, fecha_pago,
        metodo_pago, numero_comprobante, id_cuenta_bancaria, observaciones, id_usuario
      ) VALUES (
        COALESCE(NULLIF(p_row->>'tipo', ''), 'Cobro'),
        NULLIF(p_row->>'id_cuenta_por_cobrar', '')::integer,
        NULLIF(p_row->>'id_cuenta_por_pagar', '')::integer,
        COALESCE(NULLIF(p_row->>'monto', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'fecha_pago', '')::date, CURRENT_DATE),
        NULLIF(p_row->>'metodo_pago', ''),
        NULLIF(p_row->>'numero_comprobante', ''),
        NULLIF(p_row->>'id_cuenta_bancaria', '')::integer,
        NULLIF(p_row->>'observaciones', ''),
        COALESCE(NULLIF(p_row->>'id_usuario', '')::integer, p_actor_id)
      )
      RETURNING to_jsonb(pagos_cobros.*) INTO v_out;
      RETURN v_out;
    END IF;
    UPDATE public.pagos_cobros AS t SET
      monto = CASE WHEN p_row ? 'monto' THEN NULLIF(p_row->>'monto', '')::numeric ELSE t.monto END,
      fecha_pago = CASE WHEN p_row ? 'fecha_pago' THEN NULLIF(p_row->>'fecha_pago', '')::date ELSE t.fecha_pago END,
      metodo_pago = CASE WHEN p_row ? 'metodo_pago' THEN NULLIF(p_row->>'metodo_pago', '') ELSE t.metodo_pago END,
      numero_comprobante = CASE WHEN p_row ? 'numero_comprobante' THEN NULLIF(p_row->>'numero_comprobante', '') ELSE t.numero_comprobante END,
      observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE t.observaciones END,
      id_cuenta_bancaria = CASE WHEN p_row ? 'id_cuenta_bancaria' THEN NULLIF(p_row->>'id_cuenta_bancaria', '')::integer ELSE t.id_cuenta_bancaria END
    WHERE t.id = v_id
    RETURNING to_jsonb(t.*) INTO v_out;
    IF v_out IS NULL THEN RAISE EXCEPTION 'pago_cobro % no encontrado', v_id; END IF;
    RETURN v_out;
  END IF;

  IF p_kind = 'cxc' THEN
    v_id := NULLIF(p_row->>'id', '')::integer;
    IF v_id IS NULL THEN
      INSERT INTO public.cuentas_por_cobrar (
        id_factura, id_cliente, cliente_nombre, monto_total, monto_pagado, monto_pendiente,
        fecha_emision, fecha_vencimiento, estado, observaciones
      ) VALUES (
        NULLIF(p_row->>'id_factura', '')::integer,
        NULLIF(p_row->>'id_cliente', '')::integer,
        NULLIF(p_row->>'cliente_nombre', ''),
        COALESCE(NULLIF(p_row->>'monto_total', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'monto_pagado', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'monto_pendiente', '')::numeric, 0),
        NULLIF(p_row->>'fecha_emision', '')::date,
        NULLIF(p_row->>'fecha_vencimiento', '')::date,
        COALESCE(NULLIF(p_row->>'estado', ''), 'Pendiente'),
        NULLIF(p_row->>'observaciones', '')
      )
      RETURNING to_jsonb(cuentas_por_cobrar.*) INTO v_out;
      RETURN v_out;
    END IF;
    UPDATE public.cuentas_por_cobrar AS t SET
      monto_pagado = CASE WHEN p_row ? 'monto_pagado' THEN NULLIF(p_row->>'monto_pagado', '')::numeric ELSE t.monto_pagado END,
      monto_pendiente = CASE WHEN p_row ? 'monto_pendiente' THEN NULLIF(p_row->>'monto_pendiente', '')::numeric ELSE t.monto_pendiente END,
      monto_total = CASE WHEN p_row ? 'monto_total' THEN NULLIF(p_row->>'monto_total', '')::numeric ELSE t.monto_total END,
      estado = CASE WHEN p_row ? 'estado' THEN NULLIF(p_row->>'estado', '') ELSE t.estado END,
      observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE t.observaciones END,
      updated_at = COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    WHERE t.id = v_id
    RETURNING to_jsonb(t.*) INTO v_out;
    IF v_out IS NULL THEN RAISE EXCEPTION 'cxc % no encontrado', v_id; END IF;
    RETURN v_out;
  END IF;

  IF p_kind = 'factura' THEN
    v_id := NULLIF(p_row->>'id', '')::integer;
    IF v_id IS NULL THEN
      -- Siempre nace como borrador: la emisión la hace el servidor al autorizar en AFIP
      INSERT INTO public.facturas_venta (
        numero_factura, punto_venta, numero_comprobante, tipo_comprobante,
        fecha_emision, fecha_vencimiento, id_cliente, cliente_nombre, cliente_dni_cuit,
        cliente_direccion, cliente_condicion_iva, id_op, numero_op, id_venta,
        id_factura_referencia, subtotal, descuento, iva, total, estado, estado_afip,
        observaciones, id_usuario, concepto, fecha_servicio_desde, fecha_servicio_hasta
      ) VALUES (
        -- Número único provisorio: el definitivo lo asigna ARCA al autorizar (queda PEND-<id>)
        'TMP-' || gen_random_uuid()::text,
        COALESCE(NULLIF(p_row->>'punto_venta', '')::integer, 1),
        COALESCE(NULLIF(p_row->>'numero_comprobante', '')::integer, 0),
        COALESCE(NULLIF(p_row->>'tipo_comprobante', ''), 'Factura B'),
        COALESCE(NULLIF(p_row->>'fecha_emision', '')::date, CURRENT_DATE),
        NULLIF(p_row->>'fecha_vencimiento', '')::date,
        NULLIF(p_row->>'id_cliente', '')::integer,
        NULLIF(p_row->>'cliente_nombre', ''),
        NULLIF(p_row->>'cliente_dni_cuit', ''),
        NULLIF(p_row->>'cliente_direccion', ''),
        NULLIF(p_row->>'cliente_condicion_iva', ''),
        NULLIF(p_row->>'id_op', '')::integer,
        NULLIF(p_row->>'numero_op', ''),
        NULLIF(p_row->>'id_venta', '')::integer,
        NULLIF(p_row->>'id_factura_referencia', '')::integer,
        COALESCE(NULLIF(p_row->>'subtotal', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'descuento', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'iva', '')::numeric, 0),
        COALESCE(NULLIF(p_row->>'total', '')::numeric, 0),
        'Borrador',
        'Pendiente',
        NULLIF(p_row->>'observaciones', ''),
        COALESCE(NULLIF(p_row->>'id_usuario', '')::integer, p_actor_id),
        COALESCE(NULLIF(p_row->>'concepto', '')::smallint, 1),
        NULLIF(p_row->>'fecha_servicio_desde', '')::date,
        NULLIF(p_row->>'fecha_servicio_hasta', '')::date
      )
      RETURNING id INTO v_id;
      UPDATE public.facturas_venta AS t SET numero_factura = 'PEND-' || v_id
      WHERE t.id = v_id
      RETURNING to_jsonb(t.*) INTO v_out;
      RETURN v_out;
    END IF;

    SELECT estado INTO v_estado FROM public.facturas_venta WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'factura % no encontrada', v_id; END IF;

    IF p_row ?| ARRAY['estado_afip', 'cae', 'numero_cae', 'fecha_vencimiento_cae', 'resultado_afip',
                      'codigo_resultado_afip', 'fecha_autorizacion_afip', 'id_asiento_contable'] THEN
      RAISE EXCEPTION 'Los datos de AFIP y el asiento los asigna el servidor al emitir';
    END IF;
    IF p_row ? 'estado' AND NULLIF(p_row->>'estado', '') IS DISTINCT FROM v_estado
       AND NOT (v_estado = 'Borrador' AND p_row->>'estado' = 'Anulada') THEN
      RAISE EXCEPTION 'Cambio de estado no permitido (% → %): se emite con "Emitir" (AFIP) y un comprobante emitido se corrige con nota de crédito',
        v_estado, p_row->>'estado';
    END IF;
    IF v_estado <> 'Borrador'
       AND p_row ?| ARRAY['fecha_emision', 'fecha_vencimiento', 'subtotal', 'descuento', 'iva', 'total',
                          'concepto', 'fecha_servicio_desde', 'fecha_servicio_hasta',
                          'tipo_comprobante', 'id_cliente', 'cliente_nombre', 'cliente_dni_cuit',
                          'cliente_direccion', 'cliente_condicion_iva'] THEN
      RAISE EXCEPTION 'El comprobante % ya fue emitido: solo se pueden editar las observaciones', v_id;
    END IF;

    UPDATE public.facturas_venta AS t SET
      estado = CASE WHEN p_row ? 'estado' THEN NULLIF(p_row->>'estado', '') ELSE t.estado END,
      tipo_comprobante = CASE WHEN p_row ? 'tipo_comprobante'
        THEN COALESCE(NULLIF(p_row->>'tipo_comprobante', ''), t.tipo_comprobante) ELSE t.tipo_comprobante END,
      id_cliente = CASE WHEN p_row ? 'id_cliente' THEN NULLIF(p_row->>'id_cliente', '')::integer ELSE t.id_cliente END,
      cliente_nombre = CASE WHEN p_row ? 'cliente_nombre'
        THEN COALESCE(NULLIF(p_row->>'cliente_nombre', ''), t.cliente_nombre) ELSE t.cliente_nombre END,
      cliente_dni_cuit = CASE WHEN p_row ? 'cliente_dni_cuit' THEN NULLIF(p_row->>'cliente_dni_cuit', '') ELSE t.cliente_dni_cuit END,
      cliente_direccion = CASE WHEN p_row ? 'cliente_direccion' THEN NULLIF(p_row->>'cliente_direccion', '') ELSE t.cliente_direccion END,
      cliente_condicion_iva = CASE WHEN p_row ? 'cliente_condicion_iva'
        THEN NULLIF(p_row->>'cliente_condicion_iva', '') ELSE t.cliente_condicion_iva END,
      observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE t.observaciones END,
      fecha_emision = CASE WHEN p_row ? 'fecha_emision' THEN NULLIF(p_row->>'fecha_emision', '')::date ELSE t.fecha_emision END,
      fecha_vencimiento = CASE WHEN p_row ? 'fecha_vencimiento' THEN NULLIF(p_row->>'fecha_vencimiento', '')::date ELSE t.fecha_vencimiento END,
      subtotal = CASE WHEN p_row ? 'subtotal' THEN NULLIF(p_row->>'subtotal', '')::numeric ELSE t.subtotal END,
      descuento = CASE WHEN p_row ? 'descuento' THEN NULLIF(p_row->>'descuento', '')::numeric ELSE t.descuento END,
      iva = CASE WHEN p_row ? 'iva' THEN NULLIF(p_row->>'iva', '')::numeric ELSE t.iva END,
      total = CASE WHEN p_row ? 'total' THEN NULLIF(p_row->>'total', '')::numeric ELSE t.total END,
      concepto = CASE WHEN p_row ? 'concepto' THEN COALESCE(NULLIF(p_row->>'concepto', '')::smallint, 1) ELSE t.concepto END,
      fecha_servicio_desde = CASE WHEN p_row ? 'fecha_servicio_desde' THEN NULLIF(p_row->>'fecha_servicio_desde', '')::date ELSE t.fecha_servicio_desde END,
      fecha_servicio_hasta = CASE WHEN p_row ? 'fecha_servicio_hasta' THEN NULLIF(p_row->>'fecha_servicio_hasta', '')::date ELSE t.fecha_servicio_hasta END,
      updated_at = COALESCE(NULLIF(p_row->>'updated_at', '')::timestamptz, now())
    WHERE t.id = v_id
    RETURNING to_jsonb(t.*) INTO v_out;
    RETURN v_out;
  END IF;

  IF p_kind = 'factura_item' THEN
    v_id_factura := (p_row->>'id_factura')::integer;
    IF NOT EXISTS (SELECT 1 FROM public.facturas_venta WHERE id = v_id_factura AND estado = 'Borrador') THEN
      RAISE EXCEPTION 'Solo se agregan ítems a comprobantes en borrador (factura %)', v_id_factura;
    END IF;
    INSERT INTO public.facturas_items (
      id_factura, item_numero, descripcion, cantidad, unidad_medida,
      precio_unitario, descuento, iva_porcentaje, iva_monto, subtotal, total, id_articulo
    ) VALUES (
      v_id_factura,
      COALESCE(NULLIF(p_row->>'item_numero', '')::integer, 1),
      COALESCE(NULLIF(p_row->>'descripcion', ''), ''),
      COALESCE(NULLIF(p_row->>'cantidad', '')::numeric, 1),
      COALESCE(NULLIF(p_row->>'unidad_medida', ''), 'UN'),
      COALESCE(NULLIF(p_row->>'precio_unitario', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'descuento', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'iva_porcentaje', '')::numeric, 21),
      COALESCE(NULLIF(p_row->>'iva_monto', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'subtotal', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'total', '')::numeric, 0),
      NULLIF(p_row->>'id_articulo', '')::integer
    )
    RETURNING to_jsonb(facturas_items.*) INTO v_out;
    RETURN v_out;
  END IF;

  IF p_kind = 'factura_items' THEN
    v_items := COALESCE(p_row->'items', '[]'::jsonb);
    IF jsonb_typeof(v_items) <> 'array' THEN
      RAISE EXCEPTION 'factura_items requiere p_row.items array';
    END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_items)
    LOOP
      v_id_factura := COALESCE(NULLIF(v_item->>'id_factura', '')::integer, NULLIF(p_row->>'id_factura', '')::integer);
      IF NOT EXISTS (SELECT 1 FROM public.facturas_venta WHERE id = v_id_factura AND estado = 'Borrador') THEN
        RAISE EXCEPTION 'Solo se agregan ítems a comprobantes en borrador (factura %)', v_id_factura;
      END IF;
      INSERT INTO public.facturas_items (
        id_factura, item_numero, descripcion, cantidad, unidad_medida,
        precio_unitario, descuento, iva_porcentaje, iva_monto, subtotal, total, id_articulo
      ) VALUES (
        v_id_factura,
        COALESCE(NULLIF(v_item->>'item_numero', '')::integer, 1),
        COALESCE(NULLIF(v_item->>'descripcion', ''), ''),
        COALESCE(NULLIF(v_item->>'cantidad', '')::numeric, 1),
        COALESCE(NULLIF(v_item->>'unidad_medida', ''), 'UN'),
        COALESCE(NULLIF(v_item->>'precio_unitario', '')::numeric, 0),
        COALESCE(NULLIF(v_item->>'descuento', '')::numeric, 0),
        COALESCE(NULLIF(v_item->>'iva_porcentaje', '')::numeric, 21),
        COALESCE(NULLIF(v_item->>'iva_monto', '')::numeric, 0),
        COALESCE(NULLIF(v_item->>'subtotal', '')::numeric, 0),
        COALESCE(NULLIF(v_item->>'total', '')::numeric, 0),
        NULLIF(v_item->>'id_articulo', '')::integer
      );
    END LOOP;
    RETURN jsonb_build_object('ok', true, 'count', jsonb_array_length(v_items));
  END IF;

  RAISE EXCEPTION 'comercial_upsert kind desconocido: %', p_kind;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_cambiar_estado_liquidacion(p_actor_id integer, p_id bigint, p_estado text, p_fecha_pago date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_liq public.comisiones_liquidaciones%ROWTYPE;
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para liquidar comisiones';
  END IF;
  IF p_estado NOT IN ('borrador', 'aprobada', 'pagada', 'anulada') THEN
    RAISE EXCEPTION 'Estado inválido: %', p_estado;
  END IF;

  SELECT * INTO v_liq FROM public.comisiones_liquidaciones WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Liquidación % no encontrada', p_id; END IF;
  IF v_liq.estado = p_estado THEN
    RETURN to_jsonb(v_liq);
  END IF;
  IF v_liq.estado = 'pagada' THEN
    RAISE EXCEPTION 'La liquidación ya fue pagada: no se puede modificar';
  END IF;
  IF p_estado = 'pagada' AND v_liq.estado <> 'aprobada' THEN
    RAISE EXCEPTION 'Primero hay que aprobar la liquidación';
  END IF;

  -- Al pagar se descuenta del pendiente de cada venta (recién ahí queda saldada)
  IF p_estado = 'pagada' THEN
    UPDATE public.comisiones_ventas cv
    SET monto_liquidado = round(cv.monto_liquidado + i.monto, 2),
        estado = CASE
          WHEN cv.estado = 'anulada' THEN 'anulada'
          WHEN round(cv.monto_liquidado + i.monto, 2) >= cv.monto_devengado AND cv.monto_devengado > 0 THEN 'liquidada'
          WHEN round(cv.monto_liquidado + i.monto, 2) <> 0 THEN 'parcial'
          ELSE 'pendiente'
        END,
        updated_at = now()
    FROM public.comisiones_liquidacion_items i
    WHERE i.id_liquidacion = p_id AND cv.id_venta = i.id_venta;
  END IF;

  UPDATE public.comisiones_liquidaciones SET
    estado = p_estado,
    aprobada_por = CASE WHEN p_estado IN ('aprobada', 'pagada') THEN p_actor_id ELSE aprobada_por END,
    fecha_aprobacion = CASE WHEN p_estado = 'aprobada' THEN now() ELSE fecha_aprobacion END,
    fecha_pago = CASE WHEN p_estado = 'pagada' THEN COALESCE(p_fecha_pago, CURRENT_DATE) ELSE fecha_pago END,
    observaciones = COALESCE(p_observaciones, observaciones),
    updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_liq;

  RETURN to_jsonb(v_liq);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_config_get(p_actor_id integer)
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
    'config', (SELECT to_jsonb(c) FROM public.comisiones_config c WHERE c.id = 1),
    'vendedores', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id_usuario', u.id,
               'nombre', u.nombre,
               'rol', u.rol,
               'porcentaje', cv.porcentaje,
               'usa_general', cv.porcentaje IS NULL,
               'activo', COALESCE(cv.activo, true),
               'ventas', COALESCE(vt.ventas, 0)
             ) ORDER BY u.nombre)
      FROM public.usuarios u
      LEFT JOIN public.comisiones_vendedores cv ON cv.id_usuario = u.id
      LEFT JOIN LATERAL (
        SELECT count(*) AS ventas FROM public.ventas v WHERE v.id_vendedor = u.id
      ) vt ON true
      WHERE COALESCE(u.activo, true) = true
        AND (vt.ventas > 0 OR cv.id_usuario IS NOT NULL)
    ), '[]'::jsonb)
  ) INTO v_out;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_generar_liquidacion(p_actor_id integer, p_periodo date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_periodo date := date_trunc('month', COALESCE(p_periodo, CURRENT_DATE))::date;
  v_vendedor RECORD;
  v_id_liq bigint;
  v_total numeric;
  v_generadas integer := 0;
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para liquidar comisiones';
  END IF;

  -- Los borradores de este período se rearman de cero: se vacían antes de recalcular
  -- (así sus ítems no cuentan como "ya tomados" más abajo).
  DELETE FROM public.comisiones_liquidacion_items i
  USING public.comisiones_liquidaciones l
  WHERE l.id = i.id_liquidacion AND l.periodo = v_periodo AND l.estado = 'borrador';

  UPDATE public.comisiones_liquidaciones
  SET total = 0, updated_at = now()
  WHERE periodo = v_periodo AND estado = 'borrador';

  FOR v_vendedor IN
    SELECT cv.id_vendedor, max(cv.nombre_vendedor) AS nombre_vendedor
    FROM public.comisiones_ventas cv
    WHERE cv.id_vendedor IS NOT NULL
      AND round(cv.monto_devengado - cv.monto_liquidado, 2) <> 0
      -- Sin esto, una comisión que ya está en otro borrador o en una aprobada sin pagar
      -- entraría de nuevo acá y terminaría pagándose dos veces.
      AND NOT EXISTS (
        SELECT 1
        FROM public.comisiones_liquidacion_items i
        JOIN public.comisiones_liquidaciones l ON l.id = i.id_liquidacion
        WHERE i.id_venta = cv.id_venta AND l.estado IN ('borrador', 'aprobada')
      )
    GROUP BY cv.id_vendedor
  LOOP
    SELECT id INTO v_id_liq
    FROM public.comisiones_liquidaciones
    WHERE periodo = v_periodo AND id_vendedor = v_vendedor.id_vendedor;

    -- Una liquidación aprobada o pagada no se vuelve a armar
    IF v_id_liq IS NOT NULL THEN
      IF EXISTS (SELECT 1 FROM public.comisiones_liquidaciones WHERE id = v_id_liq AND estado <> 'borrador') THEN
        CONTINUE;
      END IF;
    ELSE
      INSERT INTO public.comisiones_liquidaciones (periodo, id_vendedor, nombre_vendedor, creada_por)
      VALUES (v_periodo, v_vendedor.id_vendedor, v_vendedor.nombre_vendedor, p_actor_id)
      RETURNING id INTO v_id_liq;
    END IF;

    INSERT INTO public.comisiones_liquidacion_items (id_liquidacion, id_venta, numero_venta, base_monto, porcentaje, monto)
    SELECT v_id_liq, cv.id_venta, cv.numero_venta, cv.base_monto, cv.porcentaje,
           round(cv.monto_devengado - cv.monto_liquidado, 2)
    FROM public.comisiones_ventas cv
    WHERE cv.id_vendedor = v_vendedor.id_vendedor
      AND round(cv.monto_devengado - cv.monto_liquidado, 2) <> 0
      AND NOT EXISTS (
        SELECT 1
        FROM public.comisiones_liquidacion_items i
        JOIN public.comisiones_liquidaciones l ON l.id = i.id_liquidacion
        WHERE i.id_venta = cv.id_venta AND l.estado IN ('borrador', 'aprobada')
      );

    SELECT COALESCE(sum(monto), 0) INTO v_total
    FROM public.comisiones_liquidacion_items WHERE id_liquidacion = v_id_liq;

    UPDATE public.comisiones_liquidaciones
    SET total = v_total, nombre_vendedor = v_vendedor.nombre_vendedor, updated_at = now()
    WHERE id = v_id_liq;

    v_generadas := v_generadas + 1;
  END LOOP;

  -- Borradores que quedaron sin nada (todo su contenido ya estaba liquidado o pagado)
  DELETE FROM public.comisiones_liquidaciones l
  WHERE l.periodo = v_periodo
    AND l.estado = 'borrador'
    AND NOT EXISTS (SELECT 1 FROM public.comisiones_liquidacion_items i WHERE i.id_liquidacion = l.id);

  RETURN jsonb_build_object('periodo', v_periodo, 'liquidaciones', v_generadas);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_guardar_config(p_actor_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para configurar comisiones';
  END IF;

  UPDATE public.comisiones_config SET
    base = COALESCE(NULLIF(p_payload->>'base', ''), base),
    momento = COALESCE(NULLIF(p_payload->>'momento', ''), momento),
    porcentaje_default = COALESCE(NULLIF(p_payload->>'porcentaje_default', '')::numeric, porcentaje_default),
    alicuota_iva = COALESCE(NULLIF(p_payload->>'alicuota_iva', '')::numeric, alicuota_iva),
    updated_at = now()
  WHERE id = 1;

  RETURN public.comisiones_config_get(p_actor_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_guardar_vendedor(p_actor_id integer, p_id_usuario integer, p_porcentaje numeric, p_activo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para configurar comisiones';
  END IF;
  IF p_porcentaje IS NOT NULL AND (p_porcentaje < 0 OR p_porcentaje > 100) THEN
    RAISE EXCEPTION 'El porcentaje tiene que estar entre 0 y 100';
  END IF;

  INSERT INTO public.comisiones_vendedores (id_usuario, porcentaje, activo, updated_at)
  VALUES (p_id_usuario, p_porcentaje, COALESCE(p_activo, true), now())
  ON CONFLICT (id_usuario) DO UPDATE
    SET porcentaje = EXCLUDED.porcentaje, activo = EXCLUDED.activo, updated_at = now();

  RETURN public.comisiones_config_get(p_actor_id);
END;
$function$
;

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
          'mes', to_char(date_trunc('month', cv.fecha_venta), 'YYYY-MM'),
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
              WHERE x.fecha_venta >= date_trunc('month', cv.fecha_venta)::date
                AND x.fecha_venta < (date_trunc('month', cv.fecha_venta) + interval '1 month')::date
                AND x.fecha_venta BETWEEN p_desde AND p_hasta
              GROUP BY x.id_vendedor, x.nombre_vendedor
            ) s
          ), '[]'::jsonb)
        ) AS bloque
        FROM public.comisiones_ventas cv
        WHERE cv.fecha_venta BETWEEN p_desde AND p_hasta
        GROUP BY date_trunc('month', cv.fecha_venta)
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
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_listar_liquidaciones(p_actor_id integer, p_limite integer DEFAULT 24)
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

  SELECT COALESCE(jsonb_agg(to_jsonb(l) || jsonb_build_object('items', items) ORDER BY l.periodo DESC, l.nombre_vendedor), '[]'::jsonb)
  INTO v_out
  FROM (
    SELECT * FROM public.comisiones_liquidaciones
    ORDER BY periodo DESC, id DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 24), 200))
  ) l
  LEFT JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(to_jsonb(i) ORDER BY i.id), '[]'::jsonb) AS items
    FROM public.comisiones_liquidacion_items i
    WHERE i.id_liquidacion = l.id
  ) it ON true;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comisiones_recalcular(p_actor_id integer, p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cfg public.comisiones_config%ROWTYPE;
  v_procesadas integer := 0;
  v_devengado numeric := 0;
BEGIN
  IF NOT public.actor_puede_comisiones(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para calcular comisiones';
  END IF;

  SELECT * INTO v_cfg FROM public.comisiones_config WHERE id = 1;

  WITH calculo AS (
    SELECT
      v.id AS id_venta,
      v.numero_venta::text,
      v.id_vendedor,
      v.nombre_vendedor::text,
      v.fecha_venta,
      COALESCE(v.valor_total, 0) AS monto_venta,
      -- Cobrado según el momento configurado
      CASE
        WHEN COALESCE(v.estado_pago, '') = 'Cancelado' THEN 0
        WHEN v_cfg.momento = 'venta' THEN COALESCE(v.valor_total, 0)
        WHEN v_cfg.momento = 'factura' THEN
          CASE WHEN EXISTS (
            SELECT 1 FROM public.facturas_venta f
            WHERE f.id_venta = v.id AND f.estado_afip = 'Autorizada' AND f.estado = 'Emitida'
          ) THEN COALESCE(v.valor_total, 0) ELSE 0 END
        WHEN COALESCE(v.estado_pago, '') = 'Pagado' THEN COALESCE(v.valor_total, 0)
        WHEN COALESCE(v.estado_pago, '') = 'Parcial' THEN
          LEAST(COALESCE(v.valor_total, 0), GREATEST(COALESCE(v.monto_pagado, 0), 0))
        ELSE 0
      END AS cobrado,
      -- Notas de crédito autorizadas de esa venta: bajan la base
      COALESCE((
        SELECT sum(ABS(f.total))
        FROM public.facturas_venta f
        WHERE f.id_venta = v.id
          AND f.tipo_comprobante LIKE 'Nota de Crédito%'
          AND f.estado_afip = 'Autorizada'
      ), 0) AS notas_credito,
      COALESCE(cv.porcentaje, v_cfg.porcentaje_default) AS porcentaje_bruto,
      COALESCE(cv.activo, true) AS vendedor_activo,
      COALESCE(v.estado_pago, '') = 'Cancelado' AS cancelada
    FROM public.ventas v
    LEFT JOIN public.comisiones_vendedores cv ON cv.id_usuario = v.id_vendedor
    -- El período pedido, MÁS lo que todavía puede moverse: una venta vieja que recién se cobra
    -- tiene que devengar ahora, sin depender de que alguien vuelva al mes de esa venta.
    WHERE v.fecha_venta BETWEEN p_desde AND p_hasta
       OR (
         v.fecha_venta >= (p_desde - INTERVAL '12 months')::date
         AND v.fecha_venta < p_desde
         AND NOT EXISTS (
           SELECT 1 FROM public.comisiones_ventas cvv
           WHERE cvv.id_venta = v.id AND cvv.estado IN ('liquidada', 'anulada')
         )
       )
  ),
  calculo_final AS (
    SELECT
      id_venta, numero_venta, id_vendedor, nombre_vendedor, fecha_venta, monto_venta, cancelada,
      GREATEST(cobrado - notas_credito, 0) AS cobrado_neto_nc,
      CASE WHEN vendedor_activo THEN porcentaje_bruto ELSE 0 END AS porcentaje
    FROM calculo
  ),
  upserted AS (
    INSERT INTO public.comisiones_ventas (
      id_venta, numero_venta, id_vendedor, nombre_vendedor, fecha_venta, base,
      monto_venta, monto_cobrado, base_monto, porcentaje, monto_devengado, estado, updated_at
    )
    SELECT
      f.id_venta, f.numero_venta, f.id_vendedor, f.nombre_vendedor, f.fecha_venta, 'total',
      f.monto_venta,
      f.cobrado_neto_nc,
      round(f.cobrado_neto_nc, 2),
      f.porcentaje,
      round(f.cobrado_neto_nc * f.porcentaje / 100, 2),
      CASE WHEN f.cancelada THEN 'anulada' ELSE 'pendiente' END,
      now()
    FROM calculo_final f
    ON CONFLICT (id_venta) DO UPDATE SET
      numero_venta = EXCLUDED.numero_venta,
      id_vendedor = EXCLUDED.id_vendedor,
      nombre_vendedor = EXCLUDED.nombre_vendedor,
      fecha_venta = EXCLUDED.fecha_venta,
      base = EXCLUDED.base,
      monto_venta = EXCLUDED.monto_venta,
      monto_cobrado = EXCLUDED.monto_cobrado,
      base_monto = EXCLUDED.base_monto,
      porcentaje = EXCLUDED.porcentaje,
      monto_devengado = EXCLUDED.monto_devengado,
      estado = CASE
        WHEN EXCLUDED.estado = 'anulada' THEN 'anulada'
        WHEN comisiones_ventas.monto_liquidado >= EXCLUDED.monto_devengado
             AND EXCLUDED.monto_devengado > 0 THEN 'liquidada'
        WHEN comisiones_ventas.monto_liquidado <> 0 THEN 'parcial'
        ELSE 'pendiente'
      END,
      updated_at = now()
    RETURNING monto_devengado
  )
  SELECT count(*), COALESCE(sum(monto_devengado), 0) INTO v_procesadas, v_devengado FROM upserted;

  RETURN jsonb_build_object('procesadas', v_procesadas, 'devengado', v_devengado);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.contar_mensajes_canal(p_room_id integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM public.chat_messages
  WHERE room_id = p_room_id;
  
  RETURN COALESCE(v_count, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.contar_mensajes_cliente_no_leidos(p_id_cliente integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total integer;
BEGIN
  SELECT COUNT(*)::integer INTO v_total
  FROM public.mensajes_pedidos_clientes m
  INNER JOIN public.pedidos_clientes pc ON pc.id = m.id_pedido_cliente
  WHERE pc.id_cliente = p_id_cliente
    AND m.es_del_cliente = false
    AND COALESCE(m.leido, false) = false;

  RETURN COALESCE(v_total, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.contar_mensajes_operario_no_leidos(p_id_usuario integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total integer;
BEGIN
  SELECT COUNT(*)::integer INTO v_total
  FROM public.mensajes_pedidos_clientes m
  INNER JOIN public.work_pool_jobs j ON j.id_pedido_cliente = m.id_pedido_cliente
  WHERE j.id_usuario_asignado = p_id_usuario
    AND j.id_pedido_cliente IS NOT NULL
    AND m.es_del_cliente = true
    AND COALESCE(m.leido, false) = false;

  RETURN COALESCE(v_total, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.contar_notificaciones_cliente_no_leidas(p_id_cliente integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_total integer;
BEGIN
  SELECT COUNT(*)::integer INTO v_total
  FROM public.notificaciones_clientes n
  WHERE n.id_cliente = p_id_cliente AND COALESCE(n.leida, false) = false;
  RETURN COALESCE(v_total, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.convertir_pedido_a_op(p_id_pedido integer, p_id_usuario_convertidor integer, p_nombre_usuario_convertidor character varying, p_sector_inicial text DEFAULT 'Diseño Gráfico'::text, p_observaciones text DEFAULT NULL::text)
 RETURNS TABLE(id_op integer, numero_op character varying, mensaje text, id_venta integer, numero_venta character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  pedido_record RECORD;
  cliente_record RECORD;
  item_record RECORD;
  archivo_record RECORD;
  nueva_op_id integer;
  numero_op_generado varchar(255);
  materiales_text text := '';
  descripcion_text text := '';
  spec_text text := '';
  v_etiquetas text[] := ARRAY['Pedido Web']::text[];
  v_prioridad text := 'Normal';
  v_id_venta integer;
  v_numero_venta varchar(50);
  v_cliente_nombre varchar(255);
  mockup_url text;
  v_venta_existente boolean := false;
  v_sector text;
BEGIN
  v_sector := COALESCE(NULLIF(trim(p_sector_inicial), ''), 'Diseño Gráfico');

  SELECT * INTO pedido_record
  FROM public.pedidos_clientes pc
  WHERE pc.id = p_id_pedido;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF pedido_record.estado = 'convertido_completo' THEN
    RAISE EXCEPTION 'Este pedido ya fue convertido completamente';
  END IF;

  -- Idempotencia: pedido ya vinculado a OP (conversión previa incompleta en UI)
  IF pedido_record.id_op_asociada IS NOT NULL THEN
    SELECT ot.numero_op INTO numero_op_generado
    FROM public.ordenes_trabajo ot
    WHERE ot.id = pedido_record.id_op_asociada;

    IF FOUND THEN
      v_id_venta := pedido_record.id_venta_asociada;
      IF v_id_venta IS NOT NULL THEN
        SELECT v.numero_venta INTO v_numero_venta FROM public.ventas v WHERE v.id = v_id_venta;
      END IF;

      UPDATE public.pedidos_clientes pc
      SET estado = 'convertido_completo'
      WHERE pc.id = p_id_pedido
        AND pc.estado IS DISTINCT FROM 'convertido_completo';

      RETURN QUERY
      SELECT
        pedido_record.id_op_asociada,
        numero_op_generado,
        'Pedido ya vinculado a OP ' || numero_op_generado,
        v_id_venta,
        v_numero_venta;
      RETURN;
    END IF;
  END IF;

  SELECT * INTO cliente_record
  FROM public.clientes c
  WHERE c.id = pedido_record.id_cliente;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente no encontrado';
  END IF;

  v_cliente_nombre := COALESCE(
    NULLIF(trim(cliente_record.empresa), ''),
    trim(COALESCE(cliente_record.nombre, '') || ' ' || COALESCE(cliente_record.apellido, ''))
  );
  IF v_cliente_nombre = '' THEN
    v_cliente_nombre := 'Cliente #' || pedido_record.id_cliente::text;
  END IF;

  numero_op_generado := public.next_numero_op_disponible(v_sector);

  IF pedido_record.tipo_producto_otro IS NOT NULL AND trim(pedido_record.tipo_producto_otro) <> '' THEN
    spec_text := spec_text || E'\n[Especificación]\n' || trim(pedido_record.tipo_producto_otro);
  END IF;
  IF pedido_record.objetivo_proyecto IS NOT NULL AND trim(pedido_record.objetivo_proyecto) <> '' THEN
    spec_text := spec_text || E'\n[Objetivo]\n' || trim(pedido_record.objetivo_proyecto);
  END IF;
  IF pedido_record.brief_publico IS NOT NULL AND trim(pedido_record.brief_publico) <> '' THEN
    spec_text := spec_text || E'\n[Brief]\n' || trim(pedido_record.brief_publico);
  END IF;
  IF pedido_record.donde_colocados IS NOT NULL AND trim(pedido_record.donde_colocados) <> '' THEN
    spec_text := spec_text || E'\n[Ubicación / uso]\n' || trim(pedido_record.donde_colocados);
  END IF;
  IF pedido_record.digital_o_impresion IS NOT NULL AND trim(pedido_record.digital_o_impresion) <> '' THEN
    spec_text := spec_text || E'\n[Formato]\n' || trim(pedido_record.digital_o_impresion);
  END IF;
  IF pedido_record.cantidades IS NOT NULL AND trim(pedido_record.cantidades) <> '' THEN
    spec_text := spec_text || E'\n[Cantidades]\n' || trim(pedido_record.cantidades);
  END IF;
  IF pedido_record.estilo_diseno IS NOT NULL AND trim(pedido_record.estilo_diseno) <> '' THEN
    spec_text := spec_text || E'\n[Estilo]\n' || trim(pedido_record.estilo_diseno);
  END IF;
  IF pedido_record.referencias IS NOT NULL AND trim(pedido_record.referencias) <> '' THEN
    spec_text := spec_text || E'\n[Referencias]\n' || trim(pedido_record.referencias);
  END IF;
  IF pedido_record.referencias_links IS NOT NULL AND trim(pedido_record.referencias_links) <> '' THEN
    spec_text := spec_text || E'\n[Links]\n' || trim(pedido_record.referencias_links);
  END IF;

  SELECT a.url INTO mockup_url
  FROM public.pedidos_clientes_archivos a
  WHERE a.id_pedido = p_id_pedido
    AND (
      a.tipo = 'mockup_vista_previa'
      OR lower(a.nombre_archivo) LIKE 'mockup-vista-previa%'
    )
  ORDER BY a.uploaded_at DESC NULLS LAST, a.id DESC
  LIMIT 1;

  IF mockup_url IS NOT NULL THEN
    spec_text := spec_text || E'\n[Mockup vista previa]\n' || mockup_url;
  END IF;

  descripcion_text := COALESCE(pedido_record.observaciones_cliente, '') || E'\n\n';
  descripcion_text := descripcion_text || 'Pedido Web: ' || pedido_record.numero_pedido || E'\n';
  IF COALESCE(pedido_record.tipo_intencion, 'compra') = 'cotizacion' THEN
    descripcion_text := descripcion_text || 'Tipo: Cotización (convertida a producción)' || E'\n';
  END IF;
  descripcion_text := descripcion_text || 'Items solicitados:' || E'\n';

  FOR item_record IN
    SELECT i.*, a.nombre AS nombre_articulo, a.codigo AS codigo_articulo
    FROM public.pedidos_clientes_items i
    JOIN public.articulos_empresa a ON a.id = i.id_articulo
    WHERE i.id_pedido = p_id_pedido
  LOOP
    materiales_text := materiales_text ||
      '- ' || item_record.nombre_articulo ||
      ' (Cant: ' || item_record.cantidad ||
      ', $' || item_record.precio_total || ')' || E'\n';
    IF item_record.descripcion_personalizada IS NOT NULL THEN
      materiales_text := materiales_text || '  Desc: ' || item_record.descripcion_personalizada || E'\n';
    END IF;
  END LOOP;

  descripcion_text := descripcion_text || materiales_text;

  IF trim(spec_text) <> '' THEN
    descripcion_text := descripcion_text || E'\n\n--- Especificación del pedido ---' || spec_text;
  END IF;

  IF pedido_record.observaciones_internas IS NOT NULL AND pedido_record.observaciones_internas <> '' THEN
    descripcion_text := descripcion_text || E'\n\nObservaciones internas del pedido:' || E'\n' || pedido_record.observaciones_internas;
  END IF;

  IF p_observaciones IS NOT NULL AND p_observaciones <> '' THEN
    descripcion_text := descripcion_text || E'\n\nObservaciones al convertir:' || E'\n' || p_observaciones;
  END IF;

  descripcion_text := descripcion_text || E'\n\n---' || E'\n';
  descripcion_text := descripcion_text || 'Convertido desde pedido web ' || pedido_record.numero_pedido ||
    ' por ' || p_nombre_usuario_convertidor || ' el ' || CURRENT_TIMESTAMP::text;

  v_etiquetas := array_append(v_etiquetas, pedido_record.numero_pedido);
  IF pedido_record.es_urgente IS TRUE THEN
    v_etiquetas := array_append(v_etiquetas, 'Urgente');
    v_prioridad := 'Urgente';
  END IF;
  IF pedido_record.tipo_producto_servicio IS NOT NULL THEN
    v_etiquetas := v_etiquetas || pedido_record.tipo_producto_servicio;
  END IF;
  IF COALESCE(pedido_record.tipo_intencion, 'compra') = 'cotizacion' THEN
    v_etiquetas := array_append(v_etiquetas, 'Cotización');
  END IF;

  INSERT INTO public.ordenes_trabajo (
    numero_op,
    cliente,
    dni_cuit,
    descripcion,
    estado,
    prioridad,
    fecha_entrega,
    sector,
    sector_inicial,
    materiales,
    nombre_creador,
    telefono_cliente,
    email_cliente,
    direccion_cliente,
    id_pedido_cliente,
    origen_pedido_web,
    etiquetas
  ) VALUES (
    numero_op_generado,
    v_cliente_nombre,
    cliente_record.dni_cuit,
    descripcion_text,
    v_sector,
    v_prioridad,
    COALESCE(pedido_record.fecha_limite_deseada, CURRENT_DATE + INTERVAL '7 days'),
    v_sector,
    v_sector,
    materiales_text,
    p_nombre_usuario_convertidor,
    cliente_record.telefono,
    cliente_record.email,
    cliente_record.direccion,
    p_id_pedido,
    true,
    v_etiquetas
  )
  RETURNING id INTO nueva_op_id;

  FOR archivo_record IN
    SELECT * FROM public.pedidos_clientes_archivos pa
    WHERE pa.id_pedido = p_id_pedido
  LOOP
    INSERT INTO public.enlaces_adjuntos (id_orden, titulo, url)
    VALUES (
      nueva_op_id,
      CASE
        WHEN archivo_record.tipo = 'mockup_vista_previa'
          OR lower(archivo_record.nombre_archivo) LIKE 'mockup-vista-previa%'
          THEN 'Mockup vista previa · ' || pedido_record.numero_pedido
        ELSE archivo_record.nombre_archivo
      END,
      archivo_record.url
    );
  END LOOP;

  IF pedido_record.id_venta_asociada IS NOT NULL THEN
    v_venta_existente := true;
    v_id_venta := pedido_record.id_venta_asociada;
    SELECT v.numero_venta INTO v_numero_venta FROM public.ventas v WHERE v.id = v_id_venta;

    UPDATE public.ventas v
    SET
      id_op = nueva_op_id,
      numero_op = numero_op_generado,
      observaciones = COALESCE(v.observaciones, '') ||
        E'\nVinculada a OP ' || numero_op_generado || ' el ' || CURRENT_TIMESTAMP::text,
      updated_at = now()
    WHERE v.id = v_id_venta;
  ELSE
    v_numero_venta := 'VENT-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
      (COALESCE((SELECT MAX(v.id) FROM public.ventas v), 0) + 1)::text,
      4,
      '0'
    );

    INSERT INTO public.ventas (
      numero_venta,
      id_cliente,
      id_pedido_cliente,
      cliente_nombre,
      cliente_telefono,
      cliente_email,
      cliente_dni_cuit,
      cliente_empresa,
      cliente_direccion,
      id_op,
      numero_op,
      valor_total,
      metodo_pago,
      estado_pago,
      fecha_venta,
      id_vendedor,
      nombre_vendedor,
      observaciones
    ) VALUES (
      v_numero_venta,
      pedido_record.id_cliente,
      p_id_pedido,
      v_cliente_nombre,
      cliente_record.telefono,
      cliente_record.email,
      cliente_record.dni_cuit,
      cliente_record.empresa,
      cliente_record.direccion,
      nueva_op_id,
      numero_op_generado,
      COALESCE(pedido_record.precio_total, 0),
      'Otro',
      'Pendiente',
      CURRENT_DATE,
      p_id_usuario_convertidor,
      p_nombre_usuario_convertidor,
      'Venta desde pedido web ' || pedido_record.numero_pedido
    )
    RETURNING id INTO v_id_venta;

    FOR item_record IN
      SELECT
        i.cantidad,
        i.precio_unitario,
        i.precio_total,
        i.descripcion_personalizada,
        a.nombre AS nombre_articulo,
        a.codigo AS codigo_articulo,
        a.id_articulo_stock
      FROM public.pedidos_clientes_items i
      JOIN public.articulos_empresa a ON a.id = i.id_articulo
      WHERE i.id_pedido = p_id_pedido
    LOOP
      INSERT INTO public.ventas_items (
        id_venta,
        id_articulo_stock,
        codigo_articulo,
        descripcion,
        cantidad,
        precio_unitario,
        precio_total,
        observaciones
      ) VALUES (
        v_id_venta,
        item_record.id_articulo_stock,
        item_record.codigo_articulo,
        COALESCE(
          NULLIF(trim(item_record.descripcion_personalizada), ''),
          item_record.nombre_articulo
        ),
        item_record.cantidad,
        item_record.precio_unitario,
        item_record.precio_total,
        'Pedido ' || pedido_record.numero_pedido
      );
    END LOOP;

    UPDATE public.ventas v
    SET valor_total = COALESCE((
      SELECT SUM(vi.precio_total) FROM public.ventas_items vi WHERE vi.id_venta = v_id_venta
    ), 0),
    updated_at = now()
    WHERE v.id = v_id_venta;

    UPDATE public.pedidos_clientes pc
    SET id_venta_asociada = v_id_venta
    WHERE pc.id = p_id_pedido;
  END IF;

  UPDATE public.pedidos_clientes pc
  SET
    id_op_asociada = nueva_op_id,
    estado = 'convertido_completo',
    observaciones_internas = COALESCE(pc.observaciones_internas, '') ||
      E'\nConvertido a OP ' || numero_op_generado || ' · Venta ' || v_numero_venta ||
      ' el ' || CURRENT_TIMESTAMP::text
  WHERE pc.id = p_id_pedido;

  BEGIN
    PERFORM public.crear_notificacion_cliente(
      pedido_record.id_cliente,
      'op_desde_pedido',
      'Tu pedido fue convertido en OP',
      'Convertimos tu pedido ' || pedido_record.numero_pedido || ' en la OP ' || numero_op_generado,
      p_id_pedido,
      NULL
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Notificación cliente omitida: %', SQLERRM;
  END;

  RETURN QUERY
  SELECT
    nueva_op_id,
    numero_op_generado,
    CASE
      WHEN v_venta_existente THEN
        'Pedido convertido a OP ' || numero_op_generado || ' · Venta existente ' || v_numero_venta
      ELSE
        'Pedido convertido a OP ' || numero_op_generado || ' · Venta ' || v_numero_venta
    END,
    v_id_venta,
    v_numero_venta;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.convertir_presupuesto_a_pedido_cliente(p_id_presupuesto integer, p_observaciones_internas text DEFAULT NULL::text)
 RETURNS TABLE(id_pedido integer, numero_pedido character varying, mensaje text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  presupuesto_record RECORD;
  nuevo_pedido_id integer;
  numero_pedido_generado varchar(50);
  item_record RECORD;
BEGIN
  -- Obtener datos del presupuesto
  SELECT * INTO presupuesto_record
  FROM public.presupuestos_clientes
  WHERE id = p_id_presupuesto;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Presupuesto no encontrado';
  END IF;

  IF presupuesto_record.estado NOT IN ('enviado', 'aceptado') THEN
    RAISE EXCEPTION 'Solo se pueden convertir presupuestos enviados o aceptados';
  END IF;

  -- Generar número de pedido
  numero_pedido_generado := public.generar_numero_pedido_cliente();

  -- Crear pedido basado en el presupuesto
  INSERT INTO public.pedidos_clientes (
    id_cliente,
    numero_pedido,
    fecha_limite_deseada,
    observaciones_cliente,
    observaciones_internas,
    estado
  ) VALUES (
    presupuesto_record.id_cliente,
    numero_pedido_generado,
    presupuesto_record.fecha_vencimiento,
    presupuesto_record.observaciones_cliente,
    COALESCE(p_observaciones_internas, '') || E'\nConvertido desde presupuesto ' || presupuesto_record.numero_presupuesto,
    'pendiente'
  )
  RETURNING id INTO nuevo_pedido_id;

  -- Copiar items del presupuesto al pedido
  FOR item_record IN
    SELECT * FROM public.presupuestos_clientes_items
    WHERE id_presupuesto = p_id_presupuesto
  LOOP
    INSERT INTO public.pedidos_clientes_items (
      id_pedido,
      id_articulo,
      cantidad,
      precio_unitario,
      precio_total,
      descripcion_personalizada
    ) VALUES (
      nuevo_pedido_id,
      item_record.id_articulo,
      item_record.cantidad,
      item_record.precio_unitario,
      item_record.precio_total,
      item_record.descripcion_personalizada
    );
  END LOOP;

  -- Actualizar precio total del pedido
  UPDATE public.pedidos_clientes
  SET precio_total = presupuesto_record.precio_total
  WHERE id = nuevo_pedido_id;

  -- Actualizar presupuesto para asociarlo con el pedido
  UPDATE public.presupuestos_clientes
  SET
    id_pedido_asociado = nuevo_pedido_id,
    estado = 'convertido',
    updated_at = NOW()
  WHERE id = p_id_presupuesto;

  RETURN QUERY
  SELECT nuevo_pedido_id, numero_pedido_generado, 'Presupuesto convertido exitosamente a pedido ' || numero_pedido_generado;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_acta_sector(p_id_sector integer, p_usuario_id integer, p_usuario_nombre text, p_titulo text, p_contenido text, p_tipo_novedad text DEFAULT 'general'::text, p_fecha timestamp with time zone DEFAULT now())
 RETURNS TABLE(id integer, mensaje text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nueva_acta_id integer;
  sector_nombre_text text;
BEGIN
  -- Validar que el sector existe (usar alias explícito)
  SELECT s.nombre INTO sector_nombre_text
  FROM public.sectores s
  WHERE s.id = p_id_sector AND s.activo = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sector no encontrado o inactivo';
  END IF;

  -- Validar campos requeridos
  IF trim(p_titulo) = '' THEN
    RAISE EXCEPTION 'El título no puede estar vacío';
  END IF;

  IF trim(p_contenido) = '' THEN
    RAISE EXCEPTION 'El contenido no puede estar vacío';
  END IF;

  -- Validar tipo de novedad
  IF p_tipo_novedad NOT IN ('general', 'problema', 'mejora', 'incidente', 'reunion', 'capacitacion', 'otro') THEN
    p_tipo_novedad := 'general';
  END IF;

  -- Insertar acta
  INSERT INTO public.libro_actas_sectores (
    id_sector,
    sector_nombre,
    fecha,
    usuario_id,
    usuario_nombre,
    titulo,
    contenido,
    tipo_novedad
  ) VALUES (
    p_id_sector,
    sector_nombre_text,
    COALESCE(p_fecha, now()),
    p_usuario_id,
    p_usuario_nombre,
    trim(p_titulo),
    trim(p_contenido),
    p_tipo_novedad
  )
  RETURNING libro_actas_sectores.id INTO nueva_acta_id;

  RETURN QUERY
  SELECT nueva_acta_id, 'Acta creada exitosamente';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_actualizar_horario(p_id_usuario integer, p_tipo_horario character varying, p_dia_semana integer DEFAULT NULL::integer, p_hora_entrada time without time zone DEFAULT NULL::time without time zone, p_hora_salida time without time zone DEFAULT NULL::time without time zone, p_horas_semanales numeric DEFAULT NULL::numeric, p_fecha_inicio date DEFAULT NULL::date, p_fecha_fin date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text, p_activo boolean DEFAULT true)
 RETURNS horarios_empleados
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_horario_id integer;
  v_result public.horarios_empleados;
BEGIN
  INSERT INTO public.horarios_empleados (
    id_usuario, tipo_horario, dia_semana, hora_entrada, hora_salida,
    horas_semanales, fecha_inicio, fecha_fin, observaciones, activo
  )
  VALUES (
    p_id_usuario, p_tipo_horario, p_dia_semana, p_hora_entrada, p_hora_salida,
    p_horas_semanales, p_fecha_inicio, p_fecha_fin, p_observaciones, p_activo
  )
  RETURNING id INTO v_horario_id;

  SELECT * INTO v_result FROM public.horarios_empleados WHERE id = v_horario_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_actualizar_legajo(p_id_usuario integer, p_nombre character varying DEFAULT NULL::character varying, p_apellido character varying DEFAULT NULL::character varying, p_telefono character varying DEFAULT NULL::character varying, p_ubicacion text DEFAULT NULL::text, p_foto_url text DEFAULT NULL::text, p_sector character varying DEFAULT NULL::character varying, p_funciones text DEFAULT NULL::text, p_fecha_ingreso date DEFAULT NULL::date, p_fecha_nacimiento date DEFAULT NULL::date, p_dni character varying DEFAULT NULL::character varying, p_direccion text DEFAULT NULL::text, p_email character varying DEFAULT NULL::character varying, p_estado_civil character varying DEFAULT NULL::character varying, p_contacto_emergencia_nombre character varying DEFAULT NULL::character varying, p_contacto_emergencia_telefono character varying DEFAULT NULL::character varying, p_observaciones text DEFAULT NULL::text, p_cuil character varying DEFAULT NULL::character varying, p_n_legajo integer DEFAULT NULL::integer, p_banco text DEFAULT NULL::text, p_cbu text DEFAULT NULL::text, p_conyuge boolean DEFAULT NULL::boolean, p_hijos integer DEFAULT NULL::integer, p_obra_social text DEFAULT NULL::text, p_codigo_os text DEFAULT NULL::text, p_tipo_servicio text DEFAULT NULL::text, p_categoria text DEFAULT NULL::text, p_puesto text DEFAULT NULL::text, p_id_puesto bigint DEFAULT NULL::bigint, p_retribucion_pactada numeric DEFAULT NULL::numeric, p_modo_liquidacion text DEFAULT NULL::text, p_modalidad_contrato text DEFAULT NULL::text, p_convenio_cct text DEFAULT NULL::text, p_conyuge_detalle jsonb DEFAULT NULL::jsonb, p_personas_a_cargo jsonb DEFAULT NULL::jsonb)
 RETURNS TABLE(id integer, id_usuario integer, nombre character varying, apellido character varying, telefono character varying, ubicacion text, foto_url text, sector character varying, funciones text, fecha_ingreso date, fecha_nacimiento date, dni character varying, direccion text, email character varying, estado_civil character varying, contacto_emergencia_nombre character varying, contacto_emergencia_telefono character varying, observaciones text, created_at timestamp with time zone, updated_at timestamp with time zone, id_puesto bigint, cuil character varying, n_legajo integer, banco text, cbu text, conyuge boolean, hijos integer, obra_social text, codigo_os text, tipo_servicio text, categoria text, puesto text, retribucion_pactada numeric, modo_liquidacion text, modalidad_contrato text, convenio_cct text, conyuge_detalle jsonb, personas_a_cargo jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  legajo_id integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.usuarios u WHERE u.id = p_id_usuario) THEN
    RAISE EXCEPTION 'Usuario con ID % no encontrado', p_id_usuario;
  END IF;

  UPDATE public.legajos_empleados l
  SET
    nombre = p_nombre,
    apellido = p_apellido,
    telefono = p_telefono,
    ubicacion = p_ubicacion,
    foto_url = p_foto_url,
    sector = p_sector,
    funciones = p_funciones,
    fecha_ingreso = p_fecha_ingreso,
    fecha_nacimiento = p_fecha_nacimiento,
    dni = p_dni,
    direccion = p_direccion,
    email = p_email,
    estado_civil = p_estado_civil,
    contacto_emergencia_nombre = p_contacto_emergencia_nombre,
    contacto_emergencia_telefono = p_contacto_emergencia_telefono,
    observaciones = p_observaciones,
    cuil = p_cuil,
    n_legajo = p_n_legajo,
    banco = p_banco,
    cbu = p_cbu,
    conyuge = COALESCE(p_conyuge, false),
    hijos = GREATEST(COALESCE(p_hijos, 0), 0),
    obra_social = p_obra_social,
    codigo_os = p_codigo_os,
    tipo_servicio = p_tipo_servicio,
    categoria = p_categoria,
    puesto = p_puesto,
    id_puesto = p_id_puesto,
    retribucion_pactada = p_retribucion_pactada,
    modo_liquidacion = p_modo_liquidacion,
    modalidad_contrato = p_modalidad_contrato,
    convenio_cct = p_convenio_cct,
    conyuge_detalle = p_conyuge_detalle,
    personas_a_cargo = COALESCE(p_personas_a_cargo, '[]'::jsonb),
    updated_at = now()
  WHERE l.id_usuario = p_id_usuario
  RETURNING l.id INTO legajo_id;

  IF NOT FOUND THEN
    INSERT INTO public.legajos_empleados (
      id_usuario, nombre, apellido, telefono, ubicacion, foto_url, sector, funciones,
      fecha_ingreso, fecha_nacimiento, dni, direccion, email, estado_civil,
      contacto_emergencia_nombre, contacto_emergencia_telefono, observaciones,
      cuil, n_legajo, banco, cbu, conyuge, hijos,
      obra_social, codigo_os, tipo_servicio, categoria, puesto, id_puesto,
      retribucion_pactada, modo_liquidacion, modalidad_contrato, convenio_cct,
      conyuge_detalle, personas_a_cargo
    ) VALUES (
      p_id_usuario, p_nombre, p_apellido, p_telefono, p_ubicacion, p_foto_url, p_sector, p_funciones,
      p_fecha_ingreso, p_fecha_nacimiento, p_dni, p_direccion, p_email, p_estado_civil,
      p_contacto_emergencia_nombre, p_contacto_emergencia_telefono, p_observaciones,
      p_cuil, p_n_legajo, p_banco, p_cbu, COALESCE(p_conyuge, false), GREATEST(COALESCE(p_hijos, 0), 0),
      p_obra_social, p_codigo_os, p_tipo_servicio, p_categoria, p_puesto, p_id_puesto,
      p_retribucion_pactada, p_modo_liquidacion, p_modalidad_contrato, p_convenio_cct,
      p_conyuge_detalle, COALESCE(p_personas_a_cargo, '[]'::jsonb)
    )
    RETURNING legajos_empleados.id INTO legajo_id;
  END IF;

  RETURN QUERY
  SELECT
    l.id, l.id_usuario, l.nombre, l.apellido, l.telefono, l.ubicacion, l.foto_url,
    l.sector, l.funciones, l.fecha_ingreso, l.fecha_nacimiento, l.dni, l.direccion,
    l.email, l.estado_civil, l.contacto_emergencia_nombre, l.contacto_emergencia_telefono,
    l.observaciones, l.created_at, l.updated_at, l.id_puesto, l.cuil, l.n_legajo, l.banco, l.cbu,
    l.conyuge, l.hijos, l.obra_social, l.codigo_os, l.tipo_servicio, l.categoria, l.puesto,
    l.retribucion_pactada, l.modo_liquidacion, l.modalidad_contrato, l.convenio_cct,
    l.conyuge_detalle, COALESCE(l.personas_a_cargo, '[]'::jsonb)
  FROM public.legajos_empleados l
  WHERE l.id = legajo_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_actualizar_menu_diario(p_creado_por integer, p_platos character varying[], p_fecha date DEFAULT NULL::date)
 RETURNS menus_diarios
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result public.menus_diarios;
  v_menu_id integer;
  v_plato varchar(255);
  v_fecha date;
  v_existing_id integer;
BEGIN
  v_fecha := COALESCE(p_fecha, public.get_argentina_date());

  INSERT INTO public.menus_diarios (fecha, creado_por)
  VALUES (v_fecha, p_creado_por)
  ON CONFLICT (fecha) DO UPDATE SET
    creado_por = EXCLUDED.creado_por,
    updated_at = now()
  RETURNING * INTO v_result;

  v_menu_id := v_result.id;

  -- Marcar todo como inactivo (se re-activa lo que esté en la nueva lista).
  UPDATE public.menu_platos
  SET activo = false
  WHERE id_menu = v_menu_id;

  IF p_platos IS NOT NULL AND array_length(p_platos, 1) > 0 THEN
    FOR i IN 1..array_length(p_platos, 1) LOOP
      v_plato := p_platos[i];
      IF v_plato IS NULL OR trim(v_plato) = '' THEN
        CONTINUE;
      END IF;

      SELECT mp.id INTO v_existing_id
      FROM public.menu_platos mp
      WHERE mp.id_menu = v_menu_id AND mp.orden = i
      ORDER BY mp.id ASC
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        UPDATE public.menu_platos
        SET nombre_plato = trim(v_plato),
            activo = true,
            orden = i
        WHERE id = v_existing_id;
      ELSE
        INSERT INTO public.menu_platos (id_menu, nombre_plato, orden, activo)
        VALUES (v_menu_id, trim(v_plato), i, true);
      END IF;
    END LOOP;
  END IF;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_actualizar_turno(p_id_usuario integer, p_fecha date, p_hora_entrada time without time zone, p_hora_salida time without time zone, p_tipo_turno character varying DEFAULT 'normal'::character varying, p_observaciones text DEFAULT NULL::text)
 RETURNS turnos
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_turno_id integer;
  v_result public.turnos;
BEGIN
  INSERT INTO public.turnos (
    id_usuario, fecha, hora_entrada, hora_salida, tipo_turno, observaciones
  )
  VALUES (
    p_id_usuario, p_fecha, p_hora_entrada, p_hora_salida, p_tipo_turno, p_observaciones
  )
  ON CONFLICT (id_usuario, fecha) DO UPDATE
  SET
    hora_entrada = EXCLUDED.hora_entrada,
    hora_salida = EXCLUDED.hora_salida,
    tipo_turno = EXCLUDED.tipo_turno,
    observaciones = EXCLUDED.observaciones,
    updated_at = now()
  RETURNING id INTO v_turno_id;

  SELECT * INTO v_result FROM public.turnos WHERE id = v_turno_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_articulo_empresa(p_codigo character varying, p_nombre character varying, p_descripcion text DEFAULT NULL::text, p_categoria character varying DEFAULT NULL::character varying, p_subcategoria character varying DEFAULT NULL::character varying, p_precio_base numeric DEFAULT NULL::numeric, p_imagen_url text DEFAULT NULL::text, p_tiempo_estimado_dias integer DEFAULT NULL::integer, p_requiere_archivos boolean DEFAULT false, p_visible_clientes boolean DEFAULT true)
 RETURNS TABLE(id integer, codigo character varying, nombre character varying, activo boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_articulo_id integer;
BEGIN
  -- Validar código único usando nombre completo de tabla
  IF EXISTS (SELECT 1 FROM public.articulos_empresa WHERE articulos_empresa.codigo = p_codigo) THEN
    RAISE EXCEPTION 'El código "%" ya existe', p_codigo;
  END IF;

  -- Guardar categoría automáticamente si se proporciona
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' THEN
    INSERT INTO public.categorias_articulos (categoria)
    VALUES (TRIM(p_categoria))
    ON CONFLICT (categoria) DO NOTHING;
  END IF;

  -- Guardar subcategoría automáticamente si se proporciona
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' AND
     p_subcategoria IS NOT NULL AND TRIM(p_subcategoria) != '' THEN
    INSERT INTO public.subcategorias_articulos (categoria, subcategoria)
    VALUES (TRIM(p_categoria), TRIM(p_subcategoria))
    ON CONFLICT (categoria, subcategoria) DO NOTHING;
  END IF;

  -- Crear artículo
  INSERT INTO public.articulos_empresa (
    codigo,
    nombre,
    descripcion,
    categoria,
    subcategoria,
    precio_base,
    imagen_url,
    tiempo_estimado_dias,
    requiere_archivos,
    visible_clientes,
    activo
  ) VALUES (
    p_codigo,
    p_nombre,
    p_descripcion,
    p_categoria,
    p_subcategoria,
    p_precio_base,
    p_imagen_url,
    p_tiempo_estimado_dias,
    p_requiere_archivos,
    p_visible_clientes,
    true
  )
  RETURNING articulos_empresa.id INTO nuevo_articulo_id;

  RETURN QUERY
  SELECT a.id, a.codigo, a.nombre, a.activo
  FROM public.articulos_empresa a
  WHERE a.id = nuevo_articulo_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_asiento_cobro_en_venta(p_id_factura integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_f public.facturas_venta%ROWTYPE;
  v_cxc public.cuentas_por_cobrar%ROWTYPE;
  v_metodo text;
  v_monto numeric;
  v_asiento_id integer;
  v_cuenta_tesoreria integer;
  v_cuenta_deudores integer;
BEGIN
  SELECT * INTO v_f FROM public.facturas_venta WHERE id = p_id_factura;
  IF NOT FOUND OR v_f.estado <> 'Emitida' OR v_f.tipo_comprobante NOT LIKE 'Factura%' OR v_f.id_venta IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_asiento_id FROM public.asientos_contables
  WHERE tipo_origen = 'cobro_venta' AND id_origen = v_f.id
  ORDER BY id LIMIT 1;
  IF v_asiento_id IS NOT NULL THEN RETURN v_asiento_id; END IF;

  SELECT * INTO v_cxc FROM public.cuentas_por_cobrar WHERE id_factura = v_f.id ORDER BY id LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;

  -- Lo cobrado que no pasó por pagos_cobros (esos ya tienen su propio asiento)
  -- ni por un saldo a favor aplicado (no movió dinero)
  v_monto := COALESCE(v_cxc.monto_pagado, 0) - COALESCE((
    SELECT SUM(ABS(pc.monto)) FROM public.pagos_cobros pc
    WHERE pc.id_cuenta_por_cobrar = v_cxc.id AND pc.tipo = 'Cobro'
  ), 0) - COALESCE((
    SELECT SUM(m.monto) FROM public.saldos_favor_movimientos m
    WHERE m.id_cuenta_por_cobrar = v_cxc.id AND m.tipo = 'aplicacion'
  ), 0);
  v_monto := round(v_monto, 2);
  IF v_monto <= 0 THEN RETURN NULL; END IF;

  SELECT metodo_pago INTO v_metodo FROM public.ventas WHERE id = v_f.id_venta;

  SELECT id INTO v_cuenta_deudores FROM public.plan_cuentas WHERE clave_sistema = 'deudores_ventas' LIMIT 1;
  IF COALESCE(v_metodo, '') = 'Efectivo' THEN
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'caja' LIMIT 1;
  ELSE
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'bancos' LIMIT 1;
  END IF;
  IF v_cuenta_tesoreria IS NULL THEN
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'caja' LIMIT 1;
  END IF;
  IF v_cuenta_deudores IS NULL OR v_cuenta_tesoreria IS NULL THEN
    RAISE EXCEPTION 'Faltan las cuentas con clave_sistema deudores_ventas / caja / bancos en el plan de cuentas';
  END IF;

  INSERT INTO public.asientos_contables (
    numero_asiento, fecha, concepto, tipo_asiento, id_origen, tipo_origen, total_debe, total_haber, estado
  ) VALUES (
    public.generar_numero_asiento(),
    v_f.fecha_emision,
    'Cobro en la venta #' || v_f.id_venta || ' - ' || v_f.tipo_comprobante || ' ' || v_f.numero_factura
      || ' (' || COALESCE(NULLIF(v_metodo, ''), 'sin medio') || ')',
    'Cobro',
    v_f.id,
    'cobro_venta',
    v_monto,
    v_monto,
    'Contabilizado'
  ) RETURNING id INTO v_asiento_id;

  INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
  VALUES (v_asiento_id, v_cuenta_tesoreria, v_monto, 0, 'Ingreso cobrado en la venta');
  INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
  VALUES (v_asiento_id, v_cuenta_deudores, 0, v_monto, 'Cancelación: ' || COALESCE(v_f.cliente_nombre, 'Cliente'));

  RETURN v_asiento_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_asiento_desde_factura(p_id_factura integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_factura public.facturas_venta%ROWTYPE;
  v_asiento_id integer;
  v_numero_asiento varchar(50);
  v_cuenta_ventas integer;
  v_cuenta_iva integer;
  v_cuenta_clientes integer;
  v_total numeric;
  v_subtotal numeric;
  v_iva numeric;
  v_es_nota_credito boolean;
BEGIN
  SELECT * INTO v_factura
  FROM public.facturas_venta
  WHERE id = p_id_factura
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada: %', p_id_factura;
  END IF;
  IF v_factura.estado <> 'Emitida' THEN
    RAISE EXCEPTION 'Solo se contabilizan comprobantes emitidos (% está en %)', v_factura.numero_factura, v_factura.estado;
  END IF;

  IF v_factura.id_asiento_contable IS NOT NULL THEN
    RETURN v_factura.id_asiento_contable;
  END IF;
  SELECT id INTO v_asiento_id
  FROM public.asientos_contables
  WHERE tipo_origen = 'factura' AND id_origen = v_factura.id
  ORDER BY id
  LIMIT 1;
  IF v_asiento_id IS NOT NULL THEN
    UPDATE public.facturas_venta SET id_asiento_contable = v_asiento_id WHERE id = p_id_factura;
    RETURN v_asiento_id;
  END IF;

  v_es_nota_credito := (v_factura.tipo_comprobante LIKE 'Nota de Crédito%');
  v_total := ABS(COALESCE(v_factura.total, 0));
  v_subtotal := ABS(COALESCE(v_factura.subtotal, 0));
  v_iva := ABS(COALESCE(v_factura.iva, 0));

  SELECT id INTO v_cuenta_ventas FROM public.plan_cuentas WHERE clave_sistema = 'ventas' LIMIT 1;
  SELECT id INTO v_cuenta_iva FROM public.plan_cuentas WHERE clave_sistema = 'iva_debito' LIMIT 1;
  SELECT id INTO v_cuenta_clientes FROM public.plan_cuentas WHERE clave_sistema = 'deudores_ventas' LIMIT 1;

  IF v_cuenta_clientes IS NULL THEN
    RAISE EXCEPTION 'Falta la cuenta con clave_sistema deudores_ventas en el plan de cuentas';
  END IF;
  IF v_cuenta_ventas IS NULL THEN
    RAISE EXCEPTION 'Falta la cuenta con clave_sistema ventas en el plan de cuentas';
  END IF;
  IF v_cuenta_iva IS NULL AND v_iva > 0 THEN
    RAISE EXCEPTION 'Falta la cuenta con clave_sistema iva_debito en el plan de cuentas';
  END IF;

  v_numero_asiento := public.generar_numero_asiento();

  INSERT INTO public.asientos_contables (
    numero_asiento, fecha, concepto, tipo_asiento, id_origen, tipo_origen,
    total_debe, total_haber, estado
  ) VALUES (
    v_numero_asiento,
    v_factura.fecha_emision,
    v_factura.tipo_comprobante || ' ' || v_factura.numero_factura || ' - ' || v_factura.cliente_nombre,
    'Facturación',
    v_factura.id,
    'factura',
    v_total,
    v_total,
    'Contabilizado'
  ) RETURNING id INTO v_asiento_id;

  IF v_es_nota_credito THEN
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_ventas, v_subtotal, 0, 'Reversa ventas (nota crédito)');
    IF v_iva > 0 THEN
      INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
      VALUES (v_asiento_id, v_cuenta_iva, v_iva, 0, 'Reversa IVA débito fiscal (nota crédito)');
    END IF;
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_clientes, 0, v_total, 'Cliente (nota crédito): ' || v_factura.cliente_nombre);
  ELSE
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_clientes, v_total, 0, 'Cliente: ' || v_factura.cliente_nombre);
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_ventas, 0, v_subtotal, 'Ventas');
    IF v_iva > 0 THEN
      INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
      VALUES (v_asiento_id, v_cuenta_iva, 0, v_iva, 'IVA Débito Fiscal');
    END IF;
  END IF;

  UPDATE public.facturas_venta
  SET id_asiento_contable = v_asiento_id
  WHERE id = p_id_factura;

  RETURN v_asiento_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_asiento_desde_pago_cobro(p_id_pago_cobro integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pc RECORD;
  v_nombre text;
  v_asiento_id integer;
  v_cuenta_tesoreria integer;
  v_cuenta_contra integer;
  v_monto numeric;
  v_concepto text;
BEGIN
  SELECT * INTO v_pc FROM public.pagos_cobros WHERE id = p_id_pago_cobro;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pago/Cobro no encontrado: %', p_id_pago_cobro;
  END IF;

  SELECT id INTO v_asiento_id FROM public.asientos_contables
  WHERE tipo_origen = 'pago_cobro' AND id_origen = v_pc.id
  ORDER BY id LIMIT 1;
  IF v_asiento_id IS NOT NULL THEN RETURN v_asiento_id; END IF;

  v_monto := ABS(COALESCE(v_pc.monto, 0));
  IF v_monto <= 0 THEN
    RAISE EXCEPTION 'Monto inválido en Pago/Cobro %', p_id_pago_cobro;
  END IF;

  IF COALESCE(v_pc.metodo_pago, '') = 'Efectivo' THEN
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'caja' LIMIT 1;
  ELSE
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'bancos' LIMIT 1;
  END IF;
  IF v_cuenta_tesoreria IS NULL THEN
    SELECT id INTO v_cuenta_tesoreria FROM public.plan_cuentas WHERE clave_sistema = 'caja' LIMIT 1;
  END IF;

  IF v_pc.tipo = 'Cobro' THEN
    SELECT id INTO v_cuenta_contra FROM public.plan_cuentas WHERE clave_sistema = 'deudores_ventas' LIMIT 1;
    SELECT cliente_nombre INTO v_nombre FROM public.cuentas_por_cobrar WHERE id = v_pc.id_cuenta_por_cobrar;
    v_concepto := 'Cobro ' || COALESCE(v_nombre, '') || ' (' || COALESCE(v_pc.metodo_pago, '') || ')';
  ELSE
    SELECT id INTO v_cuenta_contra FROM public.plan_cuentas WHERE clave_sistema = 'proveedores' LIMIT 1;
    SELECT proveedor_nombre INTO v_nombre FROM public.cuentas_por_pagar WHERE id = v_pc.id_cuenta_por_pagar;
    v_concepto := 'Pago ' || COALESCE(v_nombre, '') || ' (' || COALESCE(v_pc.metodo_pago, '') || ')';
  END IF;

  -- Sin las dos cuentas el asiento quedaría desbalanceado: mejor no generarlo
  IF v_cuenta_tesoreria IS NULL OR v_cuenta_contra IS NULL THEN
    RAISE EXCEPTION 'Faltan cuentas con clave_sistema (caja/bancos y deudores_ventas/proveedores) en el plan de cuentas';
  END IF;

  INSERT INTO public.asientos_contables (
    numero_asiento, fecha, concepto, tipo_asiento, id_origen, tipo_origen, total_debe, total_haber, estado
  ) VALUES (
    public.generar_numero_asiento(), v_pc.fecha_pago, v_concepto, 'Tesorería', v_pc.id, 'pago_cobro',
    v_monto, v_monto, 'Contabilizado'
  ) RETURNING id INTO v_asiento_id;

  IF v_pc.tipo = 'Cobro' THEN
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_tesoreria, v_monto, 0, 'Ingreso por cobro');
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_contra, 0, v_monto, 'Cancelación CxC');
  ELSE
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_contra, v_monto, 0, 'Cancelación CxP');
    INSERT INTO public.asientos_detalle (id_asiento, id_cuenta, debe, haber, concepto)
    VALUES (v_asiento_id, v_cuenta_tesoreria, 0, v_monto, 'Egreso por pago');
  END IF;

  RETURN v_asiento_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_atencion_mostrador(p_cliente_nombre character varying, p_tipo text, p_usuario_id integer, p_usuario_nombre character varying, p_orden_id integer DEFAULT NULL::integer, p_cliente_id integer DEFAULT NULL::integer, p_notas text DEFAULT NULL::text, p_sector_destino text DEFAULT NULL::text, p_orden_numero_op text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_new_id integer;
  v_titulo text;
  v_descripcion text;
  v_user record;
  v_rol_sector text;
  v_key text;
  v_key_lower text;
  v_room_id integer;
  v_chat_canal text;
  v_es_solicitud_asesor boolean;
BEGIN
  IF p_tipo NOT IN ('virtual', 'consulta', 'venta') THEN
    RAISE EXCEPTION 'Tipo de atención inválido: %. Debe ser virtual, consulta o venta', p_tipo;
  END IF;

  INSERT INTO public.atenciones_mostrador (
    cliente_nombre, tipo, usuario_id, usuario_nombre, orden_id, cliente_id, notas, fecha_atencion
  ) VALUES (
    p_cliente_nombre, p_tipo, p_usuario_id, p_usuario_nombre, p_orden_id, p_cliente_id, p_notas, now()
  )
  RETURNING id INTO v_new_id;

  -- Solo cuenta para estadísticas: no avisar por campana/chat.
  IF lower(p_tipo) = 'virtual' THEN
    RETURN v_new_id;
  END IF;

  v_key := btrim(coalesce(p_sector_destino, ''));
  v_key_lower := lower(v_key);

  v_es_solicitud_asesor :=
    v_key_lower = 'asesor'
    OR v_key_lower = 'presupuestos y asesoramiento'
    OR v_key_lower = 'presupuestos'
    OR coalesce(p_notas, '') LIKE '%[SOLICITUD_ASESOR_TOTEM]%';

  IF v_es_solicitud_asesor THEN
    v_titulo := 'Cliente en tótem pide asesor';
  ELSE
    v_titulo := 'Cliente en tótem esperando atención';
  END IF;

  v_descripcion := coalesce(p_cliente_nombre, 'Cliente') || ' se registró desde el tótem';
  IF p_orden_numero_op IS NOT NULL AND trim(p_orden_numero_op) <> '' THEN
    v_descripcion := v_descripcion || ' por la OP ' || trim(p_orden_numero_op);
  ELSIF p_orden_id IS NOT NULL THEN
    v_descripcion := v_descripcion || ' (orden interna)';
  END IF;
  IF p_notas IS NOT NULL AND trim(p_notas) <> '' THEN
    v_descripcion := v_descripcion || E'.\n\n' || p_notas;
  ELSE
    v_descripcion := v_descripcion || '.';
  END IF;

  v_room_id := CASE v_key
    WHEN 'Diseño' THEN 2
    WHEN 'Diseño gráfico' THEN 2
    WHEN 'Diseño gráfico y marketing' THEN 2
    WHEN 'Presupuestos y asesoramiento' THEN 5
    WHEN 'Recepción de pedidos' THEN 5
    WHEN 'Caja / Entrega de pedidos' THEN 5
    WHEN 'Marketing y comunicación' THEN 2
    WHEN 'Base de operaciones' THEN 6
    WHEN 'Entregas Taller Gráfico' THEN 6
    WHEN 'Entregas taller de imprenta' THEN 6
    WHEN 'Mostrador' THEN 5
    WHEN 'Caja' THEN 5
    WHEN 'Instalaciones' THEN 5
    WHEN 'Asesor' THEN 5
    ELSE
      CASE v_key_lower
        WHEN 'mostrador' THEN 5
        WHEN 'diseno' THEN 2
        WHEN 'diseño' THEN 2
        WHEN 'caja' THEN 5
        WHEN 'instalaciones' THEN 5
        WHEN 'asesor' THEN 5
        WHEN 'presupuestos' THEN 5
        ELSE 5
      END
  END;

  v_chat_canal := CASE v_room_id
    WHEN 1 THEN 'general'
    WHEN 2 THEN 'diseno'
    WHEN 3 THEN 'recursos-humanos'
    WHEN 4 THEN 'metalurgica'
    WHEN 5 THEN 'mostrador'
    WHEN 6 THEN 'taller-grafico'
    WHEN 7 THEN 'random'
    ELSE 'mostrador'
  END;

  v_rol_sector := CASE v_key
    WHEN 'Diseño' THEN 'diseno'
    WHEN 'Diseño gráfico' THEN 'diseno'
    WHEN 'Diseño gráfico y marketing' THEN 'diseno'
    WHEN 'Marketing y comunicación' THEN 'diseno'
    WHEN 'Presupuestos y asesoramiento' THEN NULL
    WHEN 'Recepción de pedidos' THEN 'mostrador'
    WHEN 'Caja / Entrega de pedidos' THEN 'caja'
    WHEN 'Base de operaciones' THEN 'taller-grafico'
    WHEN 'Entregas Taller Gráfico' THEN 'taller-grafico'
    WHEN 'Entregas taller de imprenta' THEN 'imprenta'
    WHEN 'Mostrador' THEN 'mostrador'
    WHEN 'Caja' THEN 'caja'
    WHEN 'Instalaciones' THEN 'instalaciones'
    WHEN 'Asesor' THEN NULL
    ELSE
      CASE v_key_lower
        WHEN 'mostrador' THEN 'mostrador'
        WHEN 'diseno' THEN 'diseno'
        WHEN 'diseño' THEN 'diseno'
        WHEN 'caja' THEN 'caja'
        WHEN 'instalaciones' THEN 'instalaciones'
        WHEN 'asesor' THEN NULL
        WHEN 'presupuestos' THEN NULL
        ELSE NULL
      END
  END;

  INSERT INTO public.chat_messages (
    room_id, id_usuario, nombre_usuario, mensaje, reply_to_id, estado_entrega, reacciones
  ) VALUES (
    v_room_id, 1, 'Tótem', v_titulo || E'\n\n' || v_descripcion, NULL, 'sent', '{}'::jsonb
  );

  IF v_es_solicitud_asesor THEN
    FOR v_user IN
      SELECT id FROM public.usuarios
      WHERE rol IN ('asesor-tecnico', 'presupuestos', 'administracion')
         OR (v_key_lower = 'asesor' AND rol = 'mostrador')
    LOOP
      INSERT INTO public.user_notifications (
        user_id, title, description, type, is_read, orden_id, chat_canal
      ) VALUES (
        v_user.id, v_titulo, v_descripcion, 'mention', false, p_orden_id, v_chat_canal
      );
    END LOOP;
  ELSIF v_rol_sector IS NOT NULL THEN
    FOR v_user IN
      SELECT id FROM public.usuarios WHERE rol = v_rol_sector
    LOOP
      INSERT INTO public.user_notifications (
        user_id, title, description, type, is_read, orden_id, chat_canal
      ) VALUES (
        v_user.id, v_titulo, v_descripcion, 'mention', false, p_orden_id, v_chat_canal
      );
    END LOOP;
  ELSE
    FOR v_user IN
      SELECT id FROM public.usuarios
      WHERE rol IN ('mostrador', 'caja', 'administracion')
    LOOP
      INSERT INTO public.user_notifications (
        user_id, title, description, type, is_read, orden_id, chat_canal
      ) VALUES (
        v_user.id, v_titulo, v_descripcion, 'mention', false, p_orden_id, v_chat_canal
      );
    END LOOP;
  END IF;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_ausencia(p_id_usuario integer, p_tipo_ausencia character varying, p_fecha_inicio date, p_fecha_fin date, p_motivo text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text)
 RETURNS ausencias
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_ausencia_id integer;
  v_dias integer;
  v_result public.ausencias;
BEGIN
  -- Calcular días
  v_dias := p_fecha_fin - p_fecha_inicio + 1;

  INSERT INTO public.ausencias (
    id_usuario, tipo_ausencia, fecha_inicio, fecha_fin, dias, motivo, observaciones
  )
  VALUES (
    p_id_usuario, p_tipo_ausencia, p_fecha_inicio, p_fecha_fin, v_dias, p_motivo, p_observaciones
  )
  RETURNING id INTO v_ausencia_id;

  SELECT * INTO v_result FROM public.ausencias WHERE id = v_ausencia_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_brief_publico(p_creado_por integer DEFAULT NULL::integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_token text;
  v_exists boolean;
BEGIN
  -- Generar token único
  LOOP
    v_token := encode(
      gen_random_bytes(32),
      'base64'
    );
    v_token := translate(v_token, '/+', '_-');
    v_token := substring(v_token from 1 for 32);
    
    -- Verificar que no exista en ninguna de las dos tablas
    SELECT EXISTS(
      SELECT 1 FROM public.briefs_publicos WHERE token = v_token
      UNION
      SELECT 1 FROM public.briefs_tokens_pendientes WHERE token = v_token
    ) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  
  -- Crear solo el token pendiente, NO el brief completo
  INSERT INTO public.briefs_tokens_pendientes (token, creado_por, fecha_creacion)
  VALUES (v_token, p_creado_por, NOW());
  
  RETURN v_token;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_brief_publico(p_creado_por integer DEFAULT NULL::integer, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_token text;
  v_exists boolean;
BEGIN
  LOOP
    v_token := encode(gen_random_bytes(32), 'base64');
    v_token := translate(v_token, '/+', '_-');
    v_token := substring(v_token from 1 for 32);
    
    SELECT EXISTS(
      SELECT 1 FROM public.briefs_publicos WHERE token = v_token
      UNION
      SELECT 1 FROM public.briefs_tokens_pendientes WHERE token = v_token
    ) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  
  INSERT INTO public.briefs_tokens_pendientes (token, creado_por, id_cliente, fecha_creacion)
  VALUES (v_token, p_creado_por, p_id_cliente, NOW());
  
  RETURN v_token;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_capacitacion(p_titulo character varying, p_descripcion text, p_creado_por integer, p_tipo_capacitacion character varying DEFAULT 'presencial'::character varying, p_categoria character varying DEFAULT NULL::character varying, p_duracion_horas numeric DEFAULT NULL::numeric, p_fecha_inicio date DEFAULT NULL::date, p_fecha_fin date DEFAULT NULL::date, p_fecha_limite_inscripcion date DEFAULT NULL::date, p_cupo_maximo integer DEFAULT NULL::integer, p_lugar character varying DEFAULT NULL::character varying, p_link_virtual text DEFAULT NULL::text, p_instructor character varying DEFAULT NULL::character varying, p_es_obligatoria boolean DEFAULT false, p_requiere_aprobacion boolean DEFAULT true, p_material_adjunto_url text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text)
 RETURNS capacitaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result public.capacitaciones;
BEGIN
  INSERT INTO public.capacitaciones (
    titulo, descripcion, tipo_capacitacion, categoria, duracion_horas,
    fecha_inicio, fecha_fin, fecha_limite_inscripcion, cupo_maximo,
    lugar, link_virtual, instructor, es_obligatoria, requiere_aprobacion,
    material_adjunto_url, observaciones, creado_por
  )
  VALUES (
    p_titulo, p_descripcion, p_tipo_capacitacion, p_categoria, p_duracion_horas,
    p_fecha_inicio, p_fecha_fin, p_fecha_limite_inscripcion, p_cupo_maximo,
    p_lugar, p_link_virtual, p_instructor, p_es_obligatoria, p_requiere_aprobacion,
    p_material_adjunto_url, p_observaciones, p_creado_por
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_cita_asesor(p_id_asesor integer, p_titulo character varying, p_fecha_cita timestamp with time zone, p_id_cliente integer DEFAULT NULL::integer, p_id_ficha_no_op integer DEFAULT NULL::integer, p_descripcion text DEFAULT NULL::text, p_duracion_minutos integer DEFAULT 60, p_direccion text DEFAULT NULL::text, p_ubicacion_link text DEFAULT NULL::text, p_estado character varying DEFAULT 'programada'::character varying, p_notas text DEFAULT NULL::text, p_telefono_contacto text DEFAULT NULL::text, p_created_by integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, titulo character varying, fecha_cita timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  nueva_cita_id integer;
BEGIN
  INSERT INTO public.citas_asesor_tecnico (
    id_asesor,
    id_cliente,
    id_ficha_no_op,
    titulo,
    descripcion,
    fecha_cita,
    duracion_minutos,
    direccion,
    ubicacion_link,
    estado,
    notas,
    telefono_contacto,
    created_by
  ) VALUES (
    p_id_asesor,
    p_id_cliente,
    p_id_ficha_no_op,
    p_titulo,
    p_descripcion,
    p_fecha_cita,
    p_duracion_minutos,
    p_direccion,
    p_ubicacion_link,
    p_estado,
    p_notas,
    NULLIF(trim(p_telefono_contacto), ''),
    p_created_by
  )
  RETURNING public.citas_asesor_tecnico.id INTO nueva_cita_id;

  RETURN QUERY
  SELECT
    c.id,
    c.titulo,
    c.fecha_cita
  FROM public.citas_asesor_tecnico c
  WHERE c.id = nueva_cita_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_cliente(p_usuario character varying, p_password text, p_nombre character varying, p_apellido character varying DEFAULT NULL::character varying, p_empresa character varying DEFAULT NULL::character varying, p_telefono character varying DEFAULT NULL::character varying, p_email character varying DEFAULT NULL::character varying, p_dni_cuit character varying DEFAULT NULL::character varying, p_direccion text DEFAULT NULL::text, p_actor_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, usuario character varying, nombre character varying, email character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  password_hash text;
  nuevo_cliente_id integer;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;

  IF p_usuario IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.clientes c WHERE c.usuario = p_usuario
  ) THEN
    RAISE EXCEPTION 'El usuario "%" ya existe', p_usuario;
  END IF;

  IF p_email IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.clientes c WHERE c.email = p_email
  ) THEN
    RAISE EXCEPTION 'El email "%" ya está registrado', p_email;
  END IF;

  IF length(p_password) < 6 THEN
    RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
  END IF;

  password_hash := crypt(p_password, gen_salt('bf'));

  INSERT INTO public.clientes (
    usuario, password_hash, nombre, apellido, empresa,
    telefono, email, dni_cuit, direccion, es_cliente_web, activo
  ) VALUES (
    p_usuario, password_hash, p_nombre, p_apellido, p_empresa,
    p_telefono, p_email, p_dni_cuit, p_direccion, true, true
  )
  RETURNING public.clientes.id INTO nuevo_cliente_id;

  RETURN QUERY
  SELECT c.id, c.usuario, c.nombre, c.email
  FROM public.clientes c
  WHERE c.id = nuevo_cliente_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_cliente_sin_acceso(p_nombre character varying, p_apellido character varying DEFAULT NULL::character varying, p_empresa character varying DEFAULT NULL::character varying, p_telefono character varying DEFAULT NULL::character varying, p_email character varying DEFAULT NULL::character varying, p_dni_cuit character varying DEFAULT NULL::character varying, p_direccion text DEFAULT NULL::text, p_actor_id integer DEFAULT NULL::integer, p_condicion_iva text DEFAULT NULL::text)
 RETURNS TABLE(id integer, nombre character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_iva text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;
  IF p_nombre IS NULL OR trim(p_nombre) = '' THEN
    RAISE EXCEPTION 'El nombre es requerido';
  END IF;
  v_iva := public.normalizar_condicion_iva_cliente(p_condicion_iva);
  IF v_iva IS NULL THEN
    RAISE EXCEPTION 'La condición de IVA es obligatoria';
  END IF;
  IF p_email IS NOT NULL AND trim(p_email) != '' AND EXISTS (
    SELECT 1 FROM public.clientes c WHERE c.email = trim(p_email)
  ) THEN
    RAISE EXCEPTION 'El email "%" ya está registrado', p_email;
  END IF;
  INSERT INTO public.clientes (
    nombre, apellido, empresa, telefono, email, dni_cuit, direccion, condicion_iva, es_cliente_web, activo
  ) VALUES (
    trim(p_nombre), NULLIF(trim(p_apellido), ''), NULLIF(trim(p_empresa), ''),
    NULLIF(trim(p_telefono), ''), NULLIF(trim(p_email), ''), NULLIF(trim(p_dni_cuit), ''),
    NULLIF(trim(p_direccion), ''), v_iva, false, true
  ) RETURNING clientes.id INTO v_id;
  RETURN QUERY SELECT c.id, c.nombre::varchar FROM public.clientes c WHERE c.id = v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_evaluacion(p_id_usuario_evaluado integer, p_id_usuario_evaluador integer, p_tipo_evaluacion character varying, p_periodo_evaluacion character varying, p_fecha_evaluacion date DEFAULT NULL::date, p_fecha_inicio_periodo date DEFAULT NULL::date, p_fecha_fin_periodo date DEFAULT NULL::date, p_comentarios_evaluador text DEFAULT NULL::text, p_objetivos_cumplidos text DEFAULT NULL::text, p_areas_mejora text DEFAULT NULL::text, p_recomendaciones text DEFAULT NULL::text)
 RETURNS evaluaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_evaluacion_id integer;
  v_result public.evaluaciones;
BEGIN
  INSERT INTO public.evaluaciones (
    id_usuario_evaluado, id_usuario_evaluador, tipo_evaluacion, periodo_evaluacion,
    fecha_evaluacion, fecha_inicio_periodo, fecha_fin_periodo,
    comentarios_evaluador, objetivos_cumplidos, areas_mejora, recomendaciones
  )
  VALUES (
    p_id_usuario_evaluado, p_id_usuario_evaluador, p_tipo_evaluacion, p_periodo_evaluacion,
    COALESCE(p_fecha_evaluacion, CURRENT_DATE),
    p_fecha_inicio_periodo, p_fecha_fin_periodo,
    p_comentarios_evaluador, p_objetivos_cumplidos, p_areas_mejora, p_recomendaciones
  )
  RETURNING id INTO v_evaluacion_id;

  SELECT * INTO v_result FROM public.evaluaciones WHERE id = v_evaluacion_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_factura_automatica_op()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_venta RECORD;
  v_config_afip RECORD;
  v_numero_comprobante integer;
  v_numero_factura varchar(50);
  v_factura_id integer;
  v_items_factura RECORD;
BEGIN
  -- Solo procesar si la OP cambió a estado "Entregado" o "Finalizado"
  IF (NEW.entregado = true AND (OLD.entregado IS NULL OR OLD.entregado = false))
     OR (NEW.estado = 'Finalizado' AND OLD.estado != 'Finalizado') THEN
    
    -- Verificar si ya existe una factura para esta OP
    IF EXISTS (SELECT 1 FROM public.facturas_venta WHERE id_op = NEW.id) THEN
      RETURN NEW;
    END IF;

    -- Buscar venta asociada
    SELECT * INTO v_venta
    FROM public.ventas
    WHERE id_op = NEW.id
    LIMIT 1;

    -- Si no hay venta, no crear factura automáticamente
    IF NOT FOUND THEN
      RETURN NEW;
    END IF;

    -- Obtener configuración AFIP
    SELECT * INTO v_config_afip
    FROM public.configuracion_afip
    WHERE activo = true
    LIMIT 1;

    IF NOT FOUND THEN
      -- Si no hay configuración AFIP, no crear factura
      RETURN NEW;
    END IF;

    -- Determinar tipo de comprobante según cliente
    DECLARE
      v_tipo_comprobante varchar(50) := 'Factura B';
    BEGIN
      IF NEW.dni_cuit IS NOT NULL AND LENGTH(NEW.dni_cuit) = 11 THEN
        v_tipo_comprobante := 'Factura A';
      END IF;

      -- Generar número de comprobante
      SELECT public.generar_numero_factura(v_tipo_comprobante, v_config_afip.punto_venta)
      INTO v_numero_comprobante;

      -- Crear número de factura
      v_numero_factura := LPAD(v_config_afip.punto_venta::text, 4, '0') || '-' || LPAD(v_numero_comprobante::text, 8, '0');

      -- Obtener items de la venta
      -- Calcular totales
      DECLARE
        v_subtotal numeric := 0;
        v_descuento_total numeric := 0;
        v_iva_total numeric := 0;
        v_total numeric := 0;
      BEGIN
        -- Calcular desde items de venta
        SELECT 
          COALESCE(SUM((cantidad * precio_unitario) - COALESCE(descuento, 0)), 0),
          COALESCE(SUM(descuento), 0),
          COALESCE(SUM(((cantidad * precio_unitario) - COALESCE(descuento, 0)) * 0.21), 0)
        INTO v_subtotal, v_descuento_total, v_iva_total
        FROM public.ventas_items
        WHERE id_venta = v_venta.id;

        v_total := v_subtotal + v_iva_total;

        -- Crear factura
        INSERT INTO public.facturas_venta (
          numero_factura,
          punto_venta,
          numero_comprobante,
          tipo_comprobante,
          fecha_emision,
          id_cliente,
          cliente_nombre,
          cliente_dni_cuit,
          cliente_direccion,
          id_op,
          numero_op,
          id_venta,
          subtotal,
          descuento,
          iva,
          total,
          estado,
          estado_afip
        ) VALUES (
          v_numero_factura,
          v_config_afip.punto_venta,
          v_numero_comprobante,
          v_tipo_comprobante,
          CURRENT_DATE,
          NULL, -- Se puede asociar después
          COALESCE(NEW.cliente, 'Cliente'),
          NEW.dni_cuit,
          NEW.direccion_cliente,
          NEW.id,
          NEW.numero_op,
          v_venta.id,
          v_subtotal,
          v_descuento_total,
          v_iva_total,
          v_total,
          'Borrador',
          'Pendiente'
        ) RETURNING id INTO v_factura_id;

        -- Crear items de factura desde items de venta
        FOR v_items_factura IN 
          SELECT 
            vi.descripcion,
            vi.cantidad,
            vi.precio_unitario,
            COALESCE(vi.descuento, 0) as descuento,
            21.0 as iva_porcentaje
          FROM public.ventas_items vi
          WHERE vi.id_venta = v_venta.id
        LOOP
          DECLARE
            v_subtotal_item numeric := (v_items_factura.cantidad * v_items_factura.precio_unitario) - v_items_factura.descuento;
            v_iva_item numeric := v_subtotal_item * (v_items_factura.iva_porcentaje / 100);
            v_total_item numeric := v_subtotal_item + v_iva_item;
          BEGIN
            INSERT INTO public.facturas_items (
              id_factura,
              item_numero,
              descripcion,
              cantidad,
              unidad_medida,
              precio_unitario,
              descuento,
              iva_porcentaje,
              iva_monto,
              subtotal,
              total
            ) VALUES (
              v_factura_id,
              (SELECT COALESCE(MAX(item_numero), 0) + 1 FROM public.facturas_items WHERE id_factura = v_factura_id),
              v_items_factura.descripcion,
              v_items_factura.cantidad,
              'UN',
              v_items_factura.precio_unitario,
              v_items_factura.descuento,
              v_items_factura.iva_porcentaje,
              v_iva_item,
              v_subtotal_item,
              v_total_item
            );
          END;
        END LOOP;
      END;
    END;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_fichas_por_sector()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  sector_nombre text;
  ficha_id integer;
  sectores_a_crear text[];
  i integer;
  total_sectores integer;
  fichas_existentes integer;
  sector_ya_creado boolean;
BEGIN
  -- ⚠️ CRÍTICO: Solo procesar si:
  -- 1. Es un INSERT (no UPDATE) - el trigger ya está configurado así
  -- 2. NO es una ficha duplicada (para evitar que las duplicadas creen más duplicadas)
  -- 3. Tiene sectores requeridos (más de 1)
  IF NEW.es_duplicado = false 
     AND NEW.sectores IS NOT NULL 
     AND array_length(NEW.sectores, 1) > 1 THEN
    
    -- ⚠️ VERIFICACIÓN: Si está en "Finalizado en Taller", NO crear fichas duplicadas
    -- (ya pasó por todos los sectores y se unificó)
    IF NEW.estado = 'Finalizado en Taller' THEN
      RAISE NOTICE '⏭️ OP % creada en "Finalizado en Taller" - NO crear fichas duplicadas (ya unificada)', NEW.numero_op;
      RETURN NEW;
    END IF;
    
    -- ⚠️ VERIFICACIÓN ADICIONAL: Verificar que NO hay fichas unificadas para este OP
    -- Si ya hay una ficha unificada (es_duplicado = false y estado = 'Finalizado en Taller'),
    -- NO crear nuevas fichas
    SELECT COUNT(*) INTO fichas_existentes
    FROM public.ordenes_trabajo
    WHERE numero_op = NEW.numero_op
      AND es_duplicado = false
      AND estado = 'Finalizado en Taller'
      AND id != NEW.id;  -- Excluir la ficha actual
    
    IF fichas_existentes > 0 THEN
      RAISE NOTICE '⏭️ OP % ya tiene fichas unificadas - NO crear nuevas fichas', NEW.numero_op;
      RETURN NEW;
    END IF;
    
    sectores_a_crear := NEW.sectores;
    total_sectores := array_length(sectores_a_crear, 1);
    
    -- Actualizar la ficha original para que aparezca en el primer sector
    UPDATE public.ordenes_trabajo
    SET 
      sector = sectores_a_crear[1],
      estado = COALESCE(NEW.estado, sectores_a_crear[1]),  -- Mantener estado si existe, sino usar sector
      sector_inicial = sectores_a_crear[1],
      es_duplicado = false
    WHERE id = NEW.id;
    
    -- Crear fichas adicionales si hay más de 1 sector
    IF total_sectores > 1 THEN
      FOR i IN 2..total_sectores
      LOOP
        sector_nombre := sectores_a_crear[i];
        
        -- ⚠️ VERIFICACIÓN MEJORADA: Verificar que NO existe ya una ficha para este sector
        -- Verificar tanto por id_orden_original como por numero_op + sector
        SELECT EXISTS (
          SELECT 1 FROM public.ordenes_trabajo
          WHERE (
            -- Ficha duplicada que apunta a la original
            (id_orden_original = NEW.id AND sector = sector_nombre AND es_duplicado = true)
            OR
            -- Ficha con mismo OP y sector (por si acaso)
            (id_orden_original IS NULL 
             AND numero_op = NEW.numero_op 
             AND sector = sector_nombre 
             AND id != NEW.id
             AND es_duplicado = true)
          )
        ) INTO sector_ya_creado;
        
        -- Solo crear si NO existe ya una ficha para este sector
        IF NOT sector_ya_creado THEN
          -- Crear ficha para este sector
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
            NEW.numero_op, NEW.cliente, NEW.descripcion,
            sector_nombre,  -- Estado = nombre del sector
            NEW.prioridad, NEW.fecha_entrega, NEW.operario_asignado,
            NEW.complejidad, sector_nombre, NEW.sectores, sector_nombre,
            NEW.materiales, NEW.nombre_creador, NEW.telefono_cliente,
            NEW.email_cliente, NEW.direccion_cliente, NEW.whatsapp_link,
            NEW.ubicacion_link, NEW.drive_link, NEW.foto_url, NEW.dni_cuit,
            true,  -- Es duplicado
            NEW.id,  -- ID de la ficha original
            NEW.fecha_creacion, NEW.fecha_ingreso,
            NEW.id_usuario_creador,
            NEW.etiquetas, NEW.brief_publico, NEW.objetivo_proyecto,
            NEW.publico_objetivo, NEW.estilo_diseno, NEW.referencias,
            NEW.deadline_brief
          )
          RETURNING id INTO ficha_id;
          
          RAISE NOTICE '✅ Ficha creada para sector: % (ID: %, OP: %, Original: %)', 
            sector_nombre, ficha_id, NEW.numero_op, NEW.id;
        ELSE
          RAISE NOTICE '⚠️ Ficha ya existe para sector: % (OP: %, Original: %) - Saltando creación', 
            sector_nombre, NEW.numero_op, NEW.id;
        END IF;
      END LOOP;
      
      RAISE NOTICE '✅ Total fichas para OP %: % (1 original + % duplicadas)', 
        NEW.numero_op, total_sectores, total_sectores - 1;
    ELSE
      -- Solo 1 sector: no crear duplicados
      RAISE NOTICE '✅ Ficha creada para 1 sector: % (ID: %, OP: %)', 
        sectores_a_crear[1], NEW.id, NEW.numero_op;
    END IF;
  ELSE
    -- No cumple condiciones: no crear duplicados
    IF NEW.es_duplicado = true THEN
      RAISE NOTICE '⏭️ Ficha duplicada - NO crear más duplicados (ID: %, OP: %)', NEW.id, NEW.numero_op;
    ELSIF NEW.sectores IS NULL OR array_length(NEW.sectores, 1) <= 1 THEN
      RAISE NOTICE '⏭️ Ficha con 1 o menos sectores - NO crear duplicados (ID: %, OP: %)', NEW.id, NEW.numero_op;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_mensaje_pedido(p_id_pedido_cliente integer, p_id_cliente integer, p_mensaje text, p_es_del_cliente boolean DEFAULT true)
 RETURNS TABLE(id integer, id_pedido_cliente integer, id_cliente integer, mensaje text, es_del_cliente boolean, fecha_creacion timestamp without time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_mensaje_id integer;
BEGIN
  -- Verificar que el pedido pertenece al cliente
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes 
    WHERE id = p_id_pedido_cliente AND id_cliente = p_id_cliente
  ) THEN
    RAISE EXCEPTION 'El pedido no pertenece al cliente';
  END IF;

  INSERT INTO public.mensajes_pedidos_clientes (
    id_pedido_cliente,
    id_cliente,
    mensaje,
    es_del_cliente
  ) VALUES (
    p_id_pedido_cliente,
    p_id_cliente,
    p_mensaje,
    p_es_del_cliente
  )
  RETURNING id INTO nuevo_mensaje_id;

  RETURN QUERY
  SELECT 
    m.id,
    m.id_pedido_cliente,
    m.id_cliente,
    m.mensaje,
    m.es_del_cliente,
    m.fecha_creacion
  FROM public.mensajes_pedidos_clientes m
  WHERE m.id = nuevo_mensaje_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_mensaje_pedido_cliente(p_id_pedido integer, p_id_cliente integer, p_mensaje text, p_es_del_cliente boolean, p_id_usuario integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, id_pedido_cliente integer, id_cliente integer, id_usuario integer, mensaje text, es_del_cliente boolean, leido boolean, fecha_creacion timestamp without time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_mensaje_id integer;
  v_asignacion RECORD;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes pc
    WHERE pc.id = p_id_pedido AND pc.id_cliente = p_id_cliente
  ) THEN
    RAISE EXCEPTION 'Pedido no encontrado o no pertenece al cliente';
  END IF;

  IF p_es_del_cliente THEN
    PERFORM public.validar_mensaje_pedido_sin_pii(p_mensaje);
  END IF;

  INSERT INTO public.mensajes_pedidos_clientes (
    id_pedido_cliente, id_cliente, id_usuario, mensaje, es_del_cliente, leido
  ) VALUES (
    p_id_pedido,
    p_id_cliente,
    CASE WHEN p_es_del_cliente THEN NULL ELSE p_id_usuario END,
    trim(p_mensaje),
    p_es_del_cliente,
    false
  )
  RETURNING mensajes_pedidos_clientes.id INTO v_mensaje_id;

  IF p_es_del_cliente THEN
    SELECT * INTO v_asignacion
    FROM public.work_pool_operario_asignado_pedido(p_id_pedido, NULL);

    IF FOUND THEN
      PERFORM public.work_pool_notificar_operario(
        v_asignacion.id_usuario_asignado,
        CASE
          WHEN EXISTS (
            SELECT 1 FROM public.work_pool_jobs j
            WHERE j.id = v_asignacion.id_job AND j.sector = 'diseno'
          ) THEN '[Plot Design] Mensaje del cliente'
          ELSE '[Bolsa Plot] Mensaje del cliente'
        END,
        'Nuevo mensaje en pedido ' || COALESCE(v_asignacion.numero_pedido, '#' || p_id_pedido::text),
        'mention',
        p_id_pedido
      );
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    m.id, m.id_pedido_cliente, m.id_cliente, m.id_usuario,
    m.mensaje, m.es_del_cliente, m.leido, m.fecha_creacion
  FROM public.mensajes_pedidos_clientes m
  WHERE m.id = v_mensaje_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_mensaje_pedido_operario_externo(p_id_pedido integer, p_id_usuario integer, p_mensaje text)
 RETURNS TABLE(id integer, id_pedido_cliente integer, id_cliente integer, id_usuario integer, mensaje text, es_del_cliente boolean, leido boolean, fecha_creacion timestamp without time zone, nombre_usuario text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_asignacion RECORD;
  v_mensaje_id integer;
BEGIN
  PERFORM public.validar_mensaje_pedido_sin_pii(p_mensaje);

  SELECT * INTO v_asignacion
  FROM public.work_pool_operario_asignado_pedido(p_id_pedido, p_id_usuario);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No tenés un trabajo asignado para este pedido';
  END IF;

  INSERT INTO public.mensajes_pedidos_clientes (
    id_pedido_cliente, id_cliente, id_usuario, mensaje, es_del_cliente, leido
  ) VALUES (
    p_id_pedido,
    v_asignacion.id_cliente,
    p_id_usuario,
    trim(p_mensaje),
    false,
    false
  )
  RETURNING mensajes_pedidos_clientes.id INTO v_mensaje_id;

  PERFORM public.crear_notificacion_cliente(
    v_asignacion.id_cliente,
    'mensaje_pedido',
    'Mensaje de ' || COALESCE(v_asignacion.nombre_operario, 'tu operario'),
    'Tenés un mensaje nuevo en el pedido ' || COALESCE(v_asignacion.numero_pedido, '#' || p_id_pedido::text),
    p_id_pedido
  );

  RETURN QUERY
  SELECT
    m.id,
    m.id_pedido_cliente,
    m.id_cliente,
    m.id_usuario,
    m.mensaje,
    m.es_del_cliente,
    m.leido,
    m.fecha_creacion,
    u.nombre::text AS nombre_usuario
  FROM public.mensajes_pedidos_clientes m
  LEFT JOIN public.usuarios u ON u.id = m.id_usuario
  WHERE m.id = v_mensaje_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_mp_checkout(p_tipo text, p_payload jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  v_amount numeric(10, 2);
  v_venta public.ventas%ROWTYPE;
  v_venta_id integer;
BEGIN
  IF p_tipo NOT IN ('venta', 'pedido_portal') THEN
    RETURN json_build_object('ok', false, 'error', 'Tipo de checkout inválido');
  END IF;

  IF p_payload IS NULL OR p_payload = '{}'::jsonb THEN
    RETURN json_build_object('ok', false, 'error', 'Payload vacío');
  END IF;

  IF p_tipo = 'venta' THEN
    v_venta_id := (p_payload ->> 'venta_id')::integer;
    IF v_venta_id IS NULL OR v_venta_id < 1 THEN
      RETURN json_build_object('ok', false, 'error', 'Falta venta_id');
    END IF;

    SELECT * INTO v_venta FROM public.ventas v WHERE v.id = v_venta_id;
    IF NOT FOUND THEN
      RETURN json_build_object('ok', false, 'error', 'Venta no encontrada');
    END IF;

    IF v_venta.estado_pago NOT IN ('Pendiente', 'Parcial') THEN
      RETURN json_build_object('ok', false, 'error', 'La venta ya está cobrada o cancelada');
    END IF;

    v_amount := greatest(
      1,
      coalesce(v_venta.valor_total, 0) - coalesce(v_venta.monto_pagado, 0)
    );
  ELSE
    IF coalesce((p_payload ->> 'tipo_intencion'), 'compra') <> 'compra' THEN
      RETURN json_build_object('ok', false, 'error', 'Solo compras directas admiten pago con Mercado Pago');
    END IF;

    IF coalesce((p_payload ->> 'id_cliente')::integer, 0) < 1 THEN
      RETURN json_build_object('ok', false, 'error', 'Falta id_cliente');
    END IF;

    IF jsonb_array_length(coalesce(p_payload -> 'items', '[]'::jsonb)) < 1 THEN
      RETURN json_build_object('ok', false, 'error', 'El carrito está vacío');
    END IF;

    v_amount := coalesce((p_payload ->> 'amount')::numeric, 0);
    IF v_amount < 1 THEN
      SELECT coalesce(sum((elem ->> 'precio_total')::numeric), 0) INTO v_amount
      FROM jsonb_array_elements(coalesce(p_payload -> 'items', '[]'::jsonb)) elem;
    END IF;

    IF v_amount < 1 THEN
      RETURN json_build_object('ok', false, 'error', 'El monto debe ser al menos $1');
    END IF;
  END IF;

  INSERT INTO public.mp_checkouts (tipo, payload, amount)
  VALUES (p_tipo, p_payload, v_amount)
  RETURNING id INTO v_id;

  RETURN json_build_object('ok', true, 'checkout_id', v_id, 'amount', v_amount, 'tipo', p_tipo);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_notificacion_cliente(p_id_cliente integer, p_tipo character varying, p_titulo character varying, p_mensaje text, p_id_pedido integer DEFAULT NULL::integer, p_id_reclamo integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.clientes_notificaciones (
    id_cliente,
    tipo,
    titulo,
    mensaje,
    id_pedido,
    id_reclamo
  )
  VALUES (
    p_id_cliente,
    p_tipo,
    p_titulo,
    p_mensaje,
    p_id_pedido,
    p_id_reclamo
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_notificacion_usuario(p_user_id integer, p_title text, p_description text DEFAULT NULL::text, p_type text DEFAULT 'info'::text, p_origen text DEFAULT 'sistema'::text, p_orden_id integer DEFAULT NULL::integer, p_pedido_id integer DEFAULT NULL::integer, p_solicitud_id integer DEFAULT NULL::integer, p_capacitacion_id integer DEFAULT NULL::integer, p_oportunidad_id integer DEFAULT NULL::integer, p_venta_id integer DEFAULT NULL::integer, p_solicitud_chat_id bigint DEFAULT NULL::bigint, p_reclamo_id bigint DEFAULT NULL::bigint, p_brief_id integer DEFAULT NULL::integer, p_related_id text DEFAULT NULL::text, p_chat_canal text DEFAULT NULL::text)
 RETURNS user_notifications
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.user_notifications;
BEGIN
  IF p_user_id IS NULL OR NULLIF(btrim(COALESCE(p_title, '')), '') IS NULL THEN
    RAISE EXCEPTION 'user_id y title son obligatorios';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.usuarios u WHERE u.id = p_user_id) THEN
    RAISE EXCEPTION 'usuario inexistente';
  END IF;

  INSERT INTO public.user_notifications (
    user_id,
    title,
    description,
    type,
    origen,
    orden_id,
    pedido_id,
    solicitud_id,
    capacitacion_id,
    oportunidad_id,
    venta_id,
    solicitud_chat_id,
    reclamo_id,
    brief_id,
    related_id,
    chat_canal,
    is_read
  )
  VALUES (
    p_user_id,
    left(btrim(p_title), 255),
    NULLIF(btrim(COALESCE(p_description, '')), ''),
    COALESCE(NULLIF(btrim(COALESCE(p_type, '')), ''), 'info'),
    COALESCE(NULLIF(btrim(COALESCE(p_origen, '')), ''), 'sistema'),
    p_orden_id,
    p_pedido_id,
    p_solicitud_id,
    p_capacitacion_id,
    p_oportunidad_id,
    p_venta_id,
    p_solicitud_chat_id,
    p_reclamo_id,
    p_brief_id,
    NULLIF(btrim(COALESCE(p_related_id, '')), ''),
    NULLIF(btrim(COALESCE(p_chat_canal, '')), ''),
    false
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_oportunidad_venta(p_cliente_nombre character varying, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT 50, p_etapa character varying DEFAULT 'Prospecto'::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id integer;
  v_numero_oportunidad varchar(50);
  v_result json;
BEGIN
  -- Generar número de oportunidad
  v_numero_oportunidad := 'OPP-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
    (COALESCE((SELECT MAX(id) FROM public.oportunidades_venta), 0) + 1)::text,
    4,
    '0'
  );

  -- Insertar oportunidad
  INSERT INTO public.oportunidades_venta (
    numero_oportunidad,
    cliente_nombre,
    cliente_telefono,
    cliente_email,
    cliente_dni_cuit,
    cliente_empresa,
    cliente_direccion,
    descripcion,
    valor_estimado,
    probabilidad_cierre,
    etapa,
    fecha_cierre_estimada,
    id_vendedor,
    nombre_vendedor,
    observaciones,
    id_cliente
  ) VALUES (
    v_numero_oportunidad,
    p_cliente_nombre,
    p_cliente_telefono,
    p_cliente_email,
    p_cliente_dni_cuit,
    p_cliente_empresa,
    p_cliente_direccion,
    p_descripcion,
    p_valor_estimado,
    p_probabilidad_cierre,
    p_etapa,
    p_fecha_cierre_estimada,
    p_id_vendedor,
    p_nombre_vendedor,
    p_observaciones,
    p_id_cliente
  ) RETURNING id INTO v_id;

  -- Retornar resultado
  SELECT json_build_object(
    'success', true,
    'data', json_build_object('id', v_id, 'numero_oportunidad', v_numero_oportunidad)
  ) INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_oportunidad_venta(p_cliente_nombre character varying, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_descripcion text DEFAULT NULL::text, p_valor_estimado numeric DEFAULT NULL::numeric, p_probabilidad_cierre integer DEFAULT 50, p_etapa character varying DEFAULT 'Prospecto'::character varying, p_fecha_cierre_estimada date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text, p_id_cliente integer DEFAULT NULL::integer, p_id_atencion_conversacion integer DEFAULT NULL::integer, p_origen character varying DEFAULT 'manual'::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_numero_oportunidad varchar(50);
BEGIN
  v_numero_oportunidad := 'OPP-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
    (COALESCE((SELECT MAX(id) FROM public.oportunidades_venta), 0) + 1)::text,
    4, '0'
  );

  INSERT INTO public.oportunidades_venta (
    numero_oportunidad, cliente_nombre, cliente_telefono, cliente_email,
    cliente_dni_cuit, cliente_empresa, cliente_direccion, descripcion,
    valor_estimado, probabilidad_cierre, etapa, fecha_cierre_estimada,
    id_vendedor, nombre_vendedor, observaciones, id_cliente,
    id_atencion_conversacion, origen
  ) VALUES (
    v_numero_oportunidad, p_cliente_nombre, p_cliente_telefono, p_cliente_email,
    p_cliente_dni_cuit, p_cliente_empresa, p_cliente_direccion, p_descripcion,
    p_valor_estimado, COALESCE(p_probabilidad_cierre, 50), COALESCE(p_etapa, 'Prospecto'),
    p_fecha_cierre_estimada, p_id_vendedor, p_nombre_vendedor, p_observaciones,
    p_id_cliente, p_id_atencion_conversacion, COALESCE(NULLIF(p_origen, ''), 'manual')
  ) RETURNING id INTO v_id;

  RETURN json_build_object(
    'success', true,
    'data', json_build_object('id', v_id, 'numero_oportunidad', v_numero_oportunidad)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_pedido_cliente(p_id_cliente integer, p_fecha_limite_deseada date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_items jsonb DEFAULT '[]'::jsonb)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying, precio_total numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_pedido_id integer;
  numero_pedido_generado varchar(50);
  item_record jsonb;
  precio_total_calculado numeric(10,2) := 0;
BEGIN
  -- Validar que el cliente existe, es cliente web y está activo
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes 
    WHERE id = p_id_cliente 
      AND es_cliente_web = true 
      AND activo = true
  ) THEN
    RAISE EXCEPTION 'Cliente no encontrado o inactivo';
  END IF;

  -- Generar número de pedido
  numero_pedido_generado := public.generar_numero_pedido_cliente();

  -- Crear pedido
  INSERT INTO public.pedidos_clientes (
    id_cliente,
    numero_pedido,
    fecha_limite_deseada,
    observaciones_cliente
  ) VALUES (
    p_id_cliente,
    numero_pedido_generado,
    p_fecha_limite_deseada,
    p_observaciones_cliente
  )
  RETURNING id INTO nuevo_pedido_id;

  -- Procesar items (mantener lógica existente)
  FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.pedidos_clientes_items (
      id_pedido,
      id_articulo,
      cantidad,
      precio_unitario,
      observaciones
    ) VALUES (
      nuevo_pedido_id,
      (item_record->>'id_articulo')::integer,
      (item_record->>'cantidad')::integer,
      (item_record->>'precio_unitario')::numeric,
      item_record->>'observaciones'
    );
    
    precio_total_calculado := precio_total_calculado + 
      ((item_record->>'cantidad')::integer * (item_record->>'precio_unitario')::numeric);
  END LOOP;

  -- Actualizar precio total
  UPDATE public.pedidos_clientes
  SET precio_total = precio_total_calculado
  WHERE id = nuevo_pedido_id;

  -- Retornar pedido creado
  RETURN QUERY
  SELECT p.id, p.numero_pedido, p.estado, p.precio_total
  FROM public.pedidos_clientes p
  WHERE p.id = nuevo_pedido_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_pedido_cliente(p_id_cliente integer, p_fecha_limite_deseada date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_items jsonb DEFAULT '[]'::jsonb, p_es_urgente boolean DEFAULT false, p_requiere_delivery boolean DEFAULT false, p_direccion_delivery text DEFAULT NULL::text, p_tipo_producto_servicio text[] DEFAULT NULL::text[], p_tipo_producto_otro text DEFAULT NULL::text, p_necesita_asesoramiento boolean DEFAULT false, p_donde_colocados text DEFAULT NULL::text, p_digital_o_impresion text DEFAULT NULL::text, p_cantidades text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_material_logo text DEFAULT NULL::text, p_material_textos text DEFAULT NULL::text, p_material_imagenes text DEFAULT NULL::text, p_tiene_referencias boolean DEFAULT false, p_referencias_links text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying, precio_total numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_pedido_id integer;
  numero_pedido_generado varchar(50);
  item_record jsonb;
  precio_total_calculado numeric(10,2) := 0;
BEGIN
  -- Validar que el cliente existe, es cliente web y está activo
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes 
    WHERE id = p_id_cliente 
      AND es_cliente_web = true 
      AND activo = true
  ) THEN
    RAISE EXCEPTION 'Cliente no encontrado o inactivo';
  END IF;

  -- Generar número de pedido
  numero_pedido_generado := public.generar_numero_pedido_cliente();

  -- Crear pedido con todos los campos
  INSERT INTO public.pedidos_clientes (
    id_cliente,
    numero_pedido,
    fecha_limite_deseada,
    observaciones_cliente,
    es_urgente,
    requiere_delivery,
    direccion_delivery,
    tipo_producto_servicio,
    tipo_producto_otro,
    necesita_asesoramiento,
    donde_colocados,
    digital_o_impresion,
    cantidades,
    objetivo_proyecto,
    material_logo,
    material_textos,
    material_imagenes,
    tiene_referencias,
    referencias_links,
    brief_publico,
    estilo_diseno,
    referencias
  ) VALUES (
    p_id_cliente,
    numero_pedido_generado,
    p_fecha_limite_deseada,
    p_observaciones_cliente,
    p_es_urgente,
    p_requiere_delivery,
    p_direccion_delivery,
    p_tipo_producto_servicio,
    p_tipo_producto_otro,
    p_necesita_asesoramiento,
    p_donde_colocados,
    p_digital_o_impresion,
    p_cantidades,
    p_objetivo_proyecto,
    p_material_logo,
    p_material_textos,
    p_material_imagenes,
    p_tiene_referencias,
    p_referencias_links,
    p_brief_publico,
    p_estilo_diseno,
    p_referencias
  )
  RETURNING id INTO nuevo_pedido_id;

  -- Procesar items
  FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.pedidos_clientes_items (
      id_pedido,
      id_articulo,
      cantidad,
      precio_unitario,
      precio_total,
      descripcion_personalizada
    ) VALUES (
      nuevo_pedido_id,
      (item_record->>'id_articulo')::integer,
      COALESCE((item_record->>'cantidad')::integer, 1),
      (item_record->>'precio_unitario')::numeric,
      (item_record->>'precio_total')::numeric,
      item_record->>'descripcion_personalizada'
    );

    precio_total_calculado := precio_total_calculado + ((item_record->>'precio_total')::numeric);
  END LOOP;

  -- Actualizar precio total del pedido
  UPDATE public.pedidos_clientes
  SET precio_total = precio_total_calculado
  WHERE id = nuevo_pedido_id;

  RETURN QUERY
  SELECT p.id, p.numero_pedido, p.estado, p.precio_total
  FROM public.pedidos_clientes p
  WHERE p.id = nuevo_pedido_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_pedido_cliente(p_id_cliente integer, p_fecha_limite_deseada date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_items jsonb DEFAULT '[]'::jsonb, p_es_urgente boolean DEFAULT false, p_requiere_delivery boolean DEFAULT false, p_direccion_delivery text DEFAULT NULL::text, p_tipo_producto_servicio text[] DEFAULT NULL::text[], p_tipo_producto_otro text DEFAULT NULL::text, p_necesita_asesoramiento boolean DEFAULT false, p_donde_colocados text DEFAULT NULL::text, p_digital_o_impresion text DEFAULT NULL::text, p_cantidades text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_material_logo text DEFAULT NULL::text, p_material_textos text DEFAULT NULL::text, p_material_imagenes text DEFAULT NULL::text, p_tiene_referencias boolean DEFAULT false, p_referencias_links text DEFAULT NULL::text, p_brief_publico text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_tipo_intencion text DEFAULT 'compra'::text)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying, precio_total numeric, tipo_intencion text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  nuevo_pedido_id integer;
  numero_pedido_generado varchar(50);
  item_record jsonb;
  precio_total_calculado numeric(10, 2) := 0;
  v_intencion text;
  v_obs text;
BEGIN
  v_intencion := COALESCE(NULLIF(trim(p_tipo_intencion), ''), 'compra');
  IF v_intencion NOT IN ('compra', 'cotizacion') THEN
    RAISE EXCEPTION 'tipo_intencion inválido';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.clientes c
    WHERE c.id = p_id_cliente AND c.es_cliente_web = true AND c.activo = true
  ) THEN
    RAISE EXCEPTION 'Cliente no encontrado o inactivo';
  END IF;

  v_obs := p_observaciones_cliente;
  IF v_intencion = 'cotizacion' AND v_obs IS NOT NULL AND v_obs NOT ILIKE '%cotización%' THEN
    v_obs := '[Solicitud de cotización] ' || v_obs;
  ELSIF v_intencion = 'cotizacion' AND v_obs IS NULL THEN
    v_obs := '[Solicitud de cotización]';
  END IF;

  numero_pedido_generado := public.generar_numero_pedido_cliente();

  INSERT INTO public.pedidos_clientes (
    id_cliente,
    numero_pedido,
    fecha_limite_deseada,
    observaciones_cliente,
    tipo_intencion,
    es_urgente,
    requiere_delivery,
    direccion_delivery,
    tipo_producto_servicio,
    tipo_producto_otro,
    necesita_asesoramiento,
    donde_colocados,
    digital_o_impresion,
    cantidades,
    objetivo_proyecto,
    material_logo,
    material_textos,
    material_imagenes,
    tiene_referencias,
    referencias_links,
    brief_publico,
    estilo_diseno,
    referencias
  ) VALUES (
    p_id_cliente,
    numero_pedido_generado,
    p_fecha_limite_deseada,
    v_obs,
    v_intencion,
    p_es_urgente,
    p_requiere_delivery,
    p_direccion_delivery,
    p_tipo_producto_servicio,
    p_tipo_producto_otro,
    p_necesita_asesoramiento,
    p_donde_colocados,
    p_digital_o_impresion,
    p_cantidades,
    p_objetivo_proyecto,
    p_material_logo,
    p_material_textos,
    p_material_imagenes,
    p_tiene_referencias,
    p_referencias_links,
    p_brief_publico,
    p_estilo_diseno,
    p_referencias
  )
  RETURNING pedidos_clientes.id INTO nuevo_pedido_id;

  FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.pedidos_clientes_items (
      id_pedido,
      id_articulo,
      cantidad,
      precio_unitario,
      precio_total,
      descripcion_personalizada
    ) VALUES (
      nuevo_pedido_id,
      (item_record->>'id_articulo')::integer,
      COALESCE((item_record->>'cantidad')::integer, 1),
      (item_record->>'precio_unitario')::numeric,
      (item_record->>'precio_total')::numeric,
      item_record->>'descripcion_personalizada'
    );

    precio_total_calculado := precio_total_calculado + ((item_record->>'precio_total')::numeric);
  END LOOP;

  UPDATE public.pedidos_clientes pc
  SET precio_total = precio_total_calculado
  WHERE pc.id = nuevo_pedido_id;

  RETURN QUERY
  SELECT
    p.id,
    p.numero_pedido,
    p.estado,
    p.precio_total,
    p.tipo_intencion
  FROM public.pedidos_clientes p
  WHERE p.id = nuevo_pedido_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_postulacion_cv_public(p_nombre text, p_email text, p_telefono text, p_puesto text, p_categoria_puesto text, p_mensaje text, p_cv_url text, p_cv_nombre text, p_cv_mime text, p_honeypot text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_nombre text;
  v_email text;
  v_puesto text;
  v_cv_url text;
  v_recientes integer;
BEGIN
  IF coalesce(trim(p_honeypot), '') <> '' THEN RETURN 0; END IF;
  v_nombre := trim(p_nombre);
  v_email := lower(trim(p_email));
  v_puesto := trim(p_puesto);
  v_cv_url := trim(p_cv_url);
  IF length(v_nombre) < 2 THEN RAISE EXCEPTION 'Nombre inválido'; END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Email inválido'; END IF;
  IF length(v_puesto) < 2 THEN RAISE EXCEPTION 'Puesto requerido'; END IF;
  IF v_cv_url = '' OR v_cv_url !~* '^https?://' THEN RAISE EXCEPTION 'URL de CV inválida'; END IF;
  SELECT COUNT(*)::integer INTO v_recientes FROM public.rrhh_postulaciones p
   WHERE lower(p.email) = v_email AND p.created_at > now() - interval '1 hour';
  IF v_recientes >= 5 THEN RAISE EXCEPTION 'Demasiados envíos recientes desde este email. Intentá más tarde.'; END IF;
  INSERT INTO public.rrhh_postulaciones (nombre, email, telefono, puesto, categoria_puesto, mensaje, cv_url, cv_nombre, cv_mime, estado)
  VALUES (v_nombre, v_email, nullif(trim(p_telefono), ''), v_puesto, nullif(trim(p_categoria_puesto), ''), nullif(trim(p_mensaje), ''), v_cv_url, nullif(trim(p_cv_nombre), ''), nullif(trim(p_cv_mime), ''), 'nuevo')
  RETURNING id INTO v_id;

  IF public.rrhh_postulacion_es_diseno(v_puesto, p_categoria_puesto) THEN
    PERFORM public.work_pool_mirror_rrhh_postulacion(v_id, true);
  END IF;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_postulacion_formulario_externo(p_nombre text, p_email text, p_telefono text, p_puesto text, p_categoria_puesto text, p_formulario jsonb, p_honeypot text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_nombre text;
  v_email text;
  v_puesto text;
  v_frase text;
  v_confirm_puesto text;
  v_recientes integer;
  v_metadata jsonb;
BEGIN
  IF coalesce(trim(p_honeypot), '') <> '' THEN
    RETURN 0;
  END IF;

  v_nombre := trim(p_nombre);
  v_email := lower(trim(p_email));
  v_puesto := trim(p_puesto);
  v_frase := trim(coalesce(p_formulario->>'frase_compromiso', ''));
  v_confirm_puesto := trim(coalesce(p_formulario->>'confirmacion_puesto', ''));

  IF length(v_nombre) < 2 THEN
    RAISE EXCEPTION 'Nombre inválido';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Email inválido';
  END IF;
  IF length(v_puesto) < 2 THEN
    RAISE EXCEPTION 'Puesto requerido';
  END IF;
  IF v_frase <> 'Comprendo el compromiso' THEN
    RAISE EXCEPTION 'Debe escribir exactamente: Comprendo el compromiso';
  END IF;
  IF lower(v_confirm_puesto) <> lower(v_puesto) THEN
    RAISE EXCEPTION 'El nombre del puesto no coincide con la convocatoria';
  END IF;

  SELECT COUNT(*)::integer INTO v_recientes
    FROM public.rrhh_postulaciones p
   WHERE lower(p.email) = v_email
     AND p.created_at > now() - interval '1 hour';

  IF v_recientes >= 8 THEN
    RAISE EXCEPTION 'Demasiados envíos recientes desde este email. Intentá más tarde.';
  END IF;

  v_metadata := jsonb_build_object(
    'tipo', 'formulario_externo',
    'slug', coalesce(p_formulario->>'slug', ''),
    'respuestas', coalesce(p_formulario->'respuestas', '{}'::jsonb),
    'enviado_at', now()
  );

  INSERT INTO public.rrhh_postulaciones (
    nombre, email, telefono, puesto, categoria_puesto, mensaje,
    cv_url, cv_nombre, cv_mime, estado, metadata_ia
  ) VALUES (
    v_nombre,
    v_email,
    nullif(trim(p_telefono), ''),
    v_puesto,
    nullif(trim(p_categoria_puesto), ''),
    nullif(trim(coalesce(p_formulario->>'resumen', '')), ''),
    NULL,
    NULL,
    NULL,
    'nuevo',
    v_metadata
  )
  RETURNING id INTO v_id;

  IF public.rrhh_postulacion_es_diseno(v_puesto, p_categoria_puesto) THEN
    PERFORM public.work_pool_mirror_rrhh_postulacion(v_id, true);
  END IF;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_presupuesto_cliente(p_id_cliente integer, p_items jsonb DEFAULT '[]'::jsonb, p_fecha_vencimiento date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_estado character varying DEFAULT 'borrador'::character varying)
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying, precio_total numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  nuevo_presupuesto_id integer;
  numero_presupuesto_generado varchar(50);
  item_record jsonb;
  precio_total_calculado numeric(10,2) := 0;
BEGIN
  -- Validar que el cliente existe, es cliente web y está activo
  IF NOT EXISTS (
    SELECT 1 FROM public.clientes 
    WHERE clientes.id = p_id_cliente 
      AND clientes.es_cliente_web = true 
      AND clientes.activo = true
  ) THEN
    RAISE EXCEPTION 'Cliente no encontrado o inactivo';
  END IF;

  -- Validar estado
  IF p_estado NOT IN ('borrador', 'enviado', 'aceptado', 'rechazado', 'cancelado', 'convertido') THEN
    RAISE EXCEPTION 'Estado inválido: %', p_estado;
  END IF;

  -- Generar número de presupuesto
  numero_presupuesto_generado := public.generar_numero_presupuesto_cliente();

  -- Crear presupuesto
  INSERT INTO public.presupuestos_clientes (
    id_cliente,
    numero_presupuesto,
    estado,
    fecha_vencimiento,
    observaciones_cliente,
    fecha_envio
  ) VALUES (
    p_id_cliente,
    numero_presupuesto_generado,
    p_estado,
    p_fecha_vencimiento,
    p_observaciones_cliente,
    CASE WHEN p_estado = 'enviado' THEN NOW() ELSE NULL END
  )
  RETURNING presupuestos_clientes.id INTO nuevo_presupuesto_id;

  -- Procesar items
  FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.presupuestos_clientes_items (
      id_presupuesto,
      id_articulo,
      cantidad,
      precio_unitario,
      precio_total,
      descripcion_personalizada
    ) VALUES (
      nuevo_presupuesto_id,
      (item_record->>'id_articulo')::integer,
      COALESCE((item_record->>'cantidad')::integer, 1),
      (item_record->>'precio_unitario')::numeric,
      (item_record->>'precio_total')::numeric,
      item_record->>'descripcion_personalizada'
    );

    precio_total_calculado := precio_total_calculado + ((item_record->>'precio_total')::numeric);
  END LOOP;

  -- Actualizar precio total del presupuesto con referencia explícita
  UPDATE public.presupuestos_clientes
  SET precio_total = precio_total_calculado
  WHERE presupuestos_clientes.id = nuevo_presupuesto_id;

  RETURN QUERY
  SELECT p.id, p.numero_presupuesto, p.estado, p.precio_total
  FROM public.presupuestos_clientes p
  WHERE p.id = nuevo_presupuesto_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_presupuesto_venta(p_id_cliente integer DEFAULT NULL::integer, p_cliente_nombre character varying DEFAULT NULL::character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_id_vendedor integer DEFAULT NULL::integer, p_nombre_vendedor character varying DEFAULT NULL::character varying, p_items jsonb DEFAULT '[]'::jsonb, p_fecha_vencimiento date DEFAULT NULL::date, p_observaciones_cliente text DEFAULT NULL::text, p_observaciones_internas text DEFAULT NULL::text, p_estado character varying DEFAULT 'borrador'::character varying, p_tipo_lista_precio character varying DEFAULT NULL::character varying, p_formas_pago text[] DEFAULT '{}'::text[])
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying, precio_total numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  nuevo_presupuesto_id integer;
  numero_presupuesto_generado varchar(50);
  item_record jsonb;
  precio_total_calculado numeric(10,2) := 0;
BEGIN
  IF p_estado NOT IN ('borrador', 'enviado', 'aceptado', 'rechazado', 'cancelado', 'convertido') THEN
    RAISE EXCEPTION 'Estado inválido: %', p_estado;
  END IF;

  IF p_tipo_lista_precio IS NOT NULL AND p_tipo_lista_precio NOT IN ('lista_1', 'lista_2') THEN
    RAISE EXCEPTION 'Tipo de lista inválido: %', p_tipo_lista_precio;
  END IF;

  numero_presupuesto_generado := public.generar_numero_presupuesto_venta();

  INSERT INTO public.presupuestos_ventas (
    id_cliente, numero_presupuesto, estado, fecha_vencimiento,
    observaciones_cliente, observaciones_internas, fecha_envio,
    id_vendedor, nombre_vendedor, cliente_nombre, cliente_telefono,
    cliente_email, cliente_dni_cuit, cliente_empresa, cliente_direccion,
    tipo_lista_precio, formas_pago
  ) VALUES (
    p_id_cliente, numero_presupuesto_generado, p_estado, p_fecha_vencimiento,
    p_observaciones_cliente, p_observaciones_internas,
    CASE WHEN p_estado = 'enviado' THEN NOW() ELSE NULL END,
    p_id_vendedor, p_nombre_vendedor, p_cliente_nombre, p_cliente_telefono,
    p_cliente_email, p_cliente_dni_cuit, p_cliente_empresa, p_cliente_direccion,
    p_tipo_lista_precio, COALESCE(p_formas_pago, '{}')
  )
  RETURNING presupuestos_ventas.id INTO nuevo_presupuesto_id;

  FOR item_record IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.presupuestos_ventas_items (
      id_presupuesto, id_articulo_stock, codigo_articulo, descripcion,
      cantidad, precio_unitario, descuento, precio_total, observaciones
    ) VALUES (
      nuevo_presupuesto_id,
      (item_record->>'id_articulo_stock')::integer,
      item_record->>'codigo_articulo',
      item_record->>'descripcion',
      COALESCE((item_record->>'cantidad')::numeric, 1),
      (item_record->>'precio_unitario')::numeric,
      COALESCE((item_record->>'descuento')::numeric, 0),
      (item_record->>'precio_total')::numeric,
      item_record->>'observaciones'
    );
    precio_total_calculado := precio_total_calculado + (item_record->>'precio_total')::numeric;
  END LOOP;

  UPDATE public.presupuestos_ventas
  SET precio_total = precio_total_calculado
  WHERE presupuestos_ventas.id = nuevo_presupuesto_id;

  RETURN QUERY
  SELECT p.id, p.numero_presupuesto, p.estado, p.precio_total
  FROM public.presupuestos_ventas p
  WHERE p.id = nuevo_presupuesto_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_protocolo_base(p_usuario_id integer, p_titulo text, p_categoria text, p_tipo text, p_tags text[], p_archivo_url text, p_archivo_nombre text, p_file_mime text, p_contenido_texto text)
 RETURNS protocolos_bases
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.protocolos_bases;
  v_nombre text;
BEGIN
  IF p_usuario_id IS NULL OR p_titulo IS NULL OR trim(p_titulo) = '' THEN
    RAISE EXCEPTION 'Datos inválidos';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('recursos-humanos', 'administracion', 'gerencia')
  ) THEN
    RAISE EXCEPTION 'No autorizado para cargar protocolos o bases';
  END IF;

  SELECT u.nombre INTO v_nombre FROM public.usuarios u WHERE u.id = p_usuario_id;

  INSERT INTO public.protocolos_bases (
    titulo,
    categoria,
    tipo,
    tags,
    archivo_url,
    archivo_nombre,
    file_mime,
    contenido_texto,
    creado_por,
    creado_por_nombre
  )
  VALUES (
    trim(p_titulo),
    NULLIF(trim(COALESCE(p_categoria, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_tipo, '')), ''), 'protocolo'),
    COALESCE(p_tags, '{}'::text[]),
    p_archivo_url,
    p_archivo_nombre,
    p_file_mime,
    p_contenido_texto,
    p_usuario_id,
    v_nombre
  )
  RETURNING * INTO r;

  RETURN r;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_reclamo_atencion(p_cliente_nombre text, p_cliente_email text, p_descripcion text, p_prioridad text DEFAULT 'media'::text, p_estado text DEFAULT 'nuevo'::text, p_sector_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_desc_corta text;
  v_cliente_label text;
  v_titulo text;
  v_desc text;
  v_rol text;
  v_uid int;
BEGIN
  INSERT INTO atencion_reclamos (cliente_nombre, cliente_email, descripcion, prioridad, estado, sector_id)
  VALUES (p_cliente_nombre, p_cliente_email, p_descripcion, p_prioridad, p_estado, p_sector_id)
  RETURNING id INTO v_id;

  v_cliente_label := COALESCE(NULLIF(trim(p_cliente_nombre), ''), NULLIF(trim(p_cliente_email), ''), 'Cliente');
  v_desc_corta := LEFT(p_descripcion, 80);
  IF LENGTH(p_descripcion) > 80 THEN v_desc_corta := v_desc_corta || '...'; END IF;
  v_titulo := '📋 Nuevo reclamo';
  v_desc := v_cliente_label || ': ' || v_desc_corta;

  IF p_sector_id IS NOT NULL THEN
    v_rol := CASE p_sector_id
      WHEN 1 THEN 'diseno' WHEN 2 THEN 'imprenta' WHEN 3 THEN 'taller-grafico'
      WHEN 4 THEN 'instalaciones' WHEN 5 THEN 'metalurgica' WHEN 6 THEN 'mostrador'
      WHEN 7 THEN 'caja' WHEN 30 THEN 'asesor-tecnico' WHEN 31 THEN 'presupuestos'
      WHEN 32 THEN 'recursos-humanos' ELSE NULL
    END;
    IF v_rol IS NOT NULL THEN
      FOR v_uid IN SELECT id FROM usuarios WHERE rol = v_rol LIMIT 20
      LOOP
        INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
        VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
      END LOOP;
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM user_notifications WHERE reclamo_id = v_id) THEN
    FOR v_uid IN SELECT id FROM usuarios WHERE rol IN ('administracion', 'mostrador', 'gerencia') LIMIT 20
    LOOP
      INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
      VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
    END LOOP;
  END IF;

  RETURN jsonb_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_reclamo_atencion(p_cliente_nombre text, p_cliente_email text, p_descripcion text, p_prioridad text DEFAULT 'media'::text, p_estado text DEFAULT 'nuevo'::text, p_sector_id integer DEFAULT NULL::integer, p_cliente_telefono text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_desc_corta text;
  v_cliente_label text;
  v_titulo text;
  v_desc text;
  v_rol text;
  v_uid int;
BEGIN
  INSERT INTO atencion_reclamos (cliente_nombre, cliente_email, cliente_telefono, descripcion, prioridad, estado, sector_id)
  VALUES (p_cliente_nombre, p_cliente_email, p_cliente_telefono, p_descripcion, p_prioridad, p_estado, p_sector_id)
  RETURNING id INTO v_id;

  v_cliente_label := COALESCE(NULLIF(trim(p_cliente_nombre), ''), NULLIF(trim(p_cliente_email), ''), NULLIF(trim(p_cliente_telefono), ''), 'Cliente');
  v_desc_corta := LEFT(p_descripcion, 80);
  IF LENGTH(p_descripcion) > 80 THEN v_desc_corta := v_desc_corta || '...'; END IF;
  v_titulo := '📋 Nuevo reclamo';
  v_desc := v_cliente_label || ': ' || v_desc_corta;

  IF p_sector_id IS NOT NULL THEN
    v_rol := CASE p_sector_id
      WHEN 1 THEN 'diseno' WHEN 2 THEN 'imprenta' WHEN 3 THEN 'taller-grafico'
      WHEN 4 THEN 'instalaciones' WHEN 5 THEN 'metalurgica' WHEN 6 THEN 'mostrador'
      WHEN 7 THEN 'caja' WHEN 30 THEN 'asesor-tecnico' WHEN 31 THEN 'presupuestos'
      WHEN 32 THEN 'recursos-humanos' ELSE NULL
    END;
    IF v_rol IS NOT NULL THEN
      FOR v_uid IN SELECT id FROM usuarios WHERE rol = v_rol LIMIT 20
      LOOP
        INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
        VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
      END LOOP;
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM user_notifications WHERE reclamo_id = v_id) THEN
    FOR v_uid IN SELECT id FROM usuarios WHERE rol IN ('administracion', 'mostrador', 'gerencia') LIMIT 20
    LOOP
      INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
      VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
    END LOOP;
  END IF;

  RETURN jsonb_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_reclamo_atencion(p_cliente_nombre text, p_cliente_email text, p_descripcion text, p_prioridad text DEFAULT 'media'::text, p_estado text DEFAULT 'nuevo'::text, p_sector_id integer DEFAULT NULL::integer, p_cliente_telefono text DEFAULT NULL::text, p_numero_op text DEFAULT NULL::text, p_foto_producto_url text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_desc_corta text;
  v_cliente_label text;
  v_titulo text;
  v_desc text;
  v_rol text;
  v_uid int;
BEGIN
  INSERT INTO atencion_reclamos (cliente_nombre, cliente_email, cliente_telefono, descripcion, prioridad, estado, sector_id, numero_op, foto_producto_url)
  VALUES (p_cliente_nombre, p_cliente_email, p_cliente_telefono, p_descripcion, p_prioridad, p_estado, p_sector_id, p_numero_op, p_foto_producto_url)
  RETURNING id INTO v_id;

  v_cliente_label := COALESCE(NULLIF(trim(p_cliente_nombre), ''), NULLIF(trim(p_cliente_email), ''), NULLIF(trim(p_cliente_telefono), ''), 'Cliente');
  v_desc_corta := LEFT(p_descripcion, 80);
  IF LENGTH(p_descripcion) > 80 THEN v_desc_corta := v_desc_corta || '...'; END IF;
  v_titulo := '📋 Nuevo reclamo';
  v_desc := v_cliente_label || ': ' || v_desc_corta;

  IF p_sector_id IS NOT NULL THEN
    v_rol := CASE p_sector_id
      WHEN 1 THEN 'diseno' WHEN 2 THEN 'imprenta' WHEN 3 THEN 'taller-grafico'
      WHEN 4 THEN 'instalaciones' WHEN 5 THEN 'metalurgica' WHEN 6 THEN 'mostrador'
      WHEN 7 THEN 'caja' WHEN 30 THEN 'asesor-tecnico' WHEN 31 THEN 'presupuestos'
      WHEN 32 THEN 'recursos-humanos' ELSE NULL
    END;
    IF v_rol IS NOT NULL THEN
      FOR v_uid IN SELECT id FROM usuarios WHERE rol = v_rol LIMIT 20
      LOOP
        INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
        VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
      END LOOP;
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM user_notifications WHERE reclamo_id = v_id) THEN
    FOR v_uid IN SELECT id FROM usuarios WHERE rol IN ('administracion', 'mostrador', 'gerencia') LIMIT 20
    LOOP
      INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
      VALUES (v_uid, v_titulo, v_desc, 'warning', v_id, false);
    END LOOP;
  END IF;

  RETURN jsonb_build_object('id', v_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_seguimiento_venta(p_id_oportunidad integer, p_tipo_seguimiento character varying, p_descripcion text, p_proxima_accion text DEFAULT NULL::text, p_fecha_proxima_accion date DEFAULT NULL::date, p_id_usuario integer DEFAULT NULL::integer, p_nombre_usuario character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_desc text := COALESCE(p_descripcion, '');
BEGIN
  INSERT INTO public.seguimientos_venta (
    id_oportunidad, tipo_seguimiento, descripcion, notas,
    proxima_accion, fecha_proxima_accion, id_usuario, nombre_usuario
  ) VALUES (
    p_id_oportunidad, p_tipo_seguimiento, v_desc, v_desc,
    p_proxima_accion, p_fecha_proxima_accion,
    COALESCE(p_id_usuario, 0), COALESCE(p_nombre_usuario, 'Sistema')
  ) RETURNING id INTO v_id;

  RETURN json_build_object('success', true, 'data', json_build_object('id', v_id));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_sesion_qr_upload_totem()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  v_exp timestamptz := now() + interval '20 minutes';
BEGIN
  INSERT INTO public.totem_qr_upload_sessions (expires_at)
  VALUES (v_exp)
  RETURNING id INTO v_id;

  RETURN json_build_object(
    'session_id', v_id,
    'expires_at', v_exp
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_solicitud_alta_cliente(p_nombre text, p_apellido text, p_dni_cuit text, p_telefono text, p_direccion text, p_email text, p_condicion_iva text, p_razon_social text DEFAULT NULL::text, p_observaciones text DEFAULT NULL::text, p_honeypot text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_iva text;
  v_doc text := public.solo_digitos(p_dni_cuit);
  v_tel text := public.solo_digitos(p_telefono);
  v_email text := lower(trim(COALESCE(p_email, '')));
BEGIN
  -- Bot: campo oculto completado → se descarta en silencio.
  IF NULLIF(trim(COALESCE(p_honeypot, '')), '') IS NOT NULL THEN
    RETURN 0;
  END IF;

  IF NULLIF(trim(COALESCE(p_nombre, '')), '') IS NULL OR NULLIF(trim(COALESCE(p_apellido, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Nombre y apellido son obligatorios';
  END IF;
  IF length(v_doc) NOT IN (7, 8, 11) THEN
    RAISE EXCEPTION 'El DNI debe tener 7 u 8 dígitos y el CUIT/CUIL 11';
  END IF;
  IF length(v_tel) < 8 THEN
    RAISE EXCEPTION 'El teléfono debe tener al menos 8 dígitos';
  END IF;
  IF NULLIF(trim(COALESCE(p_direccion, '')), '') IS NULL THEN
    RAISE EXCEPTION 'El domicilio es obligatorio';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'El email no es válido';
  END IF;
  v_iva := public.normalizar_condicion_iva_cliente(p_condicion_iva);
  IF v_iva IS NULL THEN
    RAISE EXCEPTION 'Elegí la condición frente al IVA';
  END IF;
  IF v_iva IN ('Responsable Inscripto', 'Monotributista', 'Exento') AND length(v_doc) <> 11 THEN
    RAISE EXCEPTION 'Para % hace falta el CUIT (11 dígitos)', v_iva;
  END IF;
  IF length(trim(p_nombre)) > 120 OR length(trim(p_apellido)) > 120 OR length(trim(p_direccion)) > 300
     OR length(COALESCE(p_observaciones, '')) > 1000 OR length(COALESCE(p_razon_social, '')) > 200 THEN
    RAISE EXCEPTION 'Algún dato es demasiado largo';
  END IF;

  -- Límite: 3 por email o teléfono por hora.
  IF (
    SELECT count(*) FROM public.solicitudes_alta_cliente s
    WHERE s.created_at > now() - interval '1 hour'
      AND (lower(s.email) = v_email OR public.solo_digitos(s.telefono) = v_tel)
  ) >= 3 THEN
    RAISE EXCEPTION 'Ya recibimos tu solicitud. Si necesitás corregir algo, escribinos.';
  END IF;

  INSERT INTO public.solicitudes_alta_cliente (
    nombre, apellido, dni_cuit, telefono, direccion, email, condicion_iva, razon_social, observaciones
  ) VALUES (
    trim(p_nombre), trim(p_apellido), v_doc, trim(p_telefono), trim(p_direccion), v_email, v_iva,
    NULLIF(trim(COALESCE(p_razon_social, '')), ''), NULLIF(trim(COALESCE(p_observaciones, '')), '')
  ) RETURNING id INTO v_id;

  -- Aviso al personal que da de alta clientes.
  INSERT INTO public.user_notifications (user_id, title, description, type, is_read, origen, related_id)
  SELECT
    u.id,
    'Nueva solicitud de alta de cliente',
    trim(p_nombre) || ' ' || trim(p_apellido) || ' · ' || v_iva || ' · ' || v_doc,
    'info',
    false,
    'solicitud_alta_cliente',
    'solicitud-alta-cliente:' || v_id
  FROM public.usuarios u
  WHERE COALESCE(u.activo, true) = true
    AND u.rol = ANY (ARRAY[
      'administracion',
      'admin',
      'gerencia',
      'presupuestos',
      'mostrador',
      'caja'
    ]);

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_solicitud_he(p_id_usuario integer, p_fecha date, p_tipo text, p_horas numeric, p_observaciones text, p_adjuntos jsonb DEFAULT '[]'::jsonb)
 RETURNS rrhh_solicitudes_he
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.rrhh_solicitudes_he;
BEGIN
  IF p_id_usuario IS NULL OR p_id_usuario <= 0 THEN
    RAISE EXCEPTION 'Usuario inválido';
  END IF;
  IF p_fecha IS NULL THEN
    RAISE EXCEPTION 'Indicá la fecha de las horas extra';
  END IF;
  IF p_tipo NOT IN ('horas_extra_50', 'horas_extra_100') THEN
    RAISE EXCEPTION 'Tipo inválido (50%% o 100%%)';
  END IF;
  IF p_horas IS NULL OR p_horas <= 0 OR p_horas > 24 THEN
    RAISE EXCEPTION 'La cantidad de horas debe ser entre 0 y 24';
  END IF;
  IF p_observaciones IS NULL OR btrim(p_observaciones) = '' THEN
    RAISE EXCEPTION 'Escribí un breve motivo o detalle';
  END IF;

  INSERT INTO public.rrhh_solicitudes_he (
    id_usuario, fecha, tipo, horas, observaciones, adjuntos
  ) VALUES (
    p_id_usuario,
    p_fecha,
    p_tipo,
    round(p_horas, 2),
    btrim(p_observaciones),
    COALESCE(p_adjuntos, '[]'::jsonb)
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_solicitud_impresion_totem(p_cliente_nombre character varying, p_cliente_dni character varying, p_cliente_telefono character varying, p_cantidad_hojas integer, p_tipo_impresion character varying, p_origen_archivo character varying, p_archivo_url text, p_archivo_nombre character varying, p_orden_id integer DEFAULT NULL::integer, p_numero_op character varying DEFAULT NULL::character varying, p_valor_total numeric DEFAULT NULL::numeric, p_id_vendedor integer DEFAULT 1, p_nombre_vendedor character varying DEFAULT 'Totem autoservicio'::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
  v_id_venta integer;
  v_numero_venta varchar(50);
  v_valor numeric(10, 2);
  v_titulo text := 'Tótem: nueva solicitud de impresión';
  v_desc text;
  v_user record;
  v_obs_venta text;
BEGIN
  v_valor := COALESCE(p_valor_total, 0)::numeric(10, 2);
  IF v_valor < 0.01 THEN
    v_valor := 0.01;
  END IF;

  v_numero_venta := 'VENT-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(
    (coalesce((SELECT max(id) FROM public.ventas), 0) + 1)::text,
    4,
    '0'
  );

  v_obs_venta :=
    'Venta generada desde tótem (impresión). Solicitud se crea al confirmar el pedido.' || E'\n' ||
    'Hojas: ' || p_cantidad_hojas::text || ' | Tipo: ' || trim(p_tipo_impresion) || E'\n' ||
    'Archivo: ' || trim(p_archivo_nombre) || E'\n' ||
    'Link archivo: ' || trim(p_archivo_url);

  INSERT INTO public.ventas (
    numero_venta,
    id_oportunidad,
    cliente_nombre,
    cliente_telefono,
    cliente_email,
    cliente_dni_cuit,
    cliente_empresa,
    cliente_direccion,
    id_op,
    numero_op,
    valor_total,
    metodo_pago,
    estado_pago,
    fecha_venta,
    id_vendedor,
    nombre_vendedor,
    observaciones
  )
  VALUES (
    v_numero_venta,
    NULL,
    trim(p_cliente_nombre),
    trim(p_cliente_telefono),
    NULL,
    trim(p_cliente_dni),
    NULL,
    NULL,
    p_orden_id,
    NULLIF(trim(coalesce(p_numero_op, '')), ''),
    v_valor,
    'Mercado Pago',
    'Pendiente',
    CURRENT_DATE,
    p_id_vendedor,
    trim(p_nombre_vendedor),
    v_obs_venta
  )
  RETURNING id INTO v_id_venta;

  INSERT INTO public.ventas_items (
    id_venta,
    id_articulo_stock,
    codigo_articulo,
    descripcion,
    cantidad,
    precio_unitario,
    precio_total,
    descuento,
    observaciones
  ) VALUES (
    v_id_venta,
    NULL,
    'TOTEM-IMP',
    'Impresión tótem — ' || trim(p_tipo_impresion) || ' (' || greatest(1, p_cantidad_hojas)::text || ' hojas). Origen: ' || trim(p_origen_archivo) || '. Archivo: ' || trim(p_archivo_nombre),
    1,
    v_valor,
    v_valor,
    0,
    'Generado automáticamente con la solicitud del tótem.'
  );

  UPDATE public.ventas v
  SET
    valor_total = (
      SELECT COALESCE(SUM(vi.precio_total), 0)
      FROM public.ventas_items vi
      WHERE vi.id_venta = v.id
    ),
    updated_at = now()
  WHERE v.id = v_id_venta;

  INSERT INTO public.totem_impresion_solicitudes (
    cliente_nombre,
    cliente_dni,
    cliente_telefono,
    cantidad_hojas,
    tipo_impresion,
    origen_archivo,
    archivo_url,
    archivo_nombre,
    orden_id,
    numero_op,
    id_venta
  )
  VALUES (
    trim(p_cliente_nombre),
    trim(p_cliente_dni),
    trim(p_cliente_telefono),
    p_cantidad_hojas,
    trim(p_tipo_impresion),
    trim(p_origen_archivo),
    trim(p_archivo_url),
    trim(p_archivo_nombre),
    p_orden_id,
    NULLIF(trim(coalesce(p_numero_op, '')), ''),
    v_id_venta
  )
  RETURNING id INTO v_id;

  v_desc :=
    'Cliente: ' || trim(p_cliente_nombre) || E'\n' ||
    'DNI/CUIT: ' || trim(p_cliente_dni) || ' | Tel: ' || trim(p_cliente_telefono) || E'\n' ||
    'Hojas: ' || p_cantidad_hojas::text || ' | Tipo: ' || trim(p_tipo_impresion) ||
    ' | Origen archivo: ' || trim(p_origen_archivo) || E'\n' ||
    'Archivo: ' || trim(p_archivo_nombre) || E'\n' ||
    'Descargar: ' || trim(p_archivo_url) || E'\n' ||
    'Solicitud tótem #' || v_id::text || E'\n' ||
    'Venta CRM: ' || v_numero_venta || ' (id ' || v_id_venta::text || ') — $' || trim(to_char(v_valor, 'FM999999990.00')) || E'\n' ||
    'Pago: pendiente (Mercado Pago en caja).';

  FOR v_user IN
    SELECT id FROM public.usuarios
    WHERE rol IN ('imprenta', 'mostrador', 'caja')
  LOOP
    INSERT INTO public.user_notifications (
      user_id,
      title,
      description,
      type,
      is_read,
      orden_id
    ) VALUES (
      v_user.id,
      v_titulo,
      v_desc,
      'info',
      false,
      p_orden_id
    );
  END LOOP;

  RETURN json_build_object(
    'solicitud_id', v_id,
    'id', v_id,
    'venta_id', v_id_venta,
    'numero_venta', v_numero_venta,
    'valor_total', v_valor
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_solicitud_permiso(p_id_usuario integer, p_tipo_solicitud character varying, p_titulo character varying, p_descripcion text DEFAULT NULL::text, p_fecha_solicitud date DEFAULT NULL::date, p_fecha_inicio date DEFAULT NULL::date, p_fecha_fin date DEFAULT NULL::date, p_dias_solicitados integer DEFAULT NULL::integer, p_observaciones text DEFAULT NULL::text, p_archivo_adjunto_url text DEFAULT NULL::text)
 RETURNS solicitudes_permisos
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_solicitud_id integer;
  v_dias integer;
  v_result public.solicitudes_permisos;
BEGIN
  -- Calcular días si se proporcionan fechas
  IF p_fecha_inicio IS NOT NULL AND p_fecha_fin IS NOT NULL THEN
    v_dias := p_fecha_fin - p_fecha_inicio + 1;
  ELSE
    v_dias := p_dias_solicitados;
  END IF;

  INSERT INTO public.solicitudes_permisos (
    id_usuario, tipo_solicitud, titulo, descripcion, fecha_solicitud,
    fecha_inicio, fecha_fin, dias_solicitados, observaciones, archivo_adjunto_url
  )
  VALUES (
    p_id_usuario, p_tipo_solicitud, p_titulo, p_descripcion,
    COALESCE(p_fecha_solicitud, CURRENT_DATE),
    p_fecha_inicio, p_fecha_fin, v_dias, p_observaciones, p_archivo_adjunto_url
  )
  RETURNING id INTO v_solicitud_id;

  SELECT * INTO v_result FROM public.solicitudes_permisos WHERE id = v_solicitud_id;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_sub_tareas_automaticas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- ⚠️ CRÍTICO: Solo crear sub-tareas para fichas ORIGINALES
  -- Las fichas duplicadas NO deben tener sub-tareas propias
  -- porque ya están representadas por la ficha original
  IF NEW.es_duplicado = false 
     AND NEW.sectores IS NOT NULL 
     AND array_length(NEW.sectores, 1) > 1 THEN
    
    -- Solo crear sub-tareas si la ficha original tiene múltiples sectores
    -- Las sub-tareas se crean para la ficha original, no para las duplicadas
    -- (Las fichas duplicadas ya representan cada sector)
    
    -- Verificar si ya existen sub-tareas para esta orden
    IF NOT EXISTS (
      SELECT 1 FROM public.tareas
      WHERE id_orden = NEW.id
        AND es_sub_tarea = true
    ) THEN
      -- Crear sub-tareas solo para la ficha original
      -- Esto se puede hacer si es necesario, pero normalmente
      -- las fichas duplicadas ya cubren cada sector
      RAISE NOTICE '✅ Ficha original creada (ID: %, OP: %) - Sub-tareas no necesarias (fichas duplicadas cubren sectores)', 
        NEW.id, NEW.numero_op;
    END IF;
  ELSE
    -- Ficha duplicada o con un solo sector: no crear sub-tareas
    IF NEW.es_duplicado = true THEN
      RAISE NOTICE '⏭️ Ficha duplicada (ID: %, OP: %) - No crear sub-tareas', 
        NEW.id, NEW.numero_op;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_totem_impresion_checkout(p_payload jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  v_amount numeric(10, 2);
BEGIN
  IF p_payload IS NULL OR p_payload = '{}'::jsonb THEN
    RETURN json_build_object('ok', false, 'error', 'Payload vacío');
  END IF;

  v_amount := coalesce((p_payload ->> 'valor_total')::numeric, 0);
  IF v_amount < 1 THEN
    RETURN json_build_object('ok', false, 'error', 'El monto debe ser al menos $1');
  END IF;

  IF coalesce(trim(p_payload ->> 'cliente_nombre'), '') = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Falta nombre del cliente');
  END IF;

  IF coalesce(trim(p_payload ->> 'archivo_url'), '') = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Falta archivo');
  END IF;

  INSERT INTO public.totem_impresion_checkouts (payload, amount)
  VALUES (p_payload, v_amount)
  RETURNING id INTO v_id;

  RETURN json_build_object('ok', true, 'checkout_id', v_id, 'amount', v_amount);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_usuario(p_nombre text, p_password text, p_rol text, p_actor_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  new_user_id integer;
  password_hash text;
  autentificacion_exists boolean;
  trimmed_password text;
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_usuarios(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para crear usuarios';
  END IF;

  IF NOT public.actor_puede_asignar_rol(p_actor_id, p_rol) THEN
    RAISE EXCEPTION 'No autorizado para asignar el rol %', p_rol;
  END IF;

  IF p_rol NOT IN (
    'administracion',
    'gerencia',
    'recursos-humanos',
    'diseno',
    'imprenta',
    'taller-grafico',
    'instalaciones',
    'metalurgica',
    'caja',
    'mostrador',
    'compras',
    'asesor-tecnico',
    'presupuestos'
  ) THEN
    RAISE EXCEPTION 'Rol inválido: %', p_rol;
  END IF;

  IF trim(p_nombre) = '' THEN
    RAISE EXCEPTION 'El nombre de usuario no puede estar vacío';
  END IF;

  trimmed_password := trim(p_password);

  IF length(trimmed_password) < 6 THEN
    RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE lower(u.nombre) = lower(trim(p_nombre))
  ) THEN
    RAISE EXCEPTION 'El usuario "%" ya existe', trim(p_nombre);
  END IF;

  SELECT EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'autentificacion'
  ) INTO autentificacion_exists;

  IF autentificacion_exists THEN
    IF EXISTS (
      SELECT 1 FROM public.autentificacion a
      WHERE lower(a.nombre) = lower(trim(p_nombre))
    ) THEN
      RAISE EXCEPTION 'El usuario "%" ya existe en autentificacion', trim(p_nombre);
    END IF;
  END IF;

  password_hash := crypt(trimmed_password, gen_salt('bf'));

  INSERT INTO public.usuarios (nombre, password_hash, rol)
  VALUES (trim(p_nombre), password_hash, p_rol)
  RETURNING public.usuarios.id INTO new_user_id;

  IF autentificacion_exists THEN
    BEGIN
      EXECUTE format('
        INSERT INTO public.autentificacion (nombre, password_hash, rol)
        VALUES (%L, %L, %L)
        ON CONFLICT (nombre) DO UPDATE
        SET password_hash = EXCLUDED.password_hash,
            rol = EXCLUDED.rol
      ', trim(p_nombre), password_hash, p_rol);
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'No se pudo sincronizar con autentificacion: %', SQLERRM;
    END;
  END IF;

  RETURN QUERY
  SELECT
    new_user_id AS id,
    trim(p_nombre) AS nombre,
    p_rol AS rol;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_venta_desde_oportunidad(p_id_oportunidad integer, p_id_op integer, p_numero_op character varying, p_valor_total numeric, p_id_vendedor integer, p_nombre_vendedor character varying, p_metodo_pago character varying DEFAULT NULL::character varying, p_estado_pago character varying DEFAULT 'Pendiente'::character varying, p_fecha_venta date DEFAULT CURRENT_DATE, p_observaciones text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_numero_venta varchar(50);
  v_opp public.oportunidades_venta%ROWTYPE;
BEGIN
  SELECT * INTO v_opp FROM public.oportunidades_venta WHERE id = p_id_oportunidad;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Oportunidad no encontrada');
  END IF;

  v_numero_venta := 'VENT-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
    (COALESCE((SELECT MAX(id) FROM public.ventas), 0) + 1)::text, 4, '0'
  );

  INSERT INTO public.ventas (
    numero_venta, id_oportunidad, id_cliente,
    cliente_nombre, cliente_telefono, cliente_email, cliente_dni_cuit,
    cliente_empresa, cliente_direccion, id_op, numero_op, valor_total,
    metodo_pago, estado_pago, fecha_venta, id_vendedor, nombre_vendedor, observaciones
  ) VALUES (
    v_numero_venta, p_id_oportunidad, v_opp.id_cliente,
    v_opp.cliente_nombre, v_opp.cliente_telefono, v_opp.cliente_email, v_opp.cliente_dni_cuit,
    v_opp.cliente_empresa, v_opp.cliente_direccion, p_id_op, p_numero_op, p_valor_total,
    p_metodo_pago, COALESCE(p_estado_pago, 'Pendiente'), COALESCE(p_fecha_venta, CURRENT_DATE),
    p_id_vendedor, p_nombre_vendedor, p_observaciones
  ) RETURNING id INTO v_id;

  UPDATE public.oportunidades_venta
  SET etapa = 'Cerrado', id_op = p_id_op, numero_op = p_numero_op, updated_at = now()
  WHERE id = p_id_oportunidad;

  RETURN json_build_object(
    'success', true,
    'data', json_build_object('id', v_id, 'numero_venta', v_numero_venta)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_venta_desde_pedido_cliente(p_id_pedido integer, p_id_vendedor integer DEFAULT NULL::integer, p_nombre_vendedor character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  pedido_record RECORD;
  cliente_record RECORD;
  item_record RECORD;
  v_id_venta integer;
  v_numero_venta varchar(50);
  v_id_vendedor integer;
  v_nombre_vendedor varchar(255);
  v_cliente_nombre varchar(255);
  v_canal text;
BEGIN
  SELECT * INTO pedido_record
  FROM public.pedidos_clientes pc
  WHERE pc.id = p_id_pedido;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Pedido no encontrado');
  END IF;

  IF COALESCE(pedido_record.tipo_intencion, 'compra') <> 'compra' THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Solo los pedidos tipo compra generan venta automática'
    );
  END IF;

  IF pedido_record.id_venta_asociada IS NOT NULL THEN
    SELECT v.id, v.numero_venta
    INTO v_id_venta, v_numero_venta
    FROM public.ventas v
    WHERE v.id = pedido_record.id_venta_asociada;

    RETURN json_build_object(
      'success', true,
      'data', json_build_object('id', v_id_venta, 'numero_venta', v_numero_venta, 'ya_existia', true)
    );
  END IF;

  SELECT * INTO cliente_record
  FROM public.clientes c
  WHERE c.id = pedido_record.id_cliente;

  v_cliente_nombre := COALESCE(
    NULLIF(trim(cliente_record.empresa), ''),
    trim(COALESCE(cliente_record.nombre, '') || ' ' || COALESCE(cliente_record.apellido, ''))
  );
  IF v_cliente_nombre = '' OR v_cliente_nombre IS NULL THEN
    v_cliente_nombre := 'Cliente #' || pedido_record.id_cliente::text;
  END IF;

  v_id_vendedor := p_id_vendedor;
  v_nombre_vendedor := NULLIF(trim(p_nombre_vendedor), '');

  IF v_id_vendedor IS NULL THEN
    SELECT u.id, u.nombre::varchar(255)
    INTO v_id_vendedor, v_nombre_vendedor
    FROM public.usuarios u
    WHERE COALESCE(u.activo, true) = true
    ORDER BY
      CASE
        WHEN lower(COALESCE(u.nombre, '')) LIKE '%portal%' THEN 0
        WHEN lower(COALESCE(u.rol, '')) LIKE '%mostrador%' THEN 1
        ELSE 2
      END,
      u.id
    LIMIT 1;
  END IF;

  IF v_id_vendedor IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'No hay usuario vendedor para registrar la venta');
  END IF;

  IF v_nombre_vendedor IS NULL THEN
    SELECT u.nombre::varchar(255) INTO v_nombre_vendedor
    FROM public.usuarios u
    WHERE u.id = v_id_vendedor;
  END IF;

  v_canal := CASE
    WHEN pedido_record.observaciones_cliente ILIKE '%tótem%' OR pedido_record.observaciones_cliente ILIKE '%totem%'
      THEN 'tótem'
    ELSE 'portal cliente'
  END;

  v_numero_venta := 'VENT-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
    (COALESCE((SELECT MAX(v.id) FROM public.ventas v), 0) + 1)::text,
    4,
    '0'
  );

  INSERT INTO public.ventas (
    numero_venta,
    id_cliente,
    id_pedido_cliente,
    cliente_nombre,
    cliente_telefono,
    cliente_email,
    cliente_dni_cuit,
    cliente_empresa,
    cliente_direccion,
    id_op,
    numero_op,
    valor_total,
    metodo_pago,
    estado_pago,
    fecha_venta,
    id_vendedor,
    nombre_vendedor,
    observaciones
  ) VALUES (
    v_numero_venta,
    pedido_record.id_cliente,
    p_id_pedido,
    v_cliente_nombre,
    cliente_record.telefono,
    cliente_record.email,
    cliente_record.dni_cuit,
    cliente_record.empresa,
    cliente_record.direccion,
    NULL,
    NULL,
    COALESCE(pedido_record.precio_total, 0),
    'Otro',
    'Pendiente',
    CURRENT_DATE,
    v_id_vendedor,
    COALESCE(v_nombre_vendedor, 'Portal'),
    'Venta ' || v_canal || ' · Pedido ' || pedido_record.numero_pedido
  )
  RETURNING id INTO v_id_venta;

  FOR item_record IN
    SELECT
      i.cantidad,
      i.precio_unitario,
      i.precio_total,
      i.descripcion_personalizada,
      a.nombre AS nombre_articulo,
      a.codigo AS codigo_articulo,
      a.id_articulo_stock
    FROM public.pedidos_clientes_items i
    JOIN public.articulos_empresa a ON a.id = i.id_articulo
    WHERE i.id_pedido = p_id_pedido
  LOOP
    INSERT INTO public.ventas_items (
      id_venta,
      id_articulo_stock,
      codigo_articulo,
      descripcion,
      cantidad,
      precio_unitario,
      precio_total,
      observaciones
    ) VALUES (
      v_id_venta,
      item_record.id_articulo_stock,
      item_record.codigo_articulo,
      COALESCE(
        NULLIF(trim(item_record.descripcion_personalizada), ''),
        item_record.nombre_articulo
      ),
      item_record.cantidad,
      item_record.precio_unitario,
      item_record.precio_total,
      'Pedido ' || pedido_record.numero_pedido
    );
  END LOOP;

  UPDATE public.ventas v
  SET valor_total = COALESCE((
      SELECT SUM(vi.precio_total) FROM public.ventas_items vi WHERE vi.id_venta = v_id_venta
    ), 0),
    updated_at = now()
  WHERE v.id = v_id_venta;

  UPDATE public.pedidos_clientes pc
  SET id_venta_asociada = v_id_venta
  WHERE pc.id = p_id_pedido;

  RETURN json_build_object(
    'success', true,
    'data', json_build_object('id', v_id_venta, 'numero_venta', v_numero_venta, 'ya_existia', false)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crear_venta_directa(p_cliente_nombre character varying, p_valor_total numeric, p_id_vendedor integer, p_nombre_vendedor character varying, p_cliente_telefono character varying DEFAULT NULL::character varying, p_cliente_email character varying DEFAULT NULL::character varying, p_cliente_dni_cuit character varying DEFAULT NULL::character varying, p_cliente_empresa character varying DEFAULT NULL::character varying, p_cliente_direccion text DEFAULT NULL::text, p_metodo_pago character varying DEFAULT NULL::character varying, p_estado_pago character varying DEFAULT 'Pendiente'::character varying, p_fecha_venta date DEFAULT NULL::date, p_observaciones text DEFAULT NULL::text, p_id_cliente integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_numero_venta varchar(50);
  v_result json;
  v_fecha date;
BEGIN
  v_fecha := COALESCE(p_fecha_venta, CURRENT_DATE);

  v_numero_venta := 'VENT-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(
    (COALESCE((SELECT MAX(id) FROM public.ventas), 0) + 1)::text,
    4,
    '0'
  );

  INSERT INTO public.ventas (
    numero_venta,
    id_oportunidad,
    id_cliente,
    cliente_nombre,
    cliente_telefono,
    cliente_email,
    cliente_dni_cuit,
    cliente_empresa,
    cliente_direccion,
    id_op,
    numero_op,
    valor_total,
    metodo_pago,
    estado_pago,
    fecha_venta,
    id_vendedor,
    nombre_vendedor,
    observaciones
  ) VALUES (
    v_numero_venta,
    NULL,
    p_id_cliente,
    p_cliente_nombre,
    p_cliente_telefono,
    p_cliente_email,
    p_cliente_dni_cuit,
    p_cliente_empresa,
    p_cliente_direccion,
    NULL,
    NULL,
    p_valor_total,
    p_metodo_pago,
    p_estado_pago,
    v_fecha,
    p_id_vendedor,
    p_nombre_vendedor,
    p_observaciones
  ) RETURNING id INTO v_id;

  SELECT json_build_object(
    'success', true,
    'data', json_build_object(
      'id', v_id,
      'numero_venta', v_numero_venta
    )
  ) INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.create_orden_with_contact(p_numero_op character varying, p_cliente character varying, p_descripcion text DEFAULT NULL::text, p_estado character varying DEFAULT 'Pendiente'::character varying, p_prioridad character varying DEFAULT 'Normal'::character varying, p_fecha_entrega date DEFAULT CURRENT_DATE, p_operario_asignado character varying DEFAULT NULL::character varying, p_complejidad text DEFAULT 'Media'::text, p_sector text DEFAULT 'Diseño Gráfico'::text, p_sectores text[] DEFAULT NULL::text[], p_sector_inicial text DEFAULT NULL::text, p_materiales text DEFAULT NULL::text, p_nombre_creador character varying DEFAULT NULL::character varying, p_telefono_cliente text DEFAULT NULL::text, p_email_cliente text DEFAULT NULL::text, p_direccion_cliente text DEFAULT NULL::text, p_whatsapp_link text DEFAULT NULL::text, p_ubicacion_link text DEFAULT NULL::text, p_drive_link text DEFAULT NULL::text, p_foto_url text DEFAULT NULL::text, p_dni_cuit character varying DEFAULT NULL::character varying, p_etiquetas text[] DEFAULT NULL::text[], p_brief_publico text DEFAULT NULL::text, p_objetivo_proyecto text DEFAULT NULL::text, p_publico_objetivo text DEFAULT NULL::text, p_estilo_diseno text DEFAULT NULL::text, p_referencias text DEFAULT NULL::text, p_deadline_brief date DEFAULT NULL::date, p_es_ficha_no_op boolean DEFAULT false, p_planilla_preliminar boolean DEFAULT false, p_ficha_tecnica_pdf_url text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_new_id integer;
  v_sector_final text;
  v_sector_inicial_final text;
  etiqueta_item text;
  v_numero_op text;
  v_raw text;
  v_upper text;
  v_usa_correlativo_ficha boolean;
BEGIN
  v_raw := trim(COALESCE(p_numero_op, ''));
  v_upper := upper(v_raw);
  v_usa_correlativo_ficha :=
    COALESCE(p_es_ficha_no_op, false)
    OR (
      v_upper ~ '^FICHA'
      AND v_upper !~ '^FICHA-[0-9]+$'
    );

  IF v_usa_correlativo_ficha THEN
    v_numero_op := next_numero_ficha_no_op();
  ELSE
    v_numero_op := v_raw;
    IF v_numero_op IS NULL OR v_numero_op = '' THEN
      RAISE EXCEPTION 'p_numero_op es requerido';
    END IF;
  END IF;

  IF p_sectores IS NOT NULL AND array_length(p_sectores, 1) > 0 THEN
    v_sector_final := p_sectores[1];
    v_sector_inicial_final := COALESCE(p_sector_inicial, p_sectores[1]);
  ELSE
    v_sector_final := COALESCE(p_sector, 'Diseño Gráfico');
    v_sector_inicial_final := COALESCE(p_sector_inicial, v_sector_final);
  END IF;

  INSERT INTO public.ordenes_trabajo (
    numero_op,
    cliente,
    dni_cuit,
    descripcion,
    estado,
    prioridad,
    fecha_entrega,
    operario_asignado,
    complejidad,
    sector,
    sectores,
    sector_inicial,
    materiales,
    nombre_creador,
    foto_url,
    telefono_cliente,
    email_cliente,
    direccion_cliente,
    whatsapp_link,
    ubicacion_link,
    drive_link,
    etiquetas,
    brief_publico,
    objetivo_proyecto,
    publico_objetivo,
    estilo_diseno,
    referencias,
    deadline_brief,
    es_ficha_no_op,
    planilla_preliminar,
    ficha_tecnica_pdf_url
  )
  VALUES (
    v_numero_op,
    p_cliente,
    p_dni_cuit,
    p_descripcion,
    p_estado,
    p_prioridad,
    p_fecha_entrega,
    p_operario_asignado,
    p_complejidad,
    v_sector_final,
    p_sectores,
    v_sector_inicial_final,
    p_materiales,
    p_nombre_creador,
    p_foto_url,
    p_telefono_cliente,
    p_email_cliente,
    p_direccion_cliente,
    p_whatsapp_link,
    p_ubicacion_link,
    p_drive_link,
    p_etiquetas,
    p_brief_publico,
    p_objetivo_proyecto,
    p_publico_objetivo,
    p_estilo_diseno,
    p_referencias,
    p_deadline_brief,
    v_usa_correlativo_ficha,
    p_planilla_preliminar,
    p_ficha_tecnica_pdf_url
  )
  RETURNING id INTO v_new_id;

  IF p_etiquetas IS NOT NULL AND array_length(p_etiquetas, 1) > 0 THEN
    FOREACH etiqueta_item IN ARRAY p_etiquetas
    LOOP
      IF etiqueta_item IS NOT NULL AND trim(etiqueta_item) != '' THEN
        PERFORM public.agregar_etiqueta_disponible(etiqueta_item);
      END IF;
    END LOOP;
  END IF;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.dar_de_baja_usuario(p_id integer, p_fecha_desvinculacion date, p_motivo text, p_tipo_desvinculacion text, p_observaciones_finales text, p_adjuntos jsonb, p_registrado_por integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  usuario_existente record;
  autentificacion_exists boolean;
  v_motivo text;
  v_tipo text;
  v_obs text;
  v_adj jsonb;
  v_log_id bigint;
BEGIN
  IF p_registrado_por IS NULL OR NOT public.actor_puede_gestionar_usuarios(p_registrado_por) THEN
    RAISE EXCEPTION 'No autorizado para dar de baja usuarios';
  END IF;

  IF p_registrado_por = p_id THEN
    RAISE EXCEPTION 'No podés darte de baja a vos mismo';
  END IF;

  v_motivo := trim(COALESCE(p_motivo, ''));
  IF length(v_motivo) < 5 THEN
    RAISE EXCEPTION 'El motivo de baja es obligatorio (mínimo 5 caracteres)';
  END IF;

  v_tipo := trim(COALESCE(p_tipo_desvinculacion, ''));
  IF length(v_tipo) < 2 THEN
    RAISE EXCEPTION 'El tipo de desvinculación es obligatorio';
  END IF;

  IF p_fecha_desvinculacion IS NULL THEN
    RAISE EXCEPTION 'La fecha de desvinculación es obligatoria';
  END IF;

  SELECT * INTO usuario_existente
  FROM public.usuarios
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario con ID % no encontrado', p_id;
  END IF;

  IF COALESCE(usuario_existente.activo, true) = false THEN
    RAISE EXCEPTION 'El colaborador ya figura como personal de baja';
  END IF;

  IF usuario_existente.rol = 'administracion' THEN
    RAISE EXCEPTION 'No se puede dar de baja un usuario con rol administración';
  END IF;

  v_obs := NULLIF(trim(COALESCE(p_observaciones_finales, '')), '');
  v_adj := COALESCE(p_adjuntos, '[]'::jsonb);
  IF jsonb_typeof(v_adj) IS DISTINCT FROM 'array' THEN
    v_adj := '[]'::jsonb;
  END IF;

  INSERT INTO public.usuarios_bajas_log (
    id_usuario,
    nombre_snapshot,
    motivo,
    registrado_por,
    fecha_desvinculacion,
    tipo_desvinculacion,
    observaciones_finales,
    adjuntos,
    rol_snapshot
  )
  VALUES (
    p_id,
    usuario_existente.nombre,
    v_motivo,
    p_registrado_por,
    p_fecha_desvinculacion,
    v_tipo,
    v_obs,
    v_adj,
    usuario_existente.rol
  )
  RETURNING id INTO v_log_id;

  UPDATE public.usuarios
  SET activo = false
  WHERE id = p_id;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'autentificacion'
  ) INTO autentificacion_exists;

  IF autentificacion_exists THEN
    BEGIN
      EXECUTE format(
        'DELETE FROM public.autentificacion WHERE nombre = %L',
        usuario_existente.nombre
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'No se pudo eliminar de autentificacion: %', SQLERRM;
    END;
  END IF;

  RETURN v_log_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.debug_login_usuario(p_usuario text, p_password text)
 RETURNS TABLE(step text, value text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_rec RECORD;
  stored_hash text;
  computed_hash text;
  password_length integer;
  hash_length integer;
BEGIN
  -- Paso 1: Longitud de la contraseña recibida
  password_length := length(p_password);
  RETURN QUERY SELECT '1. Password length'::text, password_length::text;

  -- Paso 2: Buscar usuario
  SELECT u.id, u.nombre, u.rol, u.password_hash
    INTO user_rec
    FROM public.usuarios u
   WHERE lower(trim(u.nombre)) = lower(trim(p_usuario))
   LIMIT 1;

  IF NOT FOUND OR user_rec IS NULL THEN
    RETURN QUERY SELECT '2. User found'::text, 'NO'::text;
    RETURN;
  END IF;

  RETURN QUERY SELECT '2. User found'::text, 'YES'::text;
  RETURN QUERY SELECT '2. User ID'::text, user_rec.id::text;
  RETURN QUERY SELECT '2. User nombre'::text, user_rec.nombre::text;

  -- Paso 3: Hash almacenado
  stored_hash := user_rec.password_hash;
  hash_length := length(stored_hash);
  RETURN QUERY SELECT '3. Stored hash length'::text, hash_length::text;
  RETURN QUERY SELECT '3. Stored hash prefix'::text, substring(stored_hash, 1, 10)::text;

  -- Paso 4: Calcular hash
  computed_hash := crypt(p_password, stored_hash);
  RETURN QUERY SELECT '4. Computed hash prefix'::text, substring(computed_hash, 1, 10)::text;

  -- Paso 5: Comparación
  IF computed_hash = stored_hash THEN
    RETURN QUERY SELECT '5. Hashes match'::text, 'YES'::text;
  ELSE
    RETURN QUERY SELECT '5. Hashes match'::text, 'NO'::text;
    RETURN QUERY SELECT '5. Stored hash'::text, stored_hash::text;
    RETURN QUERY SELECT '5. Computed hash'::text, computed_hash::text;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_enlaces_adjuntos_grupo(p_orden_id integer, p_url text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  root_id integer;
  numero_op_comun text;
  eliminadas integer := 0;
  url_norm text;
BEGIN
  IF p_url IS NULL OR btrim(p_url) = '' THEN
    RETURN 0;
  END IF;

  url_norm := split_part(btrim(p_url), '?', 1);

  SELECT
    CASE
      WHEN ot.es_duplicado = true AND ot.id_orden_original IS NOT NULL THEN ot.id_orden_original
      ELSE ot.id
    END,
    ot.numero_op
  INTO root_id, numero_op_comun
  FROM public.ordenes_trabajo ot
  WHERE ot.id = p_orden_id;

  IF root_id IS NULL THEN
    RETURN 0;
  END IF;

  WITH ids AS (
    SELECT ot2.id
    FROM public.ordenes_trabajo ot2
    WHERE ot2.id = root_id
       OR ot2.id_orden_original = root_id
       OR (ot2.id_orden_original IS NULL AND numero_op_comun IS NOT NULL AND ot2.numero_op = numero_op_comun)
  ),
  del AS (
    DELETE FROM public.enlaces_adjuntos ea
    USING ids
    WHERE ea.id_orden = ids.id
      AND (
        ea.url = btrim(p_url)
        OR split_part(ea.url, '?', 1) = url_norm
      )
    RETURNING ea.id
  )
  SELECT count(*)::int INTO eliminadas FROM del;

  RETURN coalesce(eliminadas, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_enlaces_adjuntos_grupo_por_enlace_id(p_orden_id integer, p_enlace_id integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  target_url text;
BEGIN
  IF p_enlace_id IS NULL OR p_enlace_id <= 0 THEN
    RETURN 0;
  END IF;

  SELECT ea.url INTO target_url
  FROM public.enlaces_adjuntos ea
  WHERE ea.id = p_enlace_id;

  IF target_url IS NULL OR btrim(target_url) = '' THEN
    RETURN 0;
  END IF;

  RETURN public.delete_enlaces_adjuntos_grupo(p_orden_id, target_url);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.duplicar_ficha_en_sectores()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  sector_nombre text;
  ficha_duplicada_id integer;
BEGIN
  -- Solo procesar si NO es una ficha duplicada y tiene sectores requeridos
  IF NEW.es_duplicado = false 
     AND NEW.sectores IS NOT NULL 
     AND array_length(NEW.sectores, 1) > 0 THEN
    
    -- Crear una ficha duplicada para cada sector en sectores[]
    FOREACH sector_nombre IN ARRAY NEW.sectores
    LOOP
      -- No crear duplicado para el sector_inicial (ese es donde está la ficha principal)
      IF sector_nombre != COALESCE(NEW.sector_inicial, NEW.sector) THEN
        -- Verificar si ya existe un duplicado para este sector
        IF NOT EXISTS (
          SELECT 1 FROM public.ordenes_trabajo
          WHERE id_orden_original = NEW.id
            AND sector = sector_nombre
            AND es_duplicado = true
        ) THEN
          -- Crear ficha duplicada
          INSERT INTO public.ordenes_trabajo (
            numero_op,
            cliente,
            descripcion,
            estado,
            prioridad,
            fecha_entrega,
            operario_asignado,
            complejidad,
            sector,
            sectores,
            sector_inicial,
            materiales,
            nombre_creador,
            telefono_cliente,
            email_cliente,
            direccion_cliente,
            whatsapp_link,
            ubicacion_link,
            drive_link,
            foto_url,
            dni_cuit,
            es_duplicado,
            id_orden_original,
            fecha_creacion,
            fecha_ingreso
          ) VALUES (
            NEW.numero_op,
            NEW.cliente,
            NEW.descripcion,
            NEW.estado,
            NEW.prioridad,
            NEW.fecha_entrega,
            NEW.operario_asignado,
            NEW.complejidad,
            sector_nombre,  -- Sector donde aparece el duplicado
            NEW.sectores,   -- Mismo array de sectores
            sector_nombre,  -- sector_inicial = sector (para que aparezca en su columna)
            NEW.materiales,
            NEW.nombre_creador,
            NEW.telefono_cliente,
            NEW.email_cliente,
            NEW.direccion_cliente,
            NEW.whatsapp_link,
            NEW.ubicacion_link,
            NEW.drive_link,
            NEW.foto_url,
            NEW.dni_cuit,
            true,           -- Es duplicado
            NEW.id,         -- ID de la ficha original
            NEW.fecha_creacion,
            NEW.fecha_ingreso
          )
          RETURNING id INTO ficha_duplicada_id;
          
          RAISE NOTICE '✅ Ficha duplicada creada para sector: % (ID: %, Original: %)', 
            sector_nombre, ficha_duplicada_id, NEW.id;
        END IF;
      END IF;
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_acta_sector(p_id_acta integer)
 RETURNS TABLE(id integer, mensaje text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  acta_existe boolean;
BEGIN
  -- Verificar que la acta existe
  SELECT EXISTS(SELECT 1 FROM public.libro_actas_sectores WHERE id = p_id_acta) INTO acta_existe;
  
  IF NOT acta_existe THEN
    RAISE EXCEPTION 'Acta no encontrada';
  END IF;

  -- Eliminar acta
  DELETE FROM public.libro_actas_sectores
  WHERE id = p_id_acta;

  RETURN QUERY
  SELECT p_id_acta, 'Acta eliminada exitosamente';
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_articulo_empresa(p_id integer)
 RETURNS TABLE(id integer, codigo character varying, nombre character varying, activo boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.articulos_empresa
  SET activo = false, updated_at = NOW()
  WHERE articulos_empresa.id = p_id;

  RETURN QUERY
  SELECT a.id, a.codigo, a.nombre, a.activo
  FROM public.articulos_empresa a
  WHERE a.id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_ausencia(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.ausencias WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_capacitacion(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.capacitaciones WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_categoria_articulo(p_categoria character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Primero eliminar todas las subcategorías asociadas
  DELETE FROM public.subcategorias_articulos
  WHERE categoria = p_categoria;
  
  -- Luego eliminar la categoría
  DELETE FROM public.categorias_articulos
  WHERE categoria = p_categoria;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_cita_asesor(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.citas_asesor_tecnico
  WHERE id = p_id;

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_comunicado_rrhh_masivo(p_usuario_id integer, p_titulo text, p_descripcion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('recursos-humanos', 'administracion')
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  DELETE FROM public.user_notifications un
  WHERE un.origen = 'rrhh_masivo'
    AND un.title = p_titulo
    AND COALESCE(trim(un.description), '') = COALESCE(trim(p_descripcion), '');

  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', true,
    'eliminadas', v_count
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_criterio_evaluacion(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id_evaluacion integer;
BEGIN
  SELECT id_evaluacion INTO v_id_evaluacion FROM public.evaluaciones_criterios WHERE id = p_id;
  
  DELETE FROM public.evaluaciones_criterios WHERE id = p_id;

  -- Recalcular calificación general
  IF v_id_evaluacion IS NOT NULL THEN
    UPDATE public.evaluaciones
    SET calificacion_general = (
      SELECT COALESCE(SUM(calificacion * peso) / NULLIF(SUM(peso), 0), 0)
      FROM public.evaluaciones_criterios
      WHERE id_evaluacion = v_id_evaluacion
    ),
    updated_at = now()
    WHERE id = v_id_evaluacion;
  END IF;

  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_evaluacion(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.evaluaciones WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_horario(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.horarios_empleados WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_horario_fijo(p_id_usuario integer, p_mes date DEFAULT NULL::date)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_mes date := COALESCE(date_trunc('month', p_mes)::date, date_trunc('month', now())::date);
BEGIN
  DELETE FROM public.horarios_empleados
  WHERE id_usuario = p_id_usuario
    AND tipo_horario = 'fijo'
    AND dia_semana IS NULL
    AND fecha_inicio = v_mes;
  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_imagen_articulo_empresa(p_id_imagen integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.articulos_empresa_imagenes
  WHERE articulos_empresa_imagenes.id = p_id_imagen;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_item_venta(p_id_item integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id_venta integer;
  v_result json;
BEGIN
  -- Obtener id_venta antes de eliminar
  SELECT id_venta INTO v_id_venta
  FROM public.ventas_items
  WHERE id = p_id_item;

  IF NOT FOUND THEN
    SELECT json_build_object(
      'success', false,
      'error', 'Item no encontrado'
    ) INTO v_result;
    RETURN v_result;
  END IF;

  -- Eliminar item
  DELETE FROM public.ventas_items
  WHERE id = p_id_item;

  -- Actualizar valor total de la venta
  UPDATE public.ventas
  SET valor_total = (
    SELECT COALESCE(SUM(precio_total), 0)
    FROM public.ventas_items
    WHERE id_venta = v_id_venta
  ),
  updated_at = now()
  WHERE id = v_id_venta;

  SELECT json_build_object('success', true) INTO v_result;
  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_menu_diario(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.menus_diarios WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_protocolo_base(p_id uuid, p_usuario_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_id IS NULL OR p_usuario_id IS NULL THEN
    RAISE EXCEPTION 'Datos inválidos';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('recursos-humanos', 'administracion', 'gerencia')
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  DELETE FROM public.protocolos_bases WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_solicitud(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.solicitudes_permisos WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_subcategoria_articulo(p_categoria character varying, p_subcategoria character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.subcategorias_articulos
  WHERE categoria = p_categoria AND subcategoria = p_subcategoria;
  
  -- Actualizar artículos que usan esta subcategoría
  UPDATE public.articulos_empresa
  SET subcategoria = NULL
  WHERE categoria = p_categoria AND subcategoria = p_subcategoria;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_turno(p_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM public.turnos WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.eliminar_usuario(p_id integer, p_motivo text, p_registrado_por integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.dar_de_baja_usuario(
    p_id,
    CURRENT_DATE,
    p_motivo,
    'otro',
    NULL,
    '[]'::jsonb,
    p_registrado_por
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.enviar_notificacion_masiva(p_titulo character varying, p_descripcion text, p_tipo character varying DEFAULT 'info'::character varying, p_rol_filtro character varying DEFAULT NULL::character varying, p_sector_filtro text DEFAULT NULL::text, p_enviar_a_todos boolean DEFAULT false, p_id_usuario_emisor integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_notificaciones_creadas integer := 0;
  v_usuarios_notificados integer := 0;
  v_result jsonb;
  user_record record;
BEGIN
  IF NOT p_enviar_a_todos AND p_rol_filtro IS NULL AND p_sector_filtro IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Debe especificar al menos un filtro (todos, rol, o sector)',
      'notificaciones_creadas', 0
    );
  END IF;

  IF p_enviar_a_todos THEN
    FOR user_record IN
      SELECT id, nombre, rol
      FROM public.usuarios
      ORDER BY id
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, is_read, origen
        ) VALUES (
          user_record.id,
          p_titulo,
          p_descripcion,
          COALESCE(p_tipo, 'info'),
          false,
          'rrhh_masivo'
        );
        v_notificaciones_creadas := v_notificaciones_creadas + 1;
        v_usuarios_notificados := v_usuarios_notificados + 1;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error creando notificación para usuario %: %',
          user_record.nombre, SQLERRM;
      END;
    END LOOP;
  END IF;

  IF p_rol_filtro IS NOT NULL AND NOT p_enviar_a_todos THEN
    FOR user_record IN
      SELECT id, nombre, rol
      FROM public.usuarios
      WHERE rol = p_rol_filtro
      ORDER BY id
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, is_read, origen
        ) VALUES (
          user_record.id,
          p_titulo,
          p_descripcion,
          COALESCE(p_tipo, 'info'),
          false,
          'rrhh_masivo'
        );
        v_notificaciones_creadas := v_notificaciones_creadas + 1;
        v_usuarios_notificados := v_usuarios_notificados + 1;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error creando notificación para usuario %: %',
          user_record.nombre, SQLERRM;
      END;
    END LOOP;
  END IF;

  IF p_sector_filtro IS NOT NULL AND NOT p_enviar_a_todos THEN
    FOR user_record IN
      SELECT DISTINCT u.id, u.nombre, u.rol
      FROM public.usuarios u
      INNER JOIN public.ordenes_trabajo ot ON (
        ot.usuario_trabajando_id = u.id
        OR ot.id_usuario_creador = u.id
        OR ot.sector = p_sector_filtro
      )
      WHERE ot.sector = p_sector_filtro
      ORDER BY u.id
    LOOP
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM public.user_notifications
          WHERE user_id = user_record.id
            AND title = p_titulo
            AND description = p_descripcion
            AND "timestamp" > NOW() - INTERVAL '1 minute'
        ) THEN
          INSERT INTO public.user_notifications (
            user_id, title, description, type, is_read, origen
          ) VALUES (
            user_record.id,
            p_titulo,
            p_descripcion,
            COALESCE(p_tipo, 'info'),
            false,
            'rrhh_masivo'
          );
          v_notificaciones_creadas := v_notificaciones_creadas + 1;
          v_usuarios_notificados := v_usuarios_notificados + 1;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error creando notificación para usuario %: %',
          user_record.nombre, SQLERRM;
      END;
    END LOOP;
  END IF;

  v_result := jsonb_build_object(
    'success', true,
    'notificaciones_creadas', v_notificaciones_creadas,
    'usuarios_notificados', v_usuarios_notificados,
    'mensaje', format('Se enviaron %s notificaciones a %s usuarios',
      v_notificaciones_creadas, v_usuarios_notificados)
  );

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.enviar_presupuesto_cliente(p_id_presupuesto integer)
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying, fecha_envio timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE public.presupuestos_clientes
  SET
    estado = 'enviado',
    fecha_envio = NOW(),
    updated_at = NOW()
  WHERE presupuestos_clientes.id = p_id_presupuesto
    AND presupuestos_clientes.estado = 'borrador';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Presupuesto no encontrado o no está en estado borrador';
  END IF;

  RETURN QUERY
  SELECT p.id, p.numero_presupuesto, p.estado, p.fecha_envio
  FROM public.presupuestos_clientes p
  WHERE p.id = p_id_presupuesto;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_asiento_inalterable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado = 'Contabilizado' THEN
      RAISE EXCEPTION 'El asiento % está contabilizado: no se puede borrar. Registrá un contraasiento.', OLD.numero_asiento;
    END IF;
    RETURN OLD;
  END IF;

  -- UPDATE
  IF OLD.estado = 'Contabilizado' AND OLD.created_at <> now() THEN
    RAISE EXCEPTION 'El asiento % está contabilizado: no se puede modificar ni anular. Registrá un contraasiento.', OLD.numero_asiento;
  END IF;
  IF OLD.estado = 'Anulado' AND NEW.estado <> 'Anulado' THEN
    RAISE EXCEPTION 'El asiento % está anulado: no se puede volver a usar.', OLD.numero_asiento;
  END IF;
  IF OLD.estado = 'Borrador' AND NEW.estado = 'Contabilizado' THEN
    PERFORM public.erp_validar_lineas_asiento(NEW.id);
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_bloquear_asiento_periodo_cerrado()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF public.erp_periodo_esta_cerrado(OLD.fecha) THEN
      RAISE EXCEPTION 'El período % está cerrado: no se pueden modificar asientos.', to_char(OLD.fecha, 'YYYY-MM');
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF public.erp_periodo_esta_cerrado(OLD.fecha) THEN
      RAISE EXCEPTION 'El período % está cerrado: no se pueden modificar asientos.', to_char(OLD.fecha, 'YYYY-MM');
    END IF;
  END IF;

  IF public.erp_periodo_esta_cerrado(NEW.fecha) THEN
    RAISE EXCEPTION 'El período % está cerrado: no se pueden crear asientos.', to_char(NEW.fecha, 'YYYY-MM');
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_bloquear_detalle_periodo_cerrado()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_fecha date;
  v_id integer;
BEGIN
  v_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_asiento ELSE NEW.id_asiento END;
  SELECT a.fecha INTO v_fecha FROM public.asientos_contables a WHERE a.id = v_id;
  IF v_fecha IS NOT NULL AND public.erp_periodo_esta_cerrado(v_fecha) THEN
    RAISE EXCEPTION 'El período % está cerrado: no se pueden modificar líneas de asiento.', to_char(v_fecha, 'YYYY-MM');
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_compromisos_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_crear_asiento_factura(p_actor_id integer, p_id_factura integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_escribir_comercial(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para generar asientos';
  END IF;
  RETURN public.crear_asiento_desde_factura(p_id_factura);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_detalle_asiento_inalterable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_id integer := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_asiento ELSE NEW.id_asiento END;
  v_estado text;
  v_numero text;
  v_creado timestamptz;
BEGIN
  SELECT estado, numero_asiento, created_at INTO v_estado, v_numero, v_creado
  FROM public.asientos_contables WHERE id = v_id;

  IF v_estado = 'Contabilizado' AND v_creado <> now() THEN
    RAISE EXCEPTION 'El asiento % está contabilizado: sus líneas no se pueden modificar. Registrá un contraasiento.', v_numero;
  END IF;
  IF v_estado = 'Anulado' AND TG_OP <> 'DELETE' THEN
    RAISE EXCEPTION 'El asiento % está anulado.', v_numero;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_factura_compra_sync_cxp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cxp_id integer;
BEGIN
  IF NEW.id_cuenta_por_pagar IS NOT NULL OR COALESCE(NEW.total, 0) <= 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.cuentas_por_pagar (
    id_pedido_compra,
    id_proveedor,
    proveedor_nombre,
    numero_documento,
    monto_total,
    monto_pagado,
    monto_pendiente,
    fecha_emision,
    fecha_vencimiento,
    estado,
    observaciones
  ) VALUES (
    NEW.id_pedido_compra,
    NEW.id_proveedor,
    COALESCE(NEW.proveedor_nombre, 'Proveedor'),
    COALESCE(NEW.numero_factura, NULLIF(NEW.numero_comprobante::text, '')),
    NEW.total,
    0,
    NEW.total,
    COALESCE(NEW.fecha_emision, CURRENT_DATE),
    COALESCE(NEW.fecha_emision, CURRENT_DATE) + 30,
    'Pendiente',
    'Desde factura compra #' || NEW.id
  )
  RETURNING id INTO v_cxp_id;

  NEW.id_cuenta_por_pagar := v_cxp_id;
  PERFORM public.erp_refresh_alertas_cxp(7);
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_gasto_anular(p_actor_id integer, p_id_gasto integer, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_gasto public.erp_gastos%ROWTYPE;
  v_motivo text := btrim(COALESCE(p_motivo, ''));
  v_id_fc integer;
  v_libro_borrado boolean := false;
BEGIN
  IF p_id_gasto IS NULL THEN
    RAISE EXCEPTION 'Gasto inválido';
  END IF;
  IF v_motivo = '' THEN
    RAISE EXCEPTION 'Indicá el motivo de la anulación';
  END IF;

  SELECT * INTO v_gasto
  FROM public.erp_gastos
  WHERE id = p_id_gasto
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gasto % no encontrado', p_id_gasto;
  END IF;

  IF COALESCE(v_gasto.anulado, false) THEN
    RAISE EXCEPTION 'El gasto ya estaba anulado';
  END IF;

  v_id_fc := v_gasto.id_factura_compra;

  -- Si no hay id, buscar factura de libro marcada erp_gasto:{id}
  IF v_id_fc IS NULL THEN
    SELECT id INTO v_id_fc
    FROM public.facturas_compra
    WHERE observaciones = 'erp_gasto:' || p_id_gasto::text
    ORDER BY id DESC
    LIMIT 1;
  END IF;

  IF v_id_fc IS NOT NULL THEN
    DELETE FROM public.facturas_compra WHERE id = v_id_fc;
    v_libro_borrado := FOUND;
  END IF;

  UPDATE public.erp_gastos
  SET
    anulado = true,
    anulado_motivo = v_motivo,
    anulado_at = now(),
    anulado_por = p_actor_id,
    id_factura_compra = NULL,
    updated_at = now()
  WHERE id = p_id_gasto;

  INSERT INTO public.erp_gastos_movimientos (
    id_gasto, accion, motivo, id_usuario, id_factura_compra, snapshot
  ) VALUES (
    p_id_gasto,
    'anular',
    v_motivo,
    p_actor_id,
    v_id_fc,
    jsonb_build_object(
      'fecha_gasto', v_gasto.fecha_gasto,
      'proveedor', v_gasto.proveedor,
      'proveedor_cuit', v_gasto.proveedor_cuit,
      'total', v_gasto.total,
      'iva', v_gasto.iva,
      'neto', v_gasto.neto,
      'numero_comprobante', v_gasto.numero_comprobante,
      'punto_venta', v_gasto.punto_venta,
      'letra', v_gasto.letra,
      'tipo_comprobante', v_gasto.tipo_comprobante,
      'id_factura_compra', v_id_fc,
      'libro_borrado', v_libro_borrado,
      'categoria', v_gasto.categoria,
      'descripcion', v_gasto.descripcion,
      'origen', v_gasto.origen
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'id_gasto', p_id_gasto,
    'id_factura_compra', v_id_fc,
    'libro_borrado', v_libro_borrado,
    'motivo', v_motivo
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_periodo_esta_cerrado(p_fecha date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.erp_periodos_contables p
    WHERE p.periodo = to_char(p_fecha, 'YYYY-MM')
      AND p.estado = 'Cerrado'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.erp_presupuestos_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_refresh_alertas_cxp(p_dias_aviso integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_proximo integer := 0;
  v_vencido integer := 0;
  r record;
  v_nivel text;
  v_dias integer;
BEGIN
  DELETE FROM public.erp_alertas_cxp a
  USING public.cuentas_por_pagar c
  WHERE a.id_cuenta_por_pagar = c.id
    AND (
      c.estado IN ('Pagado', 'Cancelado')
      OR COALESCE(c.monto_pendiente, 0) <= 0
      OR c.fecha_vencimiento IS NULL
    );

  FOR r IN
    SELECT *
    FROM public.cuentas_por_pagar
    WHERE estado IN ('Pendiente', 'Parcial', 'Vencido')
      AND COALESCE(monto_pendiente, 0) > 0
      AND fecha_vencimiento IS NOT NULL
  LOOP
    v_dias := (r.fecha_vencimiento - CURRENT_DATE);

    IF v_dias < 0 THEN
      v_nivel := 'vencido';
      v_vencido := v_vencido + 1;
    ELSIF v_dias <= GREATEST(p_dias_aviso, 0) THEN
      v_nivel := 'proximo';
      v_proximo := v_proximo + 1;
    ELSE
      DELETE FROM public.erp_alertas_cxp WHERE id_cuenta_por_pagar = r.id;
      CONTINUE;
    END IF;

    INSERT INTO public.erp_alertas_cxp (
      id_cuenta_por_pagar, nivel, dias_restantes, mensaje, leida
    ) VALUES (
      r.id,
      v_nivel,
      v_dias,
      CASE
        WHEN v_nivel = 'vencido' THEN
          'Vencida: ' || COALESCE(r.proveedor_nombre, 'Proveedor') ||
          ' — $' || to_char(r.monto_pendiente, 'FM999999990.00')
        ELSE
          'Vence en ' || v_dias || ' d: ' || COALESCE(r.proveedor_nombre, 'Proveedor') ||
          ' — $' || to_char(r.monto_pendiente, 'FM999999990.00')
      END,
      false
    )
    ON CONFLICT (id_cuenta_por_pagar) DO UPDATE SET
      nivel = EXCLUDED.nivel,
      dias_restantes = EXCLUDED.dias_restantes,
      mensaje = EXCLUDED.mensaje,
      updated_at = now(),
      leida = CASE
        WHEN erp_alertas_cxp.leida
          AND erp_alertas_cxp.nivel = EXCLUDED.nivel
          AND erp_alertas_cxp.dias_restantes = EXCLUDED.dias_restantes
        THEN true
        ELSE false
      END;
  END LOOP;

  RETURN jsonb_build_object(
    'proximo', v_proximo,
    'vencido', v_vencido,
    'total', v_proximo + v_vencido
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_sync_cxp_desde_facturas_compra()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer := 0;
  r record;
  v_cxp_id integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'facturas_compra'
  ) THEN
    RETURN 0;
  END IF;

  FOR r IN
    SELECT fc.*
    FROM public.facturas_compra fc
    WHERE fc.id_cuenta_por_pagar IS NULL
      AND COALESCE(fc.total, 0) > 0
  LOOP
    INSERT INTO public.cuentas_por_pagar (
      id_pedido_compra,
      id_proveedor,
      proveedor_nombre,
      numero_documento,
      monto_total,
      monto_pagado,
      monto_pendiente,
      fecha_emision,
      fecha_vencimiento,
      estado,
      observaciones
    ) VALUES (
      r.id_pedido_compra,
      r.id_proveedor,
      COALESCE(r.proveedor_nombre, 'Proveedor'),
      COALESCE(r.numero_factura, NULLIF(r.numero_comprobante::text, '')),
      r.total,
      0,
      r.total,
      COALESCE(r.fecha_emision, CURRENT_DATE),
      COALESCE(r.fecha_emision, CURRENT_DATE) + 30,
      'Pendiente',
      'Desde factura compra #' || r.id
    )
    RETURNING id INTO v_cxp_id;

    UPDATE public.facturas_compra
    SET id_cuenta_por_pagar = v_cxp_id,
        updated_at = now()
    WHERE id = r.id;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.erp_validar_lineas_asiento(p_id_asiento integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_debe numeric;
  v_haber numeric;
  v_lineas integer;
  v_con_debe integer;
  v_con_haber integer;
  v_malas integer;
  v_cab record;
BEGIN
  SELECT total_debe, total_haber INTO v_cab FROM public.asientos_contables WHERE id = p_id_asiento;
  SELECT COALESCE(SUM(debe), 0), COALESCE(SUM(haber), 0), count(*),
         count(*) FILTER (WHERE debe > 0), count(*) FILTER (WHERE haber > 0),
         count(*) FILTER (WHERE debe < 0 OR haber < 0 OR (debe > 0 AND haber > 0))
    INTO v_debe, v_haber, v_lineas, v_con_debe, v_con_haber, v_malas
  FROM public.asientos_detalle WHERE id_asiento = p_id_asiento;

  IF v_lineas < 2 OR v_con_debe = 0 OR v_con_haber = 0 THEN
    RAISE EXCEPTION 'El asiento necesita al menos una cuenta al debe y otra al haber';
  END IF;
  IF v_malas > 0 THEN
    RAISE EXCEPTION 'Hay líneas con importes negativos o con debe y haber a la vez';
  END IF;
  IF abs(v_debe - v_haber) > 0.009 THEN
    RAISE EXCEPTION 'El asiento no cumple la partida doble (debe % / haber %)', v_debe, v_haber;
  END IF;
  IF abs(v_debe - v_cab.total_debe) > 0.009 OR abs(v_haber - v_cab.total_haber) > 0.009 THEN
    RAISE EXCEPTION 'Los totales del asiento no coinciden con sus líneas';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.es_usuario_rrhh_generico(p_nombre text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT lower(trim(coalesce(p_nombre, ''))) IN (
    'admin',
    'administracion',
    'administracion@rubiamotors.com',
    'caja',
    'caja@rubiamotors.com',
    'instalaciones',
    'instalaciones@rubiamotors.com',
    'plotai',
    'plotai@rubiamotors.com',
    'rrhh'
  )
  OR lower(split_part(trim(coalesce(p_nombre, '')), '@', 1)) IN (
    'admin',
    'administracion',
    'caja',
    'instalaciones',
    'plotai',
    'rrhh'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.extract_mentions(texto text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  mentions text[];
  match text;
  parts text[];
BEGIN
  mentions := ARRAY[]::text[];
  
  IF texto IS NULL OR trim(texto) = '' THEN
    RETURN mentions;
  END IF;
  
  -- Buscar todos los patrones @nombre en el texto
  -- Usar regex para encontrar @ seguido de caracteres alfanuméricos y espacios
  FOR match IN
    SELECT regexp_split_to_table(texto, E'@')
    WHERE regexp_split_to_table ~* '^[a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ\s]+'
  LOOP
    -- Extraer el nombre (hasta encontrar espacio, puntuación o fin de línea)
    match := regexp_replace(match, '[^a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ\s].*', '');
    match := trim(match);
    
    -- Si el match tiene espacios, tomar solo la primera palabra
    IF position(' ' in match) > 0 THEN
      match := split_part(match, ' ', 1);
    END IF;
    
    IF match != '' AND length(match) > 0 AND NOT (match = ANY(mentions)) THEN
      mentions := array_append(mentions, match);
    END IF;
  END LOOP;
  
  RETURN mentions;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.extraer_dimensiones_cm(descripcion text)
 RETURNS TABLE(ancho_cm numeric, alto_cm numeric)
 LANGUAGE plpgsql
AS $function$
DECLARE
  dimension_match text[];
  ancho_str text;
  alto_str text;
  ancho_num numeric;
  alto_num numeric;
BEGIN
  -- Buscar patrones como "290CM X 215CM", "100CM X 100CM", "30CM X 42CM"
  -- También puede ser "290 CM X 215 CM" o "290cm x 215cm"
  dimension_match := regexp_match(
    descripcion,
    '(\d+(?:\.\d+)?)\s*CM\s*[Xx]\s*(\d+(?:\.\d+)?)\s*CM',
    'i'
  );
  
  IF dimension_match IS NOT NULL AND array_length(dimension_match, 1) >= 3 THEN
    ancho_str := dimension_match[1];
    alto_str := dimension_match[2];
    
    BEGIN
      ancho_num := ancho_str::numeric;
      alto_num := alto_str::numeric;
      
      RETURN QUERY SELECT ancho_num, alto_num;
    EXCEPTION WHEN OTHERS THEN
      RETURN;
    END;
  ELSE
    RETURN;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.facturas_venta_antes_de_guardar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_otra integer;
  v_origen_total numeric;
  v_origen_estado text;
  v_origen_afip text;
  v_ya numeric;
BEGIN
  IF NEW.id_venta IS NOT NULL
     AND NEW.tipo_comprobante LIKE 'Factura%'
     AND COALESCE(NEW.estado, '') IS DISTINCT FROM 'Anulada' THEN
    SELECT id INTO v_otra
    FROM public.facturas_venta
    WHERE id_venta = NEW.id_venta
      AND tipo_comprobante LIKE 'Factura%'
      AND estado IS DISTINCT FROM 'Anulada'
      AND id IS DISTINCT FROM COALESCE(NEW.id, 0)
    LIMIT 1;
    IF v_otra IS NOT NULL THEN
      RAISE EXCEPTION 'Esta venta ya tiene una factura (id %). No se duplica: para anular un comprobante autorizado emití una nota de crédito.', v_otra;
    END IF;
  END IF;

  IF NEW.tipo_comprobante LIKE 'Nota de Crédito%' AND NEW.id_factura_referencia IS NOT NULL THEN
    SELECT ABS(COALESCE(total, 0)), estado, COALESCE(estado_afip, '')
      INTO v_origen_total, v_origen_estado, v_origen_afip
    FROM public.facturas_venta
    WHERE id = NEW.id_factura_referencia;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La nota de crédito no tiene un comprobante origen válido.';
    END IF;
    IF v_origen_estado IS DISTINCT FROM 'Emitida' OR v_origen_afip IS DISTINCT FROM 'Autorizada' THEN
      RAISE EXCEPTION 'Solo se puede acreditar un comprobante ya autorizado en AFIP.';
    END IF;
    SELECT COALESCE(SUM(ABS(total)), 0) INTO v_ya
    FROM public.facturas_venta
    WHERE id_factura_referencia = NEW.id_factura_referencia
      AND tipo_comprobante LIKE 'Nota de Crédito%'
      AND estado IS DISTINCT FROM 'Anulada'
      AND COALESCE(estado_afip, '') IS DISTINCT FROM 'Rechazada'
      AND id IS DISTINCT FROM COALESCE(NEW.id, 0);
    IF v_ya + ABS(COALESCE(NEW.total, 0)) > v_origen_total + 0.05 THEN
      RAISE EXCEPTION 'La nota de crédito supera el saldo del comprobante (ya acreditado % sobre %).', v_ya, v_origen_total;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ficha_etapa_notification_recipients(p_orden_id integer, p_sector_evento text, p_operario_nombre text, p_creador_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF NOT public.orden_incluye_sector(p_orden_id, p_sector_evento) THEN
    RETURN QUERY
    SELECT u.id::integer, u.nombre::text
    FROM public.usuarios u
    WHERE u.id IN (
      SELECT public.get_user_id_from_nombre(NULLIF(trim(p_operario_nombre), ''))
      UNION
      SELECT public.get_user_id_from_nombre(NULLIF(trim(p_creador_nombre), ''))
      UNION
      SELECT o.id_usuario_creador
      FROM public.ordenes_trabajo o
      WHERE o.id = p_orden_id AND o.id_usuario_creador IS NOT NULL
    )
    ORDER BY u.nombre;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT u.id::integer, u.nombre::text
  FROM public.usuarios u
  WHERE u.id IN (
    SELECT g.user_id
    FROM public.get_users_by_sector(trim(p_sector_evento)) g
    UNION
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_operario_nombre), ''))
    UNION
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_creador_nombre), ''))
    UNION
    SELECT o.id_usuario_creador
    FROM public.ordenes_trabajo o
    WHERE o.id = p_orden_id AND o.id_usuario_creador IS NOT NULL
  )
  ORDER BY u.nombre;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ficha_notification_recipients(p_orden_id integer, p_operario_nombre text, p_creador_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT u.id::integer, u.nombre::text
  FROM public.usuarios u
  WHERE u.id IN (
    SELECT g.user_id
    FROM public.ficha_sector_nombres(p_orden_id) fn
    CROSS JOIN LATERAL public.get_users_by_sector(fn.nombre) g
    UNION
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_operario_nombre), ''))
    UNION
    SELECT public.get_user_id_from_nombre(NULLIF(trim(p_creador_nombre), ''))
    UNION
    SELECT o.id_usuario_creador
    FROM public.ordenes_trabajo o
    WHERE o.id = p_orden_id AND o.id_usuario_creador IS NOT NULL
  )
  ORDER BY u.nombre;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ficha_sector_nombres(p_orden_id integer)
 RETURNS TABLE(nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  sec_tab boolean;
  one text;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'orden_sectores'
  ) INTO sec_tab;

  IF sec_tab AND EXISTS (SELECT 1 FROM public.orden_sectores os WHERE os.id_orden = p_orden_id) THEN
    RETURN QUERY
    SELECT DISTINCT s.nombre::text
    FROM public.orden_sectores os
    JOIN public.sectores s ON s.id = os.id_sector
    WHERE os.id_orden = p_orden_id;
    RETURN;
  END IF;

  SELECT NULLIF(trim(o.sector), '') INTO one
  FROM public.ordenes_trabajo o
  WHERE o.id = p_orden_id;

  IF one IS NOT NULL THEN
    RETURN QUERY SELECT one::text;
  END IF;
  RETURN;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.finalizar_sesion_qr_upload_totem(p_session_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.totem_qr_upload_sessions s
  SET estado = 'completada'
  WHERE s.id = p_session_id
    AND s.expires_at >= now()
    AND s.estado = 'abierta'
    AND s.archivo_url IS NOT NULL
    AND trim(s.archivo_url) <> '';

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'No hay archivos para finalizar o la sesión no está abierta');
  END IF;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.finalizar_tiempo_trabajo(p_id_registro integer, p_hora_fin time without time zone DEFAULT CURRENT_TIME, p_descripcion text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_tiempo_minutos integer;
  v_hora_inicio time;
BEGIN
  -- Obtener hora de inicio
  SELECT hora_inicio INTO v_hora_inicio
  FROM public.tiempo_trabajo
  WHERE id = p_id_registro;

  IF v_hora_inicio IS NULL THEN
    RAISE EXCEPTION 'Registro de tiempo no encontrado';
  END IF;

  -- Calcular tiempo en minutos
  v_tiempo_minutos := EXTRACT(EPOCH FROM (p_hora_fin::time - v_hora_inicio::time)) / 60;

  -- Actualizar registro
  UPDATE public.tiempo_trabajo
  SET hora_fin = p_hora_fin,
      tiempo_minutos = v_tiempo_minutos,
      descripcion = COALESCE(p_descripcion, descripcion),
      updated_at = now()
  WHERE id = p_id_registro;

  RETURN v_tiempo_minutos;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.finalizar_usos_impresora_orden_finalizada()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  uso_record RECORD;
BEGIN
  -- Si la orden llega a un estado final, finalizar todos los usos activos de impresora
  IF NEW.estado IN ('Finalizado en Taller', 'Almacén de Entrega', 'Entregado o Instalado')
     AND (OLD.estado IS NULL OR OLD.estado NOT IN ('Finalizado en Taller', 'Almacén de Entrega', 'Entregado o Instalado')) THEN
    
    -- Finalizar todos los usos activos para esta orden
    FOR uso_record IN 
      SELECT id, id_impresora 
      FROM public.impresora_uso 
      WHERE id_orden = NEW.id 
        AND estado = 'En Proceso'
    LOOP
      -- Finalizar el uso
      UPDATE public.impresora_uso
      SET 
        fecha_fin = now(),
        estado = 'Completado'
      WHERE id = uso_record.id;
      
      -- Verificar si hay otros usos activos para esta impresora
      IF NOT EXISTS (
        SELECT 1 FROM public.impresora_uso
        WHERE id_impresora = uso_record.id_impresora
          AND estado = 'En Proceso'
          AND id != uso_record.id
      ) THEN
        -- No hay más trabajos, cambiar a "Disponible"
        UPDATE public.impresoras
        SET estado = 'Disponible'
        WHERE id = uso_record.id_impresora;
      END IF;
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_brief_token(p_id_orden integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_token text;
  v_exists boolean;
BEGIN
  -- Generar token único (base64 de id_orden + timestamp + random)
  LOOP
    v_token := encode(
      gen_random_bytes(32),
      'base64'
    );
    v_token := translate(v_token, '/+', '_-'); -- URL-safe
    v_token := substring(v_token from 1 for 32); -- Limitar longitud
    
    -- Verificar que no exista
    SELECT EXISTS(SELECT 1 FROM public.ordenes_trabajo WHERE brief_token = v_token) INTO v_exists;
    
    EXIT WHEN NOT v_exists;
  END LOOP;
  
  -- Asignar token a la orden
  UPDATE public.ordenes_trabajo
  SET brief_token = v_token
  WHERE id = p_id_orden;
  
  RETURN v_token;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_codigo_articulo_empresa()
 RETURNS character varying
 LANGUAGE plpgsql
AS $function$
DECLARE
  nuevo_codigo varchar(100);
  contador integer;
BEGIN
  -- Buscar el último código numérico usando nombre completo de tabla
  SELECT COALESCE(MAX(CAST(SUBSTRING(articulos_empresa.codigo FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO contador
  FROM public.articulos_empresa
  WHERE articulos_empresa.codigo ~ '^ART-[0-9]+$';

  nuevo_codigo := 'ART-' || LPAD(contador::text, 4, '0');

  -- Verificar que no exista (por si acaso) usando nombre completo de tabla
  WHILE EXISTS (SELECT 1 FROM public.articulos_empresa WHERE articulos_empresa.codigo = nuevo_codigo) LOOP
    contador := contador + 1;
    nuevo_codigo := 'ART-' || LPAD(contador::text, 4, '0');
  END LOOP;

  RETURN nuevo_codigo;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_color_aleatorio()
 RETURNS character varying
 LANGUAGE plpgsql
AS $function$
DECLARE
  colores_disponibles varchar(7)[] := ARRAY[
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
    '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B739', '#52BE80',
    '#EC7063', '#5DADE2', '#58D68D', '#F4D03F', '#AF7AC5',
    '#85C1E9', '#F1948A', '#73C6B6', '#F9E79F', '#A569BD',
    '#E74C3C', '#3498DB', '#2ECC71', '#F39C12', '#9B59B6',
    '#1ABC9C', '#34495E', '#E67E22', '#95A5A6', '#16A085'
  ];
BEGIN
  RETURN colores_disponibles[1 + floor(random() * array_length(colores_disponibles, 1))::int];
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_asiento()
 RETURNS character varying
 LANGUAGE plpgsql
AS $function$
DECLARE
  nuevo_numero varchar(50);
  ultimo_numero integer;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_asiento FROM '[0-9]+$') AS integer)), 0) + 1
  INTO ultimo_numero
  FROM public.asientos_contables
  WHERE numero_asiento ~ '^AS-[0-9]+$';
  
  nuevo_numero := 'AS-' || LPAD(ultimo_numero::text, 6, '0');
  RETURN nuevo_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_factura(p_tipo_comprobante character varying, p_punto_venta integer DEFAULT 1)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_max integer := 0;
  v_config integer := 0;
BEGIN
  SELECT COALESCE(MAX(numero_comprobante), 0) INTO v_max
  FROM public.facturas_venta
  WHERE tipo_comprobante = p_tipo_comprobante
    AND punto_venta = COALESCE(p_punto_venta, 1)
    AND estado IS DISTINCT FROM 'Anulada';

  SELECT COALESCE(CASE p_tipo_comprobante
      WHEN 'Factura A' THEN c.ultimo_numero_factura_a
      WHEN 'Factura B' THEN c.ultimo_numero_factura_b
      WHEN 'Factura C' THEN c.ultimo_numero_factura_c
    END, 0) INTO v_config
  FROM public.configuracion_afip c
  WHERE c.activo = true
  LIMIT 1;

  RETURN GREATEST(COALESCE(v_max, 0), COALESCE(v_config, 0)) + 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_ficha_no_op()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  año_actual text;
  ultimo_numero integer;
  nuevo_numero text;
BEGIN
  año_actual := TO_CHAR(CURRENT_DATE, 'YY'); -- Año con 2 dígitos (ej: 25)
  
  -- Obtener el último número del año actual
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_op FROM '[0-9]+$') AS integer)), 0)
  INTO ultimo_numero
  FROM public.ordenes_trabajo
  WHERE numero_op LIKE 'FICHA-' || año_actual || '%'
    AND es_ficha_no_op = true;
  
  -- Incrementar y formatear
  ultimo_numero := ultimo_numero + 1;
  nuevo_numero := 'FICHA-' || año_actual || LPAD(ultimo_numero::text, 5, '0');
  
  RETURN nuevo_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_pedido()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  nuevo_numero varchar(50);
  año_actual varchar(4);
  ultimo_numero integer;
BEGIN
  año_actual := TO_CHAR(now(), 'YYYY');
  
  -- Obtener el último número del año actual
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_pedido FROM '[0-9]+$') AS integer)), 0)
  INTO ultimo_numero
  FROM public.pedidos_compras
  WHERE numero_pedido LIKE 'PC-' || año_actual || '-%';
  
  -- Generar nuevo número
  nuevo_numero := 'PC-' || año_actual || '-' || LPAD((ultimo_numero + 1)::text, 4, '0');
  
  NEW.numero_pedido := nuevo_numero;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_pedido_cliente()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  año_actual text;
  ultimo_numero integer;
  nuevo_numero text;
BEGIN
  año_actual := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  -- Obtener el último número del año actual
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_pedido FROM '[0-9]+$') AS integer)), 0)
  INTO ultimo_numero
  FROM public.pedidos_clientes
  WHERE numero_pedido LIKE 'PED-' || año_actual || '-%';
  
  -- Incrementar y formatear
  ultimo_numero := ultimo_numero + 1;
  nuevo_numero := 'PED-' || año_actual || '-' || LPAD(ultimo_numero::text, 4, '0');
  
  RETURN nuevo_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_presupuesto_cliente()
 RETURNS character varying
 LANGUAGE plpgsql
AS $function$
DECLARE
  nuevo_numero varchar(50);
  contador integer;
  año_mes varchar(6);
BEGIN
  -- Formato: PCL-YYYYMM-0001 (reinicia cada mes)
  año_mes := TO_CHAR(CURRENT_DATE, 'YYYYMM');
  
  -- Buscar el último número del mes actual
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_presupuesto FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO contador
  FROM public.presupuestos_clientes
  WHERE numero_presupuesto LIKE 'PCL-' || año_mes || '-%';
  
  nuevo_numero := 'PCL-' || año_mes || '-' || LPAD(contador::text, 4, '0');
  
  -- Verificar que no exista (por si acaso)
  WHILE EXISTS (SELECT 1 FROM public.presupuestos_clientes WHERE numero_presupuesto = nuevo_numero) LOOP
    contador := contador + 1;
    nuevo_numero := 'PCL-' || año_mes || '-' || LPAD(contador::text, 4, '0');
  END LOOP;
  
  RETURN nuevo_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_numero_presupuesto_venta()
 RETURNS character varying
 LANGUAGE plpgsql
AS $function$
DECLARE
  nuevo_numero varchar(50);
  contador integer;
  año_mes varchar(6);
BEGIN
  -- Formato: PRES-VENT-YYYYMM-0001 (reinicia cada mes)
  año_mes := TO_CHAR(CURRENT_DATE, 'YYYYMM');
  
  -- Buscar el último número del mes actual
  SELECT COALESCE(MAX(CAST(SUBSTRING(numero_presupuesto FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO contador
  FROM public.presupuestos_ventas
  WHERE numero_presupuesto LIKE 'PRES-VENT-' || año_mes || '-%';
  
  nuevo_numero := 'PRES-VENT-' || año_mes || '-' || LPAD(contador::text, 4, '0');
  
  -- Verificar que no exista (por si acaso)
  WHILE EXISTS (SELECT 1 FROM public.presupuestos_ventas WHERE numero_presupuesto = nuevo_numero) LOOP
    contador := contador + 1;
    nuevo_numero := 'PRES-VENT-' || año_mes || '-' || LPAD(contador::text, 4, '0');
  END LOOP;
  
  RETURN nuevo_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generar_password_hash(p_password text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  SELECT crypt(p_password, gen_salt('bf'::text));
$function$
;

CREATE OR REPLACE FUNCTION public.generar_prueba_mensaje_dm(p_message_id integer, p_user_id integer)
 RETURNS TABLE(proof_token uuid, message_id integer, room_id integer, id_usuario integer, nombre_usuario text, mensaje text, msg_timestamp timestamp with time zone, archivos_urls jsonb, token_created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_room_id integer;
  v_id_usuario integer;
  v_nombre_usuario text;
  v_mensaje text;
  v_timestamp timestamptz;
  v_archivos jsonb;
  v_token uuid;
  v_created timestamptz;
BEGIN
  SELECT m.room_id, m.id_usuario, m.nombre_usuario, m.mensaje, m.timestamp, COALESCE(m.archivos_urls, '[]'::jsonb)
  INTO v_room_id, v_id_usuario, v_nombre_usuario, v_mensaje, v_timestamp, v_archivos
  FROM public.chat_messages m
  WHERE m.id = p_message_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'mensaje_no_encontrado';
  END IF;

  IF NOT public.usuario_participa_room_dm(p_user_id, v_room_id) THEN
    RAISE EXCEPTION 'sin_permiso';
  END IF;

  SELECT t.proof_token, t.created_at
  INTO v_token, v_created
  FROM public.chat_message_proof_tokens t
  WHERE t.message_id = p_message_id AND t.generated_by = p_user_id
  ORDER BY t.created_at DESC
  LIMIT 1;

  IF v_token IS NULL THEN
    INSERT INTO public.chat_message_proof_tokens (message_id, room_id, generated_by)
    VALUES (p_message_id, v_room_id, p_user_id)
    RETURNING chat_message_proof_tokens.proof_token, chat_message_proof_tokens.created_at
    INTO v_token, v_created;
  END IF;

  RETURN QUERY
  SELECT
    v_token,
    p_message_id,
    v_room_id,
    v_id_usuario,
    v_nombre_usuario,
    v_mensaje,
    v_timestamp,
    v_archivos,
    v_created;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_argentina_date()
 RETURNS date
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
  RETURN (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_argentina_time()
 RETURNS time without time zone
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
  RETURN (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::time;
END;
$function$
;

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
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.get_configuracion_condiciones_venta()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(c)
  FROM public.configuracion_condiciones_venta c
  WHERE c.id = 1;
$function$
;

CREATE OR REPLACE FUNCTION public.get_configuracion_precios_ventas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(c)
  FROM public.configuracion_precios_ventas c
  WHERE c.id = 1;
$function$
;

CREATE OR REPLACE FUNCTION public.get_enlaces_adjuntos_grupo(p_orden_id integer)
 RETURNS SETOF enlaces_adjuntos
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  root_id integer;
  numero_op_comun text;
BEGIN
  SELECT
    CASE
      WHEN ot.es_duplicado = true AND ot.id_orden_original IS NOT NULL THEN ot.id_orden_original
      ELSE ot.id
    END,
    ot.numero_op
  INTO root_id, numero_op_comun
  FROM public.ordenes_trabajo ot
  WHERE ot.id = p_orden_id;

  IF root_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT ea.*
  FROM public.enlaces_adjuntos ea
  WHERE ea.id_orden IN (
    SELECT ot2.id
    FROM public.ordenes_trabajo ot2
    WHERE ot2.id = root_id
       OR ot2.id_orden_original = root_id
       OR (ot2.id_orden_original IS NULL AND numero_op_comun IS NOT NULL AND ot2.numero_op = numero_op_comun)
  )
  ORDER BY ea.creado_en DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_orden_seguimiento_publico(p_ref text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ref text;
  v_row public.ordenes_trabajo%ROWTYPE;
BEGIN
  v_ref := trim(coalesce(p_ref, ''));
  IF v_ref = '' THEN
    RETURN NULL;
  END IF;

  v_ref := regexp_replace(v_ref, '^OP-?', '', 'i');
  v_ref := regexp_replace(v_ref, '^FICHA[\s_#:\-]*', '', 'i');

  SELECT * INTO v_row
  FROM public.ordenes_trabajo o
  WHERE (
    o.numero_op = trim(p_ref)
    OR o.numero_op = v_ref
    OR o.seguimiento_token::text = trim(p_ref)
  )
    AND COALESCE(o.eliminada, false) = false
  ORDER BY
    CASE WHEN COALESCE(o.visible_en_tablero, true) THEN 0 ELSE 1 END,
    o.fecha_creacion DESC NULLS LAST,
    o.id DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'numero_op', v_row.numero_op,
    'seguimiento_token', v_row.seguimiento_token,
    'cliente', v_row.cliente,
    'estado', v_row.estado,
    'descripcion', v_row.descripcion,
    'fecha_entrega', v_row.fecha_entrega
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_user_id_from_nombre(nombre_usuario text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_id_result integer;
  nombre_limpio text;
  usuarios_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'usuarios'
  ) INTO usuarios_exists;

  IF NOT usuarios_exists THEN
    RETURN NULL;
  END IF;

  nombre_limpio := trim(lower(nombre_usuario));

  IF nombre_limpio IS NULL OR nombre_limpio = '' THEN
    RETURN NULL;
  END IF;

  -- Resolver por id numérico (mismo criterio que el select de operario en crear/editar ficha)
  IF nombre_limpio ~ '^[0-9]+$' THEN
    SELECT u.id INTO user_id_result
    FROM public.usuarios u
    WHERE u.id::text = nombre_limpio
    LIMIT 1;
    IF user_id_result IS NOT NULL THEN
      RETURN user_id_result;
    END IF;
  END IF;

  SELECT id INTO user_id_result
  FROM public.usuarios
  WHERE lower(trim(nombre)) = nombre_limpio
  LIMIT 1;

  IF user_id_result IS NULL AND nombre_limpio LIKE '%@%' THEN
    SELECT id INTO user_id_result
    FROM public.usuarios
    WHERE lower(trim(nombre)) LIKE '%' || split_part(nombre_limpio, '@', 1) || '%'
    LIMIT 1;
  END IF;

  RETURN user_id_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_users_by_sector(sector_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  table_exists boolean := false;
BEGIN
  IF sector_nombre IS NULL OR trim(sector_nombre) = '' THEN
    RETURN;
  END IF;

  BEGIN
    SELECT EXISTS (
      SELECT 1 FROM information_schema."tables"
      WHERE table_schema = 'public'
        AND table_name = 'usuario_sectores'
    ) INTO table_exists;
  EXCEPTION WHEN OTHERS THEN
    table_exists := false;
  END;

  IF table_exists THEN
    BEGIN
      RETURN QUERY
      EXECUTE format('
        SELECT DISTINCT u.id::integer AS user_id, u.nombre::text AS user_nombre
        FROM public.usuarios u
        INNER JOIN public.usuario_sectores us ON u.id = us.usuario_id
        INNER JOIN public.sectores s ON us.sector_id = s.id
        WHERE s.nombre = %L
          AND u.rol IS NOT NULL
          AND u.rol NOT IN (''administracion'', ''gerencia'')
        ORDER BY u.nombre
      ', sector_nombre);
      RETURN;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error usando usuario_sectores, usando fallback: %', SQLERRM;
      table_exists := false;
    END;
  END IF;

  IF NOT table_exists THEN
    RETURN QUERY
    SELECT
      u.id::integer AS user_id,
      u.nombre::text AS user_nombre
    FROM public.usuarios u
    WHERE u.rol IS NOT NULL
      AND u.rol NOT IN ('administracion', 'gerencia')
      AND (
        (sector_nombre = 'Taller de Imprenta' AND (u.rol = 'imprenta' OR u.rol = 'taller-grafico')) OR
        (sector_nombre = 'Taller Gráfico' AND u.rol = 'taller-grafico') OR
        (sector_nombre = 'Metalúrgica' AND u.rol = 'metalurgica') OR
        (sector_nombre = 'Mostrador' AND u.rol = 'mostrador') OR
        (sector_nombre = 'Caja' AND u.rol = 'caja') OR
        (sector_nombre = 'Diseño Gráfico' AND u.rol = 'diseno') OR
        (sector_nombre = 'Instalaciones' AND u.rol = 'instalaciones') OR
        (sector_nombre = 'Asesor Técnico' AND u.rol = 'asesor-tecnico') OR
        (sector_nombre = 'Presupuestos' AND (u.rol = 'presupuestos' OR u.rol = 'asesor-tecnico'))
      )
    ORDER BY u.nombre;
  END IF;

  RETURN;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error crítico en get_users_by_sector para sector "%": %', sector_nombre, SQLERRM;
  RETURN;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_users_by_sector_name(sector_nombre text)
 RETURNS TABLE(user_id integer, user_nombre text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  table_exists boolean;
BEGIN
  -- Verificar si la tabla usuario_sectores existe
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'usuario_sectores'
  ) INTO table_exists;
  
  -- Si la tabla existe, intentar usarla con SQL dinámico
  IF table_exists THEN
    BEGIN
      RETURN QUERY
      EXECUTE '
        SELECT DISTINCT u.id::integer AS user_id, u.nombre::text AS user_nombre
        FROM public.usuarios u
        INNER JOIN public.usuario_sectores us ON u.id = us.usuario_id
        INNER JOIN public.sectores s ON us.sector_id = s.id
        WHERE s.nombre = $1
        ORDER BY u.nombre
      ' USING sector_nombre;
    EXCEPTION WHEN OTHERS THEN
      -- Si hay error, retornar vacío (la tabla no existe o hay problema)
      RAISE WARNING 'Error usando usuario_sectores en get_users_by_sector_name: %', SQLERRM;
      RETURN;
    END;
  ELSE
    -- Si la tabla no existe, retornar vacío
    RETURN;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_usuarios_diseno_admin()
 RETURNS TABLE(user_id integer, user_nombre character varying, user_rol character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT u.id::integer AS user_id, u.nombre::varchar(255) AS user_nombre, u.rol::varchar(50) AS user_rol
  FROM public.usuarios u
  WHERE u.rol IN ('diseno', 'administracion', 'gerencia')
  ORDER BY u.id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_categoria_articulo(p_categoria character varying)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' THEN
    INSERT INTO public.categorias_articulos (categoria)
    VALUES (TRIM(p_categoria))
    ON CONFLICT (categoria) DO NOTHING;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_configuracion_afip(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id integer;
  v_row public.configuracion_afip%ROWTYPE;
BEGIN
  SELECT id INTO v_id FROM public.configuracion_afip WHERE activo = true LIMIT 1;

  IF v_id IS NULL THEN
    INSERT INTO public.configuracion_afip (
      cuit, punto_venta, razon_social, domicilio_comercial, condicion_iva,
      ingresos_brutos, fecha_inicio_actividades, actividad_principal,
      webservice, ambiente, homologacion_aprobada,
      fecha_aprobacion_homologacion, numero_expediente_homologacion,
      url_wsaa_testing, url_wsaa_produccion, url_wsmtxca_testing, url_wsmtxca_produccion,
      ultimo_numero_factura_a, ultimo_numero_factura_b, ultimo_numero_factura_c,
      activo
    ) VALUES (
      coalesce(p_payload->>'cuit', ''),
      coalesce((p_payload->>'punto_venta')::integer, 1),
      coalesce(p_payload->>'razon_social', ''),
      p_payload->>'domicilio_comercial',
      coalesce(p_payload->>'condicion_iva', 'Responsable Inscripto'),
      p_payload->>'ingresos_brutos',
      nullif(p_payload->>'fecha_inicio_actividades', '')::date,
      p_payload->>'actividad_principal',
      coalesce(p_payload->>'webservice', 'wsmtxca'),
      coalesce(p_payload->>'ambiente', 'Testing'),
      coalesce((p_payload->>'homologacion_aprobada')::boolean, false),
      nullif(p_payload->>'fecha_aprobacion_homologacion', '')::date,
      p_payload->>'numero_expediente_homologacion',
      p_payload->>'url_wsaa_testing',
      p_payload->>'url_wsaa_produccion',
      p_payload->>'url_wsmtxca_testing',
      p_payload->>'url_wsmtxca_produccion',
      coalesce((p_payload->>'ultimo_numero_factura_a')::integer, 0),
      coalesce((p_payload->>'ultimo_numero_factura_b')::integer, 0),
      coalesce((p_payload->>'ultimo_numero_factura_c')::integer, 0),
      coalesce((p_payload->>'activo')::boolean, true)
    )
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.configuracion_afip SET
      cuit = coalesce(nullif(p_payload->>'cuit', ''), cuit),
      punto_venta = coalesce((p_payload->>'punto_venta')::integer, punto_venta),
      razon_social = coalesce(nullif(p_payload->>'razon_social', ''), razon_social),
      domicilio_comercial = coalesce(p_payload->>'domicilio_comercial', domicilio_comercial),
      condicion_iva = coalesce(nullif(p_payload->>'condicion_iva', ''), condicion_iva),
      ingresos_brutos = coalesce(p_payload->>'ingresos_brutos', ingresos_brutos),
      fecha_inicio_actividades = coalesce(nullif(p_payload->>'fecha_inicio_actividades', '')::date, fecha_inicio_actividades),
      actividad_principal = coalesce(p_payload->>'actividad_principal', actividad_principal),
      webservice = coalesce(nullif(p_payload->>'webservice', ''), webservice),
      ambiente = coalesce(nullif(p_payload->>'ambiente', ''), ambiente),
      homologacion_aprobada = coalesce((p_payload->>'homologacion_aprobada')::boolean, homologacion_aprobada),
      fecha_aprobacion_homologacion = coalesce(nullif(p_payload->>'fecha_aprobacion_homologacion', '')::date, fecha_aprobacion_homologacion),
      numero_expediente_homologacion = coalesce(p_payload->>'numero_expediente_homologacion', numero_expediente_homologacion),
      url_wsaa_testing = coalesce(p_payload->>'url_wsaa_testing', url_wsaa_testing),
      url_wsaa_produccion = coalesce(p_payload->>'url_wsaa_produccion', url_wsaa_produccion),
      url_wsmtxca_testing = coalesce(p_payload->>'url_wsmtxca_testing', url_wsmtxca_testing),
      url_wsmtxca_produccion = coalesce(p_payload->>'url_wsmtxca_produccion', url_wsmtxca_produccion),
      ultimo_numero_factura_a = coalesce((p_payload->>'ultimo_numero_factura_a')::integer, ultimo_numero_factura_a),
      ultimo_numero_factura_b = coalesce((p_payload->>'ultimo_numero_factura_b')::integer, ultimo_numero_factura_b),
      ultimo_numero_factura_c = coalesce((p_payload->>'ultimo_numero_factura_c')::integer, ultimo_numero_factura_c),
      activo = coalesce((p_payload->>'activo')::boolean, activo),
      updated_at = now()
    WHERE id = v_id;
  END IF;

  RETURN public.get_configuracion_afip_resumen();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_configuracion_condiciones_venta(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_payload IS NULL OR p_payload = '{}'::jsonb THEN
    RAISE EXCEPTION 'Payload vacío';
  END IF;

  INSERT INTO public.configuracion_condiciones_venta (
    id,
    medios,
    cuentas_transferencia_ids,
    tipos_cheque,
    plazos_cheque,
    bancos_cheque,
    transferencia_requiere_comprobante,
    updated_at
  )
  VALUES (
    1,
    COALESCE(p_payload->'medios', '[]'::jsonb),
    COALESCE(p_payload->'cuentas_transferencia_ids', '[]'::jsonb),
    COALESCE(p_payload->'tipos_cheque', '[]'::jsonb),
    COALESCE(p_payload->'plazos_cheque', '[]'::jsonb),
    COALESCE(p_payload->'bancos_cheque', '[]'::jsonb),
    COALESCE((p_payload->>'transferencia_requiere_comprobante')::boolean, true),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    medios = COALESCE(EXCLUDED.medios, configuracion_condiciones_venta.medios),
    cuentas_transferencia_ids = COALESCE(EXCLUDED.cuentas_transferencia_ids, configuracion_condiciones_venta.cuentas_transferencia_ids),
    tipos_cheque = COALESCE(EXCLUDED.tipos_cheque, configuracion_condiciones_venta.tipos_cheque),
    plazos_cheque = COALESCE(EXCLUDED.plazos_cheque, configuracion_condiciones_venta.plazos_cheque),
    bancos_cheque = COALESCE(EXCLUDED.bancos_cheque, configuracion_condiciones_venta.bancos_cheque),
    transferencia_requiere_comprobante = COALESCE(
      EXCLUDED.transferencia_requiere_comprobante,
      configuracion_condiciones_venta.transferencia_requiere_comprobante
    ),
    updated_at = now();

  RETURN public.get_configuracion_condiciones_venta();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_configuracion_precios_ventas(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_recargos jsonb;
BEGIN
  v_recargos := COALESCE(p_payload->'recargos', '[]'::jsonb);
  IF jsonb_typeof(v_recargos) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'recargos debe ser un array JSON';
  END IF;

  INSERT INTO public.configuracion_precios_ventas (
    id, iva_porcentaje, iva_activo, recargos, updated_at
  ) VALUES (
    1,
    COALESCE((p_payload->>'iva_porcentaje')::numeric, 21),
    COALESCE((p_payload->>'iva_activo')::boolean, true),
    v_recargos,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    iva_porcentaje = COALESCE((p_payload->>'iva_porcentaje')::numeric, configuracion_precios_ventas.iva_porcentaje),
    iva_activo = COALESCE((p_payload->>'iva_activo')::boolean, configuracion_precios_ventas.iva_activo),
    recargos = v_recargos,
    updated_at = now();

  RETURN public.get_configuracion_precios_ventas();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_preferencias_cliente(p_dni_cuit character varying, p_preferencias text DEFAULT NULL::text, p_notas_internas text DEFAULT NULL::text, p_es_vip boolean DEFAULT false)
 RETURNS TABLE(id integer, dni_cuit character varying, preferencias text, notas_internas text, es_vip boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id integer;
BEGIN
  INSERT INTO public.preferencias_clientes (dni_cuit, preferencias, notas_internas, es_vip)
  VALUES (UPPER(p_dni_cuit), p_preferencias, p_notas_internas, p_es_vip)
  ON CONFLICT (dni_cuit) 
  DO UPDATE SET
    preferencias = EXCLUDED.preferencias,
    notas_internas = EXCLUDED.notas_internas,
    es_vip = EXCLUDED.es_vip,
    updated_at = now()
  RETURNING public.preferencias_clientes.id INTO v_id;

  RETURN QUERY
  SELECT 
    pc.id,
    pc.dni_cuit,
    pc.preferencias,
    pc.notas_internas,
    pc.es_vip
  FROM public.preferencias_clientes pc
  WHERE pc.id = v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_reloj_reporte_semanal(p_periodo_desde date, p_periodo_hasta date, p_archivo_nombre text, p_payload jsonb, p_registrado_por integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id bigint;
BEGIN
  IF p_periodo_desde IS NULL OR p_periodo_hasta IS NULL THEN
    RAISE EXCEPTION 'periodo_desde y periodo_hasta son obligatorios';
  END IF;
  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'payload debe ser un objeto JSON';
  END IF;

  INSERT INTO public.rrhh_reloj_reportes_semanales (
    periodo_desde,
    periodo_hasta,
    archivo_nombre,
    payload,
    registrado_por,
    updated_at
  )
  VALUES (
    p_periodo_desde,
    p_periodo_hasta,
    NULLIF(trim(p_archivo_nombre), ''),
    p_payload,
    p_registrado_por,
    now()
  )
  ON CONFLICT (periodo_desde, periodo_hasta) DO UPDATE SET
    archivo_nombre = EXCLUDED.archivo_nombre,
    payload = EXCLUDED.payload,
    registrado_por = EXCLUDED.registrado_por,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guardar_subcategoria_articulo(p_categoria character varying, p_subcategoria character varying)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF p_categoria IS NOT NULL AND TRIM(p_categoria) != '' AND
     p_subcategoria IS NOT NULL AND TRIM(p_subcategoria) != '' THEN
    -- Primero asegurar que la categoría existe
    INSERT INTO public.categorias_articulos (categoria)
    VALUES (TRIM(p_categoria))
    ON CONFLICT (categoria) DO NOTHING;
    
    -- Luego guardar la subcategoría
    INSERT INTO public.subcategorias_articulos (categoria, subcategoria)
    VALUES (TRIM(p_categoria), TRIM(p_subcategoria))
    ON CONFLICT (categoria, subcategoria) DO NOTHING;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.habilitar_acceso_cliente(p_id integer, p_usuario character varying, p_password text, p_actor_id integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, usuario character varying, nombre character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.clientes WHERE clientes.id = p_id) THEN
    RAISE EXCEPTION 'Cliente no encontrado';
  END IF;

  IF p_usuario IS NULL OR trim(p_usuario) = '' THEN
    RAISE EXCEPTION 'El usuario es requerido';
  END IF;

  IF EXISTS (SELECT 1 FROM public.clientes c WHERE c.usuario = p_usuario AND c.id != p_id) THEN
    RAISE EXCEPTION 'El usuario "%" ya existe', p_usuario;
  END IF;

  IF length(p_password) < 6 THEN
    RAISE EXCEPTION 'La contraseña debe tener al menos 6 caracteres';
  END IF;

  UPDATE public.clientes
  SET
    usuario = trim(p_usuario),
    password_hash = crypt(p_password, gen_salt('bf')),
    es_cliente_web = true,
    activo = true,
    updated_at = now()
  WHERE clientes.id = p_id;

  RETURN QUERY
  SELECT c.id, c.usuario::varchar, c.nombre::varchar
  FROM public.clientes c
  WHERE c.id = p_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.habilitar_checklists_planilla_preliminar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  ficha_relacionada record;
  sector_relacionado text;
BEGIN
  -- Solo procesar si es una ficha No OP y se marca como Planilla Preliminar
  IF NEW.es_ficha_no_op = true AND NEW.planilla_preliminar = true AND (OLD.planilla_preliminar IS NULL OR OLD.planilla_preliminar = false) THEN
    
    -- Determinar el sector relacionado según el sector actual
    IF NEW.sector = 'Asesor Técnico' THEN
      sector_relacionado := 'Presupuestos';
    ELSIF NEW.sector = 'Presupuestos' THEN
      sector_relacionado := 'Asesor Técnico';
    ELSE
      -- Si no es uno de estos sectores, no hacer nada
      RETURN NEW;
    END IF;
    
    -- Buscar la ficha relacionada (mismo numero_op, diferente sector, también No OP)
    SELECT * INTO ficha_relacionada
    FROM public.ordenes_trabajo
    WHERE numero_op = NEW.numero_op
      AND sector = sector_relacionado
      AND es_ficha_no_op = true
      AND id != NEW.id
    LIMIT 1;
    
    -- Si existe la ficha relacionada, habilitar los checklists
    IF FOUND THEN
      UPDATE public.ordenes_trabajo
      SET 
        -- Los checklists ya están disponibles por defecto (false), pero podemos asegurar que estén habilitados
        -- No necesitamos cambiar nada aquí, solo notificar
        updated_at = now()
      WHERE id = ficha_relacionada.id;
      
      RAISE NOTICE '✅ Ficha relacionada encontrada (ID: %, Sector: %) - Checklists habilitados para avanzar en el proyecto', 
        ficha_relacionada.id, sector_relacionado;
    ELSE
      RAISE NOTICE '⚠️ No se encontró ficha relacionada para OP % en sector %', NEW.numero_op, sector_relacionado;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.iniciar_tiempo_trabajo(p_id_orden integer, p_usuario_id integer, p_usuario_nombre character varying, p_hora_inicio time without time zone DEFAULT CURRENT_TIME, p_descripcion text DEFAULT NULL::text, p_tipo_trabajo text DEFAULT 'diseno'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_new_id integer;
BEGIN
  -- Verificar si ya hay un registro activo (sin hora_fin) para esta orden y usuario
  SELECT id INTO v_new_id
  FROM public.tiempo_trabajo
  WHERE id_orden = p_id_orden
    AND usuario_id = p_usuario_id
    AND hora_fin IS NULL
    AND fecha = CURRENT_DATE;

  IF v_new_id IS NOT NULL THEN
    -- Ya existe un registro activo, retornar su ID
    RETURN v_new_id;
  END IF;

  -- Crear nuevo registro
  INSERT INTO public.tiempo_trabajo (
    id_orden,
    usuario_id,
    usuario_nombre,
    fecha,
    hora_inicio,
    descripcion,
    tipo_trabajo
  )
  VALUES (
    p_id_orden,
    p_usuario_id,
    p_usuario_nombre,
    CURRENT_DATE,
    p_hora_inicio,
    p_descripcion,
    p_tipo_trabajo
  )
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.inscribirse_capacitacion(p_id_capacitacion integer, p_id_usuario integer)
 RETURNS capacitaciones_inscripciones
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_capacitacion public.capacitaciones;
  v_cupos_disponibles integer;
  v_inscripcion_existente integer;
  v_result public.capacitaciones_inscripciones;
BEGIN
  -- Verificar que la capacitación existe
  SELECT * INTO v_capacitacion FROM public.capacitaciones WHERE id = p_id_capacitacion;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Capacitación no encontrada';
  END IF;

  -- Verificar que la capacitación esté abierta o planificada
  IF v_capacitacion.estado NOT IN ('abierta', 'planificada', 'en_curso') THEN
    RAISE EXCEPTION 'La capacitación no está disponible para inscripciones';
  END IF;

  -- Verificar que no esté ya inscrito
  SELECT id INTO v_inscripcion_existente 
  FROM public.capacitaciones_inscripciones 
  WHERE id_capacitacion = p_id_capacitacion 
    AND id_usuario = p_id_usuario
    AND estado NOT IN ('cancelado', 'rechazado');
  
  IF v_inscripcion_existente IS NOT NULL THEN
    RAISE EXCEPTION 'Ya estás inscrito en esta capacitación';
  END IF;

  -- Verificar cupos disponibles
  IF v_capacitacion.cupo_maximo IS NOT NULL THEN
    SELECT COUNT(*) INTO v_cupos_disponibles
    FROM public.capacitaciones_inscripciones
    WHERE id_capacitacion = p_id_capacitacion 
      AND estado IN ('inscrito', 'aprobado', 'completado');
    
    IF v_cupos_disponibles >= v_capacitacion.cupo_maximo THEN
      RAISE EXCEPTION 'No hay cupos disponibles';
    END IF;
  END IF;

  -- Verificar fecha límite
  IF v_capacitacion.fecha_limite_inscripcion IS NOT NULL 
     AND v_capacitacion.fecha_limite_inscripcion < CURRENT_DATE THEN
    RAISE EXCEPTION 'La fecha límite de inscripción ha pasado';
  END IF;

  -- Crear inscripción
  INSERT INTO public.capacitaciones_inscripciones (
    id_capacitacion, id_usuario, estado
  )
  VALUES (
    p_id_capacitacion, p_id_usuario,
    CASE WHEN v_capacitacion.requiere_aprobacion THEN 'pendiente' ELSE 'inscrito' END
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.inventario_sector_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.kpi_fallas_entrega(p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH encuestas AS (
    SELECT
      s.id,
      s.rating,
      COALESCE(NULLIF(btrim(o.sector), ''), 'Sin sector') AS sector,
      CASE
        WHEN s.rating > 3 THEN NULL
        WHEN c.id IS NULL THEN 'Pendiente de clasificar'
        WHEN c.revisar THEN 'Sin clasificar (revisar)'
        ELSE c.categoria
      END AS motivo
    FROM public.atencion_satisfaccion_entrega s
    LEFT JOIN public.ordenes_trabajo o
      ON o.id = s.orden_id OR (s.orden_id IS NULL AND o.numero_op = s.numero_op)
    LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'motivo_falla_entrega' AND c.entidad_id = s.id
    WHERE (s.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date BETWEEN p_desde AND p_hasta
  ),
  fallas AS (
    SELECT * FROM encuestas WHERE motivo IS NOT NULL
  )
  SELECT jsonb_build_object(
    'encuestas', (SELECT count(*) FROM encuestas),
    'insatisfechas', (SELECT count(*) FROM fallas),
    'rating_promedio', (SELECT round(avg(rating)::numeric, 2) FROM encuestas),
    'por_motivo', COALESCE(
      (SELECT jsonb_agg(jsonb_build_object('motivo', motivo, 'cantidad', cantidad) ORDER BY cantidad DESC)
       FROM (SELECT motivo, count(*) AS cantidad FROM fallas GROUP BY motivo) m),
      '[]'::jsonb
    ),
    'por_sector', COALESCE(
      (SELECT jsonb_agg(jsonb_build_object('sector', sector, 'motivo', motivo, 'cantidad', cantidad)
                        ORDER BY cantidad DESC, sector)
       FROM (SELECT sector, motivo, count(*) AS cantidad FROM fallas GROUP BY sector, motivo) sm),
      '[]'::jsonb
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.kpi_ventas_por_rubro(p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH items AS (
    SELECT
      vi.precio_total,
      CASE
        WHEN c.id IS NULL THEN 'Pendiente de clasificar'
        WHEN c.revisar THEN 'Sin clasificar (revisar)'
        ELSE c.categoria
      END AS rubro,
      c.fuente
    FROM public.ventas_items vi
    JOIN public.ventas v ON v.id = vi.id_venta
    LEFT JOIN public.clasificaciones_ia c ON c.tipo = 'rubro_venta_item' AND c.entidad_id = vi.id
    WHERE v.fecha_venta BETWEEN p_desde AND p_hasta
      AND COALESCE(v.estado_pago, '') <> 'Cancelado'
  ),
  por_rubro AS (
    SELECT
      rubro,
      round(sum(COALESCE(precio_total, 0)), 2) AS monto,
      count(*) AS items,
      count(*) FILTER (WHERE fuente = 'ia') AS items_ia
    FROM items
    GROUP BY rubro
  )
  SELECT jsonb_build_object(
    'monto_total', COALESCE((SELECT round(sum(COALESCE(precio_total, 0)), 2) FROM items), 0),
    'items', (SELECT count(*) FROM items),
    'por_rubro', COALESCE(
      (SELECT jsonb_agg(jsonb_build_object('rubro', rubro, 'monto', monto, 'items', items, 'items_ia', items_ia)
                        ORDER BY monto DESC)
       FROM por_rubro),
      '[]'::jsonb
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.list_ordenes_trabajo_tablero(p_limit integer DEFAULT 800)
 RETURNS SETOF ordenes_trabajo
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT o.*
  FROM public.ordenes_trabajo o
  ORDER BY o.id DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 800), 2500));
$function$
;

CREATE OR REPLACE FUNCTION public.listar_actas_sector(p_id_sector integer DEFAULT NULL::integer, p_sector_nombre text DEFAULT NULL::text, p_fecha_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone, p_tipo_novedad text DEFAULT NULL::text, p_limit integer DEFAULT 100, p_offset integer DEFAULT 0)
 RETURNS TABLE(id integer, id_sector integer, sector_nombre text, fecha timestamp with time zone, usuario_id integer, usuario_nombre text, titulo text, contenido text, tipo_novedad text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.id_sector,
    a.sector_nombre,
    a.fecha,
    a.usuario_id,
    a.usuario_nombre,
    a.titulo,
    a.contenido,
    a.tipo_novedad,
    a.created_at,
    a.updated_at
  FROM public.libro_actas_sectores a
  WHERE 
    (p_id_sector IS NULL OR a.id_sector = p_id_sector)
    AND (p_sector_nombre IS NULL OR a.sector_nombre ILIKE '%' || p_sector_nombre || '%')
    AND (p_fecha_desde IS NULL OR a.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR a.fecha <= p_fecha_hasta)
    AND (p_tipo_novedad IS NULL OR a.tipo_novedad = p_tipo_novedad)
  ORDER BY a.fecha DESC, a.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_briefs_pendientes()
 RETURNS TABLE(id integer, token character varying, cliente_nombre_completo text, cliente_empresa text, telefono_cliente text, email_cliente text, tipo_producto_servicio text[], objetivo_proyecto text, brief_publico text, donde_colocados text, estilo_diseno text, fecha_creacion timestamp without time zone, fecha_completado timestamp without time zone, completado boolean, es_urgencia boolean, mockup_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    b.id,
    b.token,
    b.cliente_nombre_completo,
    b.cliente_empresa,
    b.telefono_cliente,
    b.email_cliente,
    b.tipo_producto_servicio,
    b.objetivo_proyecto,
    b.brief_publico,
    b.donde_colocados,
    b.estilo_diseno,
    b.fecha_creacion,
    b.fecha_completado,
    b.completado,
    b.es_urgencia,
    public.brief_mockup_url(b.id) AS mockup_url
  FROM public.briefs_publicos b
  WHERE b.id_orden_asociada IS NULL
  ORDER BY b.fecha_completado DESC NULLS LAST, b.fecha_creacion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_briefs_por_cliente(p_id_cliente integer)
 RETURNS TABLE(id integer, token character varying, cliente_nombre_completo text, cliente_empresa text, email_cliente text, brief_publico text, objetivo_proyecto text, tipo_producto_servicio text[], completado boolean, id_orden_asociada integer, numero_op character varying, fecha_creacion timestamp without time zone, fecha_completado timestamp without time zone, es_urgencia boolean, estado character varying, etapa_taller_grafico character varying, etapa_instalaciones character varying, etapa_taller_imprenta character varying, etapa_impresion_digital character varying, etapa_metalurgica character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_email text;
BEGIN
  SELECT c.email INTO v_email FROM public.clientes c WHERE c.id = p_id_cliente;
  IF v_email IS NULL OR v_email = '' THEN
    RETURN QUERY
    SELECT
      b.id, b.token, b.cliente_nombre_completo, b.cliente_empresa, b.email_cliente,
      b.brief_publico, b.objetivo_proyecto, b.tipo_producto_servicio, b.completado,
      b.id_orden_asociada, o.numero_op, b.fecha_creacion, b.fecha_completado, b.es_urgencia,
      o.estado, o.etapa_taller_grafico, o.etapa_instalaciones, o.etapa_taller_imprenta,
      o.etapa_impresion_digital, o.etapa_metalurgica
    FROM public.briefs_publicos b
    LEFT JOIN public.ordenes_trabajo o ON o.id = b.id_orden_asociada
    WHERE b.id_cliente = p_id_cliente
    ORDER BY COALESCE(b.fecha_completado, b.fecha_creacion) DESC;
  ELSE
    RETURN QUERY
    SELECT
      b.id, b.token, b.cliente_nombre_completo, b.cliente_empresa, b.email_cliente,
      b.brief_publico, b.objetivo_proyecto, b.tipo_producto_servicio, b.completado,
      b.id_orden_asociada, o.numero_op, b.fecha_creacion, b.fecha_completado, b.es_urgencia,
      o.estado, o.etapa_taller_grafico, o.etapa_instalaciones, o.etapa_taller_imprenta,
      o.etapa_impresion_digital, o.etapa_metalurgica
    FROM public.briefs_publicos b
    LEFT JOIN public.ordenes_trabajo o ON o.id = b.id_orden_asociada
    WHERE (b.email_cliente = v_email OR b.id_cliente = p_id_cliente)
    ORDER BY COALESCE(b.fecha_completado, b.fecha_creacion) DESC;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_comunicados_rrhh_masivos(p_usuario_id integer)
 RETURNS TABLE(titulo text, descripcion text, tipo text, ultima timestamp with time zone, copias bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('recursos-humanos', 'administracion')
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  RETURN QUERY
  SELECT
    un.title::text,
    COALESCE(un.description, '')::text,
    un.type::text,
    max(un."timestamp") AS ultima,
    count(*)::bigint AS copias
  FROM public.user_notifications un
  WHERE un.origen = 'rrhh_masivo'
  GROUP BY un.title, un.description, un.type
  ORDER BY max(un."timestamp") DESC
  LIMIT 50;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_empleados_reloj_tablet()
 RETURNS TABLE(id_usuario integer, nombre text, apellido text, sector text, foto_url text, login text, entrada_hoy text, salida_hoy text, tiene_foto_legajo boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    u.id AS id_usuario,
    COALESCE(NULLIF(trim(l.nombre), ''), '') AS nombre,
    COALESCE(NULLIF(trim(l.apellido), ''), '') AS apellido,
    COALESCE(NULLIF(trim(l.sector), ''), '') AS sector,
    l.foto_url,
    u.nombre AS login,
    CASE
      WHEN a.hora_entrada IS NOT NULL THEN to_char(a.hora_entrada AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI')
      ELSE NULL
    END AS entrada_hoy,
    CASE
      WHEN a.hora_salida IS NOT NULL THEN to_char(a.hora_salida AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI')
      ELSE NULL
    END AS salida_hoy,
    COALESCE(NULLIF(trim(l.foto_url), ''), '') <> '' AS tiene_foto_legajo
  FROM public.usuarios u
  INNER JOIN public.legajos_empleados l ON l.id_usuario = u.id
  LEFT JOIN public.asistencia a
    ON a.id_usuario = u.id
    AND a.fecha = (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
  WHERE COALESCE(u.activo, true)
    AND NOT public.es_usuario_rrhh_generico(u.nombre)
  ORDER BY l.apellido, l.nombre, u.nombre;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_envios_archivos_qr(p_actor_id integer, p_estado text DEFAULT NULL::text)
 RETURNS TABLE(id bigint, codigo text, archivos jsonb, cantidad integer, bytes bigint, estado text, atendido_por integer, atendido_por_nombre text, atendido_at timestamp with time zone, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.usuarios u WHERE u.id = p_actor_id AND COALESCE(u.activo, true) = true
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  RETURN QUERY
  SELECT e.id, e.codigo, e.archivos, e.cantidad, e.bytes, e.estado,
         e.atendido_por, u.nombre::text, e.atendido_at, e.created_at
  FROM public.envios_archivos_qr e
  LEFT JOIN public.usuarios u ON u.id = e.atendido_por
  WHERE (p_estado IS NULL OR e.estado = p_estado)
    AND e.created_at > now() - interval '60 days'
  ORDER BY e.created_at DESC
  LIMIT 300;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_fechas_plot_hoy()
 RETURNS TABLE(id_usuario integer, nombre_mostrar text, cumple_hoy boolean, aniversario_empresa_hoy boolean, anios_en_empresa integer, foto_url text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  hoy date;
BEGIN
  hoy := (CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;

  RETURN QUERY
  SELECT
    l.id_usuario,
    COALESCE(
      NULLIF(TRIM(CONCAT(COALESCE(l.nombre, ''), ' ', COALESCE(l.apellido, ''))), ''),
      u.nombre,
      'Usuario ' || l.id_usuario::text
    )::text AS nombre_mostrar,
    (
      l.fecha_nacimiento IS NOT NULL
      AND EXTRACT(MONTH FROM l.fecha_nacimiento::date) = EXTRACT(MONTH FROM hoy)
      AND EXTRACT(DAY FROM l.fecha_nacimiento::date) = EXTRACT(DAY FROM hoy)
    ) AS cumple_hoy,
    (
      l.fecha_ingreso IS NOT NULL
      AND EXTRACT(MONTH FROM l.fecha_ingreso::date) = EXTRACT(MONTH FROM hoy)
      AND EXTRACT(DAY FROM l.fecha_ingreso::date) = EXTRACT(DAY FROM hoy)
    ) AS aniversario_empresa_hoy,
    CASE
      WHEN l.fecha_ingreso IS NOT NULL
        AND EXTRACT(MONTH FROM l.fecha_ingreso::date) = EXTRACT(MONTH FROM hoy)
        AND EXTRACT(DAY FROM l.fecha_ingreso::date) = EXTRACT(DAY FROM hoy)
      THEN EXTRACT(YEAR FROM age(hoy, l.fecha_ingreso::date))::integer
      ELSE NULL::integer
    END AS anios_en_empresa,
    NULLIF(TRIM(l.foto_url), '')::text AS foto_url
  FROM public.legajos_empleados l
  INNER JOIN public.usuarios u ON u.id = l.id_usuario
  WHERE COALESCE(u.activo, true) = true
    AND (
      (
        l.fecha_nacimiento IS NOT NULL
        AND EXTRACT(MONTH FROM l.fecha_nacimiento::date) = EXTRACT(MONTH FROM hoy)
        AND EXTRACT(DAY FROM l.fecha_nacimiento::date) = EXTRACT(DAY FROM hoy)
      )
      OR
      (
        l.fecha_ingreso IS NOT NULL
        AND EXTRACT(MONTH FROM l.fecha_ingreso::date) = EXTRACT(MONTH FROM hoy)
        AND EXTRACT(DAY FROM l.fecha_ingreso::date) = EXTRACT(DAY FROM hoy)
      )
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_marcaciones_tablet_rango(p_desde date, p_hasta date)
 RETURNS TABLE(id bigint, id_usuario integer, empleado text, sector text, tipo text, marcado_at timestamp with time zone, hora_argentina text, verificacion_confianza numeric, verificacion_detalle text, dispositivo_id text, foto_url text, legajo_foto_url text, tarde boolean, minutos_tarde integer, hora_esperada text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    m.id,
    m.id_usuario,
    trim(coalesce(l.apellido, '') || ', ' || coalesce(l.nombre, '')) AS empleado,
    coalesce(l.sector, '') AS sector,
    m.tipo,
    m.marcado_at,
    to_char(m.marcado_at AT TIME ZONE 'America/Argentina/Buenos_Aires', 'HH24:MI') AS hora_argentina,
    m.verificacion_confianza,
    m.verificacion_detalle,
    m.dispositivo_id,
    m.foto_url,
    l.foto_url AS legajo_foto_url,
    (
      m.tipo = 'entrada'
      AND base.hora_entrada IS NOT NULL
      AND GREATEST(
        0,
        (
          EXTRACT(
            EPOCH FROM (
              (m.marcado_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::time - base.hora_entrada
            )
          ) / 60
        )::integer - 15
      ) > 0
    ) AS tarde,
    CASE
      WHEN m.tipo = 'entrada' AND base.hora_entrada IS NOT NULL THEN
        GREATEST(
          0,
          (
            EXTRACT(
              EPOCH FROM (
                (m.marcado_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::time - base.hora_entrada
              )
            ) / 60
          )::integer - 15
        )
      ELSE 0
    END AS minutos_tarde,
    CASE
      WHEN base.hora_entrada IS NULL THEN NULL
      ELSE to_char(base.hora_entrada, 'HH24:MI')
    END AS hora_esperada
  FROM public.rrhh_reloj_tablet_marcaciones m
  LEFT JOIN public.legajos_empleados l ON l.id_usuario = m.id_usuario
  LEFT JOIN LATERAL (
    SELECT public.obtener_hora_entrada_fijo_vigente(
      m.id_usuario,
      (m.marcado_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
    ) AS hora_entrada
  ) base ON true
  WHERE (m.marcado_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date BETWEEN p_desde AND p_hasta
  ORDER BY m.marcado_at DESC;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_mensajes_pedido_no_leidos_cliente(p_id_cliente integer)
 RETURNS TABLE(id_pedido integer, cantidad integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    m.id_pedido_cliente AS id_pedido,
    COUNT(*)::integer AS cantidad
  FROM public.mensajes_pedidos_clientes m
  INNER JOIN public.pedidos_clientes pc ON pc.id = m.id_pedido_cliente
  WHERE pc.id_cliente = p_id_cliente
    AND m.es_del_cliente = false
    AND COALESCE(m.leido, false) = false
  GROUP BY m.id_pedido_cliente
  ORDER BY m.id_pedido_cliente;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_notificaciones_cliente(p_id_cliente integer)
 RETURNS TABLE(id integer, tipo character varying, titulo character varying, mensaje text, id_pedido integer, id_reclamo integer, leida boolean, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    n.id,
    n.tipo,
    n.titulo,
    n.mensaje,
    n.id_pedido,
    n.id_reclamo,
    n.leida,
    n.created_at
  FROM public.clientes_notificaciones n
  WHERE n.id_cliente = p_id_cliente
  ORDER BY n.created_at DESC;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.listar_pantalla_totem_publica(p_horas integer DEFAULT 48, p_limite_visitas integer DEFAULT 30, p_limite_impresiones integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_horas integer := greatest(1, least(coalesce(p_horas, 48), 168));
  v_lim_v integer := greatest(1, least(coalesce(p_limite_visitas, 30), 80));
  v_lim_i integer := greatest(1, least(coalesce(p_limite_impresiones, 30), 80));
  v_desde timestamptz := now() - make_interval(hours => v_horas);
  v_visitas jsonb;
  v_impresiones jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.fecha_atencion DESC), '[]'::jsonb)
  INTO v_visitas
  FROM (
    SELECT
      a.id,
      a.cliente_nombre,
      a.notas,
      a.fecha_atencion,
      a.tipo
    FROM public.atenciones_mostrador a
    WHERE a.fecha_atencion >= v_desde
      AND (
        lower(coalesce(a.usuario_nombre, '')) LIKE '%totem%'
        OR coalesce(a.notas, '') ILIKE '%tótem%'
        OR coalesce(a.notas, '') ILIKE '%totem%'
      )
    ORDER BY a.fecha_atencion DESC
    LIMIT v_lim_v
  ) t;

  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.created_at DESC), '[]'::jsonb)
  INTO v_impresiones
  FROM (
    SELECT
      s.id,
      s.cliente_nombre,
      s.cantidad_hojas,
      s.tipo_impresion,
      s.estado_pago,
      s.numero_op,
      s.created_at,
      s.impreso_at
    FROM public.totem_impresion_solicitudes s
    WHERE s.created_at >= v_desde
      AND s.impreso_at IS NULL
    ORDER BY s.created_at DESC
    LIMIT v_lim_i
  ) t;

  RETURN jsonb_build_object(
    'visitas', coalesce(v_visitas, '[]'::jsonb),
    'impresiones', coalesce(v_impresiones, '[]'::jsonb),
    'generado_en', to_jsonb(now())
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_pedidos_chat_operario(p_id_usuario integer)
 RETURNS TABLE(id_pedido integer, numero_pedido text, titulo_trabajo text, id_job integer, mensajes_no_leidos integer, ultimo_mensaje_at timestamp without time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    pc.id AS id_pedido,
    COALESCE(j.numero_pedido, pc.numero_pedido)::text AS numero_pedido,
    j.titulo::text AS titulo_trabajo,
    j.id AS id_job,
    (
      SELECT COUNT(*)::integer
      FROM public.mensajes_pedidos_clientes m
      WHERE m.id_pedido_cliente = pc.id
        AND m.es_del_cliente = true
        AND COALESCE(m.leido, false) = false
    ) AS mensajes_no_leidos,
    (
      SELECT MAX(m.fecha_creacion)
      FROM public.mensajes_pedidos_clientes m
      WHERE m.id_pedido_cliente = pc.id
    ) AS ultimo_mensaje_at
  FROM public.work_pool_jobs j
  INNER JOIN public.pedidos_clientes pc ON pc.id = j.id_pedido_cliente
  WHERE j.id_usuario_asignado = p_id_usuario
    AND j.id_pedido_cliente IS NOT NULL
    AND j.estado NOT IN ('disponible', 'cancelado')
  ORDER BY ultimo_mensaje_at DESC NULLS LAST, j.updated_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_presupuestos_clientes_admin(p_estado character varying DEFAULT NULL::character varying, p_id_cliente integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, numero_presupuesto character varying, id_cliente integer, cliente_nombre text, cliente_empresa text, cliente_email text, estado character varying, fecha_creacion timestamp with time zone, fecha_envio timestamp with time zone, fecha_vencimiento date, precio_total numeric, id_pedido_asociado integer, id_op_asociada integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.numero_presupuesto,
    p.id_cliente,
    c.nombre::text as cliente_nombre,
    COALESCE(c.empresa::text, '') as cliente_empresa,
    c.email::text as cliente_email,
    p.estado,
    p.fecha_creacion,
    p.fecha_envio,
    p.fecha_vencimiento,
    p.precio_total,
    p.id_pedido_asociado,
    p.id_op_asociada
  FROM public.presupuestos_clientes p
  JOIN public.clientes c ON c.id = p.id_cliente
  WHERE 
    (p_estado IS NULL OR p.estado = p_estado)
    AND (p_id_cliente IS NULL OR p.id_cliente = p_id_cliente)
    AND (p_fecha_desde IS NULL OR p.fecha_creacion::date >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR p.fecha_creacion::date <= p_fecha_hasta)
  ORDER BY p.fecha_creacion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_presupuestos_ventas_admin(p_estado character varying DEFAULT NULL::character varying, p_id_cliente integer DEFAULT NULL::integer, p_id_vendedor integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, id_cliente integer, numero_presupuesto character varying, estado character varying, fecha_creacion timestamp with time zone, fecha_envio timestamp with time zone, fecha_respuesta timestamp with time zone, fecha_vencimiento date, observaciones_cliente text, observaciones_internas text, precio_total numeric, id_op_asociada integer, id_venta_asociada integer, id_vendedor integer, nombre_vendedor character varying, cliente_nombre character varying, cliente_telefono character varying, cliente_email character varying, cliente_dni_cuit character varying, cliente_empresa character varying, cliente_direccion text, created_at timestamp with time zone, updated_at timestamp with time zone, tipo_lista_precio character varying, formas_pago text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.id_cliente,
    p.numero_presupuesto,
    p.estado,
    p.fecha_creacion,
    p.fecha_envio,
    p.fecha_respuesta,
    p.fecha_vencimiento,
    p.observaciones_cliente,
    p.observaciones_internas,
    p.precio_total,
    p.id_op_asociada,
    p.id_venta_asociada,
    p.id_vendedor,
    p.nombre_vendedor,
    p.cliente_nombre,
    p.cliente_telefono,
    p.cliente_email,
    p.cliente_dni_cuit,
    p.cliente_empresa,
    p.cliente_direccion,
    p.created_at,
    p.updated_at,
    p.tipo_lista_precio,
    COALESCE(p.formas_pago, '{}'::text[])
  FROM public.presupuestos_ventas p
  WHERE
    (p_estado IS NULL OR p.estado = p_estado)
    AND (p_id_cliente IS NULL OR p.id_cliente = p_id_cliente)
    AND (p_id_vendedor IS NULL OR p.id_vendedor = p_id_vendedor)
    AND (p_fecha_desde IS NULL OR DATE(p.fecha_creacion) >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR DATE(p.fecha_creacion) <= p_fecha_hasta)
  ORDER BY p.fecha_creacion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_sesiones_plataforma(p_solicitante_id integer, p_fecha_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone, p_usuario_id integer DEFAULT NULL::integer, p_limit integer DEFAULT 200)
 RETURNS TABLE(id uuid, usuario_id integer, nombre_usuario text, rol_usuario text, client_session_id text, started_at timestamp with time zone, last_seen_at timestamp with time zone, ended_at timestamp with time zone, entry_path text, user_agent text, ip_address text, device_info jsonb, kind text, page_view_count integer, duracion_segundos integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_rol text;
BEGIN
  SELECT u.rol::text INTO v_rol
  FROM public.usuarios u
  WHERE u.id = p_solicitante_id;

  IF v_rol IS NULL OR v_rol NOT IN ('administracion', 'gerencia') THEN
    RAISE EXCEPTION 'Sin permiso';
  END IF;

  RETURN QUERY
  SELECT
    s.id,
    s.usuario_id,
    u.nombre::text,
    u.rol::text,
    s.client_session_id,
    s.started_at,
    s.last_seen_at,
    s.ended_at,
    s.entry_path,
    s.user_agent,
    s.ip_address,
    s.device_info,
    s.kind,
    s.page_view_count,
    GREATEST(
      0,
      EXTRACT(EPOCH FROM (COALESCE(s.ended_at, s.last_seen_at) - s.started_at))::integer
    )
  FROM public.platform_sessions s
  JOIN public.usuarios u ON u.id = s.usuario_id
  WHERE (p_usuario_id IS NULL OR s.usuario_id = p_usuario_id)
    AND (p_fecha_desde IS NULL OR s.started_at >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR s.started_at <= p_fecha_hasta)
  ORDER BY s.started_at DESC
  LIMIT LEAST(COALESCE(p_limit, 200), 500);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_solicitudes_alta_cliente(p_actor_id integer, p_estado text DEFAULT NULL::text)
 RETURNS TABLE(id bigint, nombre text, apellido text, dni_cuit text, telefono text, direccion text, email text, condicion_iva text, razon_social text, observaciones text, estado text, motivo_rechazo text, id_cliente integer, cliente_existente boolean, revisado_por integer, revisado_por_nombre text, revisado_at timestamp with time zone, created_at timestamp with time zone, posible_duplicado_id integer, posible_duplicado_nombre text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT public.actor_puede_gestionar_clientes(p_actor_id) THEN
    RAISE EXCEPTION 'No autorizado para gestionar clientes';
  END IF;
  RETURN QUERY
  SELECT
    s.id, s.nombre, s.apellido, s.dni_cuit, s.telefono, s.direccion, s.email, s.condicion_iva,
    s.razon_social, s.observaciones, s.estado, s.motivo_rechazo, s.id_cliente, s.cliente_existente,
    s.revisado_por, u.nombre::text, s.revisado_at, s.created_at,
    dup.id, dup.nombre
  FROM public.solicitudes_alta_cliente s
  LEFT JOIN public.usuarios u ON u.id = s.revisado_por
  LEFT JOIN LATERAL (
    SELECT c.id, trim(c.nombre || ' ' || COALESCE(c.apellido, ''))::text AS nombre
    FROM public.clientes c
    WHERE (length(s.dni_cuit) >= 7 AND (
            public.solo_digitos(c.dni_cuit) = s.dni_cuit
            -- DNI dentro del CUIT/CUIL (posiciones 3 a 10).
            OR (length(s.dni_cuit) = 11 AND public.solo_digitos(c.dni_cuit) = ltrim(substr(s.dni_cuit, 3, 8), '0'))
            OR (length(s.dni_cuit) <= 8 AND length(public.solo_digitos(c.dni_cuit)) = 11
                AND ltrim(substr(public.solo_digitos(c.dni_cuit), 3, 8), '0') = ltrim(s.dni_cuit, '0'))
          ))
       OR (s.email <> '' AND lower(c.email) = s.email)
    ORDER BY c.id
    LIMIT 1
  ) dup ON s.estado = 'pendiente'
  WHERE p_estado IS NULL OR s.estado = p_estado
  ORDER BY (s.estado = 'pendiente') DESC, s.created_at DESC
  LIMIT 500;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_solicitudes_disenador_totem(p_minutos integer DEFAULT 180)
 RETURNS TABLE(id integer, cliente_nombre character varying, notas text, fecha_atencion timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select a.id, a.cliente_nombre, a.notas, a.fecha_atencion
  from public.atenciones_mostrador a
  where coalesce(a.notas, '') like '%[SOLICITUD_DISENADOR_TOTEM]%'
    and a.fecha_atencion >= now() - make_interval(mins => greatest(coalesce(p_minutos, 180), 15))
  order by a.fecha_atencion desc
  limit 50;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_solicitudes_impresion_totem(p_usuario_id integer, p_limite integer DEFAULT 80)
 RETURNS TABLE(id bigint, cliente_nombre character varying, cliente_dni character varying, cliente_telefono character varying, cantidad_hojas integer, tipo_impresion text, origen_archivo character varying, archivo_url text, archivo_nombre character varying, numero_op character varying, estado_pago text, created_at timestamp with time zone, pagado_at timestamp with time zone, id_venta integer, numero_venta_crm character varying, valor_venta numeric, estado_pago_venta character varying, impreso_at timestamp with time zone, impreso_por_usuario_id integer, mp_payment_id character varying, mp_preference_id character varying, detalle jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('imprenta', 'mostrador', 'caja', 'administracion', 'gerencia', 'taller-grafico')
  ) THEN
    RAISE EXCEPTION 'Sin permiso para listar solicitudes de impresión del tótem';
  END IF;

  RETURN QUERY
  SELECT
    s.id,
    s.cliente_nombre,
    s.cliente_dni,
    s.cliente_telefono,
    s.cantidad_hojas,
    s.tipo_impresion,
    s.origen_archivo,
    s.archivo_url,
    s.archivo_nombre,
    s.numero_op,
    s.estado_pago,
    s.created_at,
    s.pagado_at,
    s.id_venta,
    v.numero_venta,
    v.valor_total,
    v.estado_pago,
    s.impreso_at,
    s.impreso_por_usuario_id,
    s.mp_payment_id,
    s.mp_preference_id,
    s.detalle
  FROM public.totem_impresion_solicitudes s
  LEFT JOIN public.ventas v ON v.id = s.id_venta
  ORDER BY s.created_at DESC
  LIMIT greatest(1, least(p_limite, 500));
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.listar_usuarios_reloj()
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id, u.nombre, u.rol
  FROM public.usuarios u
  WHERE NOT public.es_usuario_rrhh_generico(u.nombre)
  ORDER BY COALESCE(u.activo, true) DESC, u.nombre;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_vistas_sesion_plataforma(p_solicitante_id integer, p_session_id uuid, p_limit integer DEFAULT 300)
 RETURNS TABLE(id bigint, session_id uuid, usuario_id integer, path text, title text, referrer_path text, viewed_at timestamp with time zone, visibility text, viewport_w integer, viewport_h integer, meta jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_rol text;
BEGIN
  SELECT u.rol::text INTO v_rol
  FROM public.usuarios u
  WHERE u.id = p_solicitante_id;

  IF v_rol IS NULL OR v_rol NOT IN ('administracion', 'gerencia') THEN
    RAISE EXCEPTION 'Sin permiso';
  END IF;

  RETURN QUERY
  SELECT
    v.id,
    v.session_id,
    v.usuario_id,
    v.path,
    v.title,
    v.referrer_path,
    v.viewed_at,
    v.visibility,
    v.viewport_w,
    v.viewport_h,
    v.meta
  FROM public.platform_page_views v
  WHERE v.session_id = p_session_id
  ORDER BY v.viewed_at ASC
  LIMIT LEAST(COALESCE(p_limit, 300), 1000);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.login_usuario(p_usuario text, p_password text)
 RETURNS TABLE(id integer, nombre text, rol text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  user_rec RECORD;
  stored_hash text;
  computed_hash_raw text;
  computed_hash_trim text;
  trimmed_usuario text;
  autentificacion_exists boolean;
BEGIN
  trimmed_usuario := trim(p_usuario);

  IF trimmed_usuario = '' OR p_password IS NULL OR length(p_password) = 0 THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'autentificacion'
  ) INTO autentificacion_exists;

  SELECT u.id, u.nombre, u.rol, u.password_hash
    INTO user_rec
    FROM public.usuarios u
   WHERE lower(trim(u.nombre)) = lower(trimmed_usuario)
     AND COALESCE(u.activo, true) = true
   LIMIT 1;

  IF NOT FOUND AND autentificacion_exists THEN
    BEGIN
      EXECUTE format(
        'SELECT a.id, a.nombre, a.rol, a.password_hash
         FROM public.autentificacion a
         WHERE lower(trim(a.nombre)) = lower(%L)
         LIMIT 1',
        trimmed_usuario
      ) INTO user_rec;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  IF user_rec IS NULL THEN
    RETURN;
  END IF;

  stored_hash := user_rec.password_hash;
  IF stored_hash IS NULL OR length(trim(stored_hash)) = 0 THEN
    RETURN;
  END IF;

  computed_hash_raw := crypt(p_password, stored_hash);
  computed_hash_trim := crypt(trim(p_password), stored_hash);

  IF computed_hash_raw = stored_hash OR computed_hash_trim = stored_hash THEN
    RETURN QUERY SELECT
      user_rec.id::integer,
      user_rec.nombre::text,
      user_rec.rol::text;
  END IF;

  RETURN;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.logout_usuario()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- Placeholder para compatibilidad con el frontend
  RETURN;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_envio_archivos_qr(p_id bigint, p_actor_id integer, p_estado text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.usuarios u WHERE u.id = p_actor_id AND COALESCE(u.activo, true) = true
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  IF p_estado NOT IN ('nuevo', 'recibido', 'archivado') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;
  UPDATE public.envios_archivos_qr SET
    estado = p_estado,
    atendido_por = CASE WHEN p_estado = 'nuevo' THEN NULL ELSE p_actor_id END,
    atendido_at = CASE WHEN p_estado = 'nuevo' THEN NULL ELSE now() END
  WHERE id = p_id;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_impreso_solicitud_impresion_totem(p_solicitud_id bigint, p_usuario_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ok boolean := false;
  v_n integer := 0;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('imprenta', 'mostrador', 'caja', 'administracion', 'gerencia', 'taller-grafico')
  ) THEN
    RAISE EXCEPTION 'Sin permiso para marcar impreso';
  END IF;

  UPDATE public.totem_impresion_solicitudes s
  SET
    impreso_at = now(),
    impreso_por_usuario_id = p_usuario_id
  WHERE s.id = p_solicitud_id
    AND s.impreso_at IS NULL;

  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n > 0 THEN
    v_ok := true;
  ELSIF EXISTS (
    SELECT 1 FROM public.totem_impresion_solicitudes x
    WHERE x.id = p_solicitud_id AND x.impreso_at IS NOT NULL
  ) THEN
    v_ok := true;
  END IF;

  RETURN v_ok;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_mensajes_pedido_leidos_cliente(p_id_pedido integer, p_id_cliente integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actualizadas integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes pc
    WHERE pc.id = p_id_pedido AND pc.id_cliente = p_id_cliente
  ) THEN
    RAISE EXCEPTION 'Pedido no encontrado o no pertenece al cliente';
  END IF;

  UPDATE public.mensajes_pedidos_clientes m
  SET leido = true
  WHERE m.id_pedido_cliente = p_id_pedido
    AND m.id_cliente = p_id_cliente
    AND m.es_del_cliente = false
    AND COALESCE(m.leido, false) = false;

  GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
  RETURN v_actualizadas;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_mensajes_pedido_leidos_operario(p_id_pedido integer, p_id_usuario integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actualizadas integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.work_pool_operario_asignado_pedido(p_id_pedido, p_id_usuario)
  ) THEN
    RAISE EXCEPTION 'No tenés acceso a este pedido';
  END IF;

  UPDATE public.mensajes_pedidos_clientes m
  SET leido = true
  WHERE m.id_pedido_cliente = p_id_pedido
    AND m.es_del_cliente = true
    AND COALESCE(m.leido, false) = false;

  GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
  RETURN v_actualizadas;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_mp_checkout_fulfillment(p_checkout_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.mp_checkouts
  SET fulfillment_at = now()
  WHERE id = p_checkout_id AND fulfillment_at IS NULL;

  RETURN json_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_notificacion_leida(p_id integer, p_user_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ok boolean := false;
BEGIN
  IF p_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.user_notifications
  SET is_read = true
  WHERE id = p_id
    AND user_id = p_user_id
    AND COALESCE(is_read, false) = false;

  v_ok := FOUND;
  IF NOT v_ok THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_notifications
      WHERE id = p_id AND user_id = p_user_id
    ) INTO v_ok;
  END IF;
  RETURN COALESCE(v_ok, false);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_notificaciones_cliente_leidas(p_id_cliente integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_actualizadas integer;
BEGIN
  UPDATE public.notificaciones_clientes n SET leida = true
  WHERE n.id_cliente = p_id_cliente AND COALESCE(n.leida, false) = false;
  GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
  RETURN v_actualizadas;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_pago_solicitud_impresion_totem(p_solicitud_id bigint, p_usuario_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ok boolean := false;
  v_row public.totem_impresion_solicitudes%ROWTYPE;
  v_user record;
  v_titulo text := 'Tótem: pago confirmado — impresión';
  v_desc text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_usuario_id
      AND u.rol IN ('caja', 'administracion', 'gerencia')
  ) THEN
    RAISE EXCEPTION 'Solo caja o administración pueden marcar el pago';
  END IF;

  UPDATE public.totem_impresion_solicitudes s
  SET estado_pago = 'pagado',
      pagado_at = now()
  WHERE s.id = p_solicitud_id
    AND s.estado_pago = 'pendiente'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.id_venta IS NOT NULL THEN
    UPDATE public.ventas ve
    SET
      estado_pago = 'Pagado',
      metodo_pago = coalesce(nullif(trim(ve.metodo_pago), ''), 'Mercado Pago'),
      updated_at = now()
    WHERE ve.id = v_row.id_venta;
  END IF;

  v_ok := true;

  v_desc :=
    'Solicitud #' || v_row.id::text || ' — Cliente: ' || v_row.cliente_nombre || E'\n' ||
    'Archivo: ' || v_row.archivo_nombre || E'\n' ||
    'Link: ' || v_row.archivo_url || E'\n' ||
    CASE
      WHEN v_row.id_venta IS NOT NULL THEN
        'Venta CRM id ' || v_row.id_venta::text || ' marcada como Pagado.' || E'\n'
      ELSE ''
    END || 'Podés imprimir / entregar.';

  FOR v_user IN
    SELECT id FROM public.usuarios
    WHERE rol IN ('imprenta', 'mostrador', 'caja')
  LOOP
    INSERT INTO public.user_notifications (
      user_id,
      title,
      description,
      type,
      is_read,
      orden_id
    ) VALUES (
      v_user.id,
      v_titulo,
      v_desc,
      'info',
      false,
      v_row.orden_id
    );
  END LOOP;

  RETURN v_ok;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_pago_totem_impresion_mp(p_solicitud_id bigint, p_mp_payment_id character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.totem_impresion_solicitudes%ROWTYPE;
  v_user record;
  v_titulo text := 'Tótem: pago Mercado Pago confirmado — impresión';
  v_desc text;
BEGIN
  UPDATE public.totem_impresion_solicitudes s
  SET
    estado_pago = 'pagado',
    pagado_at = now(),
    mp_payment_id = coalesce(NULLIF(trim(p_mp_payment_id), ''), s.mp_payment_id)
  WHERE s.id = p_solicitud_id
    AND s.estado_pago = 'pendiente'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Solicitud no encontrada o ya pagada');
  END IF;

  IF v_row.id_venta IS NOT NULL THEN
    UPDATE public.ventas ve
    SET
      estado_pago = 'Pagado',
      metodo_pago = coalesce(nullif(trim(ve.metodo_pago), ''), 'Mercado Pago'),
      monto_pagado = coalesce(ve.valor_total, ve.monto_pagado),
      updated_at = now()
    WHERE ve.id = v_row.id_venta;
  END IF;

  v_desc :=
    'Solicitud #' || v_row.id::text || ' — Cliente: ' || v_row.cliente_nombre || E'\n' ||
    'Archivo: ' || v_row.archivo_nombre || E'\n' ||
    'Link: ' || v_row.archivo_url || E'\n' ||
    CASE
      WHEN v_row.id_venta IS NOT NULL THEN
        'Venta CRM id ' || v_row.id_venta::text || ' marcada como Pagado.' || E'\n'
      ELSE ''
    END ||
    coalesce('MP payment: ' || NULLIF(trim(p_mp_payment_id), '') || E'\n', '') ||
    'Podés imprimir / entregar.';

  FOR v_user IN
    SELECT id FROM public.usuarios
    WHERE rol IN ('imprenta', 'mostrador', 'caja')
  LOOP
    INSERT INTO public.user_notifications (
      user_id,
      title,
      description,
      type,
      is_read,
      orden_id
    ) VALUES (
      v_user.id,
      v_titulo,
      v_desc,
      'success',
      false,
      v_row.orden_id
    );
  END LOOP;

  RETURN json_build_object(
    'ok', true,
    'solicitud_id', v_row.id,
    'estado_pago', v_row.estado_pago
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_todas_notificaciones_leidas(p_user_id integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer := 0;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE public.user_notifications
  SET is_read = true
  WHERE user_id = p_user_id
    AND COALESCE(is_read, false) = false;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN COALESCE(v_count, 0);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_usuario_online(p_user_id integer, p_user_nombre text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.online_users (user_id, user_nombre, last_seen)
  VALUES (p_user_id, p_user_nombre, now())
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    user_nombre = p_user_nombre,
    last_seen = now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.metalurgica_inventario_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.next_numero_op_disponible(p_sector text DEFAULT 'Diseño Gráfico'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_base bigint;
  v_candidato bigint;
  v_numero text;
  v_intentos integer := 0;
BEGIN
  SELECT COALESCE(
    MAX(
      CAST(
        NULLIF(substring(trim(ot.numero_op) FROM '^OP-([0-9]+)$'), '')
        AS bigint
      )
    ),
    0
  )
  INTO v_base
  FROM public.ordenes_trabajo ot
  WHERE trim(ot.numero_op) ~ '^OP-[0-9]+$';

  v_candidato := v_base;

  LOOP
    v_intentos := v_intentos + 1;
    IF v_intentos > 500 THEN
      RAISE EXCEPTION 'No se pudo asignar numero_op único para sector %', p_sector;
    END IF;

    v_candidato := v_candidato + 1;
    v_numero := 'OP-' || LPAD(v_candidato::text, 6, '0');

    EXIT WHEN NOT EXISTS (
      SELECT 1
      FROM public.ordenes_trabajo ot
      WHERE ot.numero_op = v_numero
        AND ot.sector IS NOT DISTINCT FROM p_sector
        AND ot.sector IS NOT NULL
        AND ot.sector <> 'Finalizado en Taller'
    );
  END LOOP;

  RETURN v_numero;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.nombre_visible_cliente(p_nombre text, p_apellido text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN p_nombre IS NULL OR btrim(p_nombre) = '' THEN NULL
    WHEN p_apellido IS NULL OR btrim(p_apellido) = '' THEN btrim(p_nombre)
    WHEN right(lower(btrim(p_nombre)), char_length(btrim(p_apellido))) = lower(btrim(p_apellido))
      THEN btrim(p_nombre)
    ELSE btrim(p_nombre) || ' ' || btrim(p_apellido)
  END
$function$
;

CREATE OR REPLACE FUNCTION public.normalizar_condicion_iva_cliente(p_valor text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE
    WHEN v IN ('responsable inscripto', 'iva responsable inscripto') THEN 'Responsable Inscripto'
    WHEN v IN ('monotributo', 'monotributista', 'responsable monotributo') THEN 'Monotributista'
    WHEN v IN ('exento', 'iva sujeto exento', 'iva exento') THEN 'Exento'
    WHEN v IN ('no responsable') THEN 'No Responsable'
    WHEN v IN ('consumidor final') THEN 'Consumidor Final'
    ELSE NULL
  END
  FROM (
    SELECT lower(trim(regexp_replace(COALESCE(p_valor, ''), '[_]+', ' ', 'g'))) AS v
  ) s;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_cambio_estado_impresora()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Notificar cuando una impresora entra en mantenimiento o fuera de servicio
  IF NEW.estado IN ('Mantenimiento', 'Fuera de Servicio') AND 
     OLD.estado NOT IN ('Mantenimiento', 'Fuera de Servicio') THEN
    PERFORM public.notificar_usuarios_taller_grafico(
      format('⚠️ Impresora %s en %s', NEW.nombre, NEW.estado),
      format('La impresora %s (%s) ha cambiado su estado a "%s".', 
        NEW.nombre, COALESCE(NEW.modelo, 'Sin modelo'), NEW.estado),
      'warning'
    );
  END IF;
  
  -- Notificar cuando una impresora vuelve a estar disponible después de mantenimiento
  IF NEW.estado = 'Disponible' AND 
     OLD.estado IN ('Mantenimiento', 'Fuera de Servicio') THEN
    PERFORM public.notificar_usuarios_taller_grafico(
      format('✅ Impresora %s Disponible', NEW.nombre),
      format('La impresora %s (%s) está nuevamente disponible para uso.', 
        NEW.nombre, COALESCE(NEW.modelo, 'Sin modelo')),
      'success'
    );
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_checklist_ficha_no_op(p_id_orden integer, p_tipo_checklist text, p_numero_op text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_title text;
  v_desc text;
  v_tipo_notif text := 'dt_checklist';
  v_dest_rol text;
  u record;
BEGIN
  IF p_tipo_checklist = 'ficha_tecnica_cargada' THEN
    v_title := 'DT · Ficha técnica cargada';
    v_desc := format('La ficha técnica de %s fue cargada.', coalesce(p_numero_op, 'Sin ficha'));
    v_dest_rol := 'presupuestos';
  ELSIF p_tipo_checklist = 'presupuesto_enviado' THEN
    v_title := 'DT · Presupuesto enviado';
    v_desc := format('El presupuesto de %s fue enviado al cliente.', coalesce(p_numero_op, 'Sin ficha'));
    v_dest_rol := 'asesor-tecnico';
  ELSIF p_tipo_checklist = 'presupuesto_armado' THEN
    v_title := 'DT · Presupuesto armado';
    v_desc := format('El presupuesto de %s está armado.', coalesce(p_numero_op, 'Sin ficha'));
    v_dest_rol := 'asesor-tecnico';
  ELSIF p_tipo_checklist = 'presupuesto_en_espera' THEN
    v_title := 'DT · Presupuesto en espera';
    v_desc := format('El presupuesto de %s quedó en espera.', coalesce(p_numero_op, 'Sin ficha'));
    v_dest_rol := 'asesor-tecnico';
  ELSE
    v_title := 'DT · Checklist actualizado';
    v_desc := format('Se actualizó un checklist (%s) en %s.', p_tipo_checklist, coalesce(p_numero_op, 'Sin ficha'));
    v_dest_rol := NULL;
  END IF;

  BEGIN
    PERFORM public.registrar_cambio_manual_v2(
      p_id_orden,
      1,
      'Sistema',
      NULL,
      NULL,
      v_desc,
      'checklist',
      jsonb_build_object('tipo_checklist', p_tipo_checklist)
    );
  EXCEPTION WHEN undefined_function THEN
    INSERT INTO public.historial_movimientos (
      id_orden,
      estado_anterior,
      estado_nuevo,
      id_usuario,
      nombre_usuario,
      timestamp,
      comentario,
      accion_tipo,
      cambios_detallados
    ) VALUES (
      p_id_orden,
      NULL,
      NULL,
      1,
      'Sistema',
      now(),
      v_desc,
      'checklist',
      jsonb_build_object('tipo_checklist', p_tipo_checklist)
    );
  END;

  IF v_dest_rol IS NOT NULL THEN
    FOR u IN
      SELECT id
      FROM public.usuarios
      WHERE rol = v_dest_rol
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id,
          type,
          title,
          description,
          orden_id,
          is_read
        ) VALUES (
          u.id,
          'info',
          v_title,
          v_desc || ' [' || v_tipo_notif || ']',
          p_id_orden,
          false
        );
      EXCEPTION WHEN undefined_table THEN
        NULL;
      WHEN OTHERS THEN
        -- Columnas distintas en otros entornos: no romper checklist
        NULL;
      END;
    END LOOP;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_reclamo_sector(p_reclamo_id bigint, p_sector_id integer, p_cliente_label text, p_descripcion text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_desc_corta text;
  v_desc text;
  v_rol text;
  v_uid int;
BEGIN
  v_desc_corta := LEFT(p_descripcion, 80);
  IF LENGTH(p_descripcion) > 80 THEN v_desc_corta := v_desc_corta || '...'; END IF;
  v_desc := COALESCE(p_cliente_label, 'Cliente') || ': ' || v_desc_corta;

  v_rol := CASE p_sector_id
    WHEN 1 THEN 'diseno' WHEN 2 THEN 'imprenta' WHEN 3 THEN 'taller-grafico'
    WHEN 4 THEN 'instalaciones' WHEN 5 THEN 'metalurgica' WHEN 6 THEN 'mostrador'
    WHEN 7 THEN 'caja' WHEN 30 THEN 'asesor-tecnico' WHEN 31 THEN 'presupuestos'
    WHEN 32 THEN 'recursos-humanos' ELSE NULL
  END;

  IF v_rol IS NOT NULL THEN
    FOR v_uid IN SELECT id FROM usuarios WHERE rol = v_rol LIMIT 20
    LOOP
      INSERT INTO user_notifications (user_id, title, description, type, reclamo_id, is_read)
      VALUES (v_uid, '📋 Reclamo asignado a tu sector', v_desc, 'warning', p_reclamo_id, false);
    END LOOP;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_todos_usuarios(titulo character varying, descripcion text, tipo_notificacion character varying DEFAULT 'warning'::character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_record record;
  notification_count integer := 0;
BEGIN
  -- Obtener TODOS los usuarios de la aplicación
  FOR user_record IN 
    SELECT id, nombre FROM public.usuarios
  LOOP
    BEGIN
      INSERT INTO public.user_notifications (
        user_id, title, description, type, is_read
      ) VALUES (
        user_record.id,
        titulo,
        descripcion,
        tipo_notificacion,
        false
      );
      notification_count := notification_count + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación para usuario %: %', 
        user_record.nombre, SQLERRM;
    END;
  END LOOP;
  
  IF notification_count > 0 THEN
    RAISE NOTICE '✅ Notificaciones enviadas a % usuarios', notification_count;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_usuarios_taller_grafico(titulo character varying, descripcion text, tipo_notificacion character varying DEFAULT 'warning'::character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_record record;
  notification_count integer := 0;
BEGIN
  -- Obtener todos los usuarios con rol taller-grafico
  FOR user_record IN 
    SELECT id, nombre FROM public.usuarios WHERE rol = 'taller-grafico'
  LOOP
    BEGIN
      INSERT INTO public.user_notifications (
        user_id, title, description, type, is_read
      ) VALUES (
        user_record.id,
        titulo,
        descripcion,
        tipo_notificacion,
        false
      );
      notification_count := notification_count + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación para usuario %: %', 
        user_record.nombre, SQLERRM;
    END;
  END LOOP;
  
  IF notification_count > 0 THEN
    RAISE NOTICE '✅ Notificaciones enviadas a % usuarios de Taller Gráfico', notification_count;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_all_users(p_title text, p_description text, p_type text DEFAULT 'info'::text, p_orden_id integer DEFAULT NULL::integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_record record;
  notification_count integer := 0;
BEGIN
  -- Notificar a todos los usuarios activos
  FOR user_record IN 
    SELECT id, nombre FROM public.usuarios
    ORDER BY id
  LOOP
    BEGIN
      INSERT INTO public.user_notifications (
        user_id, title, description, type, orden_id, is_read
      ) VALUES (
        user_record.id,
        p_title,
        p_description,
        p_type,
        p_orden_id,
        false
      );
      notification_count := notification_count + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error creando notificación para usuario %: %', 
        user_record.nombre, SQLERRM;
    END;
  END LOOP;
  
  RETURN notification_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_brief_completed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  user_record record;
begin
  if new.completado = true and (old.completado is null or old.completado = false) then
    for user_record in
      select * from public.get_usuarios_diseno_admin()
    loop
      begin
        insert into public.user_notifications (
          user_id, title, description, type, is_read, brief_id
        ) values (
          user_record.user_id,
          '✅ Brief Público Completado',
          format(
            'Un cliente completó el brief público. Cliente: %s%s [brief:#%s]',
            coalesce(new.cliente_nombre_completo, 'Sin nombre'),
            case when new.es_urgencia then ' ⚠️ URGENCIA' else '' end,
            new.id::text
          ),
          case when new.es_urgencia then 'warning' else 'success' end,
          false,
          new.id
        );
      exception when others then
        raise warning 'Error creando notificación brief completado para usuario %: %',
          user_record.user_nombre, SQLERRM;
      end;
    end loop;
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_cambio_etapa_instalaciones()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  r record;
  operario_nombre text;
  notification_title text := 'Cambio de etapa en Instalaciones';
  notification_desc text;
BEGIN
  IF OLD.etapa_instalaciones IS DISTINCT FROM NEW.etapa_instalaciones
     AND NEW.etapa_instalaciones IS NOT NULL THEN
    BEGIN
      operario_nombre := COALESCE(NULLIF(trim(NEW.operario_asignado), ''), NULLIF(trim(NEW.usuario_trabajando_nombre), ''));
    EXCEPTION WHEN undefined_column THEN
      operario_nombre := NULLIF(trim(NEW.usuario_trabajando_nombre), '');
    END;

    notification_desc := format(
      'La orden #%s (%s) cambió de etapa: "%s" → "%s"',
      NEW.numero_op,
      NEW.cliente,
      COALESCE(OLD.etapa_instalaciones, 'Sin etapa'),
      NEW.etapa_instalaciones
    );

    FOR r IN
      SELECT * FROM public.ficha_etapa_notification_recipients(
        NEW.id,
        'Instalaciones',
        operario_nombre,
        NEW.nombre_creador
      )
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
        VALUES (r.user_id, notification_title, notification_desc, 'info', NEW.id, false);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notif etapa inst %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_cambio_etapa_metalurgica()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  r record;
  operario_nombre text;
  notification_title text := 'Cambio de etapa en Metalúrgica';
  notification_desc text;
BEGIN
  IF OLD.etapa_metalurgica IS DISTINCT FROM NEW.etapa_metalurgica
     AND NEW.etapa_metalurgica IS NOT NULL THEN
    BEGIN
      operario_nombre := COALESCE(NULLIF(trim(NEW.operario_asignado), ''), NULLIF(trim(NEW.usuario_trabajando_nombre), ''));
    EXCEPTION WHEN undefined_column THEN
      operario_nombre := NULLIF(trim(NEW.usuario_trabajando_nombre), '');
    END;

    notification_desc := format(
      'La orden #%s (%s) cambió de etapa: "%s" → "%s"',
      NEW.numero_op,
      NEW.cliente,
      COALESCE(OLD.etapa_metalurgica, 'Sin etapa'),
      NEW.etapa_metalurgica
    );

    FOR r IN
      SELECT * FROM public.ficha_etapa_notification_recipients(
        NEW.id,
        'Metalúrgica',
        operario_nombre,
        NEW.nombre_creador
      )
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
        VALUES (r.user_id, notification_title, notification_desc, 'info', NEW.id, false);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notif etapa metal %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_cambio_etapa_taller_grafico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  r record;
  operario_nombre text;
  notification_title text := 'Cambio de etapa en Taller Gráfico';
  notification_desc text;
BEGIN
  IF OLD.etapa_taller_grafico IS DISTINCT FROM NEW.etapa_taller_grafico
     AND NEW.etapa_taller_grafico IS NOT NULL THEN
    BEGIN
      operario_nombre := COALESCE(NULLIF(trim(NEW.operario_asignado), ''), NULLIF(trim(NEW.usuario_trabajando_nombre), ''));
    EXCEPTION WHEN undefined_column THEN
      operario_nombre := NULLIF(trim(NEW.usuario_trabajando_nombre), '');
    END;

    notification_desc := format(
      'La orden #%s (%s) cambió de etapa: "%s" → "%s"',
      NEW.numero_op,
      NEW.cliente,
      COALESCE(OLD.etapa_taller_grafico, 'Sin etapa'),
      NEW.etapa_taller_grafico
    );

    FOR r IN
      SELECT * FROM public.ficha_etapa_notification_recipients(
        NEW.id,
        'Taller Gráfico',
        operario_nombre,
        NEW.nombre_creador
      )
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
        VALUES (r.user_id, notification_title, notification_desc, 'info', NEW.id, false);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notif etapa TG %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_cambio_etapa_taller_imprenta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  r record;
  operario_nombre text;
  notification_title text := 'Cambio de etapa en Taller de Imprenta';
  notification_desc text;
BEGIN
  IF OLD.etapa_taller_imprenta IS DISTINCT FROM NEW.etapa_taller_imprenta
     AND NEW.etapa_taller_imprenta IS NOT NULL THEN
    BEGIN
      operario_nombre := COALESCE(NULLIF(trim(NEW.operario_asignado), ''), NULLIF(trim(NEW.usuario_trabajando_nombre), ''));
    EXCEPTION WHEN undefined_column THEN
      operario_nombre := NULLIF(trim(NEW.usuario_trabajando_nombre), '');
    END;

    notification_desc := format(
      'La orden #%s (%s) cambió de etapa: "%s" → "%s"',
      NEW.numero_op,
      NEW.cliente,
      COALESCE(OLD.etapa_taller_imprenta, 'Sin etapa'),
      NEW.etapa_taller_imprenta
    );

    FOR r IN
      SELECT * FROM public.ficha_etapa_notification_recipients(
        NEW.id,
        'Taller de Imprenta',
        operario_nombre,
        NEW.nombre_creador
      )
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
        VALUES (r.user_id, notification_title, notification_desc, 'info', NEW.id, false);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notif etapa imprenta %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_estado_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  r record;
  notification_desc text;
BEGIN
  IF OLD.estado IS DISTINCT FROM NEW.estado THEN
    notification_desc := format(
      'La orden #%s (%s) cambió de "%s" a "%s".',
      NEW.numero_op,
      NEW.cliente,
      OLD.estado,
      NEW.estado
    );

    FOR r IN
      SELECT * FROM public.ficha_notification_recipients(NEW.id, NEW.operario_asignado, NEW.nombre_creador)
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
        VALUES (r.user_id, 'Estado de orden actualizado', notification_desc, 'info', NEW.id, false);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificación estado %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_new_brief()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  user_record record;
begin
  for user_record in
    select * from public.get_usuarios_diseno_admin()
  loop
    begin
      insert into public.user_notifications (
        user_id, title, description, type, is_read, brief_id
      ) values (
        user_record.user_id,
        '📋 Nuevo Brief Público Creado',
        format(
          'Se creó un nuevo brief público. Cliente: %s [brief:#%s]',
          coalesce(new.cliente_nombre_completo, 'Sin nombre'),
          new.id::text
        ),
        'info',
        false,
        new.id
      );
    exception when others then
      raise warning 'Error creando notificación brief para usuario %: %',
        user_record.user_nombre, SQLERRM;
    end;
  end loop;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_new_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  orden_data record;
  r record;
  mention_match text[];
  mentioned_user_id integer;
  author_id integer;
  base_desc text;
BEGIN
  SELECT o.numero_op, o.cliente, o.operario_asignado, o.nombre_creador
  INTO orden_data
  FROM public.ordenes_trabajo o
  WHERE o.id = NEW.id_orden;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  author_id := public.get_user_id_from_nombre(trim(NEW.usuario_nombre));
  base_desc := format(
    '%s comentó en la orden #%s (%s)',
    NEW.usuario_nombre,
    orden_data.numero_op,
    orden_data.cliente
  );

  FOR r IN
    SELECT * FROM public.ficha_notification_recipients(
      NEW.id_orden,
      orden_data.operario_asignado,
      orden_data.nombre_creador
    )
  LOOP
    CONTINUE WHEN r.user_id IS NOT DISTINCT FROM author_id;
    BEGIN
      INSERT INTO public.user_notifications (user_id, title, description, type, orden_id, is_read)
      VALUES (r.user_id, 'Nuevo comentario', base_desc, 'info', NEW.id_orden, false);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error notificación comentario %: %', r.user_id, SQLERRM;
    END;
  END LOOP;

  IF NEW.comentario IS NOT NULL AND NEW.comentario ~ '@' THEN
    FOR mention_match IN
      SELECT regexp_matches(COALESCE(NEW.comentario, ''), '@([A-Za-z0-9_áéíóúÁÉÍÓÚñÑ]+)', 'g')
    LOOP
      mentioned_user_id := public.get_user_id_from_nombre(mention_match[1]);
      CONTINUE WHEN mentioned_user_id IS NULL;
      CONTINUE WHEN mentioned_user_id IS NOT DISTINCT FROM author_id;
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read
        ) VALUES (
          mentioned_user_id,
          'Te mencionaron',
          format('%s te mencionó en la orden #%s', NEW.usuario_nombre, orden_data.numero_op),
          'mention',
          NEW.id_orden,
          false
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificación mención %: %', mentioned_user_id, SQLERRM;
      END;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_new_orden()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_record record;
BEGIN
  BEGIN
    FOR user_record IN
      SELECT * FROM public.ficha_notification_recipients(NEW.id, NEW.operario_asignado, NEW.nombre_creador)
    LOOP
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read
        ) VALUES (
          user_record.user_id,
          '📋 Nueva orden en el tablero',
          format(
            'Se creó la orden #%s (%s).%s',
            NEW.numero_op,
            NEW.cliente,
            CASE WHEN trim(COALESCE(NEW.sector, '')) <> ''
              THEN format(' Sector actual: "%s".', trim(NEW.sector))
              ELSE ''
            END
          ),
          'success',
          NEW.id,
          false
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificación nueva OP usuario %: %', user_record.user_id, SQLERRM;
      END;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error crítico notify_new_orden: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_operario_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_id_destino integer;
  operario_nombre text;
  r record;
BEGIN
  IF NEW.operario_asignado IS NOT NULL
     AND trim(NEW.operario_asignado) <> ''
     AND (OLD.operario_asignado IS NULL OR trim(OLD.operario_asignado) <> trim(NEW.operario_asignado))
  THEN
    operario_nombre := trim(NEW.operario_asignado);
    BEGIN
      user_id_destino := public.get_user_id_from_nombre(operario_nombre);
    EXCEPTION WHEN OTHERS THEN
      user_id_destino := NULL;
    END;

    IF user_id_destino IS NOT NULL THEN
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read, "timestamp"
        ) VALUES (
          user_id_destino,
          'Nueva orden asignada',
          format('Te asignaron la orden #%s: %s', NEW.numero_op, COALESCE(NEW.cliente, 'Sin cliente')),
          'success',
          NEW.id,
          false,
          NOW()
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificación asignación directa %: %', user_id_destino, SQLERRM;
      END;
    END IF;

    FOR r IN
      SELECT * FROM public.ficha_notification_recipients(NEW.id, NEW.operario_asignado, NEW.nombre_creador)
    LOOP
      CONTINUE WHEN r.user_id IS NOT DISTINCT FROM user_id_destino;
      BEGIN
        INSERT INTO public.user_notifications (
          user_id, title, description, type, orden_id, is_read, "timestamp"
        ) VALUES (
          r.user_id,
          'Asignación en una ficha',
          format(
            'La orden #%s (%s) quedó asignada a %s.',
            NEW.numero_op,
            COALESCE(NEW.cliente, 'Sin cliente'),
            operario_nombre
          ),
          'info',
          NEW.id,
          false,
          NOW()
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Error notificación asignación ficha %: %', r.user_id, SQLERRM;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_orden_state_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  notification_count integer;
BEGIN
  -- Solo notificar si el estado cambió
  IF OLD.estado IS DISTINCT FROM NEW.estado THEN
    -- Notificar a TODOS los usuarios sobre el cambio de estado
    notification_count := public.notify_all_users(
      '🔄 Estado de orden actualizado',
      format('La orden #%s (%s) cambió de "%s" a "%s"', 
        NEW.numero_op, NEW.cliente, OLD.estado, NEW.estado),
      'info',
      NEW.id
    );
    
    RAISE NOTICE '✅ Notificaciones de cambio de estado enviadas a % usuarios', notification_count;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_acta_sector(p_id_acta integer)
 RETURNS TABLE(id integer, id_sector integer, sector_nombre text, fecha timestamp with time zone, usuario_id integer, usuario_nombre text, titulo text, contenido text, tipo_novedad text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.id_sector,
    a.sector_nombre,
    a.fecha,
    a.usuario_id,
    a.usuario_nombre,
    a.titulo,
    a.contenido,
    a.tipo_novedad,
    a.created_at,
    a.updated_at
  FROM public.libro_actas_sectores a
  WHERE a.id = p_id_acta;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acta no encontrada';
  END IF;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_asistencia(p_id_usuario integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, id_usuario integer, nombre_usuario character varying, fecha date, hora_entrada timestamp with time zone, hora_salida timestamp with time zone, horas_trabajadas numeric, tipo_registro character varying, observaciones text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    a.id_usuario,
    u.nombre::varchar AS nombre_usuario,
    a.fecha,
    a.hora_entrada,
    a.hora_salida,
    a.horas_trabajadas,
    a.tipo_registro,
    a.observaciones,
    a.created_at,
    a.updated_at
  FROM public.asistencia a
  JOIN public.usuarios u ON u.id = a.id_usuario
  WHERE
    (p_id_usuario IS NULL OR a.id_usuario = p_id_usuario)
    AND (p_fecha_desde IS NULL OR a.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR a.fecha <= p_fecha_hasta)
  ORDER BY a.fecha DESC, u.nombre;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_atenciones_mostrador(p_fecha_inicio timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_fin timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id integer, cliente_id integer, cliente_nombre character varying, tipo text, orden_id integer, usuario_id integer, usuario_nombre character varying, fecha_atencion timestamp with time zone, notas text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.cliente_id,
    a.cliente_nombre,
    a.tipo,
    a.orden_id,
    a.usuario_id,
    a.usuario_nombre,
    a.fecha_atencion,
    a.notas
  FROM public.atenciones_mostrador a
  WHERE 
    (p_fecha_inicio IS NULL OR a.fecha_atencion >= p_fecha_inicio)
    AND (p_fecha_fin IS NULL OR a.fecha_atencion <= p_fecha_fin)
  ORDER BY a.fecha_atencion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_ausencias(p_id_usuario integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date, p_estado character varying DEFAULT NULL::character varying)
 RETURNS TABLE(id integer, id_usuario integer, nombre_usuario character varying, tipo_ausencia character varying, fecha_inicio date, fecha_fin date, dias integer, motivo text, estado character varying, aprobado_por integer, aprobado_por_nombre character varying, fecha_aprobacion timestamp with time zone, observaciones text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    a.id_usuario,
    u.nombre::varchar AS nombre_usuario,
    a.tipo_ausencia,
    a.fecha_inicio,
    a.fecha_fin,
    a.dias,
    a.motivo,
    a.estado,
    a.aprobado_por,
    u2.nombre::varchar AS aprobado_por_nombre,
    a.fecha_aprobacion,
    a.observaciones,
    a.created_at,
    a.updated_at
  FROM public.ausencias a
  JOIN public.usuarios u ON u.id = a.id_usuario
  LEFT JOIN public.usuarios u2 ON u2.id = a.aprobado_por
  WHERE
    (p_id_usuario IS NULL OR a.id_usuario = p_id_usuario)
    AND (p_fecha_desde IS NULL OR a.fecha_fin >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR a.fecha_inicio <= p_fecha_hasta)
    AND (p_estado IS NULL OR a.estado = p_estado)
  ORDER BY a.fecha_inicio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_balance_general(p_fecha_corte date DEFAULT CURRENT_DATE)
 RETURNS TABLE(tipo_cuenta character varying, codigo_cuenta character varying, nombre_cuenta character varying, saldo_deudor numeric, saldo_acreedor numeric, saldo_final numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  WITH saldos_cuentas AS (
    SELECT
      pc.id,
      pc.codigo,
      pc.nombre,
      pc.tipo,
      pc.naturaleza,
      COALESCE(SUM(CASE WHEN ad.debe > 0 THEN ad.debe ELSE 0 END), 0) as total_debe,
      COALESCE(SUM(CASE WHEN ad.haber > 0 THEN ad.haber ELSE 0 END), 0) as total_haber
    FROM public.plan_cuentas pc
    LEFT JOIN public.asientos_detalle ad ON ad.id_cuenta = pc.id
    LEFT JOIN public.asientos_contables ac ON ac.id = ad.id_asiento
    WHERE pc.activa = true
      AND (ac.fecha IS NULL OR ac.fecha <= p_fecha_corte)
      AND (ac.estado IS NULL OR ac.estado = 'Contabilizado')
    GROUP BY pc.id, pc.codigo, pc.nombre, pc.tipo, pc.naturaleza
  )
  SELECT
    sc.tipo::varchar as tipo_cuenta,
    sc.codigo::varchar as codigo_cuenta,
    sc.nombre::varchar as nombre_cuenta,
    sc.total_debe as saldo_deudor,
    sc.total_haber as saldo_acreedor,
    CASE
      WHEN sc.naturaleza = 'Deudora' THEN sc.total_debe - sc.total_haber
      ELSE sc.total_haber - sc.total_debe
    END as saldo_final
  FROM saldos_cuentas sc
  WHERE sc.total_debe > 0 OR sc.total_haber > 0
  ORDER BY sc.codigo;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_brief_por_token(p_token character varying)
 RETURNS TABLE(id integer, token character varying, cliente_nombre_completo text, cliente_empresa text, telefono_cliente text, email_cliente text, tipo_producto_servicio text[], tipo_producto_otro text, necesita_asesoramiento boolean, donde_colocados text, digital_o_impresion text, cantidades text, objetivo_proyecto text, material_logo text, material_textos text, material_imagenes text, tiene_referencias boolean, referencias_links text, brief_publico text, estilo_diseno text, referencias text, fecha_limite_brief date, es_urgencia boolean, id_orden_asociada integer, completado boolean, numero_op character varying, cliente character varying, mockup_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    b.id,
    b.token,
    b.cliente_nombre_completo,
    b.cliente_empresa,
    b.telefono_cliente,
    b.email_cliente,
    b.tipo_producto_servicio,
    b.tipo_producto_otro,
    b.necesita_asesoramiento,
    b.donde_colocados,
    b.digital_o_impresion,
    b.cantidades,
    b.objetivo_proyecto,
    b.material_logo,
    b.material_textos,
    b.material_imagenes,
    b.tiene_referencias,
    b.referencias_links,
    b.brief_publico,
    b.estilo_diseno,
    b.referencias,
    b.fecha_limite_brief,
    b.es_urgencia,
    b.id_orden_asociada,
    b.completado,
    o.numero_op,
    o.cliente,
    public.brief_mockup_url(b.id) AS mockup_url
  FROM public.briefs_publicos b
  LEFT JOIN public.ordenes_trabajo o ON b.id_orden_asociada = o.id
  WHERE b.token = p_token

  UNION ALL

  SELECT
    NULL::integer,
    tp.token,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text[],
    NULL::text,
    false,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    false,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::text,
    NULL::date,
    false,
    NULL::integer,
    false,
    NULL::varchar,
    NULL::varchar,
    NULL::text
  FROM public.briefs_tokens_pendientes tp
  WHERE tp.token = p_token
    AND NOT EXISTS (
      SELECT 1 FROM public.briefs_publicos bp WHERE bp.token = p_token
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_capacitaciones(p_estado character varying DEFAULT NULL::character varying, p_tipo_capacitacion character varying DEFAULT NULL::character varying, p_categoria character varying DEFAULT NULL::character varying, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date, p_id_usuario integer DEFAULT NULL::integer)
 RETURNS TABLE(id integer, titulo character varying, descripcion text, tipo_capacitacion character varying, categoria character varying, duracion_horas numeric, fecha_inicio date, fecha_fin date, fecha_limite_inscripcion date, cupo_maximo integer, lugar character varying, link_virtual text, instructor character varying, estado character varying, es_obligatoria boolean, requiere_aprobacion boolean, material_adjunto_url text, observaciones text, creado_por integer, creado_por_nombre character varying, inscripciones_count integer, cupos_disponibles integer, usuario_inscrito boolean, estado_inscripcion character varying, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.titulo,
    c.descripcion,
    c.tipo_capacitacion,
    c.categoria,
    c.duracion_horas,
    c.fecha_inicio,
    c.fecha_fin,
    c.fecha_limite_inscripcion,
    c.cupo_maximo,
    c.lugar,
    c.link_virtual,
    c.instructor,
    c.estado,
    c.es_obligatoria,
    c.requiere_aprobacion,
    c.material_adjunto_url,
    c.observaciones,
    c.creado_por,
    u.nombre::varchar AS creado_por_nombre,
    COUNT(DISTINCT ci.id)::integer AS inscripciones_count,
    CASE 
      WHEN c.cupo_maximo IS NOT NULL THEN 
        GREATEST(0, c.cupo_maximo - COUNT(DISTINCT CASE WHEN ci.estado IN ('inscrito', 'aprobado', 'completado') THEN ci.id END))
      ELSE NULL
    END::integer AS cupos_disponibles,
    CASE WHEN p_id_usuario IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.capacitaciones_inscripciones 
      WHERE id_capacitacion = c.id AND id_usuario = p_id_usuario
    ) THEN true ELSE false END AS usuario_inscrito,
    COALESCE(
      (SELECT ci2.estado FROM public.capacitaciones_inscripciones ci2 
       WHERE ci2.id_capacitacion = c.id AND ci2.id_usuario = p_id_usuario LIMIT 1),
      NULL
    )::varchar AS estado_inscripcion,
    c.created_at,
    c.updated_at
  FROM public.capacitaciones c
  LEFT JOIN public.usuarios u ON u.id = c.creado_por
  LEFT JOIN public.capacitaciones_inscripciones ci ON ci.id_capacitacion = c.id
  WHERE
    (p_estado IS NULL OR c.estado = p_estado)
    AND (p_tipo_capacitacion IS NULL OR c.tipo_capacitacion = p_tipo_capacitacion)
    AND (p_categoria IS NULL OR c.categoria = p_categoria)
    AND (p_fecha_desde IS NULL OR c.fecha_inicio >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR c.fecha_inicio <= p_fecha_hasta)
  GROUP BY c.id, u.nombre
  ORDER BY c.fecha_inicio DESC, c.created_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_capacitaciones_usuario(p_id_usuario integer, p_estado_inscripcion character varying DEFAULT NULL::character varying)
 RETURNS TABLE(id integer, titulo character varying, descripcion text, tipo_capacitacion character varying, categoria character varying, duracion_horas numeric, fecha_inicio date, fecha_fin date, lugar character varying, link_virtual text, instructor character varying, estado character varying, estado_inscripcion character varying, asistio boolean, calificacion numeric, fecha_inscripcion timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.titulo,
    c.descripcion,
    c.tipo_capacitacion,
    c.categoria,
    c.duracion_horas,
    c.fecha_inicio,
    c.fecha_fin,
    c.lugar,
    c.link_virtual,
    c.instructor,
    c.estado,
    ci.estado AS estado_inscripcion,
    ci.asistio,
    ci.calificacion,
    ci.fecha_inscripcion
  FROM public.capacitaciones_inscripciones ci
  JOIN public.capacitaciones c ON c.id = ci.id_capacitacion
  WHERE ci.id_usuario = p_id_usuario
    AND (p_estado_inscripcion IS NULL OR ci.estado = p_estado_inscripcion)
  ORDER BY c.fecha_inicio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_categorias_articulos()
 RETURNS TABLE(categoria character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT c.categoria
  FROM public.categorias_articulos c
  ORDER BY c.categoria;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_categorias_galeria()
 RETURNS TABLE(categoria text, cantidad integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    g.categoria,
    COUNT(*)::integer as cantidad
  FROM public.galeria_trabajos g
  WHERE g.visible_publico = true
  GROUP BY g.categoria
  ORDER BY cantidad DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_citas_asesor(p_id_asesor integer, p_fecha_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_hasta timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id integer, id_asesor integer, id_cliente integer, id_ficha_no_op integer, titulo text, descripcion text, fecha_cita timestamp with time zone, duracion_minutos integer, direccion text, ubicacion_link text, estado text, notas text, created_at timestamp with time zone, updated_at timestamp with time zone, created_by integer, cliente_nombre text, cliente_telefono text, cliente_email text, ficha_numero text, es_ficha_no_op boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    (c.id)::integer,
    (c.id_asesor)::integer,
    (c.id_cliente)::integer,
    (c.id_ficha_no_op)::integer,
    c.titulo::text,
    c.descripcion::text,
    c.fecha_cita,
    (c.duracion_minutos)::integer,
    c.direccion::text,
    c.ubicacion_link::text,
    c.estado::text,
    c.notas::text,
    c.created_at,
    c.updated_at,
    (c.created_by)::integer,
    cl.nombre::text AS cliente_nombre,
    COALESCE(NULLIF(trim(c.telefono_contacto), ''), cl.telefono)::text AS cliente_telefono,
    cl.email::text AS cliente_email,
    ot.numero_op::text AS ficha_numero,
    ot.es_ficha_no_op AS es_ficha_no_op
  FROM public.citas_asesor_tecnico c
  LEFT JOIN public.clientes cl ON c.id_cliente = cl.id
  LEFT JOIN public.ordenes_trabajo ot ON c.id_ficha_no_op = ot.id
  WHERE c.id_asesor = p_id_asesor
    AND (p_fecha_desde IS NULL OR c.fecha_cita >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR c.fecha_cita <= p_fecha_hasta)
  ORDER BY c.fecha_cita ASC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_citas_recordatorio_telegram_15m()
 RETURNS TABLE(id integer, id_asesor integer, titulo character varying, fecha_cita timestamp with time zone, duracion_minutos integer, estado character varying, direccion text, ubicacion_link text, cliente_nombre text, ficha_numero text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    c.id,
    c.id_asesor,
    c.titulo,
    c.fecha_cita,
    c.duracion_minutos,
    c.estado,
    c.direccion,
    c.ubicacion_link,
    cl.nombre::text,
    ot.numero_op::text
  FROM public.citas_asesor_tecnico c
  LEFT JOIN public.clientes cl ON c.id_cliente = cl.id
  LEFT JOIN public.ordenes_trabajo ot ON c.id_ficha_no_op = ot.id
  WHERE c.recordatorio_telegram_15m_at IS NULL
    AND (
      c.estado IS NULL
      OR lower(trim(c.estado)) NOT IN ('completada', 'cancelada')
    )
    AND c.fecha_cita >= (now() + interval '27 minutes')
    AND c.fecha_cita <= (now() + interval '33 minutes');
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_clientes_web()
 RETURNS TABLE(id integer, usuario character varying, nombre character varying, apellido character varying, empresa character varying, telefono character varying, email character varying, dni_cuit character varying, direccion text, activo boolean, created_at timestamp without time zone, updated_at timestamp without time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.usuario,
    c.nombre,
    c.apellido,
    c.empresa,
    c.telefono,
    c.email,
    c.dni_cuit,
    c.direccion,
    COALESCE(c.activo, true),
    c.created_at,
    c.updated_at
  FROM public.clientes c
  WHERE c.es_cliente_web = true
  ORDER BY c.nombre, c.apellido;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_color_etiqueta(p_nombre text)
 RETURNS character varying
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_nombre text := lower(trim(p_nombre));
  v_color varchar(7);
BEGIN
  SELECT color INTO v_color
  FROM public.etiquetas_disponibles
  WHERE nombre = v_nombre;

  IF v_color IS NULL OR v_color = '' THEN
    v_color := public.generar_color_aleatorio();
  END IF;

  RETURN v_color;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_criterios_evaluacion(p_id_evaluacion integer)
 RETURNS TABLE(id integer, id_evaluacion integer, criterio character varying, descripcion text, calificacion numeric, peso numeric, comentarios text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    ec.id,
    ec.id_evaluacion,
    ec.criterio,
    ec.descripcion,
    ec.calificacion,
    ec.peso,
    ec.comentarios,
    ec.created_at
  FROM public.evaluaciones_criterios ec
  WHERE ec.id_evaluacion = p_id_evaluacion
  ORDER BY ec.id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_datos_historicos_cliente(p_nombre_cliente text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  resultado jsonb;
  cliente_record record;
  materiales_frecuentes jsonb;
  sectores_frecuentes jsonb;
  ultima_orden record;
BEGIN
  -- Buscar cliente por nombre (coincidencia parcial)
  SELECT * INTO cliente_record
  FROM public.clientes
  WHERE LOWER(nombre) LIKE LOWER('%' || p_nombre_cliente || '%')
  ORDER BY 
    CASE WHEN LOWER(nombre) = LOWER(p_nombre_cliente) THEN 1 ELSE 2 END,
    nombre
  LIMIT 1;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'mensaje', 'Cliente no encontrado'
    );
  END IF;
  
  -- Obtener materiales más frecuentes del cliente (últimas 10 órdenes)
  SELECT jsonb_agg(
    jsonb_build_object(
      'material', material,
      'veces_usado', veces_usado
    ) ORDER BY veces_usado DESC
  ) INTO materiales_frecuentes
  FROM (
    SELECT 
      unnest(string_to_array(materiales, ',')) as material,
      COUNT(*) as veces_usado
    FROM public.ordenes_trabajo
    WHERE cliente = cliente_record.nombre
      AND materiales IS NOT NULL
      AND trim(materiales) != ''
    GROUP BY material
    ORDER BY veces_usado DESC
    LIMIT 5
  ) materiales_stats;
  
  -- Obtener sectores más frecuentes
  SELECT jsonb_agg(
    jsonb_build_object(
      'sector', sector,
      'veces_usado', veces_usado
    ) ORDER BY veces_usado DESC
  ) INTO sectores_frecuentes
  FROM (
    SELECT 
      COALESCE(sector_inicial, sector) as sector,
      COUNT(*) as veces_usado
    FROM public.ordenes_trabajo
    WHERE cliente = cliente_record.nombre
      AND sector IS NOT NULL
    GROUP BY sector
    ORDER BY veces_usado DESC
    LIMIT 5
  ) sectores_stats;
  
  -- Obtener última orden para datos más recientes
  SELECT * INTO ultima_orden
  FROM public.ordenes_trabajo
  WHERE cliente = cliente_record.nombre
  ORDER BY fecha_creacion DESC
  LIMIT 1;
  
  -- Construir resultado
  resultado := jsonb_build_object(
    'success', true,
    'cliente', jsonb_build_object(
      'id', cliente_record.id,
      'nombre', cliente_record.nombre,
      'dni_cuit', cliente_record.dni_cuit,
      'telefono', COALESCE(ultima_orden.telefono_cliente, cliente_record.telefono),
      'email', COALESCE(ultima_orden.email_cliente, cliente_record.email),
      'direccion', COALESCE(ultima_orden.direccion_cliente, cliente_record.direccion),
      'ubicacion_link', COALESCE(ultima_orden.ubicacion_link, cliente_record.ubicacion_link),
      'drive_link', COALESCE(ultima_orden.drive_link, cliente_record.drive_link)
    ),
    'materiales_frecuentes', COALESCE(materiales_frecuentes, '[]'::jsonb),
    'sectores_frecuentes', COALESCE(sectores_frecuentes, '[]'::jsonb),
    'total_ordenes', (
      SELECT COUNT(*) 
      FROM public.ordenes_trabajo 
      WHERE cliente = cliente_record.nombre
        AND es_duplicado = false
    ),
    'ultima_orden', CASE 
      WHEN ultima_orden.id IS NOT NULL THEN
        jsonb_build_object(
          'numero_op', ultima_orden.numero_op,
          'fecha_creacion', ultima_orden.fecha_creacion,
          'sector', ultima_orden.sector,
          'estado', ultima_orden.estado
        )
      ELSE NULL
    END
  );
  
  RETURN resultado;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_detalle_pedido_cliente(p_id_pedido integer)
 RETURNS TABLE(pedido jsonb, items jsonb, archivos jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  pedido_data jsonb;
  items_data jsonb;
  archivos_data jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', p.id,
    'id_cliente', p.id_cliente,
    'numero_pedido', p.numero_pedido,
    'estado', p.estado,
    'fecha_pedido', p.fecha_pedido,
    'fecha_limite_deseada', p.fecha_limite_deseada,
    'precio_total', p.precio_total,
    'observaciones_cliente', p.observaciones_cliente,
    'observaciones_internas', p.observaciones_internas,
    'id_op_asociada', p.id_op_asociada,
    'es_urgente', p.es_urgente,
    'requiere_delivery', p.requiere_delivery,
    'direccion_delivery', p.direccion_delivery,
    'tipo_producto_servicio', p.tipo_producto_servicio,
    'tipo_producto_otro', p.tipo_producto_otro,
    'necesita_asesoramiento', p.necesita_asesoramiento,
    'donde_colocados', p.donde_colocados,
    'digital_o_impresion', p.digital_o_impresion,
    'cantidades', p.cantidades,
    'objetivo_proyecto', p.objetivo_proyecto,
    'material_logo', p.material_logo,
    'material_textos', p.material_textos,
    'material_imagenes', p.material_imagenes,
    'tiene_referencias', p.tiene_referencias,
    'referencias_links', p.referencias_links,
    'brief_publico', p.brief_publico,
    'estilo_diseno', p.estilo_diseno,
    'referencias', p.referencias,
    'tipo_intencion', p.tipo_intencion,
    'cliente', jsonb_build_object(
      'id', c.id,
      'nombre', c.nombre,
      'apellido', c.apellido,
      'empresa', c.empresa,
      'email', c.email,
      'telefono', c.telefono
    )
  )
  INTO pedido_data
  FROM public.pedidos_clientes p
  JOIN public.clientes c ON c.id = p.id_cliente
  WHERE p.id = p_id_pedido;

  IF pedido_data IS NULL THEN
    RETURN;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', i.id,
      'id_articulo', i.id_articulo,
      'articulo', jsonb_build_object(
        'codigo', a.codigo,
        'nombre', a.nombre,
        'descripcion', a.descripcion
      ),
      'cantidad', i.cantidad,
      'precio_unitario', i.precio_unitario,
      'precio_total', i.precio_total,
      'descripcion_personalizada', i.descripcion_personalizada
    )
    ORDER BY i.id
  ), '[]'::jsonb)
  INTO items_data
  FROM public.pedidos_clientes_items i
  JOIN public.articulos_empresa a ON a.id = i.id_articulo
  WHERE i.id_pedido = p_id_pedido;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', f.id,
      'id_item', f.id_item,
      'url', f.url,
      'nombre_archivo', f.nombre_archivo,
      'tipo', f.tipo,
      'tamaño', f.tamaño,
      'uploaded_at', f.uploaded_at
    )
    ORDER BY f.uploaded_at
  ), '[]'::jsonb)
  INTO archivos_data
  FROM public.pedidos_clientes_archivos f
  WHERE f.id_pedido = p_id_pedido;

  RETURN QUERY
  SELECT pedido_data, items_data, archivos_data;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_detalle_presupuesto_cliente(p_id_presupuesto integer)
 RETURNS TABLE(presupuesto jsonb, items jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  presupuesto_data jsonb;
  items_data jsonb;
BEGIN
  -- Obtener datos del presupuesto
  SELECT jsonb_build_object(
    'id', p.id,
    'numero_presupuesto', p.numero_presupuesto,
    'estado', p.estado,
    'fecha_creacion', p.fecha_creacion,
    'fecha_envio', p.fecha_envio,
    'fecha_respuesta', p.fecha_respuesta,
    'fecha_vencimiento', p.fecha_vencimiento,
    'precio_total', p.precio_total,
    'observaciones_cliente', p.observaciones_cliente,
    'observaciones_internas', p.observaciones_internas,
    'id_pedido_asociado', p.id_pedido_asociado,
    'id_op_asociada', p.id_op_asociada,
    'cliente', jsonb_build_object(
      'id', c.id,
      'nombre', c.nombre,
      'apellido', c.apellido,
      'empresa', c.empresa,
      'email', c.email,
      'telefono', c.telefono
    )
  )
  INTO presupuesto_data
  FROM public.presupuestos_clientes p
  JOIN public.clientes c ON c.id = p.id_cliente
  WHERE p.id = p_id_presupuesto;

  -- Obtener items del presupuesto con referencias explícitas
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', presupuestos_clientes_items.id,
      'id_articulo', presupuestos_clientes_items.id_articulo,
      'articulo', jsonb_build_object(
        'codigo', articulos_empresa.codigo,
        'nombre', articulos_empresa.nombre,
        'descripcion', articulos_empresa.descripcion
      ),
      'cantidad', presupuestos_clientes_items.cantidad,
      'precio_unitario', presupuestos_clientes_items.precio_unitario,
      'precio_total', presupuestos_clientes_items.precio_total,
      'descripcion_personalizada', presupuestos_clientes_items.descripcion_personalizada
    )
  )
  INTO items_data
  FROM public.presupuestos_clientes_items
  JOIN public.articulos_empresa ON articulos_empresa.id = presupuestos_clientes_items.id_articulo
  WHERE presupuestos_clientes_items.id_presupuesto = p_id_presupuesto;

  RETURN QUERY
  SELECT
    COALESCE(presupuesto_data, '{}'::jsonb),
    COALESCE(items_data, '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_detalle_presupuesto_venta(p_id_presupuesto integer)
 RETURNS TABLE(presupuesto jsonb, items jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  presupuesto_data jsonb;
  items_data jsonb;
BEGIN
  -- Obtener datos del presupuesto
  SELECT to_jsonb(p.*)
  INTO presupuesto_data
  FROM public.presupuestos_ventas p
  WHERE p.id = p_id_presupuesto;

  IF presupuesto_data IS NULL THEN
    RAISE EXCEPTION 'Presupuesto no encontrado';
  END IF;

  -- Obtener items del presupuesto
  SELECT COALESCE(jsonb_agg(to_jsonb(i.*)), '[]'::jsonb)
  INTO items_data
  FROM public.presupuestos_ventas_items i
  WHERE i.id_presupuesto = p_id_presupuesto;

  RETURN QUERY
  SELECT presupuesto_data, items_data;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estadisticas_notificaciones()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'total_notificaciones', COUNT(*),
    'notificaciones_no_leidas', COUNT(*) FILTER (WHERE is_read = false),
    'notificaciones_leidas', COUNT(*) FILTER (WHERE is_read = true),
    'notificaciones_hoy', COUNT(*) FILTER (WHERE DATE(timestamp) = CURRENT_DATE),
    'notificaciones_semana', COUNT(*) FILTER (WHERE timestamp > NOW() - INTERVAL '7 days'),
    'por_tipo', (
      SELECT jsonb_object_agg(type, count)
      FROM (
        SELECT type, COUNT(*) as count
        FROM public.user_notifications
        GROUP BY type
      ) sub
    )
  ) INTO v_result
  FROM public.user_notifications;

  RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estadisticas_periodo(p_fecha_desde date, p_fecha_hasta date)
 RETURNS TABLE(periodo_inicio date, periodo_fin date, total_ordenes integer, ordenes_completadas integer, ordenes_en_proceso integer, usuarios_activos integer, movimientos_totales bigint, promedio_dias_completar numeric, ordenes_por_dia numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  dias_periodo integer;
BEGIN
  dias_periodo := p_fecha_hasta - p_fecha_desde + 1;

  RETURN QUERY
  WITH ordenes_periodo AS (
    SELECT
      o.id,
      o.estado,
      o.fecha_creacion,
      o.fecha_entrega,
      CASE
        WHEN o.estado = 'Finalizado en Taller' OR o.estado = 'Almacén de Entrega' THEN 1
        ELSE 0
      END as completada,
      CASE
        WHEN o.estado NOT IN ('Claude', 'Diseño Gráfico', 'Finalizado en Taller', 'Almacén de Entrega') THEN 1
        ELSE 0
      END as en_proceso
    FROM public.ordenes_trabajo o
    WHERE o.fecha_creacion::date >= p_fecha_desde
      AND o.fecha_creacion::date <= p_fecha_hasta
  ),
  usuarios_periodo AS (
    SELECT COUNT(DISTINCT hm.id_usuario) as total
    FROM public.historial_movimientos hm
    WHERE hm.timestamp::date >= p_fecha_desde
      AND hm.timestamp::date <= p_fecha_hasta
  ),
  movimientos_periodo AS (
    SELECT COUNT(*) as total
    FROM public.historial_movimientos hm
    WHERE hm.timestamp::date >= p_fecha_desde
      AND hm.timestamp::date <= p_fecha_hasta
  )
  SELECT
    p_fecha_desde AS periodo_inicio,
    p_fecha_hasta AS periodo_fin,
    COUNT(*)::integer AS total_ordenes,
    SUM(completada)::integer AS ordenes_completadas,
    SUM(en_proceso)::integer AS ordenes_en_proceso,
    (SELECT total FROM usuarios_periodo)::integer AS usuarios_activos,
    (SELECT total FROM movimientos_periodo) AS movimientos_totales,
    -- Solo órdenes terminadas y con fechas coherentes (sin entregas "antes" de crearse).
    AVG(
      CASE
        WHEN completada = 1
         AND fecha_entrega IS NOT NULL
         AND fecha_creacion IS NOT NULL
         AND fecha_entrega >= fecha_creacion::date
        -- fecha_entrega es date: una entrega del mismo día no debe dar días negativos.
        THEN GREATEST(EXTRACT(EPOCH FROM (fecha_entrega - fecha_creacion)) / 86400, 0)
        ELSE NULL
      END
    ) AS promedio_dias_completar,
    CASE
      WHEN dias_periodo > 0 THEN
        COUNT(*)::numeric / dias_periodo::numeric
      ELSE 0
    END AS ordenes_por_dia
  FROM ordenes_periodo;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estadisticas_sector(p_sector character varying, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(sector character varying, total_ordenes integer, ordenes_completadas integer, ordenes_en_proceso integer, usuarios_activos integer, promedio_dias_completar numeric, tasa_completitud numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  WITH ordenes_sector AS (
    SELECT 
      o.id,
      o.estado,
      o.fecha_creacion,
      o.fecha_entrega,
      CASE 
        WHEN o.estado = 'Finalizado en Taller' OR o.estado = 'Almacén de Entrega' THEN 1
        ELSE 0
      END as completada,
      CASE 
        WHEN o.estado NOT IN ('Claude', 'Diseño Gráfico', 'Finalizado en Taller', 'Almacén de Entrega') THEN 1
        ELSE 0
      END as en_proceso
    FROM public.ordenes_trabajo o
    WHERE o.sector = p_sector
      AND (p_fecha_desde IS NULL OR o.fecha_creacion::date >= p_fecha_desde)
      AND (p_fecha_hasta IS NULL OR o.fecha_creacion::date <= p_fecha_hasta)
  ),
  usuarios_sector AS (
    SELECT COUNT(DISTINCT o.usuario_trabajando_nombre) as total
    FROM public.ordenes_trabajo o
    WHERE o.sector = p_sector
      AND o.usuario_trabajando_nombre IS NOT NULL
      AND (p_fecha_desde IS NULL OR o.fecha_creacion::date >= p_fecha_desde)
      AND (p_fecha_hasta IS NULL OR o.fecha_creacion::date <= p_fecha_hasta)
  )
  SELECT
    p_sector AS sector,
    COUNT(*)::integer AS total_ordenes,
    SUM(completada)::integer AS ordenes_completadas,
    SUM(en_proceso)::integer AS ordenes_en_proceso,
    (SELECT total FROM usuarios_sector)::integer AS usuarios_activos,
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
    CASE 
      WHEN COUNT(*) > 0 THEN
        (SUM(completada)::numeric / COUNT(*)::numeric * 100)
      ELSE 0
    END AS tasa_completitud
  FROM ordenes_sector;
END;
$function$
;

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
    (SELECT nombre FROM public.usuarios WHERE id = p_id_usuario LIMIT 1) AS nombre_usuario,
    COUNT(*)::integer AS total_ordenes,
    SUM(completada)::integer AS ordenes_completadas,
    SUM(en_proceso)::integer AS ordenes_en_proceso,
    SUM(pendiente)::integer AS ordenes_pendientes,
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
    (SELECT sector FROM sector_principal_usuario) AS sector_principal
  FROM ordenes_usuario;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estado_mp_checkout(p_checkout_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_chk public.mp_checkouts%ROWTYPE;
BEGIN
  SELECT * INTO v_chk FROM public.mp_checkouts WHERE id = p_checkout_id;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado');
  END IF;

  IF v_chk.expires_at < now() AND v_chk.estado = 'pendiente' THEN
    UPDATE public.mp_checkouts SET estado = 'expirado' WHERE id = p_checkout_id;
    v_chk.estado := 'expirado';
  END IF;

  RETURN json_build_object(
    'ok', true,
    'checkout_id', v_chk.id,
    'tipo', v_chk.tipo,
    'estado', v_chk.estado,
    'amount', v_chk.amount,
    'mp_preference_id', v_chk.mp_preference_id,
    'mp_payment_id', v_chk.mp_payment_id,
    'mp_init_point', v_chk.mp_init_point,
    'resultado_id', v_chk.resultado_id,
    'resultado_extra', v_chk.resultado_extra,
    'fulfillment_at', v_chk.fulfillment_at
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estado_pago_totem_impresion(p_solicitud_id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.totem_impresion_solicitudes%ROWTYPE;
  v_valor numeric(10, 2);
BEGIN
  SELECT s.* INTO v_row
  FROM public.totem_impresion_solicitudes s
  WHERE s.id = p_solicitud_id;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Solicitud no encontrada');
  END IF;

  v_valor := NULL;
  IF v_row.id_venta IS NOT NULL THEN
    SELECT coalesce(v.valor_total, 0) INTO v_valor
    FROM public.ventas v
    WHERE v.id = v_row.id_venta;
  END IF;

  RETURN json_build_object(
    'ok', true,
    'solicitud_id', v_row.id,
    'estado_pago', v_row.estado_pago,
    'pagado_at', v_row.pagado_at,
    'valor_total', v_valor,
    'mp_preference_id', v_row.mp_preference_id,
    'mp_payment_id', v_row.mp_payment_id,
    'mp_init_point', v_row.mp_init_point,
    'cliente_nombre', v_row.cliente_nombre,
    'archivo_nombre', v_row.archivo_nombre
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_estado_totem_checkout(p_checkout_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_chk public.totem_impresion_checkouts%ROWTYPE;
BEGIN
  SELECT * INTO v_chk FROM public.totem_impresion_checkouts WHERE id = p_checkout_id;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Checkout no encontrado');
  END IF;

  IF v_chk.expires_at < now() AND v_chk.estado = 'pendiente' THEN
    UPDATE public.totem_impresion_checkouts SET estado = 'expirado' WHERE id = p_checkout_id;
    v_chk.estado := 'expirado';
  END IF;

  RETURN json_build_object(
    'ok', true,
    'checkout_id', v_chk.id,
    'estado', v_chk.estado,
    'amount', v_chk.amount,
    'mp_preference_id', v_chk.mp_preference_id,
    'mp_payment_id', v_chk.mp_payment_id,
    'mp_init_point', v_chk.mp_init_point,
    'solicitud_id', v_chk.solicitud_id
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_etiquetas_disponibles()
 RETURNS TABLE(nombre text, veces_usada integer, color character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    e.nombre,
    e.veces_usada,
    COALESCE(e.color, public.generar_color_aleatorio())::varchar(7) as color
  FROM public.etiquetas_disponibles e
  ORDER BY e.veces_usada DESC, e.ultima_uso DESC NULLS LAST
  LIMIT 200;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_evaluaciones(p_id_usuario_evaluado integer DEFAULT NULL::integer, p_id_usuario_evaluador integer DEFAULT NULL::integer, p_estado character varying DEFAULT NULL::character varying, p_tipo_evaluacion character varying DEFAULT NULL::character varying, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, id_usuario_evaluado integer, nombre_evaluado character varying, id_usuario_evaluador integer, nombre_evaluador character varying, tipo_evaluacion character varying, periodo_evaluacion character varying, fecha_evaluacion date, fecha_inicio_periodo date, fecha_fin_periodo date, calificacion_general numeric, estado character varying, comentarios_evaluador text, comentarios_evaluado text, objetivos_cumplidos text, areas_mejora text, recomendaciones text, aprobado_por integer, aprobado_por_nombre character varying, fecha_aprobacion timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    e.id,
    e.id_usuario_evaluado,
    u1.nombre::varchar AS nombre_evaluado,
    e.id_usuario_evaluador,
    u2.nombre::varchar AS nombre_evaluador,
    e.tipo_evaluacion,
    e.periodo_evaluacion,
    e.fecha_evaluacion,
    e.fecha_inicio_periodo,
    e.fecha_fin_periodo,
    e.calificacion_general,
    e.estado,
    e.comentarios_evaluador,
    e.comentarios_evaluado,
    e.objetivos_cumplidos,
    e.areas_mejora,
    e.recomendaciones,
    e.aprobado_por,
    u3.nombre::varchar AS aprobado_por_nombre,
    e.fecha_aprobacion,
    e.created_at,
    e.updated_at
  FROM public.evaluaciones e
  JOIN public.usuarios u1 ON u1.id = e.id_usuario_evaluado
  JOIN public.usuarios u2 ON u2.id = e.id_usuario_evaluador
  LEFT JOIN public.usuarios u3 ON u3.id = e.aprobado_por
  WHERE
    (p_id_usuario_evaluado IS NULL OR e.id_usuario_evaluado = p_id_usuario_evaluado)
    AND (p_id_usuario_evaluador IS NULL OR e.id_usuario_evaluador = p_id_usuario_evaluador)
    AND (p_estado IS NULL OR e.estado = p_estado)
    AND (p_tipo_evaluacion IS NULL OR e.tipo_evaluacion = p_tipo_evaluacion)
    AND (p_fecha_desde IS NULL OR e.fecha_evaluacion >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR e.fecha_evaluacion <= p_fecha_hasta)
  ORDER BY e.fecha_evaluacion DESC, e.created_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_flujo_caja(p_fecha_desde date, p_fecha_hasta date)
 RETURNS TABLE(fecha date, concepto character varying, tipo character varying, ingreso numeric, egreso numeric, saldo_acumulado numeric)
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_saldo_inicial numeric := 0;
  v_saldo_actual numeric := 0;
BEGIN
  -- Calcular saldo inicial (hasta fecha_desde)
  SELECT COALESCE(SUM(
    CASE
      WHEN pc.tipo IN ('Activo') AND pc.codigo LIKE '1.1.1%' THEN
        CASE WHEN pc.naturaleza = 'Deudora' THEN ad.debe - ad.haber ELSE ad.haber - ad.debe END
      ELSE 0
    END
  ), 0) INTO v_saldo_inicial
  FROM public.asientos_detalle ad
  JOIN public.plan_cuentas pc ON pc.id = ad.id_cuenta
  JOIN public.asientos_contables ac ON ac.id = ad.id_asiento
  WHERE ac.fecha < p_fecha_desde
    AND ac.estado = 'Contabilizado'
    AND pc.codigo LIKE '1.1.1%'; -- Caja y Bancos

  v_saldo_actual := v_saldo_inicial;

  -- Retornar movimientos en el período
  RETURN QUERY
  WITH movimientos AS (
    SELECT
      ac.fecha,
      ac.concepto,
      CASE
        WHEN pc.codigo LIKE '4.%' THEN 'Ingreso'
        WHEN pc.codigo LIKE '5.%' OR pc.codigo LIKE '6.%' THEN 'Egreso'
        WHEN pc.codigo LIKE '1.1.1%' THEN 'Movimiento'
        ELSE 'Otro'
      END as tipo_movimiento,
      CASE
        WHEN pc.codigo LIKE '4.%' AND ad.haber > 0 THEN ad.haber
        WHEN pc.codigo LIKE '1.1.1%' AND ad.debe > 0 THEN ad.debe
        ELSE 0
      END as ingreso,
      CASE
        WHEN (pc.codigo LIKE '5.%' OR pc.codigo LIKE '6.%') AND ad.debe > 0 THEN ad.debe
        WHEN pc.codigo LIKE '1.1.1%' AND ad.haber > 0 THEN ad.haber
        ELSE 0
      END as egreso
    FROM public.asientos_detalle ad
    JOIN public.plan_cuentas pc ON pc.id = ad.id_cuenta
    JOIN public.asientos_contables ac ON ac.id = ad.id_asiento
    WHERE ac.fecha >= p_fecha_desde
      AND ac.fecha <= p_fecha_hasta
      AND ac.estado = 'Contabilizado'
      AND (
        pc.codigo LIKE '1.1.1%' OR -- Caja y Bancos
        pc.codigo LIKE '4.%' OR     -- Ingresos
        pc.codigo LIKE '5.%' OR     -- Costos
        pc.codigo LIKE '6.%'        -- Gastos
      )
  )
  SELECT
    m.fecha,
    m.concepto::varchar,
    m.tipo_movimiento::varchar,
    SUM(m.ingreso) OVER (ORDER BY m.fecha, m.concepto) as ingreso,
    SUM(m.egreso) OVER (ORDER BY m.fecha, m.concepto) as egreso,
    v_saldo_inicial + SUM(m.ingreso - m.egreso) OVER (ORDER BY m.fecha, m.concepto) as saldo_acumulado
  FROM movimientos m
  WHERE m.ingreso > 0 OR m.egreso > 0
  ORDER BY m.fecha, m.concepto;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_historial_etapas_instalaciones(p_id_orden integer)
 RETURNS TABLE(id bigint, etapa_anterior character varying, etapa_nueva character varying, nombre_usuario character varying, comentario text, fecha_cambio timestamp with time zone, fecha_inicio_etapa timestamp with time zone, fecha_fin_etapa timestamp with time zone, tiempo_en_etapa_seg integer, tiempo_formateado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    h.id,
    h.etapa_anterior,
    h.etapa_nueva,
    h.nombre_usuario,
    h.comentario,
    h.fecha_cambio,
    h.fecha_inicio_etapa,
    h.fecha_fin_etapa,
    h.tiempo_en_etapa_seg,
    CASE 
      WHEN h.tiempo_en_etapa_seg IS NULL THEN 'En curso'
      WHEN h.tiempo_en_etapa_seg < 60 THEN h.tiempo_en_etapa_seg::text || ' seg'
      WHEN h.tiempo_en_etapa_seg < 3600 THEN (h.tiempo_en_etapa_seg / 60)::text || ' min'
      ELSE (h.tiempo_en_etapa_seg / 3600)::text || ' horas'
    END as tiempo_formateado
  FROM public.historial_etapas_instalaciones h
  WHERE h.id_orden = p_id_orden
  ORDER BY h.fecha_cambio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_historial_etapas_metalurgica(p_id_orden integer)
 RETURNS TABLE(id bigint, etapa_anterior character varying, etapa_nueva character varying, nombre_usuario character varying, comentario text, fecha_cambio timestamp with time zone, fecha_inicio_etapa timestamp with time zone, fecha_fin_etapa timestamp with time zone, tiempo_en_etapa_seg integer, tiempo_formateado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    h.id,
    h.etapa_anterior,
    h.etapa_nueva,
    h.nombre_usuario,
    h.comentario,
    h.fecha_cambio,
    h.fecha_inicio_etapa,
    h.fecha_fin_etapa,
    h.tiempo_en_etapa_seg,
    CASE 
      WHEN h.tiempo_en_etapa_seg IS NULL THEN 'En curso'
      WHEN h.tiempo_en_etapa_seg < 60 THEN h.tiempo_en_etapa_seg::text || ' seg'
      WHEN h.tiempo_en_etapa_seg < 3600 THEN (h.tiempo_en_etapa_seg / 60)::text || ' min'
      ELSE (h.tiempo_en_etapa_seg / 3600)::text || ' horas'
    END as tiempo_formateado
  FROM public.historial_etapas_metalurgica h
  WHERE h.id_orden = p_id_orden
  ORDER BY h.fecha_cambio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_historial_etapas_taller_grafico(p_id_orden integer)
 RETURNS TABLE(id bigint, etapa_anterior character varying, etapa_nueva character varying, nombre_usuario character varying, comentario text, fecha_cambio timestamp with time zone, fecha_inicio_etapa timestamp with time zone, fecha_fin_etapa timestamp with time zone, tiempo_en_etapa_seg integer, tiempo_formateado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  WITH historial_deduplicado AS (
    SELECT DISTINCT ON (
      h.etapa_nueva,
      h.fecha_inicio_etapa,
      COALESCE(h.fecha_fin_etapa, '1970-01-01'::timestamptz)
    )
      h.id,
      h.etapa_anterior,
      h.etapa_nueva,
      h.nombre_usuario,
      h.comentario,
      h.fecha_cambio,
      h.fecha_inicio_etapa,
      h.fecha_fin_etapa,
      h.tiempo_en_etapa_seg
    FROM public.historial_etapas_taller_grafico h
    WHERE h.id_orden = p_id_orden
    ORDER BY 
      h.etapa_nueva,
      h.fecha_inicio_etapa,
      COALESCE(h.fecha_fin_etapa, '1970-01-01'::timestamptz),
      h.fecha_cambio DESC,
      h.id DESC
  )
  SELECT 
    h.id,
    h.etapa_anterior,
    h.etapa_nueva,
    h.nombre_usuario,
    h.comentario,
    h.fecha_cambio,
    h.fecha_inicio_etapa,
    h.fecha_fin_etapa,
    h.tiempo_en_etapa_seg,
    CASE 
      WHEN h.tiempo_en_etapa_seg IS NULL THEN 'En curso'
      WHEN h.tiempo_en_etapa_seg < 60 THEN h.tiempo_en_etapa_seg::text || ' seg'
      WHEN h.tiempo_en_etapa_seg < 3600 THEN (h.tiempo_en_etapa_seg / 60)::text || ' min'
      ELSE (h.tiempo_en_etapa_seg / 3600)::text || ' horas'
    END as tiempo_formateado
  FROM historial_deduplicado h
  ORDER BY h.fecha_cambio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_historial_etapas_taller_imprenta(p_id_orden integer)
 RETURNS TABLE(id bigint, etapa_anterior character varying, etapa_nueva character varying, nombre_usuario character varying, comentario text, fecha_cambio timestamp with time zone, fecha_inicio_etapa timestamp with time zone, fecha_fin_etapa timestamp with time zone, tiempo_en_etapa_seg integer, tiempo_formateado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    h.id,
    h.etapa_anterior,
    h.etapa_nueva,
    h.nombre_usuario,
    h.comentario,
    h.fecha_cambio,
    h.fecha_inicio_etapa,
    h.fecha_fin_etapa,
    h.tiempo_en_etapa_seg,
    CASE 
      WHEN h.tiempo_en_etapa_seg IS NULL THEN 'En curso'
      WHEN h.tiempo_en_etapa_seg < 60 THEN h.tiempo_en_etapa_seg::text || ' seg'
      WHEN h.tiempo_en_etapa_seg < 3600 THEN (h.tiempo_en_etapa_seg / 60)::text || ' min'
      ELSE (h.tiempo_en_etapa_seg / 3600)::text || ' horas'
    END as tiempo_formateado
  FROM public.historial_etapas_taller_imprenta h
  WHERE h.id_orden = p_id_orden
  ORDER BY h.fecha_cambio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_hora_entrada_fijo_vigente(p_id_usuario integer, p_fecha date)
 RETURNS time without time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_dow integer;
  v_entrada time;
  v_ciclo integer;
  v_ancla date;
  v_fase integer;
  v_id_rotacion integer;
  v_idx integer;
  v_franco boolean;
  v_slot_entrada time;
  v_trabaja_sab boolean;
  v_sab_entrada time;
  v_modo_sab text;
  v_semana_iso integer;
BEGIN
  IF p_id_usuario IS NULL OR p_fecha IS NULL THEN
    RETURN NULL;
  END IF;

  -- 1) Ajuste / intercambio del día
  SELECT t.hora_entrada
  INTO v_entrada
  FROM public.turnos t
  WHERE t.id_usuario = p_id_usuario
    AND t.fecha = p_fecha
    AND t.hora_entrada IS NOT NULL
  ORDER BY t.id DESC
  LIMIT 1;

  IF v_entrada IS NOT NULL THEN
    RETURN v_entrada;
  END IF;

  -- 2) Turno rotativo activo ese día
  SELECT
    r.id,
    r.ciclo_dias,
    r.fecha_ancla,
    a.fase_offset
  INTO v_id_rotacion, v_ciclo, v_ancla, v_fase
  FROM public.rrhh_turnos_rotacion_asignados a
  JOIN public.rrhh_turnos_rotacion r ON r.id = a.id_rotacion
  WHERE a.id_usuario = p_id_usuario
    AND a.activo = true
    AND r.activo = true
    AND a.fecha_desde <= p_fecha
    AND (a.fecha_hasta IS NULL OR a.fecha_hasta >= p_fecha)
  ORDER BY a.fecha_desde DESC, a.id DESC
  LIMIT 1;

  IF v_id_rotacion IS NOT NULL AND v_ciclo IS NOT NULL AND v_ancla IS NOT NULL THEN
    v_idx := ((p_fecha - v_ancla) + COALESCE(v_fase, 0)) % v_ciclo;
    IF v_idx < 0 THEN
      v_idx := v_idx + v_ciclo;
    END IF;

    SELECT s.es_franco, s.hora_entrada
    INTO v_franco, v_slot_entrada
    FROM public.rrhh_turnos_rotacion_slots s
    WHERE s.id_rotacion = v_id_rotacion
      AND s.dia_offset = v_idx
    LIMIT 1;

    IF COALESCE(v_franco, false) THEN
      RETURN NULL;
    END IF;
    IF v_slot_entrada IS NOT NULL THEN
      RETURN v_slot_entrada;
    END IF;
    RETURN NULL;
  END IF;

  -- 3) Horario fijo (Horarios reloj)
  v_dow := EXTRACT(DOW FROM p_fecha)::integer;

  IF v_dow = 0 THEN
    RETURN NULL;
  END IF;

  SELECT
    hf.hora_entrada,
    COALESCE(hf.trabaja_sabado, true),
    hf.sabado_entrada
  INTO v_entrada, v_trabaja_sab, v_sab_entrada
  FROM public.horarios_empleados hf
  WHERE hf.id_usuario = p_id_usuario
    AND hf.tipo_horario = 'fijo'
    AND hf.dia_semana IS NULL
    AND COALESCE(hf.activo, true)
    AND hf.fecha_inicio <= date_trunc('month', p_fecha)::date
  ORDER BY hf.fecha_inicio DESC, hf.id DESC
  LIMIT 1;

  IF v_entrada IS NULL AND v_sab_entrada IS NULL THEN
    RETURN NULL;
  END IF;

  IF v_dow = 6 THEN
    IF NOT COALESCE(v_trabaja_sab, true) THEN
      RETURN NULL;
    END IF;
    SELECT s.modo INTO v_modo_sab
    FROM public.rrhh_sabado_medio s
    WHERE s.id_usuario = p_id_usuario;
    v_modo_sab := COALESCE(v_modo_sab, 'todos');
    IF v_modo_sab IN ('par', 'impar') THEN
      v_semana_iso := EXTRACT(WEEK FROM p_fecha)::integer;
      IF v_modo_sab = 'par' AND (v_semana_iso % 2) <> 0 THEN
        RETURN NULL;
      END IF;
      IF v_modo_sab = 'impar' AND (v_semana_iso % 2) = 0 THEN
        RETURN NULL;
      END IF;
    END IF;
    RETURN COALESCE(v_sab_entrada, TIME '09:00');
  END IF;

  RETURN v_entrada;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_horarios_usuario(p_id_usuario integer)
 RETURNS SETOF horarios_empleados
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT * FROM public.horarios_empleados
  WHERE id_usuario = p_id_usuario
  ORDER BY dia_semana NULLS LAST, fecha_inicio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_imagenes_articulo_empresa(p_id_articulo integer)
 RETURNS TABLE(id integer, id_articulo integer, imagen_url text, orden integer, created_at timestamp without time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    aei.id,
    aei.id_articulo,
    aei.imagen_url,
    aei.orden,
    aei.created_at
  FROM public.articulos_empresa_imagenes aei
  WHERE aei.id_articulo = p_id_articulo
  ORDER BY aei.orden ASC, aei.created_at ASC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_inscripciones_capacitacion(p_id_capacitacion integer, p_estado character varying DEFAULT NULL::character varying)
 RETURNS TABLE(id integer, id_capacitacion integer, id_usuario integer, nombre_usuario character varying, fecha_inscripcion timestamp with time zone, estado character varying, asistio boolean, calificacion numeric, comentarios text, aprobado_por integer, aprobado_por_nombre character varying, fecha_aprobacion timestamp with time zone, motivo_rechazo text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    ci.id,
    ci.id_capacitacion,
    ci.id_usuario,
    u.nombre::varchar AS nombre_usuario,
    ci.fecha_inscripcion,
    ci.estado,
    ci.asistio,
    ci.calificacion,
    ci.comentarios,
    ci.aprobado_por,
    u2.nombre::varchar AS aprobado_por_nombre,
    ci.fecha_aprobacion,
    ci.motivo_rechazo,
    ci.created_at,
    ci.updated_at
  FROM public.capacitaciones_inscripciones ci
  JOIN public.usuarios u ON u.id = ci.id_usuario
  LEFT JOIN public.usuarios u2 ON u2.id = ci.aprobado_por
  WHERE ci.id_capacitacion = p_id_capacitacion
    AND (p_estado IS NULL OR ci.estado = p_estado)
  ORDER BY ci.fecha_inscripcion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_intercambios_turno_menu(p_id_usuario integer, p_id_menu integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN COALESCE(
    (
      SELECT json_agg(row_to_json(q))
      FROM (
        SELECT
          i.id,
          i.id_menu,
          i.id_solicita,
          i.id_destino,
          us.nombre AS nombre_solicita,
          ud.nombre AS nombre_destino,
          i.estado,
          i.created_at,
          i.updated_at
        FROM public.menu_intercambios_turno i
        JOIN public.usuarios us ON us.id = i.id_solicita
        JOIN public.usuarios ud ON ud.id = i.id_destino
        WHERE (p_id_menu IS NULL OR i.id_menu = p_id_menu)
          AND (i.id_solicita = p_id_usuario OR i.id_destino = p_id_usuario)
          AND i.estado = 'pendiente'
        ORDER BY i.created_at DESC
      ) q
    ),
    '[]'::json
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_legajo_empleado(p_id_usuario integer)
 RETURNS TABLE(id integer, id_usuario integer, nombre character varying, apellido character varying, telefono character varying, ubicacion text, foto_url text, sector character varying, funciones text, fecha_ingreso date, fecha_nacimiento date, dni character varying, direccion text, email character varying, estado_civil character varying, contacto_emergencia_nombre character varying, contacto_emergencia_telefono character varying, observaciones text, created_at timestamp with time zone, updated_at timestamp with time zone, id_puesto bigint, cuil character varying, n_legajo integer, banco text, cbu text, conyuge boolean, hijos integer, obra_social text, codigo_os text, tipo_servicio text, categoria text, puesto text, retribucion_pactada numeric, modo_liquidacion text, modalidad_contrato text, convenio_cct text, conyuge_detalle jsonb, personas_a_cargo jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    l.id, l.id_usuario, l.nombre, l.apellido, l.telefono, l.ubicacion, l.foto_url,
    l.sector, l.funciones, l.fecha_ingreso, l.fecha_nacimiento, l.dni, l.direccion,
    l.email, l.estado_civil, l.contacto_emergencia_nombre, l.contacto_emergencia_telefono,
    l.observaciones, l.created_at, l.updated_at, l.id_puesto, l.cuil, l.n_legajo, l.banco, l.cbu,
    COALESCE(l.conyuge, false), COALESCE(l.hijos, 0),
    l.obra_social, l.codigo_os, l.tipo_servicio, l.categoria, l.puesto,
    l.retribucion_pactada, l.modo_liquidacion, l.modalidad_contrato, l.convenio_cct,
    l.conyuge_detalle, COALESCE(l.personas_a_cargo, '[]'::jsonb)
  FROM public.legajos_empleados l
  WHERE l.id_usuario = p_id_usuario
  LIMIT 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_mensajes_pedido(p_id_pedido_cliente integer, p_id_cliente integer)
 RETURNS TABLE(id integer, id_pedido_cliente integer, id_cliente integer, id_usuario integer, mensaje text, es_del_cliente boolean, leido boolean, fecha_creacion timestamp without time zone, nombre_usuario text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.pedidos_clientes pc
    WHERE pc.id = p_id_pedido_cliente AND pc.id_cliente = p_id_cliente
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.id_pedido_cliente,
    m.id_cliente,
    m.id_usuario,
    m.mensaje,
    m.es_del_cliente,
    m.leido,
    m.fecha_creacion,
    u.nombre::text AS nombre_usuario
  FROM public.mensajes_pedidos_clientes m
  LEFT JOIN public.usuarios u ON u.id = m.id_usuario
  WHERE m.id_pedido_cliente = p_id_pedido_cliente
    AND m.id_cliente = p_id_cliente
  ORDER BY m.fecha_creacion ASC, m.id ASC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_mensajes_pedido_operario(p_id_pedido integer, p_id_usuario integer)
 RETURNS TABLE(id integer, id_pedido_cliente integer, id_cliente integer, id_usuario integer, mensaje text, es_del_cliente boolean, leido boolean, fecha_creacion timestamp without time zone, nombre_usuario text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.work_pool_operario_asignado_pedido(p_id_pedido, p_id_usuario)
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.id_pedido_cliente,
    m.id_cliente,
    m.id_usuario,
    m.mensaje,
    m.es_del_cliente,
    m.leido,
    m.fecha_creacion,
    u.nombre::text AS nombre_usuario
  FROM public.mensajes_pedidos_clientes m
  LEFT JOIN public.usuarios u ON u.id = m.id_usuario
  WHERE m.id_pedido_cliente = p_id_pedido
  ORDER BY m.fecha_creacion ASC, m.id ASC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_menu_dia_actual()
 RETURNS TABLE(id integer, fecha date, creado_por integer, creado_por_nombre character varying, platos jsonb, total_selecciones bigint, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.fecha,
    m.creado_por,
    u.nombre as creado_por_nombre,
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', mp.id,
          'nombre_plato', mp.nombre_plato,
          'orden', mp.orden
        ) ORDER BY mp.orden
      ) FILTER (WHERE mp.id IS NOT NULL),
      '[]'::jsonb
    ) as platos,
    COUNT(DISTINCT ms.id_usuario)::bigint as total_selecciones,
    m.created_at,
    m.updated_at
  FROM public.menus_diarios m
  LEFT JOIN public.usuarios u ON m.creado_por = u.id
  LEFT JOIN public.menu_platos mp ON m.id = mp.id_menu AND mp.activo = true
  LEFT JOIN public.menu_selecciones ms ON m.id = ms.id_menu
  WHERE m.fecha = public.get_argentina_date()
  GROUP BY m.id, m.fecha, m.creado_por, u.nombre, m.created_at, m.updated_at
  LIMIT 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_menus_diarios(p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, fecha date, creado_por integer, creado_por_nombre character varying, platos jsonb, total_selecciones bigint, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.fecha,
    m.creado_por,
    u.nombre AS creado_por_nombre,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', mp.id,
            'nombre_plato', mp.nombre_plato,
            'orden', mp.orden
          ) ORDER BY mp.orden
        )
        FROM public.menu_platos mp
        WHERE mp.id_menu = m.id
      ),
      '[]'::jsonb
    ) AS platos,
    (
      SELECT COUNT(DISTINCT ms.id_usuario)::bigint
      FROM public.menu_selecciones ms
      WHERE ms.id_menu = m.id
    ) AS total_selecciones,
    m.created_at,
    m.updated_at
  FROM public.menus_diarios m
  LEFT JOIN public.usuarios u ON m.creado_por = u.id
  WHERE
    (p_fecha_desde IS NULL OR m.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR m.fecha <= p_fecha_hasta)
  ORDER BY m.fecha DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_o_crear_room_dm(p_usuario_a integer, p_usuario_b integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_nombre text;
  v_id integer;
  seq text;
BEGIN
  IF p_usuario_a IS NULL OR p_usuario_b IS NULL THEN
    RAISE EXCEPTION 'usuarios requeridos';
  END IF;
  IF p_usuario_a = p_usuario_b THEN
    RAISE EXCEPTION 'mismos_usuarios';
  END IF;

  IF p_usuario_a < p_usuario_b THEN
    v_nombre := 'dm:' || p_usuario_a::text || ':' || p_usuario_b::text;
  ELSE
    v_nombre := 'dm:' || p_usuario_b::text || ':' || p_usuario_a::text;
  END IF;

  SELECT id INTO v_id FROM public.chat_rooms WHERE nombre = v_nombre LIMIT 1;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  seq := pg_get_serial_sequence('public.chat_rooms', 'id');
  IF seq IS NOT NULL THEN
    PERFORM setval(seq, COALESCE((SELECT MAX(id) FROM public.chat_rooms), 1));
  END IF;

  INSERT INTO public.chat_rooms (nombre, tipo)
  VALUES (v_nombre, 'privado')
  RETURNING id INTO v_id;

  RETURN v_id;
EXCEPTION
  WHEN unique_violation THEN
    SELECT id INTO v_id FROM public.chat_rooms WHERE nombre = v_nombre LIMIT 1;
    IF v_id IS NOT NULL THEN
      RETURN v_id;
    END IF;
    RAISE;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_op_por_id_cliente(p_id_orden integer, p_id_cliente integer)
 RETURNS TABLE(id integer, numero_op character varying, estado character varying, sector text, fecha_creacion timestamp with time zone, fecha_entrega date, id_pedido_cliente integer, origen_pedido_web boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    ot.id,
    ot.numero_op,
    ot.estado,
    ot.sector,
    ot.fecha_creacion,
    ot.fecha_entrega,
    ot.id_pedido_cliente,
    COALESCE(ot.origen_pedido_web, false) as origen_pedido_web
  FROM public.ordenes_trabajo ot
  WHERE ot.id = p_id_orden
    AND ot.id_pedido_cliente IN (
      SELECT pc.id FROM public.pedidos_clientes pc WHERE pc.id_cliente = p_id_cliente
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_op_por_numero_cliente(p_numero_op character varying, p_id_cliente integer)
 RETURNS TABLE(id integer, numero_op character varying, estado character varying, sector text, fecha_creacion timestamp with time zone, fecha_entrega date, id_pedido_cliente integer, origen_pedido_web boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    ot.id,
    ot.numero_op,
    ot.estado,
    ot.sector,
    ot.fecha_creacion,
    ot.fecha_entrega,
    ot.id_pedido_cliente,
    COALESCE(ot.origen_pedido_web, false) as origen_pedido_web
  FROM public.ordenes_trabajo ot
  WHERE ot.numero_op = p_numero_op
    AND ot.id_pedido_cliente IN (
      SELECT id FROM public.pedidos_clientes WHERE id_cliente = p_id_cliente
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_operario_disponible(p_sector text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  operario_record record;
  operario_seleccionado text;
  menor_carga integer := 999999;
  carga_actual integer;
BEGIN
  -- Si no hay sector, retornar null
  IF p_sector IS NULL OR trim(p_sector) = '' THEN
    RETURN NULL;
  END IF;
  
  -- Buscar operarios del sector con menor carga de trabajo (CORREGIDO: usar get_users_by_sector)
  FOR operario_record IN
    SELECT * FROM public.get_users_by_sector(p_sector)
  LOOP
    -- Calcular carga de trabajo
    carga_actual := public.calcular_carga_trabajo_operario(operario_record.user_id::text, p_sector);
    
    -- Si tiene menor carga, seleccionarlo
    IF carga_actual < menor_carga THEN
      menor_carga := carga_actual;
      operario_seleccionado := operario_record.user_id::text;
    END IF;
  END LOOP;
  
  RETURN operario_seleccionado;
END;
$function$
;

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
          )
        )
        FROM public.seguimientos_venta s
        WHERE s.id_oportunidad = o.id
        ORDER BY s.fecha_seguimiento DESC
      )
    )
  ) INTO v_result
  FROM public.oportunidades_venta o
  WHERE (p_id_vendedor IS NULL OR o.id_vendedor = p_id_vendedor)
    AND (p_etapa IS NULL OR o.etapa = p_etapa)
    AND (p_activo IS NULL OR o.activo = p_activo)
  ORDER BY o.created_at DESC;

  RETURN COALESCE(v_result, '[]'::json);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_orden_por_brief_token(p_token character varying)
 RETURNS TABLE(id integer, numero_op character varying, cliente character varying, cliente_nombre_completo text, cliente_empresa text, telefono_cliente text, email_cliente text, tipo_producto_servicio text[], tipo_producto_otro text, necesita_asesoramiento boolean, donde_colocados text, digital_o_impresion text, cantidades text, objetivo_proyecto text, material_logo text, material_textos text, material_imagenes text, tiene_referencias boolean, referencias_links text, brief_publico text, estilo_diseno text, referencias text, fecha_limite_brief date, es_urgencia boolean, deadline_brief date)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    o.id,
    o.numero_op,
    o.cliente,
    o.cliente_nombre_completo,
    o.cliente_empresa,
    o.telefono_cliente,
    o.email_cliente,
    o.tipo_producto_servicio,
    o.tipo_producto_otro,
    o.necesita_asesoramiento,
    o.donde_colocados,
    o.digital_o_impresion,
    o.cantidades,
    o.objetivo_proyecto,
    o.material_logo,
    o.material_textos,
    o.material_imagenes,
    o.tiene_referencias,
    o.referencias_links,
    o.brief_publico,
    o.estilo_diseno,
    o.referencias,
    o.fecha_limite_brief,
    o.es_urgencia,
    o.deadline_brief
  FROM public.ordenes_trabajo o
  WHERE o.brief_token = p_token;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_pedidos_cliente(p_id_cliente integer)
 RETURNS TABLE(id integer, numero_pedido character varying, estado character varying, fecha_pedido timestamp with time zone, fecha_limite_deseada date, precio_total numeric, id_op_asociada integer, numero_op character varying, estado_op character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.numero_pedido,
    p.estado,
    p.fecha_pedido,
    p.fecha_limite_deseada,
    p.precio_total,
    p.id_op_asociada,
    o.numero_op,
    o.estado as estado_op
  FROM public.pedidos_clientes p
  LEFT JOIN public.ordenes_trabajo o ON o.id = p.id_op_asociada
  WHERE p.id_cliente = p_id_cliente
  ORDER BY p.fecha_pedido DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_preferencias_cliente(p_dni_cuit character varying)
 RETURNS TABLE(id integer, dni_cuit character varying, preferencias text, notas_internas text, es_vip boolean, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    pc.id,
    pc.dni_cuit,
    pc.preferencias,
    pc.notas_internas,
    pc.es_vip,
    pc.created_at,
    pc.updated_at
  FROM public.preferencias_clientes pc
  WHERE pc.dni_cuit = UPPER(p_dni_cuit);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_presupuestos_cliente(p_id_cliente integer)
 RETURNS TABLE(id integer, numero_presupuesto character varying, estado character varying, fecha_creacion timestamp with time zone, fecha_envio timestamp with time zone, fecha_vencimiento date, precio_total numeric, id_pedido_asociado integer, id_op_asociada integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.numero_presupuesto,
    p.estado,
    p.fecha_creacion,
    p.fecha_envio,
    p.fecha_vencimiento,
    p.precio_total,
    p.id_pedido_asociado,
    p.id_op_asociada
  FROM public.presupuestos_clientes p
  WHERE p.id_cliente = p_id_cliente
  ORDER BY p.fecha_creacion DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_prueba_mensaje_por_token(p_token uuid)
 RETURNS TABLE(proof_token uuid, message_id integer, room_id integer, id_usuario integer, nombre_usuario text, mensaje text, msg_timestamp timestamp with time zone, archivos_urls jsonb, token_created_at timestamp with time zone, generated_by integer, download_count integer, room_nombre text, es_dm boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.chat_message_proof_tokens t
  SET download_count = t.download_count + 1,
      last_downloaded_at = now()
  WHERE t.proof_token = p_token;

  RETURN QUERY
  SELECT
    t.proof_token,
    t.message_id,
    t.room_id,
    m.id_usuario,
    m.nombre_usuario,
    m.mensaje,
    m.timestamp,
    COALESCE(m.archivos_urls, '[]'::jsonb),
    t.created_at,
    t.generated_by,
    t.download_count,
    r.nombre,
    (r.tipo = 'privado' AND r.nombre ~ '^dm:\d+:\d+$')
  FROM public.chat_message_proof_tokens t
  JOIN public.chat_messages m ON m.id = t.message_id
  JOIN public.chat_rooms r ON r.id = t.room_id
  WHERE t.proof_token = p_token;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_resumen_cuentas(p_fecha_corte date DEFAULT CURRENT_DATE)
 RETURNS TABLE(tipo_cuenta character varying, total_deudor numeric, total_acreedor numeric, saldo_final numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  WITH saldos_por_tipo AS (
    SELECT
      pc.tipo,
      COALESCE(SUM(ad.debe), 0) as total_debe,
      COALESCE(SUM(ad.haber), 0) as total_haber
    FROM public.plan_cuentas pc
    LEFT JOIN public.asientos_detalle ad ON ad.id_cuenta = pc.id
    LEFT JOIN public.asientos_contables ac ON ac.id = ad.id_asiento
    WHERE pc.activa = true
      AND (ac.fecha IS NULL OR ac.fecha <= p_fecha_corte)
      AND (ac.estado IS NULL OR ac.estado = 'Contabilizado')
    GROUP BY pc.tipo
  )
  SELECT
    spt.tipo::varchar,
    spt.total_debe as total_deudor,
    spt.total_haber as total_acreedor,
    CASE
      WHEN spt.tipo IN ('Activo', 'Costo', 'Gasto') THEN spt.total_debe - spt.total_haber
      ELSE spt.total_haber - spt.total_debe
    END as saldo_final
  FROM saldos_por_tipo spt
  WHERE spt.total_debe > 0 OR spt.total_haber > 0
  ORDER BY spt.tipo;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_revisiones_orden(p_id_orden integer)
 RETURNS TABLE(id integer, id_orden integer, usuario_revisor_id integer, usuario_revisor_nombre character varying, estado_revision text, comentarios text, fecha_revision timestamp with time zone, fecha_aprobacion timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    r.id,
    r.id_orden,
    r.usuario_revisor_id,
    r.usuario_revisor_nombre,
    r.estado_revision,
    r.comentarios,
    r.fecha_revision,
    r.fecha_aprobacion
  FROM public.revisiones_orden r
  WHERE r.id_orden = p_id_orden
  ORDER BY r.fecha_revision DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_sabados_medio()
 RETURNS TABLE(id_usuario integer, modo text, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.id_usuario, s.modo, s.updated_at
  FROM public.rrhh_sabado_medio s
  ORDER BY s.id_usuario;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_seleccion_usuario_menu(p_id_menu integer, p_id_usuario integer)
 RETURNS TABLE(id integer, id_menu integer, id_usuario integer, id_plato integer, nombre_plato character varying, fecha_seleccion timestamp with time zone, created_at timestamp with time zone, turno_almuerzo smallint, emoji_estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    ms.id,
    ms.id_menu,
    ms.id_usuario,
    ms.id_plato,
    mp.nombre_plato::varchar(255),
    ms.fecha_seleccion,
    ms.created_at,
    ms.turno_almuerzo,
    ms.emoji_estado
  FROM public.menu_selecciones ms
  JOIN public.menu_platos mp ON ms.id_plato = mp.id
  WHERE ms.id_menu = p_id_menu AND ms.id_usuario = p_id_usuario;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_selecciones_menu(p_id_menu integer)
 RETURNS TABLE(id integer, id_menu integer, id_usuario integer, nombre_usuario character varying, id_plato integer, nombre_plato character varying, fecha_seleccion timestamp with time zone, created_at timestamp with time zone, turno_almuerzo smallint, emoji_estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    ms.id,
    ms.id_menu,
    ms.id_usuario,
    u.nombre::varchar(255) AS nombre_usuario,
    ms.id_plato,
    mp.nombre_plato::varchar(255),
    ms.fecha_seleccion,
    ms.created_at,
    ms.turno_almuerzo,
    ms.emoji_estado
  FROM public.menu_selecciones ms
  JOIN public.usuarios u ON ms.id_usuario = u.id
  JOIN public.menu_platos mp ON ms.id_plato = mp.id
  WHERE ms.id_menu = p_id_menu
  ORDER BY ms.turno_almuerzo ASC, ms.fecha_seleccion ASC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_sesion_qr_upload_totem(p_session_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.totem_qr_upload_sessions%ROWTYPE;
  v_files jsonb;
BEGIN
  SELECT * INTO r
  FROM public.totem_qr_upload_sessions s
  WHERE s.id = p_session_id;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Sesión no encontrada');
  END IF;

  IF r.expires_at < now() THEN
    UPDATE public.totem_qr_upload_sessions SET estado = 'expirada' WHERE id = p_session_id AND estado = 'abierta';
    RETURN json_build_object('ok', false, 'error', 'Sesión vencida');
  END IF;

  v_files := '[]'::jsonb;
  IF r.archivo_url IS NOT NULL AND left(trim(r.archivo_url), 1) = '{' THEN
  BEGIN
    v_files := coalesce((r.archivo_url::jsonb -> 'files'), '[]'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_files := '[]'::jsonb;
  END;
  END IF;

  RETURN json_build_object(
    'ok', true,
    'session_id', r.id,
    'expires_at', r.expires_at,
    'archivo_url', r.archivo_url,
    'archivo_nombre', r.archivo_nombre,
    'archivo_bytes', r.archivo_bytes,
    'archivos', v_files,
    'archivo_count', CASE
      WHEN jsonb_array_length(v_files) > 0 THEN jsonb_array_length(v_files)
      WHEN r.archivo_url IS NOT NULL AND trim(r.archivo_url) <> '' THEN 1
      ELSE 0
    END,
    'estado', r.estado
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_solicitudes_he(p_id_usuario integer DEFAULT NULL::integer, p_estado text DEFAULT NULL::text, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id bigint, id_usuario integer, nombre_usuario text, fecha date, tipo text, horas numeric, observaciones text, adjuntos jsonb, estado text, motivo_rechazo text, aprobado_por integer, aprobado_por_nombre text, aprobado_at timestamp with time zone, id_novedad bigint, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.id_usuario,
    u.nombre::text,
    s.fecha,
    s.tipo,
    s.horas,
    s.observaciones,
    s.adjuntos,
    s.estado,
    s.motivo_rechazo,
    s.aprobado_por,
    ua.nombre::text,
    s.aprobado_at,
    s.id_novedad,
    s.created_at,
    s.updated_at
  FROM public.rrhh_solicitudes_he s
  LEFT JOIN public.usuarios u ON u.id = s.id_usuario
  LEFT JOIN public.usuarios ua ON ua.id = s.aprobado_por
  WHERE (p_id_usuario IS NULL OR s.id_usuario = p_id_usuario)
    AND (p_estado IS NULL OR btrim(p_estado) = '' OR s.estado = p_estado)
    AND (p_fecha_desde IS NULL OR s.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR s.fecha <= p_fecha_hasta)
  ORDER BY
    CASE s.estado WHEN 'pendiente' THEN 0 ELSE 1 END,
    s.fecha DESC,
    s.id DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_solicitudes_permisos(p_id_usuario integer DEFAULT NULL::integer, p_estado character varying DEFAULT NULL::character varying, p_tipo_solicitud character varying DEFAULT NULL::character varying, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, id_usuario integer, nombre_usuario character varying, tipo_solicitud character varying, titulo character varying, descripcion text, fecha_solicitud date, fecha_inicio date, fecha_fin date, dias_solicitados integer, estado character varying, aprobado_por integer, aprobado_por_nombre character varying, fecha_aprobacion timestamp with time zone, motivo_rechazo text, observaciones text, archivo_adjunto_url text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.id_usuario,
    u.nombre::varchar AS nombre_usuario,
    s.tipo_solicitud,
    s.titulo,
    s.descripcion,
    s.fecha_solicitud,
    s.fecha_inicio,
    s.fecha_fin,
    s.dias_solicitados,
    s.estado,
    s.aprobado_por,
    u2.nombre::varchar AS aprobado_por_nombre,
    s.fecha_aprobacion,
    s.motivo_rechazo,
    s.observaciones,
    s.archivo_adjunto_url,
    s.created_at,
    s.updated_at
  FROM public.solicitudes_permisos s
  JOIN public.usuarios u ON u.id = s.id_usuario
  LEFT JOIN public.usuarios u2 ON u2.id = s.aprobado_por
  WHERE
    (p_id_usuario IS NULL OR s.id_usuario = p_id_usuario)
    AND (p_estado IS NULL OR s.estado = p_estado)
    AND (p_tipo_solicitud IS NULL OR s.tipo_solicitud = p_tipo_solicitud)
    AND (p_fecha_desde IS NULL OR s.fecha_solicitud >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR s.fecha_solicitud <= p_fecha_hasta)
  ORDER BY s.fecha_solicitud DESC, s.created_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_subcategorias_articulos(p_categoria character varying)
 RETURNS TABLE(subcategoria character varying)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT s.subcategoria
  FROM public.subcategorias_articulos s
  WHERE s.categoria = p_categoria
  ORDER BY s.subcategoria;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_tiempo_trabajo_orden(p_id_orden integer)
 RETURNS TABLE(id integer, usuario_id integer, usuario_nombre character varying, fecha date, hora_inicio time without time zone, hora_fin time without time zone, tiempo_minutos integer, descripcion text, tipo_trabajo text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    t.id,
    t.usuario_id,
    t.usuario_nombre,
    t.fecha,
    t.hora_inicio,
    t.hora_fin,
    t.tiempo_minutos,
    t.descripcion,
    t.tipo_trabajo,
    t.created_at
  FROM public.tiempo_trabajo t
  WHERE t.id_orden = p_id_orden
  ORDER BY t.fecha DESC, t.hora_inicio DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_tiempo_usuario(p_usuario_id integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(fecha date, total_minutos integer, registros integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    t.fecha,
    SUM(t.tiempo_minutos)::integer as total_minutos,
    COUNT(*)::integer as registros
  FROM public.tiempo_trabajo t
  WHERE t.usuario_id = p_usuario_id
    AND (p_fecha_desde IS NULL OR t.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR t.fecha <= p_fecha_hasta)
    AND t.tiempo_minutos IS NOT NULL
  GROUP BY t.fecha
  ORDER BY t.fecha DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_todas_preferencias_clientes()
 RETURNS TABLE(dni_cuit character varying, preferencias text, notas_internas text, es_vip boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    pc.dni_cuit,
    pc.preferencias,
    pc.notas_internas,
    pc.es_vip
  FROM public.preferencias_clientes pc
  ORDER BY pc.dni_cuit;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_trabajos_galeria(p_categoria text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_solo_destacados boolean DEFAULT false, p_solo_publicos boolean DEFAULT true)
 RETURNS TABLE(id integer, id_orden integer, numero_op character varying, cliente character varying, titulo text, descripcion text, imagen_url text, categoria text, tags text[], fecha_completado date, usuario_subio_nombre character varying, visible_publico boolean, destacado boolean, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    g.id,
    g.id_orden,
    g.numero_op,
    g.cliente,
    g.titulo,
    g.descripcion,
    g.imagen_url,
    g.categoria,
    g.tags,
    g.fecha_completado,
    g.usuario_subio_nombre,
    g.visible_publico,
    g.destacado,
    g.created_at
  FROM public.galeria_trabajos g
  WHERE 
    (p_categoria IS NULL OR g.categoria = p_categoria) AND
    (NOT p_solo_destacados OR g.destacado = true) AND
    (NOT p_solo_publicos OR g.visible_publico = true)
  ORDER BY g.destacado DESC, g.fecha_completado DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_turnos(p_id_usuario integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date)
 RETURNS TABLE(id integer, id_usuario integer, nombre_usuario character varying, fecha date, hora_entrada time without time zone, hora_salida time without time zone, tipo_turno character varying, observaciones text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    t.id,
    t.id_usuario,
    u.nombre::varchar AS nombre_usuario,
    t.fecha,
    t.hora_entrada,
    t.hora_salida,
    t.tipo_turno,
    t.observaciones,
    t.created_at,
    t.updated_at
  FROM public.turnos t
  JOIN public.usuarios u ON u.id = t.id_usuario
  WHERE
    (p_id_usuario IS NULL OR t.id_usuario = p_id_usuario)
    AND (p_fecha_desde IS NULL OR t.fecha >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR t.fecha <= p_fecha_hasta)
  ORDER BY t.fecha DESC, u.nombre;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_usuarios_online()
 RETURNS TABLE(user_id integer, user_nombre text, last_seen timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    ou.user_id,
    ou.user_nombre::text,
    ou.last_seen
  FROM public.online_users ou
  WHERE ou.last_seen > now() - INTERVAL '5 minutes'
  ORDER BY ou.last_seen DESC;
END;
$function$
;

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
$function$
;

CREATE OR REPLACE FUNCTION public.obtener_ventas(p_id_vendedor integer DEFAULT NULL::integer, p_fecha_desde date DEFAULT NULL::date, p_fecha_hasta date DEFAULT NULL::date, p_estado_pago character varying DEFAULT NULL::character varying)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result json;
BEGIN
  SELECT json_agg(
    json_build_object(
      'id', v.id,
      'numero_venta', v.numero_venta,
      'id_oportunidad', v.id_oportunidad,
      'id_cliente', v.id_cliente,
      'id_pedido_cliente', v.id_pedido_cliente,
      'cliente_nombre', v.cliente_nombre,
      'cliente_telefono', v.cliente_telefono,
      'cliente_email', v.cliente_email,
      'cliente_dni_cuit', v.cliente_dni_cuit,
      'cliente_empresa', v.cliente_empresa,
      'cliente_direccion', v.cliente_direccion,
      'id_op', v.id_op,
      'numero_op', v.numero_op,
      'valor_total', v.valor_total,
      'metodo_pago', v.metodo_pago,
      'estado_pago', v.estado_pago,
      'monto_pagado', v.monto_pagado,
      'caja_slug_cobro', v.caja_slug_cobro,
      'fecha_venta', v.fecha_venta,
      'id_vendedor', v.id_vendedor,
      'nombre_vendedor', v.nombre_vendedor,
      'origen', v.origen, 'observaciones', v.observaciones,
      'comprobante_pago_url', v.comprobante_pago_url,
      'comprobante_pago_ia', v.comprobante_pago_ia,
      'comprobante_pago_texto', v.comprobante_pago_texto,
      'detalle_pago', v.detalle_pago,
      'mp_payment_id', v.mp_payment_id,
      'mp_preference_id', v.mp_preference_id,
      'created_at', v.created_at,
      'updated_at', v.updated_at,
      'items', (
        SELECT COALESCE(json_agg(
          json_build_object(
            'id', vi.id,
            'id_venta', vi.id_venta,
            'id_articulo_stock', vi.id_articulo_stock,
            'codigo_articulo', vi.codigo_articulo,
            'descripcion', vi.descripcion,
            'cantidad', vi.cantidad,
            'precio_unitario', vi.precio_unitario,
            'descuento', vi.descuento,
            'precio_total', vi.precio_total,
            'observaciones', vi.observaciones,
            'created_at', vi.created_at
          )
          ORDER BY vi.id
        ), '[]'::json)
        FROM public.ventas_items vi
        WHERE vi.id_venta = v.id
      )
    )
    ORDER BY v.fecha_venta DESC, v.created_at DESC
  ) INTO v_result
  FROM public.ventas v
  WHERE (p_id_vendedor IS NULL OR v.id_vendedor = p_id_vendedor)
    AND (p_fecha_desde IS NULL OR v.fecha_venta >= p_fecha_desde)
    AND (p_fecha_hasta IS NULL OR v.fecha_venta <= p_fecha_hasta)
    AND (p_estado_pago IS NULL OR v.estado_pago = p_estado_pago);

  RETURN COALESCE(v_result, '[]'::json);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.orden_incluye_sector(p_orden_id integer, p_sector text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  want text := trim(COALESCE(p_sector, ''));
BEGIN
  IF want = '' THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.ficha_sector_nombres(p_orden_id) f
    WHERE trim(f.nombre) = want
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.pagos_upsert(p_actor_id integer, p_row jsonb)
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
    RAISE EXCEPTION 'No autorizado para escribir pagos';
  END IF;

  v_id := NULLIF(p_row->>'id', '')::integer;

  IF v_id IS NULL THEN
    INSERT INTO public.pagos (
      numero_pago,
      id_pedido_compra,
      id_proveedor,
      monto_total,
      monto_pagado,
      moneda,
      fecha_vencimiento,
      fecha_pago,
      metodo_pago,
      numero_comprobante,
      banco,
      cuenta_bancaria,
      estado,
      observaciones,
      id_usuario_registro,
      nombre_usuario_registro,
      fecha_conciliacion,
      id_usuario_conciliacion
    ) VALUES (
      COALESCE(NULLIF(p_row->>'numero_pago', ''), 'PAG-TMP'),
      NULLIF(p_row->>'id_pedido_compra', '')::integer,
      NULLIF(p_row->>'id_proveedor', '')::integer,
      COALESCE(NULLIF(p_row->>'monto_total', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'monto_pagado', '')::numeric, 0),
      COALESCE(NULLIF(p_row->>'moneda', ''), 'ARS'),
      NULLIF(p_row->>'fecha_vencimiento', '')::date,
      NULLIF(p_row->>'fecha_pago', '')::timestamptz,
      NULLIF(p_row->>'metodo_pago', ''),
      NULLIF(p_row->>'numero_comprobante', ''),
      NULLIF(p_row->>'banco', ''),
      NULLIF(p_row->>'cuenta_bancaria', ''),
      COALESCE(NULLIF(p_row->>'estado', ''), 'Pendiente'),
      NULLIF(p_row->>'observaciones', ''),
      COALESCE(NULLIF(p_row->>'id_usuario_registro', '')::integer, p_actor_id),
      NULLIF(p_row->>'nombre_usuario_registro', ''),
      NULLIF(p_row->>'fecha_conciliacion', '')::timestamptz,
      NULLIF(p_row->>'id_usuario_conciliacion', '')::integer
    )
    RETURNING to_jsonb(pagos.*) INTO v_out;
    RETURN v_out;
  END IF;

  UPDATE public.pagos AS p SET
    monto_pagado = CASE WHEN p_row ? 'monto_pagado' THEN NULLIF(p_row->>'monto_pagado', '')::numeric ELSE p.monto_pagado END,
    fecha_pago = CASE WHEN p_row ? 'fecha_pago' THEN NULLIF(p_row->>'fecha_pago', '')::timestamptz ELSE p.fecha_pago END,
    numero_comprobante = CASE WHEN p_row ? 'numero_comprobante' THEN NULLIF(p_row->>'numero_comprobante', '') ELSE p.numero_comprobante END,
    estado = CASE WHEN p_row ? 'estado' THEN NULLIF(p_row->>'estado', '') ELSE p.estado END,
    fecha_conciliacion = CASE WHEN p_row ? 'fecha_conciliacion' THEN NULLIF(p_row->>'fecha_conciliacion', '')::timestamptz ELSE p.fecha_conciliacion END,
    observaciones = CASE WHEN p_row ? 'observaciones' THEN NULLIF(p_row->>'observaciones', '') ELSE p.observaciones END,
    id_usuario_conciliacion = CASE WHEN p_row ? 'id_usuario_conciliacion' THEN NULLIF(p_row->>'id_usuario_conciliacion', '')::integer ELSE p.id_usuario_conciliacion END,
    updated_at = now()
  WHERE p.id = v_id
  RETURNING to_jsonb(p.*) INTO v_out;

  IF v_out IS NULL THEN
    RAISE EXCEPTION 'Pago % no encontrado', v_id;
  END IF;

  RETURN v_out;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.pedidos_crear_venta_portal(p_id_pedido integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.crear_venta_desde_pedido_cliente(p_id_pedido => p_id_pedido);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ping_sesion_plataforma(p_usuario_id integer, p_client_session_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.platform_sessions
  SET last_seen_at = now()
  WHERE usuario_id = p_usuario_id
    AND client_session_id = trim(p_client_session_id)
    AND ended_at IS NULL;
  RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.plotlab_caja_slug_venta(p_venta ventas)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_venta.caja_slug_cobro IS NOT NULL AND trim(p_venta.caja_slug_cobro) <> '' THEN
    RETURN p_venta.caja_slug_cobro;
  END IF;
  IF public.venta_es_autogestion_totem(p_venta) THEN
    RETURN 'admin';
  END IF;
  RETURN (
    SELECT slug FROM public.control_caja_cajas
    WHERE activa AND slug NOT IN ('admin', 'vuelto')
    ORDER BY slug
    LIMIT 1
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.plotlab_monto_cobrado_venta(p_venta_id integer)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v public.ventas%ROWTYPE;
  v_pagado numeric;
BEGIN
  SELECT * INTO v FROM public.ventas WHERE id = p_venta_id;
  IF NOT FOUND THEN RETURN 0; END IF;
  IF v.estado_pago = 'Pagado' THEN RETURN COALESCE(v.valor_total, 0); END IF;
  IF v.estado_pago <> 'Parcial' THEN RETURN 0; END IF;
  IF v.monto_pagado IS NOT NULL AND v.monto_pagado > 0 THEN
    RETURN LEAST(v.monto_pagado, COALESCE(v.valor_total, v.monto_pagado));
  END IF;
  SELECT cxc.monto_pagado INTO v_pagado
  FROM public.facturas_venta f
  JOIN public.cuentas_por_cobrar cxc ON cxc.id_factura = f.id
  WHERE f.id_venta = p_venta_id
  LIMIT 1;
  IF v_pagado IS NOT NULL AND v_pagado > 0 THEN
    RETURN LEAST(v_pagado, COALESCE(v.valor_total, v_pagado));
  END IF;
  RETURN 0;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.plotlab_sync_cobro_caja_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_venta_id integer;
  v_ref text;
  v_slug text;
  v_met text;
BEGIN
  IF NEW.tipo IS DISTINCT FROM 'Cobro' THEN RETURN NEW; END IF;

  SELECT f.id_venta INTO v_venta_id
  FROM public.cuentas_por_cobrar cxc
  JOIN public.facturas_venta f ON f.id = cxc.id_factura
  WHERE cxc.id = NEW.id_cuenta_por_cobrar
  LIMIT 1;

  IF v_venta_id IS NOT NULL THEN
    UPDATE public.ventas v SET
      estado_pago = CASE
        WHEN cxc.monto_pendiente <= 0 THEN 'Pagado'
        WHEN cxc.monto_pagado > 0 THEN 'Parcial'
        ELSE v.estado_pago
      END,
      monto_pagado = cxc.monto_pagado,
      metodo_pago = COALESCE(NULLIF(trim(v.metodo_pago), ''), NEW.metodo_pago),
      updated_at = now()
    FROM public.cuentas_por_cobrar cxc
    JOIN public.facturas_venta f ON f.id = cxc.id_factura
    WHERE f.id_venta = v.id AND cxc.id = NEW.id_cuenta_por_cobrar AND v.id = v_venta_id;
    RETURN NEW;
  END IF;

  v_ref := 'PL-COBRO-' || NEW.id::text;
  v_met := COALESCE(NULLIF(trim(NEW.metodo_pago), ''), 'Otro');
  v_slug := (
    SELECT slug FROM public.control_caja_cajas
    WHERE activa AND slug NOT IN ('admin', 'vuelto')
    ORDER BY slug LIMIT 1
  );
  IF v_slug IS NULL THEN RETURN NEW; END IF;

  IF EXISTS (
    SELECT 1 FROM public.control_caja_movimientos
    WHERE origen_importacion = 'plotlab_venta' AND observacion LIKE '%' || v_ref || '%'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.control_caja_movimientos (
    fecha, hora, concepto, tipo_movimiento, categoria,
    origen_slug, destino_slug, efectivo, tarjeta, transferencia_bancaria,
    monto_total, otros, nro_comprobante, observacion, id_usuario,
    origen_importacion, anulado
  ) VALUES (
    COALESCE(NEW.fecha_pago, CURRENT_DATE),
    LOCALTIME,
    'Cobro CxC',
    'ingreso', 'Cobro',
    'admin', v_slug,
    CASE WHEN v_met = 'Efectivo' THEN NEW.monto ELSE 0 END,
    CASE WHEN v_met = 'Tarjeta' THEN NEW.monto ELSE 0 END,
    CASE WHEN v_met IN ('Transferencia', 'Depósito') THEN NEW.monto ELSE 0 END,
    NEW.monto,
    CASE WHEN v_met NOT IN ('Efectivo', 'Tarjeta', 'Transferencia', 'Depósito') THEN NEW.monto ELSE 0 END,
    NEW.numero_comprobante,
    'Cobro (' || v_ref || ') — ' || v_met,
    NEW.id_usuario,
    'plotlab_venta', false
  );

  RETURN NEW;
END;
$function$
;
