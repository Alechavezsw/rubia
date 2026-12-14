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

1. Crear un proyecto de Supabase propio de Rubia Motors.
2. Cargar la estructura base del ERP. **No está en este repositorio**: se exporta del sistema de origen, solo la estructura y sin datos.
3. Ejecutar `supabase/001_concesionaria.sql`.
4. Completar las variables de `.env.example` en `.env.local` y en Vercel. Quitar `VITE_DEV_MOCK_AUTH`.

Los módulos contra una base real todavía no se probaron.

## Comprobaciones

```
npx tsc --noEmit
npm run test:concesionaria
npm run build
```

## Seguridad

No subir claves, certificados de ARCA, exportaciones ni datos de clientes. `datos-locales/` y los `.env` quedan fuera de git.
