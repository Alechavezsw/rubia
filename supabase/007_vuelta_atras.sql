-- Deshace 007_avisos_en_vivo.sql. Volver atrás también el canal privado de src/services/supabaseClient.ts.

begin;

drop policy if exists equipo_canales_escuchar on realtime.messages;
drop policy if exists equipo_canales_avisar on realtime.messages;
drop function if exists privado.puede_avisar_canal(text);
drop function if exists privado.puede_escuchar_canal(text);

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and 'search_path=public, extensions, pg_temp' = any (p.proconfig)
  loop
    execute format('alter function %s reset search_path', f.firma);
  end loop;
end $$;

commit;
