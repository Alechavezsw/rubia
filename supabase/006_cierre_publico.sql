-- Rubia Motors: cierre del acceso público (etapa 4 de PLAN_PERMISOS.md).
--
-- Se aplica después de 005. Se puede volver a ejecutar sin problema.
-- Qué hace:
--   1. Sin pase no se puede ver, modificar ni ejecutar nada de la base.
--   2. Lo que se cree de acá en adelante nace cerrado: hay que dar el permiso a mano.
--   3. Archivos: subir es solo para el equipo. Legajos, recibos y certificados pasan a ser privados.
--
-- El servidor (service_role) no cambia. La web pública (/web) usa el servidor.
-- Para deshacer: 006_vuelta_atras.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Sin pase, nada
-- ---------------------------------------------------------------------------
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies where schemaname = 'public' and roles = '{anon}'::name[] loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from public, anon;
revoke all on all sequences in schema public from public, anon;
revoke all on all functions in schema public from public, anon;

-- El equipo no necesita vaciar tablas, crear triggers ni mantenimiento. Vaciar una tabla saltea las reglas.
revoke truncate, references, trigger, maintain on all tables in schema public from authenticated;

-- Las vistas muestran datos solo al equipo y al servidor.
create or replace function privado.puede_ver_vistas() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'role', '') not in ('anon', 'authenticated') or privado.es_staff()
$$;

revoke all on all functions in schema privado from public, anon;
revoke all on schema privado from anon;

-- ---------------------------------------------------------------------------
-- 2. Lo nuevo nace cerrado
-- ---------------------------------------------------------------------------
-- Vale para lo que crea el rol postgres: el editor SQL y las migraciones.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- 3. Archivos
-- ---------------------------------------------------------------------------
-- archivos, briefs-publicos y vehiculos: se ven con el enlace, como hasta ahora. Suben solo el equipo o el servidor.
-- legajos: privado. Se abre con un enlace temporal que se pide con el pase.
-- pedidos-clientes: lo usaba una pantalla apagada. Queda solo para el servidor.
update storage.buckets set public = false where id = 'legajos' and public;

drop policy if exists "Allow public deletes" on storage.objects;
drop policy if exists "Allow public reads" on storage.objects;
drop policy if exists "Allow public updates" on storage.objects;
drop policy if exists "Allow public uploads" on storage.objects;
drop policy if exists "Briefs publicos read" on storage.objects;
drop policy if exists "Briefs publicos upload" on storage.objects;
drop policy if exists "Pedidos clientes upload publico" on storage.objects;
drop policy if exists "Permitir actualización de fotos de legajos" on storage.objects;
drop policy if exists "Permitir eliminación de fotos de legajos" on storage.objects;
drop policy if exists "Permitir lectura de fotos de legajos" on storage.objects;
drop policy if exists "Permitir lectura pública de fotos de legajos" on storage.objects;
drop policy if exists "Permitir subida de fotos de legajos" on storage.objects;
drop policy if exists cc_documentos_insert on storage.objects;

-- Carpetas de legajos:
--   empleados/<persona>.jpg            foto: la ve el equipo
--   empleados/facial/<persona>/…       reconocimiento facial: solo Recursos Humanos
--   rrhh-bajas/<persona>/…             solo Recursos Humanos
--   <otra carpeta>/<persona>/…         Recursos Humanos y la propia persona
create or replace function privado.puede_ver_legajo(p_archivo text) returns boolean
language sql stable set search_path = '' as $$
  select privado.tiene_rol('{recursos-humanos}')
    or (privado.es_staff() and case split_part(p_archivo, '/', 1)
          when 'empleados' then p_archivo not like 'empleados/%/%'
          when 'rrhh-bajas' then false
          else split_part(p_archivo, '/', 2) = privado.staff_id()::text
        end)
$$;

-- Recursos Humanos sube todo; cada persona, el certificado de sus propios permisos.
-- Presupuestos y Diseño cargan la foto de los operarios externos.
create or replace function privado.puede_subir_legajo(p_archivo text) returns boolean
language sql stable set search_path = '' as $$
  select privado.tiene_rol('{recursos-humanos}')
    or (privado.tiene_rol('{presupuestos,diseno}') and p_archivo like 'empleados/%' and p_archivo not like 'empleados/%/%')
    or (privado.es_staff() and p_archivo like 'solicitudes-permisos/' || privado.staff_id() || '/%')
$$;

revoke all on function privado.puede_ver_legajo(text), privado.puede_subir_legajo(text) from public, anon;
grant execute on function privado.puede_ver_legajo(text), privado.puede_subir_legajo(text) to authenticated, service_role;

drop policy if exists equipo_archivos_ver on storage.objects;
drop policy if exists equipo_archivos_subir on storage.objects;
drop policy if exists equipo_archivos_reemplazar on storage.objects;
drop policy if exists equipo_legajos_ver on storage.objects;
drop policy if exists equipo_legajos_subir on storage.objects;
drop policy if exists equipo_legajos_reemplazar on storage.objects;
drop policy if exists equipo_cc_documentos_subir on storage.objects;

create policy equipo_archivos_ver on storage.objects for select to authenticated
  using (bucket_id in ('archivos', 'briefs-publicos') and (select privado.es_staff()));
create policy equipo_archivos_subir on storage.objects for insert to authenticated
  with check (bucket_id in ('archivos', 'briefs-publicos') and (select privado.es_staff()));
create policy equipo_archivos_reemplazar on storage.objects for update to authenticated
  using (bucket_id in ('archivos', 'briefs-publicos') and (select privado.es_staff()))
  with check (bucket_id in ('archivos', 'briefs-publicos') and (select privado.es_staff()));

create policy equipo_legajos_ver on storage.objects for select to authenticated
  using (bucket_id = 'legajos' and privado.puede_ver_legajo(name));
create policy equipo_legajos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'legajos' and privado.puede_subir_legajo(name));
create policy equipo_legajos_reemplazar on storage.objects for update to authenticated
  using (bucket_id = 'legajos' and name like 'empleados/%' and privado.puede_subir_legajo(name))
  with check (bucket_id = 'legajos' and name like 'empleados/%' and privado.puede_subir_legajo(name));

-- Documentos de cuenta corriente: ya eran privados. Se leen a través del servidor.
create policy equipo_cc_documentos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'cc-documentos' and (select privado.tiene_rol('{mostrador,caja,presupuestos,diseno}')));

notify pgrst, 'reload schema';

commit;
