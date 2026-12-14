# Manual de Rubia Motors

Sistema de gestión de la concesionaria. RubiaAI usa este texto para ayudar al equipo.

## Vehículos (/vehiculos)
Stock de usados propios, unidades en consignación y catálogo de 0 km.
- **Ingresar vehículo**: marca, modelo, dominio, km, precio, fotos. Entra en preparación.
- **Pasar a disponible**: recién ahí se puede reservar.
- **Publicar en la web**: aparece en /web si está disponible o reservado. Sin precio, la web dice «Consultar».
- **Para revisar**: precios, kilometrajes o fotos que parecen mal cargados.
- Costos, gastos, margen y dueño de la consignación solo los ven administración y gerencia.

## Operaciones (/operaciones)
Presupuesto → Reservada → Documentación → Facturada → Entregada. Si no se concreta, «Se cayó».
- Para reservar hay que cargar la seña, y la unidad tiene que estar disponible.
- Para pasar a documentación hace falta el DNI o CUIT. El trámite de gestoría se abre solo.
- «Facturada» solo marca el paso: la factura se emite en ERP, Facturas.
- Para entregar, el saldo tiene que estar en cero. El usado tomado en permuta entra solo al stock, en preparación.
- Los pagos se registran en la operación. No mueven la caja del ERP.
- El PDF sirve como presupuesto o comprobante de reserva. No es factura.

## Consultas (/consultas)
Interesados de la web, WhatsApp, salón, Instagram y teléfono. Desde una consulta se responde, se crea la operación o se agenda una prueba.

## Tasaciones (/tasaciones)
Usados que ofrecen en «Vendé con nosotros» o en el salón. Con el valor de toma cargado, «Tomar e ingresar al stock» crea la unidad.

## Gestoría (/gestoria)
Transferencias, patentamientos, prendas e informes, con sus pasos, turno en el Registro y vencimiento.

## Agenda (/agenda)
Pruebas de manejo, entregas, turnos en el Registro y visitas. Avisa si la unidad ya está agendada a esa hora.

## Tablero (/tablero)
Órdenes de trabajo de preparación: peritaje, taller mecánico, chapa y pintura, estética, gestoría, fotos y entrega.

## ERP
Facturación ARCA, cajas, gastos, compras, proveedores, cuentas corrientes, libro IVA, plan de cuentas y RRHH.
