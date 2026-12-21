-- Deshace 009_taller.sql. Borra las órdenes de taller cargadas: exportalas antes si hacen falta.
begin;
drop table if exists rm_ordenes_taller;
drop function if exists rm_codigo_seguimiento();
drop sequence if exists rm_ordenes_taller_numero;
commit;
