-- Rubia Motors: datos iniciales (configuración, sin personas ni clientes).

-- Ejecutar después de 000_base_erp.sql.



insert into public.sectores (id,nombre,color,activo,orden_visualizacion,created_at) values
('1','Diseño Gráfico','#f97316','true','1','2026-12-14T19:37:13.857+00:00'),
('2','Taller de Imprenta','#06b6d4','true','5','2026-12-14T19:37:13.857+00:00'),
('3','Taller Gráfico','#3b82f6','true','6','2026-12-14T19:37:13.857+00:00'),
('4','Instalaciones','#8b5cf6','true','7','2026-12-14T19:37:13.857+00:00'),
('5','Metalúrgica','#ec4899','true','8','2026-12-14T19:37:13.857+00:00'),
('6','Mostrador','#10b981','true','6','2026-12-14T19:37:13.857+00:00'),
('7','Caja','#facc15','true','7','2026-12-14T19:37:13.857+00:00'),
('22','Diseño en Proceso','#ef4444','true','2','2026-12-14T19:37:14.161+00:00'),
('23','En Espera','#eab308','true','3','2026-12-14T19:37:14.161+00:00'),
('24','Imprenta (Área de Impresión)','#22c55e','true','4','2026-12-14T19:37:14.161+00:00'),
('25','Finalizado en Taller','#14b8a6','true','9','2026-12-14T19:37:14.161+00:00'),
('26','Almacén de Entrega','#a3e635','true','10','2026-12-14T19:37:14.161+00:00'),
('37','Asesor Técnico','#06b6d4','true','13','2026-12-14T19:37:14.595+00:00'),
('38','Presupuestos','#f59e0b','true','14','2026-12-14T19:37:14.595+00:00'),
('39','Visitas a coordinar','#14b8a6','true','12','2026-12-14T19:37:15.738+00:00'),
('40','Claude','#D97757','true','0','2026-12-14T19:37:16.129+00:00')
on conflict do nothing;

select setval('public.sectores_id_seq', greatest((select coalesce(max(id),0) from public.sectores),1));

insert into public.plan_cuentas (id,codigo,nombre,tipo,nivel,cuenta_padre_id,naturaleza,activa,created_at,updated_at,clave_sistema,descripcion) values
('1','1','ACTIVO','Activo','1',null,'Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('2','1.1','Activo Corriente','Activo','2','1','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('3','1.1.1','Caja y Bancos','Activo','3','2','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('4','1.1.1.01','Caja','Activo','4','3','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00','caja',null),
('5','1.1.1.02','Bancos cuenta corriente','Activo','4','3','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.038+00:00','bancos',null),
('6','1.1.1.03','Clientes','Activo','4','3','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('7','1.1.2','Inversiones','Activo','3','2','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.036+00:00',null,null),
('8','1.1.2.01','IVA Débito Fiscal','Pasivo','4','7','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.856+00:00',null,null),
('9','1.2','Activo No Corriente','Activo','2','1','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('10','2','PASIVO','Pasivo','1',null,'Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('11','2.1','Pasivo Corriente','Pasivo','2','10','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('12','2.1.1','Deudas comerciales','Pasivo','3','11','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.037+00:00',null,null),
('13','2.1.1.01','Proveedores','Pasivo','4','12','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00','proveedores',null),
('14','2.1.2','Deudas bancarias y financieras','Pasivo','3','11','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.036+00:00',null,null),
('15','2.1.2.01','IVA Crédito Fiscal','Activo','4','14','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.857+00:00',null,null),
('16','3','PATRIMONIO NETO','Patrimonio','1',null,'Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.036+00:00',null,null),
('17','3.1','Aportes de los propietarios','Patrimonio','2','16','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.037+00:00',null,null),
('18','3.1.1','Capital suscripto','Patrimonio','3','17','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.037+00:00',null,null),
('19','4','INGRESOS','Ingreso','1',null,'Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('20','4.1','Ventas','Ingreso','2','19','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('21','4.1.1','Ventas','Ingreso','3','20','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.037+00:00',null,null),
('22','4.1.1.01','Ventas de productos','Ingreso','4','21','Acreedora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.037+00:00','ventas',null),
('23','5','COSTOS','Costo','1',null,'Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('24','5.1','Costo de Ventas','Costo','2','23','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('25','5.1.1','Costo de ventas','Costo','3','24','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('26','5.1.1.01','Costo de mercaderías vendidas','Costo','4','25','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('27','6','GASTOS','Gasto','1',null,'Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('28','6.1','Gastos de Administración','Gasto','2','27','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('29','6.1.1','Sueldos y Cargas Sociales','Gasto','3','28','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('30','6.1.2','Alquileres','Gasto','3','28','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('31','6.1.3','Servicios Públicos','Gasto','3','28','Deudora','true','2026-12-14T19:37:15.076+00:00','2026-12-14T19:37:15.076+00:00',null,null),
('69','1.1.1.04','Valores a depositar','Activo','4','3','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Cheques y echeqs de terceros en cartera'),
('71','1.1.2.02','Plazos fijos','Activo','4','7','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('72','1.1.3','Créditos por ventas','Activo','3','2','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('73','1.1.3.01','Deudores por ventas','Activo','4','72','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00','deudores_ventas','Clientes con saldo a cobrar'),
('74','1.1.3.02','Documentos a cobrar','Activo','4','72','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('75','1.1.3.03','Tarjetas de crédito a cobrar','Activo','4','72','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Cupones pendientes de acreditación'),
('76','1.1.3.09','Previsión para deudores incobrables','Activo','4','72','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Regularizadora de Créditos por ventas'),
('77','1.1.4','Otros créditos','Activo','3','2','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('78','1.1.4.01','IVA Crédito Fiscal','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00','iva_credito','IVA de las compras'),
('79','1.1.4.02','IVA saldo a favor','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Saldo técnico y de libre disponibilidad'),
('80','1.1.4.03','Percepciones de IVA sufridas','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('81','1.1.4.04','Retenciones de IVA sufridas','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('82','1.1.4.05','Retenciones y percepciones de Ingresos Brutos','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Incluye SIRCREB'),
('83','1.1.4.06','Retenciones de Ganancias sufridas','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('84','1.1.4.07','Anticipos a proveedores','Activo','4','77','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('85','1.1.5','Bienes de cambio','Activo','3','2','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('86','1.1.5.01','Repuestos e insumos','Activo','4','85','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Repuestos, lubricantes e insumos de taller'),
('87','1.1.5.02','Mercaderías de reventa','Activo','4','85','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('88','1.1.5.03','Trabajos en proceso','Activo','4','85','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Órdenes de trabajo sin terminar'),
('90','1.2.1','Bienes de uso','Activo','3','9','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('91','1.2.1.01','Maquinarias y herramientas','Activo','4','90','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Elevadores, herramientas de taller y equipos'),
('92','1.2.1.02','Rodados','Activo','4','90','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('93','1.2.1.03','Muebles y útiles','Activo','4','90','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('94','1.2.1.04','Equipos de computación','Activo','4','90','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('95','1.2.1.05','Instalaciones','Activo','4','90','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('96','1.2.1.09','Amortización acumulada bienes de uso','Activo','4','90','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Regularizadora de Bienes de uso'),
('97','1.2.2','Activos intangibles','Activo','3','9','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('98','1.2.2.01','Software y licencias','Activo','4','97','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('103','2.1.1.02','Cheques diferidos emitidos','Pasivo','4','12','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('105','2.1.2.02','Préstamos bancarios','Pasivo','4','14','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('106','2.1.2.03','Tarjetas de crédito a pagar','Pasivo','4','14','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('107','2.1.3','Deudas fiscales','Pasivo','3','11','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('108','2.1.3.01','IVA Débito Fiscal','Pasivo','4','107','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00','iva_debito','IVA de las ventas'),
('109','2.1.3.02','IVA a pagar','Pasivo','4','107','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Saldo de la declaración jurada mensual'),
('110','2.1.3.03','Ingresos Brutos a pagar','Pasivo','4','107','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('111','2.1.3.04','Impuesto a las Ganancias a pagar','Pasivo','4','107','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('112','2.1.3.05','Retenciones y percepciones a depositar','Pasivo','4','107','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Solo si la empresa es agente'),
('113','2.1.4','Remuneraciones y cargas sociales','Pasivo','3','11','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('114','2.1.4.01','Sueldos a pagar','Pasivo','4','113','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('115','2.1.4.02','Cargas sociales a pagar','Pasivo','4','113','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'F.931'),
('116','2.1.4.03','Comisiones a pagar','Pasivo','4','113','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Liquidaciones de comisiones aprobadas'),
('117','2.1.5','Anticipos de clientes','Pasivo','3','11','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('118','2.1.5.01','Señas y anticipos de clientes','Pasivo','4','117','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('119','2.2','Pasivo no corriente','Pasivo','2','10','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('120','2.2.1','Deudas financieras a largo plazo','Pasivo','3','119','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('121','2.2.1.01','Préstamos a largo plazo','Pasivo','4','120','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('125','3.1.1.01','Capital social','Patrimonio','4','18','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('126','3.1.2','Ajustes al patrimonio','Patrimonio','3','17','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('127','3.1.2.01','Ajuste de capital','Patrimonio','4','126','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Reexpresión por inflación (RT 6)'),
('128','3.2','Resultados acumulados','Patrimonio','2','16','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('129','3.2.1','Reservas','Patrimonio','3','128','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('130','3.2.1.01','Reserva legal','Patrimonio','4','129','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('131','3.2.2','Resultados no asignados','Patrimonio','3','128','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('132','3.2.2.01','Resultados no asignados','Patrimonio','4','131','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('133','3.2.2.02','Resultado del ejercicio','Patrimonio','4','131','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Se usa en el asiento de cierre'),
('138','4.1.1.02','Ventas de servicios','Ingreso','4','21','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Taller, gestoría y comisiones'),
('139','4.1.1.09','Descuentos y bonificaciones otorgados','Ingreso','4','21','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Regularizadora de Ventas'),
('140','4.2','Otros ingresos','Ingreso','2','19','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('141','4.2.1','Resultados financieros positivos','Ingreso','3','140','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('142','4.2.1.01','Intereses ganados','Ingreso','4','141','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('143','4.2.1.02','Diferencias de cambio positivas','Ingreso','4','141','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('144','4.2.2','Ingresos varios','Ingreso','3','140','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('145','4.2.2.01','Recupero de gastos','Ingreso','4','144','Acreedora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('150','5.1.1.02','Materiales e insumos de producción','Costo','4','25','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('151','5.1.1.03','Mano de obra directa','Costo','4','25','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('152','5.1.1.04','Trabajos tercerizados','Costo','4','25','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Talleres externos, instaladores'),
('156','6.1.1.01','Sueldos y jornales','Gasto','4','29','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('157','6.1.1.02','Cargas sociales','Gasto','4','29','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('159','6.1.2.01','Alquiler del local','Gasto','4','30','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('161','6.1.3.01','Energía eléctrica','Gasto','4','31','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('162','6.1.3.02','Internet y telefonía','Gasto','4','31','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('163','6.1.3.03','Agua y gas','Gasto','4','31','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('164','6.1.4','Honorarios profesionales','Gasto','3','28','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('165','6.1.4.01','Honorarios contables y legales','Gasto','4','164','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('166','6.1.5','Seguros','Gasto','3','28','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('167','6.1.5.01','Seguros','Gasto','4','166','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('168','6.1.6','Gastos generales','Gasto','3','28','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('169','6.1.6.01','Librería, limpieza y varios','Gasto','4','168','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('170','6.1.6.02','Mantenimiento y reparaciones','Gasto','4','168','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('171','6.1.7','Amortizaciones','Gasto','3','28','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('172','6.1.7.01','Amortización de bienes de uso','Gasto','4','171','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('173','6.2','Gastos de comercialización','Gasto','2','27','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('174','6.2.1','Comisiones','Gasto','3','173','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('175','6.2.1.01','Comisiones a vendedores','Gasto','4','174','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('176','6.2.2','Publicidad','Gasto','3','173','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('177','6.2.2.01','Publicidad y marketing','Gasto','4','176','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('178','6.2.3','Fletes y envíos','Gasto','3','173','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('179','6.2.3.01','Fletes y envíos','Gasto','4','178','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('180','6.2.4','Impuestos comerciales','Gasto','3','173','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('181','6.2.4.01','Impuesto sobre los Ingresos Brutos','Gasto','4','180','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('182','6.2.4.02','Tasas municipales','Gasto','4','180','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('183','6.2.5','Deudores incobrables','Gasto','3','173','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('184','6.2.5.01','Deudores incobrables','Gasto','4','183','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('185','6.3','Gastos financieros','Gasto','2','27','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('186','6.3.1','Gastos bancarios y financieros','Gasto','3','185','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('187','6.3.1.01','Intereses y comisiones bancarias','Gasto','4','186','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('188','6.3.1.02','Impuesto a los débitos y créditos bancarios','Gasto','4','186','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,'Ley 25.413'),
('189','6.3.1.03','Comisiones de Mercado Pago y tarjetas','Gasto','4','186','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('190','6.4','Impuesto a las ganancias','Gasto','2','27','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('191','6.4.1','Impuesto a las ganancias','Gasto','3','190','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null),
('192','6.4.1.01','Impuesto a las ganancias del ejercicio','Gasto','4','191','Deudora','true','2026-12-14T19:37:16.038+00:00','2026-12-14T19:37:16.038+00:00',null,null)
on conflict do nothing;

select setval('public.plan_cuentas_id_seq', greatest((select coalesce(max(id),0) from public.plan_cuentas),1));

insert into public.configuracion_condiciones_venta (id,medios,cuentas_transferencia_ids,tipos_cheque,plazos_cheque,bancos_cheque,transferencia_requiere_comprobante,updated_at) values
('1','[{"label": "Efectivo", "orden": 1, "activo": true, "codigo": "Efectivo", "lista_precio": "lista_1"}, {"label": "Transferencia", "orden": 2, "activo": true, "codigo": "Transferencia", "lista_precio": "lista_1", "requiere_comprobante": true}, {"label": "Mercado Pago", "orden": 3, "activo": true, "codigo": "Mercado Pago", "genera_qr_mp": true, "lista_precio": "lista_1"}, {"label": "Tarjeta", "orden": 4, "activo": true, "codigo": "Tarjeta", "lista_precio": "lista_1"}, {"label": "Cheque", "orden": 5, "activo": true, "codigo": "Cheque", "lista_precio": "lista_1"}, {"label": "Cuenta Corriente", "orden": 6, "activo": true, "codigo": "Cuenta Corriente", "lista_precio": "lista_2"}, {"label": "Otro", "orden": 7, "activo": true, "codigo": "Otro", "lista_precio": "lista_1"}]','[]','[{"id": "fisico", "label": "Cheque físico", "activo": true}, {"id": "echeq", "label": "E-Cheq", "activo": true}, {"id": "cpd", "label": "Cheque pago diferido (CPD)", "activo": true}, {"id": "diferido", "label": "Cheque diferido", "activo": true}]','["Al día", "30 días", "60 días", "90 días", "120 días"]','["Banco Nación", "Banco Provincia", "Galicia", "Santander", "BBVA", "Macro", "ICBC", "Credicoop", "Supervielle", "Otro"]','true','2026-12-14T19:37:15.64+00:00')
on conflict do nothing;

insert into public.configuracion_precios_ventas (id,iva_porcentaje,iva_activo,recargos,updated_at) values
('1','21.00','true','[]','2026-12-14T19:37:15.604+00:00')
on conflict do nothing;

insert into public.comisiones_config (id,base,momento,porcentaje_default,alicuota_iva,updated_at) values
('1','neto','cobro','0.00','21.00','2026-12-14T19:37:15.837+00:00')
on conflict do nothing;

insert into public.stock_depositos (id,nombre,codigo,activo,created_at,updated_at) values
('1','Principal','PRINCIPAL','true','2026-12-14T19:37:15.281+00:00','2026-12-14T19:37:15.281+00:00')
on conflict do nothing;

select setval('public.stock_depositos_id_seq', greatest((select coalesce(max(id),0) from public.stock_depositos),1));

insert into public.rrhh_facial_indice_meta (id,signature,indexed_count,failed_count,total_fotos,built_at,built_by) values
('1','','0','0','0',null,null)
on conflict do nothing;

insert into public.control_caja_cajas (slug,nombre,fondo_fijo,activa,created_at,updated_at,id_usuario) values
('admin','Caja Administración','0.00','true','2026-12-14T19:37:15.456+00:00','2026-12-14T19:37:15.456+00:00',null),
('vuelto','Caja Vuelto','5000.00','true','2026-12-14T19:37:15.456+00:00','2026-12-14T19:37:15.456+00:00',null)
on conflict do nothing;

insert into public.chat_rooms (id,nombre,tipo,created_at) values
('1','General','publico','2026-12-14T19:37:13.921+00:00')
on conflict do nothing;

select setval('public.chat_rooms_id_seq', greatest((select coalesce(max(id),0) from public.chat_rooms),1));

insert into public.rrhh_puestos (id,nombre,sector,id_puesto_padre,activo,descripcion,created_at) values
('1','Gerencia','Gerencia',null,'true','Dirección','2026-12-14T19:37:15.694+00:00'),
('2','Administración','Administración',null,'true','Admin / finanzas','2026-12-14T19:37:15.694+00:00'),
('3','Recursos Humanos','Recursos Humanos',null,'true','RRHH','2026-12-14T19:37:15.694+00:00'),
('9','Mostrador','Mostrador',null,'true','Atención','2026-12-14T19:37:15.694+00:00'),
('10','Caja','Caja',null,'true','Cobros','2026-12-14T19:37:15.694+00:00'),
('11','Compras','Compras',null,'true','Abastecimiento','2026-12-14T19:37:15.694+00:00')
on conflict do nothing;

select setval('public.rrhh_puestos_id_seq', greatest((select coalesce(max(id),0) from public.rrhh_puestos),1));

insert into public.rrhh_onboarding_plantillas (id,nombre,activo,created_at) values
('1','Ingreso estándar','true','2026-12-14T19:37:15.689+00:00')
on conflict do nothing;

select setval('public.rrhh_onboarding_plantillas_id_seq', greatest((select coalesce(max(id),0) from public.rrhh_onboarding_plantillas),1));

insert into public.rrhh_onboarding_items (id,id_plantilla,titulo,orden,obligatorio,responsable_rol,created_at) values
('1','1','Acceso al sistema (usuario/clave)','5','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('2','1','Uniforme / EPP','6','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('3','1','Documentación DNI / CUIT','1','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('4','1','Foto de legajo','3','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('5','1','Preocupacional / ART','7','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('6','1','Inducción de seguridad','4','true','recursos-humanos','2026-12-14T19:37:15.689+00:00'),
('7','1','Alta AFIP / aporte (nota RRHH)','2','true','recursos-humanos','2026-12-14T19:37:15.689+00:00')
on conflict do nothing;

select setval('public.rrhh_onboarding_items_id_seq', greatest((select coalesce(max(id),0) from public.rrhh_onboarding_items),1));

-- Buckets de archivos que usa la app (las fotos de vehículos se crean en 001_concesionaria.sql).
insert into storage.buckets (id, name, public) values
  ('archivos', 'archivos', true),
  ('legajos', 'legajos', true),
  ('pedidos-clientes', 'pedidos-clientes', true),
  ('briefs-publicos', 'briefs-publicos', true),
  ('cc-documentos', 'cc-documentos', false)
on conflict (id) do nothing;
