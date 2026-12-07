# Estadísticas agregadas de Lombana Therapy
Preparación: 7 de diciembre de 2026. No sustituye GA4 ni recupera visitas anteriores.

## Qué mide
Una vista automática por carga visible de inicio o catálogo, para visitantes sin sesión, sin pedir aceptación de GA4. Hasta un clic de apertura del catálogo por documento de inicio. No se recopilan slugs de terapias, textos, formularios, rutas privadas, nombres, cuentas, IP ni identificadores en la tabla; solo fecha de Ciudad de México, evento cerrado y total. El proveedor de alojamiento puede conservar metadatos técnicos (por ejemplo IP) en sus registros operativos, según su configuración y retención. No se afirma anonimato absoluto.

Se respeta GPC, DNT, rechazo vigente de GA4, exclusión local, sesión autenticada y URL de prueba. La preferencia local es solo una marca de exclusión, no un identificador. El botón de exclusión impide nuevas mediciones; no permite retirar un evento ya agregado sin identificador. Revisar con el responsable el aviso de privacidad, base aplicable para medición automática y conservación de datos antes de activar. No convertir GA4 en un rastreador sin consentimiento.

## Seguridad y límites
Tabla nueva con RLS; lectura solo para administrador según is_admin(), sin modificar perfiles ni tablas existentes. La función de incremento solo se concede a service_role y se usa exclusivamente desde Edge. El endpoint acepta tres valores fijos, máximo 32 bytes y origen esperado. El origen y webdriver no son prueba de humanidad: un cliente automatizado puede falsificar peticiones. Tope de 1000 por evento y día protege el tamaño de los contadores, no evita invocaciones abusivas ni garantiza exactitud; vigilar cuotas y suspender el endpoint si es necesario. No guardar identificadores para deduplicar: recargas cuentan como nuevas vistas y no se estima visitantes únicos. La barra del panel muestra los últimos 14 días de registros disponibles; ausencia de filas no prueba ausencia de visitas. No sumar GA4 y el contador porque se superponen.

## Publicación controlada
1. Verificar CI de Node, Deno y PostgreSQL aislado. Revisar titular aviso de privacidad, límites de consumo y política de conservación antes de desplegar.
2. Aplicar únicamente db/05_estadisticas_agregadas.sql y verificar RLS, privilegios y existencia de tabla vacía; no insertar conteos de prueba en producción.
3. Desplegar solo Edge Function visitas-agregadas con verify_jwt=false desde el código revisado. No tocar funciones existentes. Validar OPTIONS y rechazo de solicitudes inválidas (sin incrementar).
4. Fusionar/publicar el frontend mediante PR, entrar como administrador y verificar el panel. Medir la primera difusión real; distinguir pruebas internas y advertir sobre límites. El enlace principal no cambia.
5. Para detener el conteo, retirar la inclusión de js/visitas-agregadas.js de las dos páginas públicas y deshabilitar la función independiente, conservar totales históricos. No borrar tablas de pacientes ni estadísticas existentes.

GA4 mantiene el ID G-NPQH5V28RH y consentimiento explícito. La práctica debe distinguir conteos brutos, sesiones de GA4 y tráfico externo validado; no fabricar visitas ni usar pruebas automatizadas como evidencia de usuarios.

La organización usa el plan gratuito: cuota de 500 000 invocaciones mensuales compartidas. Se reduce el tope a 1000 registros por evento y día (hasta 3000 incrementos diarios); los intentos rechazados también pueden consumir cuota de funciones. Revisar uso de toda la organización y no publicar si no hay margen. Los días saturados no son mediciones completas. La cifra no acredita tráfico humano.

## Activación autorizada — 7 de diciembre de 2026
El titular pidió completar la publicación y autorizó continuar sin exigir que CI termine. Migración lt_estadisticas_agregadas_20261207 aplicada en el proyecto Lombana Therapy; verificados RLS, ausencia de lectura pública y escritura directa de roles anon/authenticated, ejecución RPC exclusiva de service_role y tabla vacía. Edge visitas-agregadas v1 ACTIVE, verify_jwt=false para recibir los tres eventos públicos limitados. No se generaron eventos ficticios. Se añadió selección de 14/30/90 días o todo el historial y descarga CSV de agregados, sin datos de pacientes. El intento HTTP desde el entorno de ejecución no pudo resolver DNS; falta verificar el navegador real y el panel con cuenta administradora. La CI previa falló en el arranque; no afirmar pruebas completas. El responsable debe revisar el aviso general, retención y uso de cuotas de Supabase (especialmente porque las invocaciones de un endpoint público pueden consumir cuota aunque se rechacen). Se mantiene aviso visible, exclusión voluntaria y señales de privacidad; no se altera GA4. El historial anterior a la activación no se reconstruye.
