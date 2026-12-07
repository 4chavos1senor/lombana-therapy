// Endpoint público de escritura limitada. No registrar IP, URL, cuerpo libre ni identidad.
const origin = "https://4chavos1senor.github.io";
const events = new Set(["inicio","catalogo","abrir_catalogo"]);
const headers = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store","Vary":"Origin"};
export async function handle(req:Request, record:(event:string)=>Promise<boolean>):Promise<Response>{
  const response=(status:number)=>new Response(null,{status,headers});
  if(req.headers.get("origin")!==origin) return response(403);
  if(req.method==="OPTIONS") return response(204);
  if(req.method!=="POST") return response(405);
  if(req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1") return response(204);
  if(new URL(req.url).search || req.headers.has("authorization") || req.headers.has("cookie")) return response(400);
  if(req.headers.get("content-type")?.split(";")[0].trim()!=="text/plain") return response(415);
  const reader=req.body?.getReader();
  if(!reader)return response(400);
  let body="";
  try {
    const decoder=new TextDecoder("utf-8",{fatal:true});
    let bytes=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>32){await reader.cancel();return response(413);}
      body+=decoder.decode(value,{stream:true});
    }
    body+=decoder.decode();
  } catch {return response(400);} finally {reader.releaseLock();}
  if(!events.has(body))return response(400);
  try{return response(await record(body)?204:429);}catch{return response(503);}
}
async function record(event:string):Promise<boolean>{
  const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const base=Deno.env.get("SUPABASE_URL");
  if(!key||!base)throw Error("config");
  const res=await fetch(base+"/rest/v1/rpc/lt_registrar_visita",{
    method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({p_evento:event}),signal:AbortSignal.timeout(4000)
  });
  if(!res.ok)throw Error("rpc");
  return (await res.json())===true;
}
if(import.meta.main) Deno.serve(req=>handle(req,record));
