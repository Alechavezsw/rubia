-- Rubia Motors: Taller. Órdenes de trabajo con seguimiento público por código.
-- Igual que el resto de la concesionaria: RLS activo y sin políticas. Todo pasa por /api/concesionaria
-- (equipo) y /api/concesionaria-publico (página de seguimiento y pedido de turno).
-- Para deshacerlo: 009_vuelta_atras.sql

begin;

create sequence if not exists rm_ordenes_taller_numero;

-- 12 caracteres sin vocales (no forman palabras): 27^12 combinaciones, no se adivina.
create or replace function rm_codigo_seguimiento() returns text language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('23456789bcdfghjkmnpqrstvwxz', (get_byte(b, i) % 27) + 1, 1), '')
  from (select extensions.gen_random_bytes(12) as b) x, generate_series(0, 11) as i
$$;

create table if not exists rm_ordenes_taller (
  id text primary key default gen_random_uuid()::text,
  numero text not null unique default 'OT-' || lpad(nextval('rm_ordenes_taller_numero')::text, 4, '0'),
  codigo text not null unique default rm_codigo_seguimiento() check (codigo ~ '^[0-9a-z]{12}$'),
  estado text not null default 'recibido' check (estado in (
    'turno', 'recibido', 'diagnostico', 'presupuesto', 'reparacion', 'repuestos', 'control', 'listo', 'entregado', 'cancelado'
  )),
  tipo text not null default 'cliente' check (tipo in ('cliente', 'stock')),
  vehiculo_id text references rm_vehiculos (id) on delete set null,
  marca text not null,
  modelo text not null,
  anio int check (anio between 1900 and 2100),
  dominio text,
  km int check (km >= 0),
  cliente_nombre text not null,
  cliente_telefono text, cliente_email text,
  motivo text not null default '',
  diagnostico text, mecanico text,
  fecha_turno date, fecha_prometida date, fecha_entrega date,
  recepcion jsonb not null default '{"combustible": null, "danios": "", "objetos": ""}',
  fotos jsonb not null default '[]',
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  items jsonb not null default '[]',
  pagos jsonb not null default '[]',
  historial jsonb not null default '[]',
  notas text,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_ordenes_taller_estado on rm_ordenes_taller (estado);
create index if not exists rm_ordenes_taller_vehiculo on rm_ordenes_taller (vehiculo_id);
create index if not exists rm_ordenes_taller_telefono on rm_ordenes_taller (cliente_telefono, creado_en);

alter table rm_ordenes_taller enable row level security;
revoke all on rm_ordenes_taller from anon, authenticated;
revoke all on sequence rm_ordenes_taller_numero from anon, authenticated;
revoke all on function rm_codigo_seguimiento() from public, anon, authenticated;

commit;
