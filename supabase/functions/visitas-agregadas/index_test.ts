import {handle} from "./index.ts";
const url="https://example.test/functions/v1/visitas-agregadas";
const origin="https://4chavos1senor.github.io";
function req(body="inicio",extra:Record<string,string>={},method="POST"){return new Request(url,{method,headers:{origin,"content-type":"text/plain",...extra},...(method==="POST"?{body}:{})});}
function eq(a:unknown,b:unknown){if(a!==b)throw Error(String(a)+" != "+String(b));}
Deno.test("solo eventos permitidos, límite y errores",async()=>{
 let calls=0;
 const save=async(e:string)=>{calls++;eq(e,"inicio");return true;};
 eq((await handle(req(),save)).status,204);
 for(const [body,extra,status] of [["other",{},400],["x".repeat(33),{},413],["inicio",{origin:"https://other.test"},403],["inicio",{authorization:"Bearer test"},400],["inicio",{"sec-gpc":"1"},204],["inicio",{dnt:"1"},204]] as const){
   eq((await handle(req(body,extra),save)).status,status);
 }
 eq(calls,1);
 eq((await handle(req(),async()=>false)).status,429);
 eq((await handle(req(),async()=>{throw Error("test")})).status,503);
 eq((await handle(req("",{},"GET"),save)).status,405);
});
