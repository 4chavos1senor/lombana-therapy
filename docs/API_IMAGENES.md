# API de optimización de imágenes de Lombana Therapy

La ruta GET /api/imagenes/{slug}?ancho=640 devuelve una imagen WebP pública del catálogo. Anchos máximos: 320, 640, 960; no amplía imágenes pequeñas. HEAD devuelve las cabeceras sin cuerpo. Hay caché de 24 horas y ETag. No recibe URLs, subidas ni rutas del sistema; solo nueve identificadores fijos.

## Probar sin datos reales

```powershell
docker build -f Dockerfile.imagenes -t lombana-therapy:imagenes .
docker run -d --name lombana-img-prueba --network none -e SUPABASE_URL=https://ejemplo.supabase.co -e SUPABASE_PUBLISHABLE_KEY=sb_publishable_solo_para_pruebas -e ALLOWED_ORIGIN=http://localhost:3000 lombana-therapy:imagenes
docker exec lombana-img-prueba node -e "fetch('http://127.0.0.1:3000/api/imagenes/masaje-relajante?ancho=320').then(async r=>{console.log(r.status,r.headers.get('content-type'),(await r.arrayBuffer()).byteLength);if(!r.ok)process.exitCode=1})"
docker stop lombana-img-prueba
docker rm lombana-img-prueba
```

El generador Python/Pillow procesa los JPG existentes únicamente en una etapa de compilación. El servidor final no tiene Pillow ni npm. La salida del build muestra los bytes originales y resultantes por variante; una reducción depende de la imagen y el ancho. Los originales no se modifican. Si se ejecuta Node sin generar variantes, la ruta devuelve 503; los demás endpoints siguen funcionando.

Para activar en un Compose de prueba: `docker compose -f docker-compose.yml -f docker-compose.imagenes.yml up -d --build`. Este comando recrea el backend del proyecto seleccionado. No ejecutar en un entorno con reservas reales sin revisión. Repetir Trivy sobre la nueva imagen.

GitHub Pages es alojamiento estático: no ejecuta esta API Node. La web pública conserva el catálogo y sus imágenes actuales; no se cambian los URLs provenientes de Supabase. Para que el sitio público utilice la API hace falta desplegar un backend HTTPS y autorizar su origen, o publicar las variantes estáticas con un proceso de despliegue separado. No se necesita un proveedor comercial ni una clave de imágenes para la prueba local.

## Conexión opcional del catálogo

Antes de cargar `js/terapias.js`, la configuración pública del frontend puede establecer `window.LT_IMAGENES_API = 'https://backend.example/api/imagenes'` (sustituir por el endpoint desplegado y verificado). Para pruebas locales se acepta HTTP únicamente en localhost o 127.0.0.1. Sin configuración, el catálogo mantiene las imágenes originales. Se optimizan únicamente las rutas locales conocidas; las URL personalizadas de Supabase se conservan. Si falla WebP se reintenta la imagen original, y si esta falla se usa la imagen de referencia. No incluir tokens ni secretos en esta variable.

## Alternativa estática para GitHub Pages

El workflow **WebP estaticas** genera y comprueba las 27 variantes y ofrece el artefacto `webp-catalogo`. No cambia la configuración de Pages ni escribe en main. Descargar el artefacto de una ejecución exitosa, extraer los WebP en `assets/optimized/` y añadir únicamente esos archivos con `git add -f assets/optimized/*.webp` en una rama nueva. Revisar el diff y publicar mediante PR. Una vez comprobado que los archivos están disponibles públicamente, establecer `window.LT_IMAGENES_ESTATICAS = true;` en la configuración pública antes de cargar terapias.js (mantener esta configuración si se regenera config.js). La API HTTPS, si se configura, tiene prioridad. El modo estático no es una API REST; los originales se conservan como respaldo.
