-- Rubia Motors: departamentos y áreas.
-- 1) Área de cada orden de trabajo (Taller y Equipamiento). Las órdenes que ya existen quedan en Mecánica.
-- 2) Áreas asignadas a cada persona. Sin fila o con la lista vacía no hay límite: vale solo el rol.
-- Los ids son los de src/features/concesionaria/areas.ts. RLS activo y sin políticas: todo pasa por el servidor.
-- Para deshacerlo: 010_vuelta_atras.sql

begin;

alter table rm_ordenes_taller add column if not exists area text not null default 'mecanica'
  constraint rm_ordenes_taller_area_valida check (area in ('chapa-pintura', 'mecanica', 'lavadero', 'detailing', 'equipamiento'));
create index if not exists rm_ordenes_taller_area on rm_ordenes_taller (area);

create table if not exists rm_usuario_areas (
  id_usuario int primary key references usuarios (id) on delete cascade,
  areas text[] not null default '{}' check (areas <@ array[
    'ventas', 'marketing', 'documentacion', 'contable', 'rrhh', 'compras',
    'chapa-pintura', 'mecanica', 'lavadero', 'detailing', 'equipamiento'
  ]::text[]),
  actualizado_por int references usuarios (id) on delete set null,
  actualizado_en timestamptz not null default now()
);
create index if not exists rm_usuario_areas_actualizado_por on rm_usuario_areas (actualizado_por);

alter table rm_usuario_areas enable row level security;
revoke all on rm_usuario_areas from anon, authenticated;
grant select, insert, update, delete on rm_usuario_areas to service_role;

notify pgrst, 'reload schema';

commit;
