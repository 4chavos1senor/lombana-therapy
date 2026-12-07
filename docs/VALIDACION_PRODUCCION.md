# Validación en producción — Unidad 4

Inicio de preparación: 7 de diciembre de 2026. No equivale a inicio de medición: registrar la fecha efectiva en que se habilite analítica. Sugerencia de monitoreo: dos semanas, según la consigna.

## SEO
- Sitemap inicial: inicio y catálogo. Son las dos páginas canónicas públicas elegidas. Los detalles dinámicos por query se evaluarán por separado (renderizado e indexabilidad), sin enumerar terapias inactivas ni URLs que no se hayan verificado.
- Se conserva la navegación y el contenido funcional; noindex en páginas de administración, cuenta, confirmación y error. Noindex no sustituye autenticación ni RLS.
- robots.txt del proyecto se servirá en /lombana-therapy/robots.txt, pero los robots de Google consultan /robots.txt en la raíz del host. No asumir que el archivo de subdirectorio controla rastreo. Revisar la raíz del host; enviar sitemap mediante Search Console. No modificar otros repositorios del propietario.
- Search Console: propiedad de prefijo https://4chavos1senor.github.io/lombana-therapy/; agregar etiqueta HTML de verificación suministrada por el propietario o archivo de verificación. No inventar token. Tras publicar y verificar, enviar sitemap.xml e inspeccionar las URLs públicas.

## Analítica y privacidad
- Pendiente crear propiedad GA4 y flujo web. No instalar etiquetas sin identificador real y sin revisar aviso/consentimiento. Por tratarse de un consultorio, evitar transmitir datos de pacientes, nombres, correos, teléfonos, identificadores de citas, órdenes, contenido de formularios, datos de salud, URL con parámetros sensibles o tokens. Limitar medición inicial a páginas informativas y usar URL sanitizada. Desactivar publicidad/personalización y medición mejorada que pueda capturar información de formularios o búsquedas. No medir las páginas autenticadas, de pago ni de confirmación.
- Excluir o identificar pruebas internas; no generar tráfico artificial. GA4 filtra bots conocidos, pero sesiones sin interacción no equivalen necesariamente a bots. Separar sospechas de tráfico automatizado con evidencia y declarar limitaciones.
- Capturar adquisición por canal, sesiones, interacción, periodo exacto. Las métricas de Search Console no son equivalentes a sesiones de GA4.
- Registrar pruebas de usuarios externos con consentimiento; no solicitar que creen citas falsas ni pagos. Anonimizar evidencia y distinguir pruebas internas.

## Evidencias a recoger
1. HTTPS y certificado (emisor/vigencia), sitio y endpoints públicos, PRs/CI y prueba WebP del 7 dic.
2. Search Console: sitemap, indexación, exclusiones, rendimiento, consultas.
3. GA4: adquisición, interacción y criterios de depuración documentados.
4. Persistencia real anonimizada; acciones externas separadas de pruebas.
5. Retroalimentación externa con consentimiento.
Medir Lighthouse en móvil/escritorio (prueba técnica separada del tráfico humano). Anotar fecha y herramienta. El reporte final es PDF; no sustituir resultados desconocidos por ceros.

## Avance GA4 — 7 de diciembre de 2026
Propiedad y flujo web creados por el titular; ID público G-1JMD9PHP6Q. Search Console: archivo de verificación publicado (PR #36) y envío de sitemap confirmado por captura; procesamiento e indexación aún por verificar. La etiqueta GA4 se prepara únicamente para inicio y catálogo, visitante sin sesión, consentimiento explícito guardado 180 días. No se instrumenta el chatbot, el detalle de terapias, cuentas, reservas ni pagos. Se respetan GPC, retirada de consentimiento, URLs y referencias restringidas; cookies con prefijo y ruta propios. No se promete anonimato absoluto ni cumplimiento jurídico por el código. Revisar y aprobar el aviso de privacidad del responsable, y verificar que no se recojan datos sensibles en las solicitudes reales antes de difundir.

### Configuración del propietario
Mantener medición mejorada desactivada y desactivar Google Signals, personalización publicitaria y recopilación de datos proporcionados por usuarios. No conectar Google Ads. Revisar destinos de la etiqueta y las opciones de tratamiento/retención. En Administrar > Recogida y modificación de datos > Filtros de datos, crear o activar filtro de tráfico de desarrolladores (excluir eventos debug). Revisar también tráfico interno. Para una única prueba técnica, abrir la página inicial con ?lt_prueba=1, aceptar estadísticas, revisar DebugView y solicitudes; no contar esa prueba en el informe de sesiones humanas. Después retirar consentimiento si se trata del equipo. Si el filtro de desarrolladores está activo, la prueba puede verse en DebugView pero no en los informes normales. No hacer recargas masivas.

### Difusión real
Solo enlaces limpios y campañas cerradas: ?utm_source=whatsapp&utm_medium=referral&utm_campaign=validacion_u4, ?utm_source=facebook&utm_medium=social&utm_campaign=validacion_u4, ?utm_source=instagram&utm_medium=social&utm_campaign=validacion_u4 y ?utm_source=difusion&utm_medium=referral&utm_campaign=validacion_u4. No incluir nombres, información de salud ni códigos personales. Los parámetros desconocidos se excluyen de medición. Las referencias no reconocidas se omiten; atribución parcial y sesgo por consentimiento/sesión deben declararse. No inferir sesiones humanas totales del sitio ni bots a partir de esta muestra. Documentar inicio real de recopilación, no confundir con fecha de creación de propiedad.

### Corrección del destino GA4 — 7 de diciembre de 2026
La captura de Flujos de datos del titular muestra un único flujo web visible en la propiedad consultada: 16499022326, ID de medición G-NPQH5V28RH. El código anterior enviaba al ID G-1JMD9PHP6Q (flujo 16498755901), por lo que las respuestas HTTP 204 no acreditaban recepción en el panel actual. Se actualiza solo el destino, sus pruebas y la limpieza de cookies de ambos flujos al revocar el permiso. Se conserva la configuración de consentimiento, páginas permitidas y depuración. No instalar GTM ni crear otro flujo. Confirmar filtro de desarrolladores y privacidad en la propiedad actual, probar una sola vez con ?lt_prueba=1, verificar el ID en Network y comprobar page_view en DebugView. No contabilizar esa prueba como visita externa. No se transfieren datos históricos entre propiedades o flujos; registrar fecha real de inicio de la medición confirmada.

## Preparación de difusión — 7 de diciembre de 2026
Evidencia aportada por el titular: tres solicitudes collect HTTP 204 al nuevo ID G-NPQH5V28RH, botón Retirar permiso visible y un usuario activo en 30 minutos en el panel de tiempo real (posible prueba interna; no acreditar como visitante externo). Se descartan identificadores adicionales fbclid, igsh e igshid antes de cargar GA4; el resto de parámetros desconocidos siguen excluidos. No se cambia el alcance de medición ni se añaden eventos de pacientes.

### Antes de difundir
- Confirmar en la propiedad actual el filtro de desarrolladores, medición mejorada desactivada, ausencia de destinos publicitarios, y revisión del aviso de privacidad por el titular. Los filtros no son retroactivos. No contar las pruebas del equipo.
- Enviar las URL de campaña exactas del apartado anterior, sin lt_prueba. La decisión de aceptar estadísticas es voluntaria. No exigir aceptación ni recargas, registros o citas innecesarias.
- Guardar capturas fechadas de difusión y de los informes; distinguir las acciones externas consentidas de pruebas técnicas.
- Fecha de inicio sugerida: 7 de diciembre; corte 20 de diciembre inclusive (14 días), ajustar a la fecha efectiva. Los informes históricos pueden tardar 24–48 horas. No recuperar ficticiamente visitas del 4 de diciembre.
- En paralelo: inspección de URLs y sitemap en Search Console, Lighthouse móvil y escritorio sin aceptar estadísticas, evidencia TLS. La indexación y el volumen de tráfico no se pueden garantizar. Pago electrónico integral sigue pendiente de ambiente aislado (#34).
- Para estimar tráfico humano, exportar sesiones por canal, sesiones con interacción, tasa de interacción y dimensiones disponibles; documentar criterios de exclusión y no tratar todos los rebotes como bots. Si faltan datos para una clasificación fiable, declararlo explícitamente.
