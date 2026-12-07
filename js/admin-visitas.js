/* Panel de estadísticas: lectura restringida mediante RLS. */
let ltVisitasRequest=0;
async function cargarEstadisticasVisitas(){
  const panel=document.getElementById("lt-visitas-panel");
  if(!panel)return;
  panel.hidden=false;
  const request=++ltVisitasRequest;
  const status=document.getElementById("lt-visitas-status");
  const body=document.getElementById("lt-visitas-tabla");
  const total=document.getElementById("lt-visitas-total");
  const clicks=document.getElementById("lt-visitas-clicks");
  const exportButton=document.getElementById("lt-visitas-export");
  exportButton.disabled=true;exportButton.onclick=null;
  body.replaceChildren();total.textContent="—";clicks.textContent="—";
  status.textContent="Cargando estadísticas...";
  try{
    const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    const period=document.getElementById("lt-visitas-periodo").value;
    const first=new Date(today+"T12:00:00Z");
    first.setUTCDate(first.getUTCDate()-([14,30,90].includes(Number(period))?Number(period)-1:13));
    const start=period==="all"?null:first.toISOString().slice(0,10);
    const data=[];
    // Paginación estable: el límite del Data API no debe truncar el historial.
    for(let offset=0;;offset+=500){
      let query=supabaseClient.from("lt_visitas_diarias").select("dia,evento,total").lte("dia",today);
      if(start)query=query.gte("dia",start);
      const {data:rows,error}=await query.order("dia",{ascending:false}).order("evento",{ascending:true}).range(offset,offset+499);
      if(request!==ltVisitasRequest)return;
      if(error||!Array.isArray(rows))throw Error("consulta");
      data.push(...rows);
      if(rows.length<500)break;
    }
    const days=new Map();
    for(const row of data){
      if(!["inicio","catalogo","abrir_catalogo"].includes(row.evento)||!/^\d{4}-\d{2}-\d{2}$/.test(row.dia))continue;
      if(!days.has(row.dia))days.set(row.dia,{inicio:0,catalogo:0,abrir_catalogo:0});
      days.get(row.dia)[row.evento]=Number(row.total)||0;
    }
    let views=0,opens=0;
    const csv=["fecha,inicio,catalogo,clics_catalogo,vistas_totales"];
    const max=Math.max(1,...[...days.values()].map(d=>d.inicio+d.catalogo));
    for(const [day,counts] of days){
      const tr=document.createElement("tr");
      for(const value of [day,counts.inicio,counts.catalogo,counts.abrir_catalogo]){
        const td=document.createElement("td");td.textContent=String(value);tr.appendChild(td);
      }
      const cell=document.createElement("td");
      const sum=counts.inicio+counts.catalogo;
      const meter=document.createElement("meter");
      meter.min=0;meter.max=max;meter.value=sum;
      meter.setAttribute("aria-label","Vistas del "+day+": "+sum);
      cell.append(meter,document.createTextNode(" "+sum));tr.appendChild(cell);
      body.appendChild(tr);views+=sum;opens+=counts.abrir_catalogo;
      csv.push([day,counts.inicio,counts.catalogo,counts.abrir_catalogo,sum].join(","));
    }
    total.textContent=data.length?String(views):"—";clicks.textContent=data.length?String(opens):"—";
    const saturated=data.some(r=>Number(r.total)>=1000);
    status.textContent=data.length?"Totales registrados "+(start?"del "+start+" al "+today:"en todo el historial disponible")+"."+(saturated?" Hay días con tope alcanzado; son conteos incompletos.":""):"No hay conteos registrados en el periodo seleccionado.";
    if(data.length){
      exportButton.disabled=false;
      exportButton.onclick=()=>{
        const blob=new Blob(["\uFEFF"+csv.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"});
        const url=URL.createObjectURL(blob);
        const link=document.createElement("a");
        link.href=url;link.download="lombana-visitas-"+(start||"historial")+"-"+today+".csv";
        document.body.appendChild(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      };
    }
  }catch{if(request===ltVisitasRequest)status.textContent="No se pudieron consultar las estadísticas. Verifica la instalación y los permisos.";}
}
