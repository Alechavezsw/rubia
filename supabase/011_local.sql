-- Rubia Motors: local de Equipamiento. Stock, presupuestos, pedidos a proveedores y caja propios.
-- Las ventas son las de toda la app: van a ventas y ventas_items con origen 'equipamiento'. Mueven el stock y la caja del local, no los de la empresa.
-- Los clientes y los proveedores son los generales. Los cobros de las colocaciones salen de rm_ordenes_taller.
-- El stock y los cobros los anotan los triggers en la misma transacción que la venta o el pedido: no quedan a medias ni en negativo.
-- RLS activo y sin políticas en rm_local_*: todo pasa por /api/local (equipo) y /api/concesionaria-publico (tienda web).
-- Necesita 010_areas.sql. Para deshacerlo: 011_vuelta_atras.sql

begin;

create sequence if not exists rm_local_articulos_codigo;
create table if not exists rm_local_articulos (
  id text primary key default gen_random_uuid()::text,
  codigo text not null unique default 'EQ-' || lpad(nextval('rm_local_articulos_codigo')::text, 4, '0'),
  nombre text not null check (nombre <> ''),
  categoria text, marca text, descripcion text,
  tipo text not null default 'producto' check (tipo in ('producto', 'servicio')),
  precio numeric(14, 2) check (precio >= 0),
  costo numeric(14, 2) check (costo >= 0),
  stock int not null default 0 constraint rm_local_stock_no_negativo check (stock >= 0),
  -- Por qué cambió el stock la última vez: lo copia el historial.
  stock_motivo text not null default 'Carga inicial',
  stock_minimo int not null default 0 check (stock_minimo >= 0),
  fotos jsonb not null default '[]',
  publicado boolean not null default false,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  version int not null default 1
);

create table if not exists rm_local_movimientos (
  id bigint generated always as identity primary key,
  articulo_id text not null references rm_local_articulos (id) on delete cascade,
  cantidad int not null,
  stock int not null,
  motivo text not null,
  creado_en timestamptz not null default now()
);
create index if not exists rm_local_movimientos_articulo on rm_local_movimientos (articulo_id, id desc);

-- Presupuestos y pedidos de la tienda web. Al venderse quedan unidos a la venta.
create sequence if not exists rm_local_presupuestos_numero;
create table if not exists rm_local_presupuestos (
  id text primary key default gen_random_uuid()::text,
  numero text not null unique default 'PR-' || lpad(nextval('rm_local_presupuestos_numero')::text, 4, '0'),
  origen text not null default 'local' check (origen in ('local', 'web')),
  cliente_id int,
  cliente_nombre text not null,
  cliente_dni text, cliente_telefono text, cliente_email text,
  items jsonb not null default '[]',
  descuento numeric(14, 2) not null default 0 check (descuento >= 0),
  orden_id text references rm_ordenes_taller (id) on delete set null,
  orden_numero text, vendedor text, notas text,
  venta_id int references ventas (id) on delete set null,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_local_presupuestos_creado on rm_local_presupuestos (creado_en desc);
create index if not exists rm_local_presupuestos_orden on rm_local_presupuestos (orden_id);
create index if not exists rm_local_presupuestos_venta on rm_local_presupuestos (venta_id);
create index if not exists rm_local_presupuestos_telefono on rm_local_presupuestos (cliente_telefono, creado_en);

-- El origen de una venta admite también el local.
alter table ventas drop constraint if exists ventas_origen_check;
alter table ventas add constraint ventas_origen_check check (origen is null or origen in ('claude', 'equipo', 'equipamiento'));

-- Qué artículo del local se vendió en cada renglón.
alter table ventas_items add column if not exists id_articulo_local text references rm_local_articulos (id);
create index if not exists ventas_items_articulo_local on ventas_items (id_articulo_local) where id_articulo_local is not null;

-- Plata que entró (o volvió, en negativo) por cada venta del local, el día que pasó. No se corrige: se compensa.
create table if not exists rm_local_cobros (
  id bigint generated always as identity primary key,
  venta_id int not null references ventas (id) on delete cascade,
  fecha date not null,
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta', 'cheque', 'mercadopago', 'otro')),
  monto numeric(14, 2) not null check (monto <> 0),
  quien text not null,
  creado_en timestamptz not null default now()
);
create index if not exists rm_local_cobros_venta on rm_local_cobros (venta_id);
create index if not exists rm_local_cobros_fecha on rm_local_cobros (fecha);

create sequence if not exists rm_local_compras_numero;
create table if not exists rm_local_compras (
  id text primary key default gen_random_uuid()::text,
  numero text not null unique default 'LP-' || lpad(nextval('rm_local_compras_numero')::text, 4, '0'),
  estado text not null default 'borrador' check (estado in ('borrador', 'pedido', 'recibido', 'cancelado')),
  proveedor_id int,
  proveedor_nombre text not null,
  items jsonb not null default '[]',
  notas text,
  fecha_pedido date, fecha_recibido date,
  creado_en timestamptz not null default now(),
  version int not null default 1
);
create index if not exists rm_local_compras_creado on rm_local_compras (creado_en desc);

create table if not exists rm_local_caja (
  id text primary key default gen_random_uuid()::text,
  fecha date not null,
  tipo text not null check (tipo in ('apertura', 'ingreso', 'gasto', 'retiro', 'cierre')),
  medio text not null default 'efectivo' check (medio in ('efectivo', 'transferencia', 'tarjeta', 'cheque', 'mercadopago', 'otro')),
  monto numeric(14, 2) not null check (monto >= 0),
  concepto text not null,
  quien text not null,
  creado_en timestamptz not null default now()
);
create index if not exists rm_local_caja_fecha on rm_local_caja (fecha);
-- Una sola apertura y un solo cierre por día.
create unique index if not exists rm_local_caja_unica on rm_local_caja (fecha, tipo) where tipo in ('apertura', 'cierre');

create or replace function rm_local_anotar_stock() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.stock <> 0 then
      insert into rm_local_movimientos (articulo_id, cantidad, stock, motivo) values (new.id, new.stock, new.stock, new.stock_motivo);
    end if;
  elsif new.stock <> old.stock then
    insert into rm_local_movimientos (articulo_id, cantidad, stock, motivo) values (new.id, new.stock - old.stock, new.stock, new.stock_motivo);
  end if;
  return null;
end $$;

-- rm_local_vender avisa con esta variable que la venta que se está creando es del local. El detalle del pago ya viene puesto.
create or replace function rm_local_marcar_venta() returns trigger language plpgsql set search_path = public as $$
declare detalle text := coalesce(current_setting('rubia.local_venta', true), '');
begin
  if detalle <> '' then
    new.origen := 'equipamiento';
    if detalle <> 'null' then new.detalle_pago := detalle::jsonb; end if;
  end if;
  return new;
end $$;

-- Cada renglón vendido descuenta lo suyo; si se corrige o se borra, vuelve la diferencia.
create or replace function rm_local_stock_item() returns trigger language plpgsql security definer set search_path = public as $$
declare v record; r record;
begin
  if coalesce(new.id_articulo_local, old.id_articulo_local) is null then return null; end if;
  select numero_venta, estado_pago into v from ventas where id = coalesce(new.id_venta, old.id_venta);
  if not found or v.estado_pago = 'Cancelado' then return null; end if;
  for r in
    select x.id, sum(x.n) as cambio from (values (old.id_articulo_local, old.cantidad), (new.id_articulo_local, -new.cantidad)) x (id, n)
    join rm_local_articulos a on a.id = x.id and a.tipo = 'producto'
    group by x.id having sum(x.n) <> 0 order by x.id
  loop
    if r.cambio <> trunc(r.cambio) then raise exception 'Los artículos del local se venden por unidad entera.'; end if;
    update rm_local_articulos set stock = stock + r.cambio::int, stock_motivo = case when r.cambio < 0 then 'Venta ' else 'Cambio en venta ' end || v.numero_venta where id = r.id;
  end loop;
  return null;
end $$;

-- Al anular vuelve todo el stock de la venta; si se reactiva, sale de nuevo. En orden de id para que dos ventas a la vez no se traben.
create or replace function rm_local_stock_anulacion() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; anulada boolean := new.estado_pago = 'Cancelado';
begin
  for r in
    select id_articulo_local as id, sum(cantidad)::int as cantidad from ventas_items i join rm_local_articulos a on a.id = i.id_articulo_local and a.tipo = 'producto'
    where i.id_venta = new.id group by 1 order by 1
  loop
    update rm_local_articulos
      set stock = stock + case when anulada then r.cantidad else -r.cantidad end, stock_motivo = case when anulada then 'Anulación ' else 'Venta ' end || new.numero_venta
      where id = r.id;
  end loop;
  return null;
end $$;

create or replace function rm_local_medio(metodo text) returns text language sql immutable set search_path = public as $$
  select case
    when metodo = 'Efectivo' then 'efectivo' when metodo in ('Transferencia', 'Depósito') then 'transferencia'
    when metodo = 'Tarjeta' then 'tarjeta' when metodo = 'Cheque' then 'cheque' when metodo ilike '%mercado%pago%' then 'mercadopago' else 'otro' end
$$;

-- Compara lo cobrado de la venta, por medio de pago, con lo ya anotado y anota la diferencia con fecha de hoy.
-- La cuenta corriente no entra a esta caja: se cobra en Cuenta corriente, con el resto de la empresa.
create or replace function rm_local_anotar_cobro() returns trigger language plpgsql security definer set search_path = public as $$
declare
  hoy date := (now() at time zone 'America/Argentina/San_Juan')::date;
  corriente boolean := coalesce(new.metodo_pago, '') = 'Cuenta Corriente';
  -- Lo cobrado que falta repartir entre los cobros cargados y el medio de la venta.
  resta numeric := case new.estado_pago when 'Pagado' then new.valor_total when 'Parcial' then least(coalesce(new.monto_pagado, 0), new.valor_total) else 0 end;
  medios text[] := '{}';
  montos numeric[] := '{}';
  c record; l record; parte numeric; monto_linea numeric;
  autor text := new.nombre_vendedor;
begin
  for c in
    select metodo_pago as metodo, monto, usuario_nombre from (
      select v.id, v.metodo_pago, v.monto, v.usuario_nombre from venta_cobros v where v.id_venta = new.id
      union all select null, new.metodo_pago, null, null
    ) x order by id nulls last
  loop
    parte := least(coalesce(c.monto, resta), resta);
    resta := resta - parte;
    if c.monto is not null then autor := coalesce(c.usuario_nombre, autor); end if;
    if parte <= 0 or coalesce(c.metodo, '') = 'Cuenta Corriente' or (corriente and c.monto is null) then continue; end if;
    -- El pago mixto llena sus líneas en orden: con el total da el reparto exacto.
    if c.metodo ilike 'pago m%' then
      for l in select x ->> 'metodo' as metodo, (x ->> 'monto')::numeric as monto from jsonb_array_elements(coalesce(new.detalle_pago -> 'lineas', '[]'::jsonb)) x loop
        monto_linea := least(l.monto, parte);
        if monto_linea > 0 then
          medios := medios || rm_local_medio(l.metodo);
          montos := montos || monto_linea;
          parte := parte - monto_linea;
        end if;
      end loop;
    end if;
    if parte > 0 then
      medios := medios || rm_local_medio(c.metodo);
      montos := montos || parte;
    end if;
  end loop;

  insert into rm_local_cobros (venta_id, fecha, medio, monto, quien)
  select new.id, hoy, medio, coalesce(q.n, 0) - coalesce(h.n, 0), autor
  from (select medio, sum(n) as n from unnest(medios, montos) t (medio, n) group by medio) q
  full join (select medio, sum(monto) as n from rm_local_cobros where venta_id = new.id group by medio) h using (medio)
  where coalesce(q.n, 0) <> coalesce(h.n, 0);

  -- Con el arqueo hecho no puede moverse el efectivo del día.
  if exists (select 1 from rm_local_cobros where venta_id = new.id and medio = 'efectivo' and creado_en = now())
     and exists (select 1 from rm_local_caja where fecha = hoy and tipo = 'cierre') then
    raise exception 'La caja del local de hoy ya está cerrada. Administración puede reabrirla.';
  end if;
  return null;
end $$;

-- Venta del local: la misma función de venta de toda la app, más el artículo de cada renglón, el cobro parcial y el presupuesto. Todo o nada.
create or replace function rm_local_vender(p_actor int, p_venta jsonb, p_items jsonb, p_cobrado numeric default null, p_presupuesto text default null)
returns json language plpgsql security definer set search_path = public as $$
declare creada json; v_id int; r record;
begin
  if p_presupuesto is not null then
    perform 1 from rm_local_presupuestos where id = p_presupuesto and venta_id is null for update;
    if not found then raise exception 'Ese presupuesto ya se vendió o se borró.'; end if;
  end if;
  perform set_config('rubia.local_venta', coalesce((p_venta -> 'detalle_pago')::text, 'null'), true);
  creada := ventas_crear_con_items(p_actor, p_venta, p_items);
  perform set_config('rubia.local_venta', '', true);
  v_id := (creada -> 'data' ->> 'id')::int;
  if v_id is null then raise exception '%', coalesce(creada ->> 'error', 'No se pudo registrar la venta.'); end if;
  for r in
    select i.id, p.item ->> 'id_articulo_local' as articulo
    from (select id, row_number() over (order by id) as n from ventas_items where id_venta = v_id) i
    join jsonb_array_elements(p_items) with ordinality p (item, n) on p.n = i.n
    where p.item ->> 'id_articulo_local' is not null order by 2
  loop
    update ventas_items set id_articulo_local = r.articulo where id = r.id;
  end loop;
  if p_cobrado > 0 then
    perform venta_registrar_cobro(p_actor, v_id, p_cobrado, null, p_venta ->> 'metodo_pago', null, p_venta ->> 'nombre_vendedor', 'Cobro parcial (local de equipamiento)');
  end if;
  update rm_local_presupuestos set venta_id = v_id, version = version + 1 where id = p_presupuesto;
  return creada;
end $$;

create or replace function rm_local_stock_compra() returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  if new.estado <> 'recibido' or old.estado = 'recibido' then return null; end if;
  for r in select i ->> 'articulo_id' as id, (i ->> 'cantidad')::int as cantidad, (i ->> 'costo')::numeric as costo from jsonb_array_elements(new.items) i order by 1 loop
    -- La versión sube porque también cambia el costo: quien tenga la ficha abierta tiene que volver a abrirla.
    update rm_local_articulos
      set stock = stock + r.cantidad, stock_motivo = 'Pedido ' || new.numero, costo = case when r.costo > 0 then r.costo else costo end, version = version + 1
      where id = r.id and tipo = 'producto';
  end loop;
  return null;
end $$;

drop trigger if exists rm_local_anotar_stock on rm_local_articulos;
create trigger rm_local_anotar_stock after insert or update of stock on rm_local_articulos for each row execute function rm_local_anotar_stock();
drop trigger if exists rm_local_marcar_venta on ventas;
create trigger rm_local_marcar_venta before insert on ventas for each row execute function rm_local_marcar_venta();
drop trigger if exists rm_local_stock_item on ventas_items;
create trigger rm_local_stock_item after insert or delete or update of id_articulo_local, cantidad on ventas_items for each row execute function rm_local_stock_item();
drop trigger if exists rm_local_stock_anulacion on ventas;
create trigger rm_local_stock_anulacion after update of estado_pago on ventas for each row
  when (new.origen = 'equipamiento' and (old.estado_pago = 'Cancelado') is distinct from (new.estado_pago = 'Cancelado')) execute function rm_local_stock_anulacion();
drop trigger if exists rm_local_anotar_cobro on ventas;
create trigger rm_local_anotar_cobro after insert or update of estado_pago, metodo_pago, valor_total, monto_pagado on ventas for each row
  when (new.origen = 'equipamiento') execute function rm_local_anotar_cobro();
-- El de siempre, salvo que las ventas del local no entran a la caja de la empresa.
drop trigger if exists trg_plotlab_sync_venta_caja on ventas;
create trigger trg_plotlab_sync_venta_caja after insert or update of estado_pago, metodo_pago, valor_total, monto_pagado, caja_slug_cobro, fecha_venta on ventas for each row
  when (new.origen is distinct from 'equipamiento') execute function plotlab_sync_venta_caja_trigger();
drop trigger if exists rm_local_stock_compra on rm_local_compras;
create trigger rm_local_stock_compra after update of estado on rm_local_compras for each row execute function rm_local_stock_compra();

alter table rm_local_articulos enable row level security;
alter table rm_local_movimientos enable row level security;
alter table rm_local_presupuestos enable row level security;
alter table rm_local_cobros enable row level security;
alter table rm_local_compras enable row level security;
alter table rm_local_caja enable row level security;
revoke all on rm_local_articulos, rm_local_movimientos, rm_local_presupuestos, rm_local_cobros, rm_local_compras, rm_local_caja from anon, authenticated;
revoke all on sequence rm_local_articulos_codigo, rm_local_presupuestos_numero, rm_local_compras_numero from anon, authenticated;
revoke all on function rm_local_anotar_stock(), rm_local_marcar_venta(), rm_local_stock_item(), rm_local_stock_anulacion(), rm_local_medio(text), rm_local_anotar_cobro(),
  rm_local_stock_compra(), rm_local_vender(int, jsonb, jsonb, numeric, text) from public, anon, authenticated;
grant execute on function rm_local_vender(int, jsonb, jsonb, numeric, text) to service_role;
grant select, insert, update, delete on rm_local_articulos, rm_local_movimientos, rm_local_presupuestos, rm_local_cobros, rm_local_compras, rm_local_caja to service_role;
grant usage, select on sequence rm_local_articulos_codigo, rm_local_presupuestos_numero, rm_local_compras_numero to service_role;

notify pgrst, 'reload schema';

commit;
