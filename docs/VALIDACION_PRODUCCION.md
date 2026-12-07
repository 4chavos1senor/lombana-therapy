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
