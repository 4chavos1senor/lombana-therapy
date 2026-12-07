// Public catalog only. No database, credentials or arbitrary upstream URLs.
const slugs = new Set(["masaje-relajante","drenaje-linfatico","masaje-terapeutico","quiromasaje","reflexologia","ventosas","ajustes-quiropracticos","aromaterapia","terapia-default"]);
const widths = new Set(["320","640","960"]);
const root = "https://4chavos1senor.github.io/lombana-therapy/assets/optimized/";
const common = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, HEAD, OPTIONS","Access-Control-Expose-Headers":"ETag, Content-Length","X-Content-Type-Options":"nosniff"};
function fail(status:number, codigo:string, method:string) {
  return new Response(method === "HEAD" ? null : JSON.stringify({ok:false,codigo}), {status,headers:{...common,"Content-Type":"application/json","Cache-Control":"no-store"}});
}
export async function handle(req:Request, upstream:typeof fetch = fetch):Promise<Response> {
  const method=req.method;
  if(method==="OPTIONS") return new Response(null,{status:204,headers:{...common,"Allow":"GET, HEAD, OPTIONS"}});
  if(method!=="GET" && method!=="HEAD") {
    const res=fail(405,"METODO_NO_PERMITIDO",method);
    res.headers.set("Allow","GET, HEAD, OPTIONS");
    return res;
  }
  const url=new URL(req.url);
  const match=/^\/(?:functions\/v1\/)?imagenes\/([a-z0-9-]+)$/.exec(url.pathname);
  if(!match || !slugs.has(match[1])) return fail(404,"IMAGEN_NO_ENCONTRADA",method);
  const ancho=url.searchParams.get("ancho") ?? "640";
  if(!widths.has(ancho) || url.searchParams.getAll("ancho").length>1 || [...url.searchParams.keys()].some(k=>k!=="ancho")) return fail(400,"VALIDACION",method);
  try {
    const res=await upstream(root+match[1]+"-"+ancho+".webp",{redirect:"error",signal:AbortSignal.timeout(5000)});
    if(!res.ok || !res.headers.get("content-type")?.toLowerCase().startsWith("image/webp")) {await res.body?.cancel();return fail(503,"IMAGEN_NO_DISPONIBLE",method);}
    const reader=res.body?.getReader();
    if(!reader) return fail(503,"IMAGEN_NO_DISPONIBLE",method);
    const chunks:Uint8Array[]=[];
    let length=0;
    try {
      while(true){
        const {done,value}=await reader.read();
        if(done) break;
        length+=value.byteLength;
        if(length>512*1024){await reader.cancel();return fail(503,"IMAGEN_NO_DISPONIBLE",method);}
        chunks.push(value);
      }
    } finally {reader.releaseLock();}
    const data=new Uint8Array(length);
    let offset=0;
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
    const decoder=new TextDecoder();
    if(length<12 || decoder.decode(data.subarray(0,4))!=="RIFF" || decoder.decode(data.subarray(8,12))!=="WEBP") return fail(503,"IMAGEN_NO_DISPONIBLE",method);
    const digest=await crypto.subtle.digest("SHA-256",data);
    const etag='"'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")+'"';
    const headers={...common,"Content-Type":"image/webp","Cache-Control":"public, max-age=86400","ETag":etag};
    if(req.headers.get("if-none-match")?.split(",").some(v=>v.trim()===etag || v.trim()==="*")) return new Response(null,{status:304,headers});
    return new Response(method==="HEAD"?null:data,{status:200,headers:{...headers,"Content-Length":String(length)}});
  } catch {return fail(503,"IMAGEN_NO_DISPONIBLE",method);}
}
if(import.meta.main) Deno.serve((req) => handle(req));
