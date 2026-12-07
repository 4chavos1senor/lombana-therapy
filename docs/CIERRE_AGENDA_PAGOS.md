# Cierre de auditoría de agenda y pagos — 7 de diciembre de 2026

- Supabase: RLS activa en appointments/mp_orders. El trigger de empalmes ya existe. Funciones SQL de reserva y confirmación usan bloqueo transaccional por día y se restringen al servidor. Sin escrituras ni lectura de filas de pacientes en esta auditoría.
- El código de mp-checkout y mp-webhook desplegado coincide con el PR #7; se sincroniza desde esa rama a una rama basada en main actual, sin redesplegar.
- El archivo docs/sql/20261015_proteccion_agenda_pagos.sql es solo una referencia histórica; no volver a ejecutarlo. La migración aplicada figura como 20261015205546/proteccion_agenda_pagos_20261015.
- La interfaz de reserva directa envía una cita confirmada de una hora; Mis citas cambia únicamente status a cancelada. La protección db/04_seguridad_reserva_directa.sql valida esas operaciones de pacientes y deja intactos los flujos autorizados del servidor y administración.
- La suite Agenda aislada usa una base PostgreSQL desechable, funciones extraídas del servidor y esquema mínimo sintético. No reproduce todo Supabase Auth ni Mercado Pago. No se usan datos personales, dinero ni producción.

## Aplicación
1. Revisar las comprobaciones de CI y el diff. No ejecutar SQL de fixture contra producción.
2. Probar la nueva protección en un proyecto Supabase de pruebas, si está disponible. Revisar triggers y permisos nuevamente antes de desplegar.
3. Aplicar solo db/04_seguridad_reserva_directa.sql mediante una migración revisada; comprobar el trigger y las políticas sin crear citas reales. Para revertir exclusivamente este cambio, eliminar el trigger trg_lt_00_validar_cita_paciente y la función lt_validar_cita_paciente, sin tocar el trigger previo.
4. Probar Checkout Pro con credenciales y cuentas de prueba en un entorno aislado: importe MXN, orden pendiente, pago aprobado real de prueba, firma del webhook, estado de orden y cita única tras reintento. No enviar identificadores o cobros ficticios a producción.
5. Cerrar PR #7 como sustituido solo después de integrar el PR nuevo y documentar las verificaciones. No confundir confirmación SQL simulada con validación del proveedor.

## Imágenes
Los PR #23, #28–#32 incorporaron WebP y API. En producción el usuario comprobó 8 solicitudes WebP 200 del catálogo (7 dic 2026), y la API Edge imagenes v1 devuelve una imagen con la URL limpia y rechaza parámetros desconocidos. Mantener WebP estático como primera opción. Faltan pruebas completas de API (todas las variantes y cabeceras), inicio/detalle y cuotas. No hacer pruebas masivas de tráfico.

## Próxima práctica
Validación del proyecto en producción: medir tráfico humano real sin bots ni recargas masivas, Search Console, analítica, Lighthouse, evidencia de uso externo con consentimiento, anonimización y reporte PDF. La medición sugerida es de dos semanas. No inferir visitas a partir de pruebas técnicas.
