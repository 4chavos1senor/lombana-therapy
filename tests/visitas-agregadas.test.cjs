'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('js/visitas-agregadas.js');
const root='https://4chavos1senor.github.io/lombana-therapy/';
function el(tag){return {tag,children:[],listeners:{},hidden:false,setAttribute(){},append(...n){this.children.push(...n)},appendChild(n){this.children.push(n)},addEventListener(k,f){this.listeners[k]=f}}}
async function setup({href=root,choice,session=null,gpc=false,dnt,webdriver=false,visibility='visible',optout=false}={}){
 const storage=new Map();
 if(choice)storage.set('lt.analytics.consent.v1',JSON.stringify({choice,until:Date.now()+100000}));
 if(optout)storage.set('lt.visitas.exclusion.v1','1');
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const document={body:el(),createElement:el,visibilityState:visibility,listeners:{},addEventListener(k,f){this.listeners[k]=f}};
 const requests=[];
 const supabaseClient={auth:{getSession:async()=>({data:{session},error:null}),onAuthStateChange(){}}};
 vm.runInNewContext(source,{URL,location:{href},document,window:{addEventListener(){}},navigator:{globalPrivacyControl:gpc,doNotTrack:dnt,webdriver},localStorage,supabaseClient,Date,fetch:async(url,opts)=>{requests.push({url,...opts})}});
 await new Promise(r=>setImmediate(r));
 return {document,requests,storage};
}
test('vista automática sin aceptar GA4; una solicitud por documento',async()=>{
 const c=await setup();
 assert.equal(c.requests.length,1);
 assert.equal(c.requests[0].body,'inicio');
 assert.equal(c.requests[0].credentials,'omit');
 assert.equal(c.requests[0].referrerPolicy,'no-referrer');
 c.document.listeners.visibilitychange();
 assert.equal(c.requests.length,1);
 const d=await setup({href:root+'terapias.html?fbclid=private-id'});
 assert.equal(d.requests[0].body,'catalogo');
 assert.ok(!JSON.stringify(d.requests).includes('private-id'));
});
test('respeta rechazo, GPC, DNT, sesión, depuración y URL privada',async()=>{
 for(const opts of [{choice:'no'},{optout:true},{gpc:true},{dnt:'1'},{webdriver:true},{session:{}},{href:root+'?lt_prueba=1'},{href:root+'?correo=privado'},{href:root+'#token'},{href:root+'agendar.html'}]){
   assert.equal((await setup(opts)).requests.length,0,JSON.stringify(opts));
 }
});
test('página visible y clic real en catálogo; excluirse detiene solicitudes futuras',async()=>{
 const c=await setup({visibility:'hidden'});
 assert.equal(c.requests.length,0);
 c.document.visibilityState='visible';c.document.listeners.visibilitychange();
 const event={isTrusted:true,target:{closest:()=>({href:root+'terapias.html'})}};
 c.document.listeners.click({...event,isTrusted:false});
 c.document.listeners.click(event);c.document.listeners.click(event);
 assert.deepEqual(c.requests.map(x=>x.body),['inicio','abrir_catalogo']);
 const d=await setup();
 d.document.body.children[0].children[3].listeners.click();
 d.document.listeners.click(event);
 assert.equal(d.requests.length,1);
 assert.equal(d.storage.get('lt.visitas.exclusion.v1'),'1');
});
test('solo páginas públicas incluyen contador; panel inicia oculto',()=>{
 for(const file of fs.readdirSync(path.join(__dirname,'..')).filter(f=>f.endsWith('.html'))){
  assert.equal(read(file).includes('js/visitas-agregadas.js'),['index.html','terapias.html'].includes(file),file);
 }
 assert.match(read('admin.html'),/<section id="lt-visitas-panel"[^>]* hidden>/);
});

test('preferencias del contador plegadas inicialmente, sin detener el conteo',async()=>{
 const c=await setup();
 const panel=c.document.body.children[0];
 assert.equal(panel.tag,'details');
 assert.equal(panel.children[0].tag,'summary');
 assert.notEqual(panel.open,true);
 assert.equal(c.requests.length,1);
});
