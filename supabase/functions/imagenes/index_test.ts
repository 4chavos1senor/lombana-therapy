import {handle} from "./index.ts";
const base="https://example.test/functions/v1/imagenes/";
function eq(a:unknown,b:unknown){if(a!==b) throw Error(String(a)+" != "+String(b));}
const fixture=Uint8Array.from([82,73,70,70,4,0,0,0,87,69,66,80]);
const good=async (input:RequestInfo|URL)=>{eq(String(input),"https://4chavos1senor.github.io/lombana-therapy/assets/optimized/masaje-relajante-640.webp");return new Response(fixture,{headers:{"Content-Type":"image/webp"}});};
Deno.test("GET HEAD ETag y cache",async()=>{
 const u=base+"masaje-relajante";
 const r=await handle(new Request(u),good);eq(r.status,200);eq(r.headers.get("content-type"),"image/webp");eq((await r.arrayBuffer()).byteLength,12);
 const h=await handle(new Request(u,{method:"HEAD"}),good);eq(h.status,200);eq((await h.arrayBuffer()).byteLength,0);
 const n=await handle(new Request(u,{headers:{"If-None-Match":r.headers.get("etag")!}}),good);eq(n.status,304);
});
Deno.test("validacion sin acceso upstream",async()=>{
 const never=async()=>{throw Error("unexpected fetch");};
 for(const [suffix,status] of [["no-existe",404],["masaje-relajante?ancho=1000",400],["masaje-relajante?ancho=640&ancho=320",400],["masaje-relajante?url=https://example.com",400]] as const)eq((await handle(new Request(base+suffix),never)).status,status);
 eq((await handle(new Request(base+"masaje-relajante",{method:"POST"}),never)).status,405);
});
Deno.test("fallos upstream",async()=>{
 for(const upstream of [async()=>new Response("not found",{status:404}),async()=>new Response("bad",{headers:{"Content-Type":"image/webp"}}),async()=>{throw Error("offline");}])eq((await handle(new Request(base+"masaje-relajante"),upstream)).status,503);
});
