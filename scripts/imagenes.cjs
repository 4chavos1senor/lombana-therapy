'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const catalogo = require('./imagenes-catalogo.json');

function error(status, codigo, mensaje) {
  return Object.assign(new Error(mensaje), { status, codigo });
}

// Solo variantes finitas generadas durante la compilación; no hay proxy,
// rutas arbitrarias, descargas remotas ni conversiones por petición.
function crearApiImagenes(root) {
  return async function responderImagen(req, res, url) {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      throw error(405, 'METODO_NO_PERMITIDO', 'Método no permitido');
    }
    const match = /^\/api\/imagenes\/([a-z0-9-]+)$/.exec(url.pathname);
    if (!match || !catalogo.slugs.includes(match[1])) {
      throw error(404, 'IMAGEN_NO_ENCONTRADA', 'Imagen no encontrada');
    }
    const params = url.searchParams;
    const ancho = params.get('ancho') ?? '640';
    if ([...params.keys()].some(k => k !== 'ancho') ||
        params.getAll('ancho').length > 1 ||
        !catalogo.anchos.map(String).includes(ancho)) {
      throw error(400, 'VALIDACION', 'Ancho permitido: 320, 640 o 960');
    }
    let data;
    try {
      data = await fs.readFile(path.join(root, 'assets', 'optimized', match[1] + '-' + ancho + '.webp'));
    } catch (e) {
      if (e.code === 'ENOENT') throw error(503, 'IMAGEN_NO_GENERADA', 'Genera las imágenes WebP antes de usar esta API');
      throw e;
    }
    const etag = '"' + createHash('sha256').update(data).digest('hex') + '"';
    const headers = {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=86400',
      'ETag': etag,
      'X-Content-Type-Options': 'nosniff'
    };
    if (req.headers['if-none-match']?.split(',').some(v => v.trim() === etag || v.trim() === '*')) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  };
}
module.exports = { crearApiImagenes };
