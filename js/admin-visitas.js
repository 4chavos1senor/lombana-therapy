/* Panel de estadísticas: lectura restringida mediante RLS. */
async function cargarEstadisticasVisitas(){
  const panel=document.getElementById("lt-visitas-panel");
  if(!panel)return;
  panel.hidden=false;
  const status=document.getElementById("lt-visitas-status");
  const body=document.getElementById("lt-visitas-tabla");
  const total=document.getElementById("lt-visitas-total");
  const clicks=document.getElementById("lt-visitas-clicks");
  body.replaceChildren();total.textContent="—";clicks.textContent="—";
  status.textContent="Cargando estadísticas...";
  try{
    const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    const first=new Date(today+"T12:00:00Z");first.setUTCDate(first.getUTCDate()-13);
    const start=first.toISOString().slice(0,10);
    const {data,error}=await supabaseClient.from("lt_visitas_diarias").select("dia,evento,total").gte("dia",start).lte("dia",today).order("dia",{ascending:false});
    if(error||!Array.isArray(data))throw Error("consulta");
    const days=new Map();
    for(const row of data){
      if(!["inicio","catalogo","abrir_catalogo"].includes(row.evento))continue;
      if(!days.has(row.dia))days.set(row.dia,{inicio:0,catalogo:0,abrir_catalogo:0});
      days.get(row.dia)[row.evento]=Number(row.total)||0;
    }
    let views=0,opens=0;
    for(const [day,counts] of days){
      const tr=document.createElement("tr");
      for(const value of [day,counts.inicio,counts.catalogo,counts.abrir_catalogo]){
        const td=document.createElement("td");td.textContent=String(value);tr.appendChild(td);
      }
      const cell=document.createElement("td");
      const sum=counts.inicio+counts.catalogo;
      const meter=document.createElement("meter");
      meter.min=0;meter.max=Math.max(1,...[...days.values()].map(d=>d.inicio+d.catalogo));meter.value=sum;
      meter.setAttribute("aria-label","Vistas del "+day+": "+sum);
      cell.append(meter,document.createTextNode(" "+sum));tr.appendChild(cell);
      body.appendChild(tr);views+=sum;opens+=counts.abrir_catalogo;
    }
    total.textContent=String(views);clicks.textContent=String(opens);
    const saturated=data.some(r=>Number(r.total)>=1000);
    status.textContent=data.length?"Totales registrados del "+start+" al "+today+"."+(saturated?" Hay días con tope alcanzado; son conteos incompletos.":""):"No hay conteos registrados para los últimos 14 días."
  }catch{status.textContent="No se pudieron consultar las estadísticas. Verifica la instalación y los permisos.";}
}
