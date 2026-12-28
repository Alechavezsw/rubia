-- Deshace 010_areas.sql. Se pierden el área de cada orden y las áreas asignadas a cada persona.
-- La app publicada con áreas necesita 010: volver también a la versión anterior del código.
begin;
drop table if exists rm_usuario_areas;
alter table rm_ordenes_taller drop column if exists area;
notify pgrst, 'reload schema';
commit;
