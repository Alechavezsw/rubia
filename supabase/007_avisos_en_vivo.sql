-- Rubia Motors: avisos en vivo solo para el equipo, y ruta fija en las funciones con permisos elevados.
-- Va junto con src/services/supabaseClient.ts, que abre todos los canales como privados.
-- Para deshacerlo: 007_vuelta_atras.sql

begin;

-- 1. Quién escucha y quién avisa en cada canal.
create or replace function privado.puede_escuchar_canal(p_canal text) returns boolean
language sql stable set search_path = '' as $$
  select privado.es_staff() and case
    -- Llamadas: cada persona escucha su propio canal; la sala, quien puede ver ese chat.
    when p_canal like 'mensajeria-voice:u:%' then p_canal = 'mensajeria-voice:u:' || privado.staff_id()
    when p_canal like 'mensajeria-voice:r:%' then exists (
      select 1 from public.chat_rooms r where p_canal = 'mensajeria-voice:r:' || r.id)
    else true
  end
$$;

create or replace function privado.puede_avisar_canal(p_canal text) returns boolean
language sql stable set search_path = '' as $$
  select privado.es_staff() and case
    -- La alerta a pantalla completa la mandan Gerencia y Administración.
    when p_canal = 'global-alerts' then privado.staff_rol() in ('gerencia', 'administracion')
    when p_canal like 'mensajeria-voice:r:%' then privado.puede_escuchar_canal(p_canal)
    else true
  end
$$;

revoke all on function privado.puede_escuchar_canal(text), privado.puede_avisar_canal(text) from public, anon;
grant execute on function privado.puede_escuchar_canal(text), privado.puede_avisar_canal(text) to authenticated, service_role;

drop policy if exists equipo_canales_escuchar on realtime.messages;
create policy equipo_canales_escuchar on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select privado.puede_escuchar_canal((select realtime.topic()))));
drop policy if exists equipo_canales_avisar on realtime.messages;
create policy equipo_canales_avisar on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and (select privado.puede_avisar_canal((select realtime.topic()))));

-- 2. Funciones con permisos elevados sin ruta fija: quedan atadas a los esquemas que ya usaban.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prokind = 'f'
      and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.firma);
  end loop;
end $$;

commit;
