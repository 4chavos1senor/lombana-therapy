/* Analítica opcional: nunca cargar la etiqueta antes del consentimiento.
   No medir áreas privadas, detalles de terapias ni consultas de chatbot. */
(function () {
  "use strict";
  const ID = "G-NPQH5V28RH";
  const ROOT = "https://4chavos1senor.github.io/lombana-therapy/";
  const KEY = "lt.analytics.consent.v1";
  const DAY = 86400000;
  const url = new URL(window.location.href);
  const canonical = {
    "/lombana-therapy/": ROOT,
    "/lombana-therapy/index.html": ROOT,
    "/lombana-therapy/terapias.html": ROOT + "terapias.html"
  }[url.pathname];
  if (url.origin !== new URL(ROOT).origin || !canonical || url.hash) return;

  // Solo campañas públicas predefinidas; no enviar valores arbitrarios.
  const campaigns = {whatsapp:"referral",facebook:"social",instagram:"social",difusion:"referral"};
  let debug = false;
  let campaign = {};
  // Redes sociales pueden añadir identificadores de clic. Nunca enviarlos a GA4.
  const cleanUrl = new URL(url.href);
  const discarded = ["fbclid", "igsh", "igshid"];
  for (const key of discarded) cleanUrl.searchParams.delete(key);
  const needsClean = discarded.some(key => url.searchParams.has(key));
  if (cleanUrl.search) {
    const p = cleanUrl.searchParams;
    if (p.size === 1 && p.get("lt_prueba") === "1" && !needsClean) debug = true;
    else if (p.size === 3 && new Set(p.keys()).size === 3 &&
      Object.prototype.hasOwnProperty.call(campaigns,p.get("utm_source")) &&
      p.get("utm_medium") === campaigns[p.get("utm_source")] &&
      p.get("utm_campaign") === "validacion_u4") {
      campaign = {campaign_source:p.get("utm_source"),campaign_medium:p.get("utm_medium"),campaign_name:"validacion_u4"};
    } else return;
  }
  const disabled = "ga-disable-" + ID;
  window[disabled] = true;
  const denied = {analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"};
  let loaded = false;
  let refusedHere = false;
  let allowed = false;
  let section;
  let status;
  let accept;
  let refuse;
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "null");
      return value && value.until > Date.now() && ["yes","no"].includes(value.choice) ? value.choice : null;
    } catch (_) { return null; }
  };
  function remember(choice) {
    try {localStorage.setItem(KEY,JSON.stringify({choice,until:Date.now()+180*DAY}));return true;}
    catch (_) {return false;}
  }
  function safeReferrer() {
    try {
      const r = new URL(document.referrer);
      if (r.origin === new URL(ROOT).origin && ["/lombana-therapy/","/lombana-therapy/index.html","/lombana-therapy/terapias.html"].includes(r.pathname)) return ROOT;
      // Conservar fuentes conocidas sin sus rutas, búsquedas ni identificadores.
      if (r.protocol === "https:" && ["www.google.com","www.google.com.mx","www.bing.com","duckduckgo.com","www.facebook.com","m.facebook.com","l.facebook.com","www.instagram.com","l.instagram.com","web.whatsapp.com"].includes(r.hostname)) return r.origin + "/";
    } catch (_) {}
    return "";
  }
  function start() {
    if (!allowed || loaded || refusedHere || read() !== "yes" || navigator.globalPrivacyControl === true) return;
    // Eliminar los identificadores antes de cargar cualquier etiqueta externa.
    if (needsClean) {
      try { window.history.replaceState(window.history.state, "", cleanUrl.href); }
      catch (_) { return; }
      if (window.location.href !== cleanUrl.href) return;
    }
    loaded = true;
    window[disabled] = false;
    window.dataLayer = window.dataLayer || [];
    function tag(){window.dataLayer.push(arguments);}
    window.gtag = tag;
    tag("consent","default",denied);
    tag("consent","update",{...denied,analytics_storage:"granted"});
    tag("js",new Date());
    const ref = safeReferrer();
    const page = {page_location:canonical,page_title:"Lombana Therapy",page_referrer:ref,ignore_referrer:!ref,...campaign};
    tag("config",ID,{...page,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,allow_enhanced_conversions:false,cookie_prefix:"ltu4",cookie_path:"/lombana-therapy/",cookie_domain:window.location.hostname,cookie_flags:"SameSite=Lax;Secure",...(debug?{debug_mode:true}:{})});
    tag("event","page_view",{...page,send_to:ID,...(debug?{debug_mode:true}:{})});
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.appendChild(script);
  }
  function stop() {
    window[disabled] = true;
    if (loaded && typeof window.gtag === "function") window.gtag("consent","update",denied);
    // Borrar exclusivamente cookies de esta integración y ruta.
    for (const part of document.cookie.split(";")) {
      const name = part.split("=")[0].trim();
      // Eliminar también la cookie de la integración anterior al retirar permiso.
      if (/^ltu4_ga(?:_NPQH5V28RH|_1JMD9PHP6Q)?$/.test(name)) {
        for (const domain of ["","; Domain="+window.location.hostname]) document.cookie = name+"=; Max-Age=0; Path=/lombana-therapy/; Secure; SameSite=Lax"+domain;
      }
    }
  }
  function render() {
    if (!section) return;
    section.hidden = !allowed;
    const choice = refusedHere ? "no" : read();
    status.textContent = choice==="yes" ? "Estadísticas opcionales permitidas." : choice==="no" ? "Estadísticas opcionales desactivadas." : "Las estadísticas están desactivadas hasta que las aceptes.";
    accept.hidden = choice==="yes";
    refuse.textContent = choice==="yes" ? "Retirar permiso" : "Rechazar";
    refuse.hidden = choice==="no";
  }
  function show() {
    section = document.createElement("details");
    section.className = "lt-analytics-consent";
    section.setAttribute("aria-label","Preferencias de estadísticas");
    const title = document.createElement("summary");title.textContent="Privacidad y estadísticas de Google";
    const info = document.createElement("p");
    info.textContent = "Si aceptas, Google Analytics utilizará cookies y datos técnicos de navegación para medir visitas e interacción en estas páginas informativas. No se envían datos de citas, pagos, cuentas ni consultas. Rechazar no afecta el servicio. Puedes retirar tu permiso aquí en cualquier momento.";
    const link = document.createElement("a");link.href="https://policies.google.com/privacy?hl=es";link.textContent="Privacidad de Google";link.rel="noopener noreferrer";link.target="_blank";
    status=document.createElement("p");status.setAttribute("role","status");
    accept=document.createElement("button");accept.type="button";accept.textContent="Aceptar estadísticas";
    refuse=document.createElement("button");refuse.type="button";refuse.textContent="Rechazar";
    accept.addEventListener("click",()=>{if(!allowed)return;if(!remember("yes"))return;refusedHere=false;render();if(loaded)window.location.reload();else start();});
    refuse.addEventListener("click",()=>{const wasLoaded=loaded;refusedHere=true;stop();const saved=remember("no");render();if(wasLoaded && saved)window.location.reload();});
    section.append(title,info,link,status,accept,refuse);
    document.body.appendChild(section);
    render();
  }
  async function init() {
    // No iniciar analítica si no podemos verificar que no hay sesión.
    if (navigator.globalPrivacyControl === true || typeof supabaseClient === "undefined") return;
    try {
      const {data,error} = await supabaseClient.auth.getSession();
      if (error || !data || data.session) return;
      allowed = true;
      show();
      supabaseClient.auth.onAuthStateChange((_event,session)=>{
        if(session){allowed=false;stop();render();}
      });
      window.addEventListener("storage",event=>{
        if(event.key===KEY && read()!=="yes"){stop();render();}
      });
      start();
    } catch (_) {allowed=false;stop();render();}
  }
  init();
})();
