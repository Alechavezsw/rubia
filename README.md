# Rubia Motors · Sistema de gestión

Sistema para la concesionaria: stock, ventas, gestoría y web pública, sobre la base de un ERP con caja, facturación, contabilidad y RRHH.

React 19, TypeScript, Vite, Supabase y funciones de Vercel.

## Probarlo

Requiere la versión de Node indicada en `.nvmrc`.

```
npm install
npm --prefix lector-barras-afip install
npm run dev -- --port 5180
```

Para entrar sin base de datos, crear `.env.local` con `VITE_DEV_MOCK_AUTH=1`. Solo funciona en desarrollo.

- Sistema: http://localhost:5180/vehiculos
- Web pública: http://localhost:5180/web

Sin base de datos, los módulos de la concesionaria usan el catálogo de ejemplo y guardan en el navegador. El resto del ERP abre, pero sin datos.

## Módulos de la concesionaria

| Ruta | Qué hace |
| --- | --- |
| `/vehiculos` | Stock usado, consignación y 0 km, con fotos, gastos, costo y margen |
| `/operaciones` | Presupuesto, reserva, documentación, factura y entrega; permuta, financiación, pagos y PDF |
| `/consultas` | Interesados de la web, WhatsApp y salón |
| `/tasaciones` | Usados ofrecidos; al tomarlos ingresan al stock |
| `/gestoria` | Transferencias y trámites, con pasos y vencimientos |
| `/agenda` | Pruebas de manejo, entregas y turnos |
| `/web` | Catálogo público, favoritos, consulta y "Vendé tu auto" |

El código está en `src/features/concesionaria/`. Las reglas (`areas.ts`, `tipos.ts`, `logica.ts`, `taller.ts` y `permisos.ts`) tienen una copia idéntica en `api/_lib/concesionaria/`: al cambiar una hay que copiarla. Una prueba lo controla.

## Agregar un auto con revisión 3D

«Agregar auto» (arriba en Inicio y en Vehículos) abre un auto 3D con cinco vistas (por fuera, interior, mecánica, motor y electricidad): se tocan las partes, se marcan para revisar o reparar y al guardar se abre una orden por área. El código está en `src/features/concesionaria/ingreso/`: `revision.ts` tiene las partes, sus fallas y el área que las resuelve; `carroceria.ts` calcula la geometría del auto, su interior, la mecánica y la electricidad, `motor3d.ts` la del motor (no hay archivos de modelo; una prueba controla que cada parte se pueda tocar) y `auto3d.ts` maneja la escena. Una parte nueva va en `revision.ts` y necesita su pieza en `carroceria.ts` o `motor3d.ts`.

## Departamentos y áreas

- **Comercial:** Ventas, Marketing, Documentación
- **Administración:** Contable, Recursos Humanos, Compras
- **Taller** (`/taller`): Chapa y pintura, Mecánica, Lavadero, Detailing
- **Equipamiento** (`/equipamiento`): un local con ventas, stock, pedidos a proveedores y caja propios, más las colocaciones, que usan el mismo sistema de órdenes

Se definen en `areas.ts`; qué áreas usan cada pantalla, en `src/utils/accesoAreas.ts`. En `/usuarios` se asignan áreas a cada persona: sin áreas vale solo el rol. El servidor controla las áreas en la concesionaria y las órdenes; en el resto del ERP se cortan las pantallas y la base sigue controlando por rol. Necesita `supabase/010_areas.sql`.

## Local de Equipamiento

El código está en `src/features/local/`. Los clientes y proveedores son los de toda la empresa; el stock, los pedidos, los presupuestos y la caja son propios (tablas `rm_local_*`, solo por `/api/local`). La venta es la de toda la app: usa `VentaRapidaModal` con la propiedad `local` y se guarda en `ventas` con `origen = 'equipamiento'` (`esVentaLocal()` en `src/constants/ventasOrigen.ts`), así que también se ve en `/ventas`. La base mueve el stock del local al vender, cambiar o anular, y anota lo cobrado en `rm_local_cobros`; esas ventas no entran a la caja de la empresa. La cuenta corriente se cobra desde la cuenta del cliente y no pasa por la caja del local. La caja del día suma además los cobros en pesos de las colocaciones. La tienda pública está en `/web/accesorios` y sus pedidos entran como presupuestos. `logica.ts` tiene una copia idéntica en `api/_lib/local/`. Necesita `supabase/011_local.sql`.

## Conectar la base de datos

La base se arma con tres archivos de `supabase/`, en este orden:

| Archivo | Qué tiene |
| --- | --- |
| `000_base_erp.sql` | Estructura del ERP: tablas, funciones, permisos y reglas de acceso. Sin datos. |
| `001_concesionaria.sql` | Tablas de la concesionaria y el bucket de fotos de vehículos. |
| `002_datos_iniciales.sql` | Configuración: sectores, plan de cuentas, cajas, condiciones de venta y buckets. |

Para cargarlos en un proyecto de Supabase **vacío**:

1. En Supabase, copiar la conexión de **Connect → Session pooler** y ponerla en `.env.local` como `SUPABASE_DB_URL`.
2. Correr `npm run db:aplicar`. Pide el email y la contraseña del primer usuario, con rol gerencia.
3. Completar el resto de las variables de `.env.example` en `.env.local` y en Vercel. Quitar `VITE_DEV_MOCK_AUTH`.

El script no toca una base que ya tenga el sistema cargado.

Para crear un usuario de gerencia más tarde, desde el editor SQL de Supabase:

```sql
insert into public.usuarios (nombre, password_hash, rol)
values ('EMAIL', extensions.crypt('CONTRASEÑA', extensions.gen_salt('bf')), 'gerencia');
```

Los sectores internos conservan los nombres del sistema de origen (por ejemplo, "Diseño Gráfico"). La app los muestra con los nombres de la concesionaria, así que no hay que renombrarlos.

La base se probó completa en un Postgres local. Todavía no se probó en Supabase.

## Comprobaciones

```
npx tsc --noEmit
npm run test:concesionaria
npm run build
```

## Seguridad

No subir claves, certificados de ARCA, exportaciones ni datos de clientes. `datos-locales/` y los `.env` quedan fuera de git.
