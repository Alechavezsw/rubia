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

El código está en `src/features/concesionaria/`. Las reglas (`tipos.ts`, `logica.ts` y `permisos.ts`) tienen una copia idéntica en `api/_lib/concesionaria/`: al cambiar una hay que copiarla. Una prueba lo controla.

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
