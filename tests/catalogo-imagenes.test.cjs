'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/terapias.js'),'utf8');
function setup(base, baseURI='https://example.test/lombana-therapy/'){
  const document={baseURI,addEventListener(){}};
  const window={LT_IMAGENES_API:base};
  const ctx=vm.createContext({document,window,URL});
  vm.runInContext(source,ctx);
  return ctx;
}
function img(src){return {src,alt:'Servicio',dataset:{},onerror(){}};}
const therapy={slug:'masaje-relajante'};
const original='assets/img/masaje-relajante.jpg';
test('sin configuración, mantener el JPG original',()=>{
  const c=setup(undefined),i=img(original);
  c.prepararImagenOptimizada(i,therapy,640);
  assert.equal(i.src,original);
  assert.equal(i.dataset.ltImagenOriginal,undefined);
});
test('endpoint HTTPS, variantes y respaldo en dos niveles',()=>{
  const c=setup('https://api.example.test/api/imagenes/'),i=img(original);
  c.prepararImagenOptimizada(i,therapy,640);
  assert.equal(i.src,'https://api.example.test/api/imagenes/masaje-relajante?ancho=640');
  assert.equal(i.dataset.ltImagenOriginal,original);
  c.imagenFallback(i);
  assert.equal(i.src,original);
  assert.equal(i.alt,'Servicio');
  assert.equal(i.dataset.ltImagenOriginal,undefined);
  c.imagenFallback(i);
  assert.equal(i.src,'https://example.test/lombana-therapy/assets/img/terapia-default.jpg');
  const d=img(original);
  c.prepararImagenOptimizada(d,therapy,960);
  assert.match(d.src,/ancho=960$/);
});
test('conservar URL personalizada y rechazar endpoint inseguro',()=>{
  const c=setup('https://api.example.test/api/imagenes'),url='https://storage.example.test/personalizada.jpg',i=img(url);
  c.prepararImagenOptimizada(i,{...therapy,imagen_url:url},640);
  assert.equal(i.src,url);
  for(const base of ['http://api.example.test/api/imagenes','javascript:alert(1)','https://user:pass@api.example.test/api/imagenes','https://api.example.test/api/imagenes?token=x']){
    const ctx=setup(base),j=img(original);
    ctx.prepararImagenOptimizada(j,therapy,640);
    assert.equal(j.src,original);
  }
});
test('imagen de referencia y backend local',()=>{
  const c=setup('/api/imagenes','http://localhost:3000/'),i=img('assets/img/terapia-default.jpg');
  c.prepararImagenOptimizada(i,{slug:'desconocida'},640);
  assert.equal(i.src,'http://localhost:3000/api/imagenes/terapia-default?ancho=640');
});

test('WebP estático opcional, respaldo y prioridad de API',()=>{
  const c=setup(undefined),i=img(original);
  c.window.LT_IMAGENES_ESTATICAS=true;
  c.prepararImagenOptimizada(i,therapy,640);
  assert.equal(i.src,'assets/optimized/masaje-relajante-640.webp');
  c.imagenFallback(i);
  assert.equal(i.src,original);
  const j=img('https://storage.example.test/custom.jpg');
  c.prepararImagenOptimizada(j,{...therapy,imagen_url:j.src},640);
  assert.equal(j.src,'https://storage.example.test/custom.jpg');
  c.window.LT_IMAGENES_API='https://api.example.test/api/imagenes';
  c.prepararImagenOptimizada(i,therapy,960);
  assert.equal(i.src,'https://api.example.test/api/imagenes/masaje-relajante?ancho=960');
});

test('las tres páginas activan WebP antes del catálogo y existen las variantes',()=>{
  const c=setup(undefined);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/imagenes-config.js'),'utf8'),c);
  const i=img(original);
  c.prepararImagenOptimizada(i,therapy,640);
  assert.equal(i.src,'assets/optimized/masaje-relajante-640.webp');
  for(const page of ['index.html','terapias.html','terapia-detalle.html']){
    const html=fs.readFileSync(path.join(__dirname,'..',page),'utf8');
    const config=html.indexOf('src="js/imagenes-config.js"');
    assert.ok(config>=0 && config<html.indexOf('src="js/terapias.js"'),page);
  }
  const catalog=require('../scripts/imagenes-catalogo.json');
  for(const slug of catalog.slugs)for(const width of catalog.anchos){
    const b=fs.readFileSync(path.join(__dirname,'../assets/optimized',slug+'-'+width+'.webp'));
    assert.equal(b.toString('ascii',0,4),'RIFF');
    assert.equal(b.toString('ascii',8,12),'WEBP');
  }
});
