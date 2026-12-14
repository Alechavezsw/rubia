-- Módulos de concesionaria de Rubia Motors. Correr en el proyecto Supabase PROPIO de Rubia (nunca en el de Plot Center).
-- RLS activo y sin políticas: anon y authenticated no leen nada. Todo pasa por /api/concesionaria y /api/concesionaria-publico.
-- El id es texto para conservar los ids del catálogo importado («vehiculo-604»).
begin;

create table if not exists rm_vehiculos (
  id text primary key default gen_random_uuid()::text,
  condicion text not null default 'usado' check (condicion in ('usado', '0km')),
  origen text not null default 'propio' check (origen in ('propio', 'consignacion', 'catalogo')),
  estado text not null default 'preparacion' check (estado in ('preparacion', 'disponible', 'reservado', 'vendido', 'baja')),
  publicado boolean not null default false,
  destacado boolean not null default false,
  marca text not null,
  modelo text not null,
  anio int check (anio between 1900 and 2100),
  dominio text,
  km int check (km >= 0),
  tipo text, color text, combustible text, transmision text, motor_nro text, chasis_nro text,
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  precio numeric(16, 2) check (precio >= 0),
  costo_compra numeric(16, 2) check (costo_compra >= 0),
  gastos jsonb not null default '[]',
  consignante_nombre text, consignante_telefono text,
  comision_pct numeric(5, 2) check (comision_pct between 0 and 100),
  fotos jsonb not null default '[]',
  descripcion text, notas text,
  fecha_ingreso date, fecha_venta date,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_vehiculos_web on rm_vehiculos (creado_en desc) where publicado;

create sequence if not exists rm_operaciones_numero;
create table if not exists rm_operaciones (
  id text primary key default gen_random_uuid()::text,
  numero text not null unique default 'VTA-' || lpad(nextval('rm_operaciones_numero')::text, 4, '0'),
  estado text not null default 'presupuesto' check (estado in ('presupuesto', 'reservada', 'documentacion', 'facturada', 'entregada', 'caida')),
  vehiculo_id text not null references rm_vehiculos (id) on delete restrict,
  vehiculo_desc text not null default '',
  cliente_nombre text not null,
  cliente_dni text, cliente_telefono text, cliente_email text, vendedor text,
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  precio numeric(16, 2) not null default 0 check (precio >= 0),
  descuento numeric(16, 2) not null default 0 check (descuento >= 0),
  gastos_transferencia numeric(16, 2) not null default 0 check (gastos_transferencia >= 0),
  permuta jsonb,
  permuta_vehiculo_id text references rm_vehiculos (id) on delete set null,
  financiado numeric(16, 2) not null default 0 check (financiado >= 0),
  cuotas int, tna numeric(7, 2), entidad text,
  pagos jsonb not null default '[]',
  reserva_vence date, fecha_entrega date, foto_entrega text,
  publicar_entrega boolean not null default false,
  tramite_id text,
  notas text,
  historial jsonb not null default '[]',
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_operaciones_vehiculo on rm_operaciones (vehiculo_id);

create table if not exists rm_tramites (
  id text primary key default gen_random_uuid()::text,
  tipo text not null default 'transferencia' check (tipo in ('transferencia', 'patentamiento', 'prenda', 'informe')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'observado', 'listo')),
  operacion_id text references rm_operaciones (id) on delete set null,
  vehiculo_desc text not null,
  dominio text, titular text,
  items jsonb not null default '[]',
  turno_fecha date, vence date,
  costo numeric(16, 2) check (costo >= 0),
  notas text,
  creado_en timestamptz not null default now(),
  version int not null default 1
);

create table if not exists rm_tasaciones (
  id text primary key default gen_random_uuid()::text,
  estado text not null default 'nueva' check (estado in ('nueva', 'contactada', 'tasada', 'aceptada', 'rechazada')),
  origen text not null default 'salon' check (origen in ('web', 'salon')),
  nombre text not null, telefono text not null, email text, direccion text,
  marca text not null, modelo text not null,
  anio int, km int, dominio text,
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  precio_pretendido numeric(16, 2), valor_toma numeric(16, 2),
  inspeccion jsonb not null default '[]',
  notas text,
  vehiculo_id text references rm_vehiculos (id) on delete set null,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_tasaciones_telefono on rm_tasaciones (telefono, creado_en);

create table if not exists rm_consultas (
  id text primary key default gen_random_uuid()::text,
  estado text not null default 'nueva' check (estado in ('nueva', 'contactada', 'interesado', 'cerrada', 'perdida')),
  canal text not null default 'salon' check (canal in ('web', 'whatsapp', 'salon', 'instagram', 'telefono')),
  nombre text not null, telefono text not null, email text, mensaje text,
  vehiculo_id text references rm_vehiculos (id) on delete set null,
  vehiculo_desc text, vendedor text,
  proximo_contacto date,
  notas text,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_consultas_telefono on rm_consultas (telefono, creado_en);

create table if not exists rm_agenda (
  id text primary key default gen_random_uuid()::text,
  tipo text not null default 'prueba' check (tipo in ('prueba', 'entrega', 'registro', 'visita')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'hecho', 'cancelado')),
  fecha date not null,
  hora text not null default '10:00',
  vehiculo_id text references rm_vehiculos (id) on delete set null,
  vehiculo_desc text,
  cliente text not null,
  telefono text, responsable text, notas text,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_agenda_fecha on rm_agenda (fecha);

-- Una unidad física no puede tener dos operaciones en curso. Los 0 km de catálogo sí (son un modelo, no una unidad).
create or replace function rm_controlar_unidad_unica() returns trigger language plpgsql set search_path = public as $$
begin
  if new.estado in ('reservada', 'documentacion', 'facturada') then
    -- El lock de la fila del vehículo ordena dos reservas simultáneas.
    perform 1 from rm_vehiculos where id = new.vehiculo_id and origen <> 'catalogo' for update;
    if found and exists (
      select 1 from rm_operaciones
      where vehiculo_id = new.vehiculo_id and id <> new.id and estado in ('reservada', 'documentacion', 'facturada')
    ) then
      raise exception 'unidad con otra operación en curso' using errcode = '23505';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists rm_unidad_unica on rm_operaciones;
create trigger rm_unidad_unica before insert or update of estado, vehiculo_id on rm_operaciones
  for each row execute function rm_controlar_unidad_unica();

alter table rm_vehiculos enable row level security;
alter table rm_operaciones enable row level security;
alter table rm_tramites enable row level security;
alter table rm_tasaciones enable row level security;
alter table rm_consultas enable row level security;
alter table rm_agenda enable row level security;
revoke all on rm_vehiculos, rm_operaciones, rm_tramites, rm_tasaciones, rm_consultas, rm_agenda from anon, authenticated;
revoke all on sequence rm_operaciones_numero from anon, authenticated;

-- Fotos: lectura pública por URL; solo sube el servidor (sin políticas de escritura).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehiculos', 'vehiculos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

commit;
