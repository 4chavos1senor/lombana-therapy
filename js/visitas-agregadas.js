/* Estadísticas agregadas: independientes de GA4, sin identificadores.
   Solo inicio y catálogo, no páginas privadas ni datos de formularios. */
(function(){
  "use strict";
  const ROOT="https://4chavos1senor.github.io";
  const endpoint="https://pqeqarxybindwbgsbdlq.supabase.co/functions/v1/visitas-agregadas";
  const key="lt.visitas.exclusion.v1";
  const url=new URL(location.href);
  const page={"/lombana-therapy/":"inicio","/lombana-therapy/index.html":"inicio","/lombana-therapy/terapias.html":"catalogo"}[url.pathname];
  if(url.origin!==ROOT||!page||url.hash||url.searchParams.has("lt_prueba"))return;
  // No medir enlaces con parámetros potencialmente privados.
  if([...url.searchParams.keys()].some(k=>!["utm_source","utm_medium","utm_campaign","fbclid","igsh","igshid"].includes(k)))return;
  let optedOut=false,allowed=false,sentView=false,sentClick=false;
  function excluded(){
    try{
      const ga=JSON.parse(localStorage.getItem("lt.analytics.consent.v1")||"null");
      return optedOut||localStorage.getItem(key)==="1"||(ga?.choice==="no"&&ga.until>Date.now())||
        navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||navigator.webdriver===true;
    }catch{return true;}
  }
  function send(event){
    if(!allowed||excluded())return;
    // No cookies, sesión, URL, parámetros, referrer ni texto de navegación.
    fetch(endpoint,{method:"POST",body:event,headers:{"Content-Type":"text/plain"},
      credentials:"omit",referrerPolicy:"no-referrer",keepalive:true}).catch(()=>{});
  }
  function notice(){
    const panel=document.createElement("details");
    panel.className="lt-analytics-consent";
    panel.setAttribute("aria-label","Conteo agregado de visitas");
    const title=document.createElement("summary");title.textContent="Preferencias del conteo de visitas";
    const p=document.createElement("p");
    p.textContent="Contamos automáticamente vistas de las páginas informativas y aperturas del catálogo en totales diarios. El contador no guarda identificadores de visitantes, cuentas ni datos de citas. Supabase recibe las solicitudes técnicas. Puedes excluirte del conteo; las estadísticas detalladas de Google siguen siendo opcionales.";
    const button=document.createElement("button");button.type="button";
    const status=document.createElement("p");status.setAttribute("role","status");
    function render(){
      button.hidden=excluded();
      button.textContent="Excluirme del conteo general";
      status.textContent=excluded()?"Conteo general desactivado para esta navegación.":"Conteo general habilitado. Puedes excluirte de futuras mediciones.";
    }
    button.addEventListener("click",()=>{optedOut=true;try{localStorage.setItem(key,"1");}catch{}render();});
    window.addEventListener("storage",render);
    panel.append(title,p,status,button);
    document.body.appendChild(panel);render();
  }
  function view(){
    if(sentView||document.visibilityState!=="visible"||!allowed||excluded())return;
    sentView=true;send(page);
  }
  async function init(){
    if(typeof supabaseClient==="undefined")return;
    try{
      const {data,error}=await supabaseClient.auth.getSession();
      if(error||!data||data.session)return;
      allowed=true;notice();
      supabaseClient.auth.onAuthStateChange((_event,session)=>{if(session)allowed=false;});
      document.addEventListener("visibilitychange",view);
      document.addEventListener("click",event=>{
        if(!event.isTrusted||sentClick||!allowed||excluded())return;
        const a=event.target?.closest?.("a[href]");
        if(!a)return;
        try{
          const target=new URL(a.href,location.href);
          if(page==="inicio"&&target.origin===ROOT&&target.pathname==="/lombana-therapy/terapias.html"&&!target.search&&!target.hash){
            sentClick=true;send("abrir_catalogo");
          }
        }catch{}
      });
      view();
    }catch{allowed=false;}
  }
  init();
})();
