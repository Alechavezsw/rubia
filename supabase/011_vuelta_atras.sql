-- Deshace 011_local.sql. Borra los artículos, presupuestos, pedidos y caja del local: exportalos antes si hacen falta.
-- Las ventas del local quedan en ventas con origen 'equipamiento': si después se modifican, entran a la caja de la empresa.
-- La regla de ventas sigue aceptando el origen 'equipamiento', porque esas ventas quedan.
begin;
drop trigger if exists rm_local_marcar_venta on ventas;
drop trigger if exists rm_local_stock_anulacion on ventas;
drop trigger if exists rm_local_anotar_cobro on ventas;
drop trigger if exists rm_local_stock_item on ventas_items;
drop trigger if exists trg_plotlab_sync_venta_caja on ventas;
create trigger trg_plotlab_sync_venta_caja after insert or update of estado_pago, metodo_pago, valor_total, monto_pagado, caja_slug_cobro, fecha_venta on ventas for each row execute function plotlab_sync_venta_caja_trigger();
drop function if exists rm_local_vender(int, jsonb, jsonb, numeric, text), rm_local_marcar_venta(), rm_local_stock_anulacion(), rm_local_anotar_cobro(), rm_local_stock_item();
alter table ventas_items drop column if exists id_articulo_local;
drop table if exists rm_local_caja, rm_local_cobros, rm_local_compras, rm_local_presupuestos, rm_local_movimientos, rm_local_articulos;
drop function if exists rm_local_stock_compra(), rm_local_anotar_stock(), rm_local_medio(text);
drop sequence if exists rm_local_articulos_codigo, rm_local_presupuestos_numero, rm_local_compras_numero;
notify pgrst, 'reload schema';
commit;
