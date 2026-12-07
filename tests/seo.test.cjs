'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const base='https://4chavos1senor.github.io/lombana-therapy/';
test('sitemap inicial contiene únicamente las dos URLs canónicas públicas',()=>{
 const xml=read('sitemap.xml');
 assert.match(xml,/<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
 assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),[base,base+'terapias.html']);
 for(const [page,url] of [['index.html',base],['terapias.html',base+'terapias.html']]){
  const html=read(page);
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
  assert.match(html,/<title>[^<]+<\/title>/);
  assert.match(html,/<meta\s+name="description"\s+content="[^"]+"/);
  assert.match(html,/<meta\s+name="viewport"/);
  assert.doesNotMatch(html,/<meta\s+name="robots"\s+content="[^"]*noindex/);
 }
 assert.ok(read('robots.txt').includes('Sitemap: '+base+'sitemap.xml'));
});
test('páginas operativas y privadas declaran noindex, sin bloquear recursos',()=>{
 for(const page of ['admin.html','dashboard.html','mis-citas.html','cita-confirmada.html','cita-demo.html','pago-resultado.html','auth-callback.html','confirmar-correo.html','reenviar-confirmacion.html','establecer-contrasena.html','verificar-2fa.html','seguridad-2fa.html','404.html']){
  const head=read(page).match(/<head\b[^>]*>[\s\S]*?<\/head>/i)[0];
  assert.match(head,/<meta name="robots" content="noindex, follow">/,page);
 }
 assert.doesNotMatch(read('robots.txt'),/^Disallow:\s*\//m);
});

test('identidad local de portada coincide con la dirección pública',()=>{
 const html=read('index.html');
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data['@type'],'LocalBusiness');
 assert.equal(data.name,'Lombana Therapy');
 assert.equal(data.url,base);
 assert.equal(data.address.addressLocality,'Iztapalapa');
 assert.equal(data.address.postalCode,'09837');
 assert.ok(html.includes(data.address.streetAddress));
 assert.match(html,/<title>[^<]*Iztapalapa[^<]*<\/title>/);
});
