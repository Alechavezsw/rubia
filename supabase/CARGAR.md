# Cargar la base con la conexión de Supabase

Instrucciones para cargar la base desde una sesión de Claude Code abierta en esta carpeta, con la conexión `supabase` autorizada.

## Antes de cargar

1. Confirmar que la conexión apunta al proyecto de Rubia: la URL tiene que ser `https://tbxdcsppilfoswavkazu.supabase.co`. Si es otra, no cargar nada.
2. Confirmar que el proyecto está vacío: `select to_regclass('public.usuarios')` tiene que dar `null`. Si existe, no cargar nada.

## Orden de carga

Aplicar cada archivo como una migración, en este orden y sin cambiar su contenido:

1. `supabase/tandas/000_base_erp_parte1.sql`
2. `supabase/tandas/000_base_erp_parte2.sql`
3. `supabase/001_concesionaria.sql`
4. `supabase/002_datos_iniciales.sql`
5. `supabase/003_permisos_equipo.sql`
6. `supabase/004_correcciones.sql`
7. `supabase/005_identidad_funciones.sql`
8. `supabase/006_cierre_publico.sql`
9. `supabase/007_avisos_en_vivo.sql`
10. `supabase/008_correcciones_ventas.sql`
11. `supabase/009_taller.sql`
12. `supabase/010_areas.sql`
13. `supabase/011_local.sql`

Los archivos `…_vuelta_atras.sql` no se cargan: sirven para deshacer el del mismo número.

Cada archivo pesa menos de 1 MB. Si uno falla, detenerse y avisar: los siguientes dependen de él.

## Después

- Comprobar que haya 263 tablas en `public` y 624 funciones. Los números pueden variar en 1 o 2 por objetos propios de Supabase.
- Correr `npm run test:publico`: sin ingresar no tiene que entrar nada.
- El primer usuario lo crea la persona en el editor SQL de Supabase, con el SQL del README. La contraseña no se escribe en el chat.
- Revisar los avisos de seguridad del proyecto.
