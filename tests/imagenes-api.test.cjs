'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { crearApiImagenes } = require('../scripts/imagenes.cjs');
const { createApp } = require('../server.cjs');
const fixture = Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=', 'base64');
const ruta = '/api/imagenes/masaje-relajante';

async function conServidor(handler, fn) {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await fn('http://127.0.0.1:' + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test('API de imágenes: WebP, HEAD, ETag, validación y disponibilidad', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'lt-img-'));
  try {
    const dir = path.join(root, 'assets', 'optimized');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'masaje-relajante-640.webp'), fixture);
    const handler = crearApiImagenes(root);
    await conServidor(async (req,res) => {
      try { await handler(req,res,new URL(req.url,'http://localhost')); }
      catch(e) { res.writeHead(e.status || 500); res.end(); }
    }, async base => {
      const r = await fetch(base + ruta);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-type'), 'image/webp');
      assert.equal(r.headers.get('cache-control'), 'public, max-age=86400');
      assert.deepEqual(Buffer.from(await r.arrayBuffer()), fixture);
      const etag = r.headers.get('etag');
      assert.ok(etag);
      const h = await fetch(base + ruta, { method:'HEAD' });
      assert.equal(h.status, 200);
      assert.equal(Number(h.headers.get('content-length')), fixture.length);
      assert.equal((await h.arrayBuffer()).byteLength, 0);
      const cached = await fetch(base + ruta, { headers: {'If-None-Match':etag} });
      assert.equal(cached.status,304);
      for (const query of ['?ancho=0','?ancho=10000','?ancho=640&ancho=320','?url=https://example.invalid','?ancho=640.0']) {
        assert.equal((await fetch(base + ruta + query)).status,400);
      }
      assert.equal((await fetch(base + '/api/imagenes/desconocida')).status,404);
      assert.equal((await fetch(base + '/api/imagenes/%2e%2e%2f.env')).status,404);
      assert.equal((await fetch(base + ruta, {method:'POST'})).status,405);
      assert.equal((await fetch(base + ruta + '?ancho=320')).status,503);
    });
  } finally { await fs.rm(root, {recursive:true,force:true}); }
});

test('Servidor real: ruta integrada sin consultar Supabase', async () => {
  const cfg = {SUPABASE_URL:'https://ejemplo.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_solo_para_pruebas',ALLOWED_ORIGIN:'http://localhost:3000'};
  await conServidor(createApp(cfg, () => { throw Error('No debe consultar red'); }), async base => {
    assert.equal((await fetch(base + '/api/salud')).status,200);
    const r = await fetch(base + ruta + '?ancho=99999');
    assert.equal(r.status,400);
    assert.equal((await r.json()).ok,false);
    assert.equal((await fetch(base + '/api/imagenes/no-existe')).status,404);
  });
});
