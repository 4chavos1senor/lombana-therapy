'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const root='https://4chavos1senor.github.io/lombana-therapy/';
const id='G-NPQH5V28RH';
const key='lt.analytics.consent.v1';
const source=read('js/analytics.js');
function element(tag) {
  return {tag,children:[],listeners:{},textContent:'',hidden:false,
    setAttribute(){},append(...nodes){this.children.push(...nodes);},
    appendChild(node){this.children.push(node);},
    addEventListener(event,callback){this.listeners[event]=callback;}};
}
async function setup({href=root,choice,session=null,error=null,gpc=false,referrer='',failStorage=false,failHistory=false}={}) {
  const storage=new Map(choice?[[key,JSON.stringify({choice,until:Date.now()+100000})]]:[]);
  const document={head:element('head'),body:element('body'),createElement:element,referrer,cookie:''};
  let reloads=0,authChange;
  const window={location:{href,hostname:new URL(href).hostname,reload(){reloads++;}},addEventListener(){}};
  window.history={state:null,replaceState(_state,_title,next){if(failHistory)throw Error("history");window.location.href=next;}};
  const localStorage={getItem:k=>storage.get(k),setItem(k,v){if(failStorage)throw Error('storage');storage.set(k,v);}};
  const supabaseClient={auth:{getSession:async()=>({data:{session},error}),onAuthStateChange(fn){authChange=fn;}}};
  vm.runInNewContext(source,{URL,window,document,navigator:{globalPrivacyControl:gpc},localStorage,supabaseClient,Date});
  await new Promise(resolve=>setImmediate(resolve));
  const buttons=()=>document.body.children[0]?.children.filter(x=>x.tag==='button')||[];
  return {window,document,storage,buttons,authChange,get reloads(){return reloads;}};
}
const commands=c=>Array.from(c.window.dataLayer||[],a=>Array.from(a));
test('no carga ni hace solicitudes antes de aceptar; rechazo sin etiquetas',async()=>{
 const c=await setup();
 assert.equal(c.document.head.children.length,0);
 c.buttons()[1].listeners.click();
 assert.equal(c.document.head.children.length,0);
 assert.equal(JSON.parse(c.storage.get(key)).choice,'no');
});
test('aceptación carga una etiqueta, sin publicidad ni eventos de formularios',async()=>{
 const c=await setup({referrer:'https://www.google.com/search?q=informacion-privada'});
 c.buttons()[0].listeners.click();
 assert.equal(c.document.head.children.length,1);
 assert.equal(c.document.head.children[0].src,'https://www.googletagmanager.com/gtag/js?id='+id);
 assert.equal(c.document.head.children[0].referrerPolicy,'no-referrer');
 const config=commands(c).find(a=>a[0]==='config');
 assert.equal(config[1],id);
 const cfg=config[2];
 assert.equal(commands(c).find(a=>a[0]==='event')[2].send_to,id);
 assert.ok(!JSON.stringify(commands(c)).includes('G-1JMD9PHP6Q'));
 assert.equal(cfg.send_page_view,false);
 assert.equal(cfg.allow_google_signals,false);
 assert.equal(cfg.allow_ad_personalization_signals,false);
 assert.equal(cfg.page_location,root);
 assert.equal(cfg.page_referrer,'https://www.google.com/');
 assert.equal(commands(c).filter(a=>a[0]==='event').length,1);
 assert.equal(commands(c).find(a=>a[0]==='event')[1],'page_view');
 c.buttons()[1].listeners.click();
 assert.equal(c.window['ga-disable-'+id],true);
 assert.equal(JSON.parse(c.storage.get(key)).choice,'no');
 assert.equal(c.reloads,1);
});
test('consentimiento previo, sesión privada, errores y GPC',async()=>{
 assert.equal((await setup({choice:'yes'})).document.head.children.length,1);
 for(const opts of [{session:{user:{id:'test'}}},{error:{}},{gpc:true},{href:root+'agendar.html'},{href:root+'terapia-detalle.html'},{href:root+'?email=privado'},{href:root+'#token'},{href:'https://example.test/lombana-therapy/'}]){
   const c=await setup({choice:'yes',...opts});
   assert.equal(c.document.head.children.length,0,JSON.stringify(opts));
 }
 const c=await setup({choice:'yes'});c.authChange('SIGNED_IN',{user:{id:'test'}});
 assert.equal(c.window['ga-disable-'+id],true);
});
test('campañas cerradas, modo prueba y almacenamiento no disponible',async()=>{
 const c=await setup({choice:'yes',href:root+'?utm_source=whatsapp&utm_medium=referral&utm_campaign=validacion_u4'});
 const cfg=commands(c).find(a=>a[0]==='config')[2];
 assert.equal(cfg.campaign_source,'whatsapp');
 assert.equal(cfg.page_location,root);
 assert.equal((await setup({choice:'yes',href:root+'?utm_source=privado&utm_medium=referral&utm_campaign=validacion_u4'})).document.head.children.length,0);
 const d=await setup({choice:'yes',href:root+'?lt_prueba=1'});
 assert.equal(commands(d).find(a=>a[0]==='event')[2].debug_mode,true);
 const e=await setup({failStorage:true});e.buttons()[0].listeners.click();assert.equal(e.document.head.children.length,0);
});
test('etiqueta exclusiva de inicio y catálogo, después de Supabase',()=>{
 for(const file of fs.readdirSync(path.join(__dirname,'..')).filter(f=>f.endsWith('.html'))){
   const h=read(file);
   if(['index.html','terapias.html'].includes(file)){
     assert.ok(h.includes('src="js/analytics.js"'));
     assert.ok(h.indexOf('src="js/analytics.js"')>h.indexOf('src="js/supabase.js"'));
   }else assert.doesNotMatch(h,/js\/analytics\.js/,file);
 }
});

test('consentimiento reutiliza los colores de accesibilidad para mantener contraste',()=>{
 const css=read('css/analytics.css');
 const button=css.match(/\.lt-analytics-consent button\s*\{([^}]+)\}/)[1];
 assert.match(button,/color:\s*var\(--a-on,/);
 assert.match(button,/background:\s*var\(--a-button,/);
 const panel=css.match(/\.lt-analytics-consent\s*\{([^}]+)\}/)[1];
 assert.match(panel,/color:\s*var\(--a-text,/);
 assert.match(panel,/background:\s*var\(--a-panel,/);
});

test('retirar consentimiento elimina cookies del flujo actual y anterior, no las ajenas',async()=>{
 const c=await setup({choice:'yes'});
 const writes=[];
 Object.defineProperty(c.document,'cookie',{get:()=> 'ltu4_ga=base; ltu4_ga_NPQH5V28RH=new; ltu4_ga_1JMD9PHP6Q=old; other=keep',set:v=>writes.push(v)});
 c.buttons()[1].listeners.click();
 for(const name of ['ltu4_ga','ltu4_ga_NPQH5V28RH','ltu4_ga_1JMD9PHP6Q']){
   assert.ok(writes.some(v=>v.startsWith(name+'=; Max-Age=0; Path=/lombana-therapy/')));
 }
 assert.ok(writes.every(v=>!v.startsWith('other=')));
 assert.equal(c.window['ga-disable-'+id],true);
});

test('difusión social: elimina identificadores de clic antes de cargar etiqueta, sin relajar otros parámetros',async()=>{
 const campaign=root+'?utm_source=facebook&utm_medium=social&utm_campaign=validacion_u4';
 const tagged=campaign+'&fbclid=click-id&igsh=share-id';
 const c=await setup({href:tagged});
 assert.equal(c.document.head.children.length,0);
 assert.equal(c.window.location.href,tagged);
 c.buttons()[0].listeners.click();
 assert.equal(c.window.location.href,campaign);
 assert.equal(c.document.head.children.length,1);
 assert.equal(commands(c).find(a=>a[0]==='config')[2].campaign_source,'facebook');
 assert.doesNotMatch(JSON.stringify(commands(c)),/click-id|share-id/);
 const d=await setup({choice:'yes',href:root+'?igshid=share-id'});
 assert.equal(d.window.location.href,root);
 assert.equal(d.document.head.children.length,1);
 for(const href of [tagged+'&email=privado',root+'?lt_prueba=1&fbclid=x',tagged+'&utm_source=facebook']){
   const x=await setup({choice:'yes',href});
   assert.equal(x.document.head.children.length,0);
 }
 const blocked=await setup({choice:'yes',href:tagged,failHistory:true});
 assert.equal(blocked.document.head.children.length,0);
});

test('preferencias GA4 plegadas inicialmente; consentimiento previo sigue funcionando',async()=>{
 const c=await setup({choice:'yes'});
 const panel=c.document.body.children[0];
 assert.equal(panel.tag,'details');
 assert.equal(panel.children[0].tag,'summary');
 assert.notEqual(panel.open,true);
 assert.equal(c.document.head.children.length,1);
});
