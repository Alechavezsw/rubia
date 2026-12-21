# Plan: permisos de la base de Rubia Motors

Estado: **en curso**. Pantallas heredadas apagadas y código del pase listo (16/12/2026); las reglas del equipo (`003_permisos_equipo.sql`) están **aplicadas en la base real** (16/12/2026, migración `permisos_equipo`). La clave de firma está cargada y la app ya usa el pase. Etapas 1 a 4 hechas; sigue la 5. También se aplicó `004_correcciones.sql` (pedidos de compra, comisiones, estadísticas y oportunidades). Para deshacer las reglas: `003_vuelta_atras.sql`. Relevado el 16/12/2026 sobre el proyecto `tbxdcsppilfoswavkazu`.

**La app no se publica hasta terminar la etapa 5.** Mientras no se publique, la clave pública no sale de esta computadora.

## El problema

La app le habla a la base desde el navegador con la clave pública (`anon`), también después de ingresar. Para la base, una persona del equipo y un desconocido son lo mismo.

| Qué se encontró | Cantidad |
| --- | --- |
| Tablas que se pueden leer sin ingresar | 133 |
| Tablas que se pueden modificar o borrar sin ingresar | 96 |
| Funciones que saltean las reglas de acceso y se ejecutan sin ingresar | 490 |
| Tablas sin ninguna regla, que la app ve vacías (proveedores, sectores, cobros, presupuestos) | 97 |

Los casos más graves:

1. **Clientes.** La vista `clientes_publico` y la función `buscar_clientes` entregan nombre, DNI o CUIT, teléfono, email y dirección.
2. **Usuarios.** `crear_usuario` y `actualizar_usuario` piden saber quién lo hace, pero aceptan el número que mande el navegador. Con el número de alguien de gerencia se puede crear otro usuario de gerencia o cambiar una contraseña. Unas 120 funciones reciben la identidad de forma parecida; hay que revisarlas una por una.
3. **Archivos.** Cualquiera puede subir, reemplazar o borrar archivos de `archivos` y fotos de `legajos`.

4. **Vistas con escritura.** `usuarios_publico` acepta cambios sin ingresar: alcanza para pasar un usuario a Gerencia. Comprobado en la base de prueba. Cerrado el 16/12/2026 con `003_permisos_equipo.sql`.

Lo que ya está bien: los módulos de la concesionaria y la web `/web` leen y guardan sus datos a través del servidor (`/api/concesionaria` y `/api/concesionaria-publico`), y sus tablas están cerradas.

## La solución

Al ingresar, el servidor entrega un pase firmado que Supabase reconoce, con el número de usuario y el rol. La base responde según ese pase. Sin pase, no responde nada.

No hace falta abrir tablas ni pasar las 165 tablas que usa la app por el servidor.

## Pantallas públicas heredadas (hecho)

El sistema de origen era de una gráfica y trae pantallas que se abrían sin ingresar. Se decidió dejar pública solo `/web`.

- **Fuera de servicio:** tótem, briefs, presupuesto de gráfica, operarios externos, chat para otros sitios, portal de clientes, alta de cliente, envío de archivos, reclamos, encuesta de satisfacción, postulaciones, tablet de firma y reloj de personal.
- **Piden ingreso**, porque las usa el equipo: asesor, diseñador, consulta de cliente, pantallas de estado, seguimiento y escáner de órdenes, firma de entrega, encuesta de clima y generador de códigos AFIP.

La lista está en `src/routes/accesoPantallas.ts`. Los endpoints de las pantallas apagadas no se publican (`.vercelignore`). El código se conserva y se puede reactivar de a una.

Esto oculta las pantallas, pero no protege la base: la protección son las etapas 2 a 4.

## Etapas

### 1. Pase firmado
- La persona a cargo crea una clave de firma y la importa en Supabase (Settings → JWT Keys). La clave privada va solo en `.env.local` y en Vercel.
- `api/_lib/staffJwt.ts`: emitir un segundo pase para Supabase, con rol `authenticated`, número de usuario y rol del personal.
- `src/services/supabaseClient.ts`: usar ese pase en cada pedido. Corregir los dos clientes aparte que crean `TaskCreateModal.tsx` y `api.ts`, y el uso de `supabase.auth.getUser` en `api.ts`.
- El ingreso pasa solo por `/api/auth/staff-login`; el navegador deja de llamar a `login_usuario`.

**Listo cuando:** la base identifica al usuario y su rol, y un pase vencido o alterado se rechaza.

**Importante:** la clave de firma se carga recién cuando estén las reglas de la etapa 2. Con pase y sin reglas, 42 permisos que hoy valen solo para `anon` dejarían de aplicarse.

### 2. Reglas para el equipo
- Funciones `staff_id()`, `staff_rol()` y `es_staff()`. La última comprueba en la tabla `usuarios` que la persona siga activa, así una baja corta el acceso en el momento.
- Reglas para personal activo en las tablas que usa la app, incluidas las 97 que hoy no tienen ninguna y deban usarse desde el navegador.
- Acceso solo por rol, desde el principio, para legajos, sueldos, medicina laboral, contabilidad, bancos, configuración AFIP y usuarios.
- Las reglas de menú y flota que dependen de `auth.uid()` se rehacen con `staff_id()`.

**Estado:** archivo `003_permisos_equipo.sql`, probado el 16/12/2026 en una base local con la misma estructura y personas de prueba de 8 roles, más una dada de baja y un operario externo. Aplicado en la base real el mismo día; las reglas, permisos y vistas quedaron idénticos a los de la prueba. Sin pase se sigue leyendo lo mismo que antes y solo se cortó la escritura a través de vistas.

**Límite:** las reglas cubren tablas y vistas. Las funciones con permisos propios (por ejemplo `obtener_legajo_empleado`) todavía pueden saltearlas hasta la etapa 3, y la clave pública hasta la etapa 4.

**Con el pase real (Gerencia):** 61 pantallas abiertas, sin rechazos de permisos salvo el de `clientes` en cuenta corriente, que tiene consulta alternativa. **Falta probar:** crear, editar y borrar con el pase, los demás roles con usuarios reales y la recepción de avisos en vivo.

**Listo cuando:** Proveedores muestra los 206, y un rol sin permiso no puede leer sueldos ni contabilidad.

### 3. Identidad en las funciones
- Las funciones que reciben `p_actor_id` u otro usuario comprueban que coincida con el pase. Primero usuarios, caja, cuenta corriente, proveedores y AFIP.
- Las que no usa la app quedan sin permiso de ejecución desde el navegador.

**Estado:** archivo `005_identidad_funciones.sql`, probado en la base local el 16/12/2026. **Aplicado en la base real el mismo día** (migración `identidad_funciones`); quedó idéntica a la probada. Para deshacerlo: `005_vuelta_atras.sql`.

- 342 funciones que usa la app comprueban quién llama y con qué rol. El resto de las que saltean las reglas queda solo para el servidor.
- Ninguna de esas funciones se ejecuta sin pase. Esto adelanta una parte de la etapa 4.
- Nadie puede cambiar la cuenta de una persona con más jerarquía (por ejemplo, Recursos Humanos la de Gerencia).

**Con el pase real (Gerencia):** 67 pantallas abiertas sin rechazos nuevos; mandar el número de otra persona y llamar sin pase dan error. **Falta probar** en la app crear, editar y borrar, y los demás roles con usuarios reales.

**Listo cuando:** mandar el número de otra persona da error.

### 4. Cierre del acceso público
- Quitar a `anon` y `PUBLIC` los permisos sobre tablas, vistas, secuencias y funciones de `public`.
- Cambiar los permisos por defecto, para que lo nuevo nazca cerrado.
- Archivos: subir y borrar solo para el equipo; legajos, privado. Las fotos de vehículos siguen públicas.
- Pedir ingreso en los endpoints de IA que hoy no lo piden (`generate-image`, `generate-video`, `design-studio`, `elevenlabs-tts`, `live-voice`): no exponen la base, pero gastan crédito.

**Estado:** archivo `006_cierre_publico.sql`, probado en la base local el 16/12/2026. **Aplicado en la base real el mismo día** (migración `cierre_publico`); quedó idéntica a la probada. Para deshacerlo: `006_vuelta_atras.sql`.

- Además de las fotos de legajos, pasan al espacio privado los recibos de sueldo, certificados, novedades y documentos de baja. Cada persona ve lo suyo y Recursos Humanos, todo. La app los abre con un enlace temporal (`src/utils/archivoPrivado.ts`).
- El resto de los archivos (órdenes, comprobantes, chat) se sigue viendo con el enlace, sin ingresar; subirlos es solo para el equipo.
- Los cinco endpoints de IA y el aviso por mail de orden lista piden haber ingresado. El bot de Telegram usa la clave del servidor.
- **El código y el archivo van juntos:** si se deshace 006, subir recibos, certificados, novedades y documentos de baja da error.
- **Comprobado con la base real:** sin ingresar, se rechazan lectura, escritura, funciones y archivos; 68 pantallas y `/web` abren sin rechazos nuevos; un archivo privado de prueba se subió y se abrió solo con el pase. Quedó en `legajos/solicitudes-permisos/…/prueba-para-borrar.txt`.
- Desde 006, cada tabla, vista o función nueva necesita su permiso explícito para `authenticated`. No volver a ejecutar 003 después de 005: les daría permiso de más a las funciones de control.

**Listo cuando:** con la clave pública no se lee, modifica ni ejecuta nada.

### 5. Comprobación y cambio de claves
- Prueba automática que intenta, sin ingresar, leer cada tabla y ejecutar cada función. Todo tiene que fallar.
- Recorrido con gerencia, administración, mostrador y caja: ver, crear, editar y anular, con datos de prueba en una base de prueba.
- Revisar los avisos de seguridad de Supabase.
- Canales en vivo entre pantallas (alerta general, avisos de taller, "está escribiendo", llamadas): hoy alcanza la clave pública para escucharlos o mandar un aviso. Pasarlos a privados.
- Reemplazar `anon` y `service_role` por las claves nuevas (`publishable` y `secret`) y desactivar las viejas. La `service_role` actual quedó a la vista en una terminal y en un chat.

**Estado (16/12/2026):**

- **Prueba automática:** `npm run test:publico`. Contra la base real: 1.335 intentos sin ingresar, 1.321 rechazados y ninguno entró. Los otros 14 no se pueden hacer desde afuera porque la función está repetida o recibe una fila entera; la base confirma que tampoco están permitidos. Volver a correrla después de cada cambio en la base.
- **Recorrido por rol (base local):** 194 comprobaciones con gerencia, administración, mostrador y caja: autos, operaciones, tasaciones, consultas, agenda, trámites, clientes, ventas, cobros, caja, arqueo, gastos y permisos. Se hizo llamando al servidor y a la base, no haciendo clic en las pantallas.
- **Canales en vivo:** `007_avisos_en_vivo.sql`, **aplicado en la base real** el 16/12/2026 (migración `avisos_en_vivo`). La app abre todos los canales como privados; si se deshace 007, los avisos en vivo dejan de llegar. Comprobado con el pase de Gerencia: los ocho canales de la app conectan, un aviso de prueba llega al equipo y no a quien no ingresó, y no se puede escuchar el canal de otra persona. Falta desactivar "Allow public access" en Supabase → Realtime → Settings.
- **Errores encontrados en el recorrido:** `008_correcciones_ventas.sql` arregla el alta de clientes y crear o editar oportunidades de venta, que fallaban siempre. **Aplicado en la base real** el 16/12/2026 (migración `correcciones_ventas`) y comprobado con una prueba que se deshizo.
- **Avisos de Supabase:** ninguno de acceso público. 10 vistas marcadas como error: controlan por dentro que sea personal activo. 350 funciones con permisos elevados: cada una controla quién llama (etapa 3). 187 de ellas no tenían ruta fija: lo corrigió 007. 89 tablas sin reglas: están cerradas a propósito, se usan por funciones o por el servidor.
- **Falta:** desactivar el acceso público a los canales, cambiar las claves y probar una llamada entre dos personas.

**Listo cuando:** pasa todo lo anterior. Recién ahí se publica.

## Cómo se aplica

- Cada etapa de base es un archivo nuevo en `supabase/` (`003_…`, `004_…`), sin modificar los que ya se cargaron.
- Se prueba primero en una base de prueba con la misma estructura y sin datos reales, con la activación automática de protección de tablas igual que en Supabase.
- Antes de tocar la base real se hace una copia de seguridad. Cada archivo se aplica entero o no se aplica.
- Entre las etapas 1 y 4 la app sigue funcionando en esta computadora; el acceso público se quita al final.

## Riesgos

- **Pantallas que dejen de cargar.** La app tiene 48 archivos que consultan la base directamente. Por eso el cierre va después de las reglas y se recorre cada módulo.
- **Funciones con controles propios distintos.** Se revisan una por una; no alcanza con un reemplazo automático.
- **Actualizaciones en vivo.** Tablero, chat y avisos necesitan el mismo pase; se prueban aparte.
- **`000_base_erp.sql` y `CARGAR.md`.** Si la base se carga de nuevo desde cero, hay que aplicar también los archivos nuevos. Se actualizan las instrucciones en la etapa 5.
