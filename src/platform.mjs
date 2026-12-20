import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, isAbsolute } from "node:path";
import { createSign, randomUUID } from "node:crypto";
import { ROOT } from "./config.mjs";
import * as skillInstallModule from "./skill-install.mjs";
import { assertPublicUrl } from "./security.mjs";

export const CONNECTORS = [
  { id:"github", name:"GitHub", icon:"🐙", auth:"token", fields:["token"], actions:["me","repos","issues","create_issue"], sensitive:["create_issue"], help:"Personal access token from github.com/settings/tokens" },
  { id:"telegram", name:"Telegram Bot", icon:"✈️", auth:"token", fields:["token","chatId"], actions:["me","send_message"], sensitive:["send_message"], help:"Bot token from @BotFather" },
  { id:"webhook", name:"Webhook", icon:"🪝", auth:"url", fields:["url","secret"], actions:["post"], sensitive:["post"], help:"POST JSON to any URL you own" },
  { id:"rss", name:"RSS / Web fetch", icon:"📰", auth:"none", fields:[], actions:["fetch_feed","fetch_url"], sensitive:[], help:"Read public feeds/pages, no key needed" },
  { id:"google", name:"Google (Gmail/Calendar/Drive)", icon:"📧", auth:"oauth", fields:["clientId","clientSecret","accessToken","refreshToken"], actions:["gmail_list","calendar_list","drive_list"], sensitive:[], help:"OAuth client from Google Cloud Console; scopes gmail.readonly calendar.readonly drive.readonly" },
  { id:"whatsapp", name:"WhatsApp Business", icon:"💬", auth:"token", fields:["token","phoneNumberId"], actions:["send_text"], sensitive:["send_text"], help:"Meta WhatsApp Cloud API token + phone number id" },
  { id:"zernio", name:"Zernio", icon:"📣", auth:"token", fields:["token"], actions:["accounts","posts","create_post"], sensitive:["create_post"], help:"Zernio API key from your Zernio dashboard" },
];
export const connectorDef=(id)=>CONNECTORS.find(c=>c.id===id);
export function publicConnectors(store){
  return CONNECTORS.map(c=>{const s=store.data.connectors?.[c.id]||{};
    return {...c, connected:!!s.connectedAt, connectedAt:s.connectedAt||null,
      configuredFields:Object.keys(s.fields||{}).filter(k=>s.fields[k])};});
}
const need=(s,...f)=>{for(const k of f) if(!s?.fields?.[k]) throw new Error(`Connector not configured: missing ${k}`);};
async function req(fetchImpl,url,opts={}){
  const r=await fetchImpl(url,{...opts,signal:AbortSignal.timeout(opts.timeoutMs||20000)});
  const text=(await r.text()).slice(0,2*1024*1024);
  let data; try{data=JSON.parse(text);}catch{data=text;}
  if(!r.ok) throw new Error(`HTTP ${r.status}: ${String(text).slice(0,300)}`);
  return data;
}
export function googleAuthUrl({clientId,redirectUri}){
  const p=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:"code",
    access_type:"offline",prompt:"consent",
    scope:"https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.readonly"});
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}
export async function googleExchangeCode(fields,code,redirectUri,fetchImpl=fetch){
  return req(fetchImpl,"https://oauth2.googleapis.com/token",{method:"POST",
    headers:{"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({code,client_id:fields.clientId,client_secret:fields.clientSecret,
      redirect_uri:redirectUri,grant_type:"authorization_code"})});
}
export async function runConnector(store,id,action,params={},fetchImpl=fetch){
  const def=connectorDef(id); if(!def) throw new Error(`Unknown connector ${id}`);
  if(!def.actions.includes(action)) throw new Error(`Unknown action ${action} for ${id}`);
  const s=store.data.connectors?.[id]||{fields:{}}; const f=s.fields||{};
  const J=(o)=>({method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(o)});
  if(id==="rss"){
    const url=params.url; if(!url) throw new Error("url is required");
    await assertPublicUrl(url,{resolveDns:fetchImpl===fetch});
    const text=await req(fetchImpl,url,{headers:{"user-agent":"AllBot/0.2"}});
    if(action==="fetch_url") return {url,text:htmlToText(String(text)).slice(0,12000)};
    const items=[...String(text).matchAll(/<item[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g)]
      .slice(0,20).map(m=>({title:decode(m[1].trim()),link:m[2].trim()}));
    return {url,items};
  }
  if(id==="github"){ need(s,"token");
    const h={authorization:`Bearer ${f.token}`,accept:"application/vnd.github+json","user-agent":"AllBot"};
    if(action==="me") return req(fetchImpl,"https://api.github.com/user",{headers:h});
    if(action==="repos") return req(fetchImpl,"https://api.github.com/user/repos?per_page=30&sort=updated",{headers:h});
    if(action==="issues") return req(fetchImpl,`https://api.github.com/repos/${String(params.repo||"").split("/").map(encodeURIComponent).join("/")}/issues?per_page=30`,{headers:h});
    return req(fetchImpl,`https://api.github.com/repos/${String(params.repo||"").split("/").map(encodeURIComponent).join("/")}/issues`,
      {method:"POST",headers:{...h,"content-type":"application/json"},
       body:JSON.stringify({title:params.title,body:params.body||""})});
  }
  if(id==="telegram"){ need(s,"token");
    const base=`https://api.telegram.org/bot${f.token}`;
    if(action==="me") return req(fetchImpl,`${base}/getMe`);
    return req(fetchImpl,`${base}/sendMessage`,J({chat_id:params.chatId||f.chatId,text:params.text}));
  }
  if(id==="webhook"){ need(s,"url"); await assertPublicUrl(f.url,{resolveDns:fetchImpl===fetch});
    return req(fetchImpl,f.url,{method:"POST",
      headers:{"content-type":"application/json",...(f.secret?{"x-allbot-secret":f.secret}:{})},
      body:JSON.stringify(params.payload??params)});
  }
  if(id==="google"){ need(s,"accessToken");
    const h={authorization:`Bearer ${f.accessToken}`};
    if(action==="gmail_list") return req(fetchImpl,`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${params.max||10}`,{headers:h});
    if(action==="calendar_list") return req(fetchImpl,"https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&orderBy=startTime&singleEvents=true",{headers:h});
    return req(fetchImpl,"https://www.googleapis.com/drive/v3/files?pageSize=20&fields=files(id,name,mimeType,modifiedTime)",{headers:h});
  }
  if(id==="whatsapp"){ need(s,"token","phoneNumberId");
    return req(fetchImpl,`https://graph.facebook.com/v21.0/${f.phoneNumberId}/messages`,
      {method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${f.token}`},
       body:JSON.stringify({messaging_product:"whatsapp",to:params.to,type:"text",text:{body:params.text}})});
  }
  if(id==="zernio"){ need(s,"token");
    const h={authorization:`Bearer ${f.token}`,"content-type":"application/json"};
    if(action==="accounts") return req(fetchImpl,"https://zernio.com/api/v1/accounts",{headers:h});
    if(action==="posts") return req(fetchImpl,"https://zernio.com/api/v1/posts",{headers:h});
    return req(fetchImpl,"https://zernio.com/api/v1/posts",{method:"POST",headers:h,body:JSON.stringify(params)});
  }
  throw new Error("unreachable");
}
const decode=(s)=>s.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'");
export function htmlToText(html){
  return decode(String(html).replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
    .replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
}
export async function browseUrl(url,fetchImpl=fetch){
  await assertPublicUrl(url,{resolveDns:fetchImpl===fetch});
  const html=await req(fetchImpl,url,{headers:{"user-agent":"AllBot Browser Agent"}});
  const title=(String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||"";
  const links=[...String(html).matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].slice(0,30)
    .map(m=>({href:new URL(m[1],url).href,text:htmlToText(m[2]).slice(0,120)}));
  const forms=[...String(html).matchAll(/<form\b([^>]*)>/gi)].map(m=>{
    const attrs=m[1];
    const action=(attrs.match(/action="([^"]*)"/i)||[])[1]||url;
    const method=((attrs.match(/method="([^"]*)"/i)||[])[1]||"get").toLowerCase();
    return {action:new URL(action,url).href,method};});
  return {url,title:decode(title.trim()),text:htmlToText(html).slice(0,12000),links,forms,
    screenshot:await screenshot(url)};
}
async function screenshot(url){
  const bin=["chromium","chromium-browser","google-chrome","chrome"].find(b=>spawnSync("which",[b]).status===0);
  if(!bin) return null;
  const path=join(ROOT,"data",`shot-${randomUUID().slice(0,8)}.png`);
  return new Promise((resolve)=>{
    const c=spawn(bin,["--headless","--disable-gpu","--no-sandbox",`--screenshot=${path}`,"--window-size=1280,900",url],{stdio:"ignore"});
    const t=setTimeout(()=>{c.kill("SIGKILL");resolve(null);},20000);
    c.on("close",()=>{clearTimeout(t);resolve(existsSync(path)?path:null);});
    c.on("error",()=>{clearTimeout(t);resolve(null);});
  });
}
export async function submitForm({action,method="post",fields={}},fetchImpl=fetch){
  await assertPublicUrl(action,{resolveDns:fetchImpl===fetch});
  const body=new URLSearchParams(fields);
  const url=method.toLowerCase()==="get"?`${action}?${body}`:action;
  const text=await req(fetchImpl,url,method.toLowerCase()==="get"?{}:
    {method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
  return {ok:true,text:htmlToText(String(text)).slice(0,4000)};
}
export const SAFE_COMMANDS={
  date:{cmd:"date",args:[],label:"Date/time"},
  whoami:{cmd:"whoami",args:[],label:"Current user"},
  hostname:{cmd:"hostname",args:[],label:"Hostname"},
  disk:{cmd:"df",args:["-h"],label:"Disk usage"},
  memory:{cmd:"free",args:["-h"],label:"Memory"},
  uptime:{cmd:"uptime",args:[],label:"Uptime"},
  "git-status":{cmd:"git",args:["status","--short"],label:"Git status (bot workspace)"},
  "list-files":{cmd:"ls",args:["-la"],label:"List bot workspace"},
};
export function runComputer(name,{cwd,approved}={}){
  const def=SAFE_COMMANDS[name];
  if(!def) throw new Error(`Command not in safe list: ${name}. Allowed: ${Object.keys(SAFE_COMMANDS).join(", ")}`);
  if(!approved) throw new Error("Approval required for computer control");
  const r=spawnSync(def.cmd,def.args,{cwd:cwd||ROOT,timeout:15000,encoding:"utf8",shell:false});
  return {command:name,exitCode:r.status,output:String(r.stdout||r.stderr||"").slice(0,8000)};
}
export function loadSkills(root=ROOT,options={}){
  const dir=join(root,"skills"); const out=[];
  if(existsSync(dir)) for(const name of readdirSync(dir,{withFileTypes:true}).filter(d=>d.isDirectory())){
    const metaPath=join(dir,name.name,"skill.json"), mdPath=join(dir,name.name,"SKILL.md");
    if(!existsSync(metaPath)) continue;
    try{const meta=JSON.parse(readFileSync(metaPath,"utf8"));
      out.push({...meta,installed:false,scripts:[],requiresApproval:false,
        prompt:existsSync(mdPath)?readFileSync(mdPath,"utf8"):""});
    }catch{}
  }
  // Skills installed from GitHub live outside the repo (skills-installed/).
  try{
    const {loadInstalledSkills}=skillInstallModule;
    for(const s of loadInstalledSkills(options))
      if(!out.some(x=>x.id===s.id)) out.push(s);
  }catch{}
  return out;
}
export function skillPrompt(bot,skills){
  const active=skills.filter(s=>(bot.skills||[]).includes(s.id));
  return active.length?`\nActive skills:\n${active.map(s=>`## ${s.name}\n${s.prompt}`).join("\n")}`:"";
}
export function exportBackup({config,store,histories}){
  return {app:"allbot",version:1,exportedAt:new Date().toISOString(),
    bots:config.bots,memory:store.data.memory,schedules:store.data.schedules,
    groups:store.data.groups,settings:store.data.settings,histories};
}
export function importBackup(data){
  if(data?.app!=="allbot") throw new Error("Not an AllBot backup");
  const clean=(x)=>JSON.parse(JSON.stringify(x??null));
  // Never import executable bot fields: args/env/workspace are stripped;
  // server re-validates bots through botFromInput and forces workspace.
  const bots=(Array.isArray(data.bots)?data.bots:[]).slice(0,50).map((b)=>({
    id:b?.id,name:b?.name,emoji:b?.emoji,icon:b?.icon,engine:b?.engine,model:b?.model,
    role:b?.role,fallbacks:Array.isArray(b?.fallbacks)?b.fallbacks:[],
    skills:Array.isArray(b?.skills)?b.skills:[],visibility:b?.visibility}));
  const histories={};
  for(const [k,v] of Object.entries(data.histories||{}))
    if(/^[a-z0-9-]+$/.test(k)&&Array.isArray(v)) histories[k]=clean(v).slice(-500);
  return {bots,memory:clean(data.memory||[]).slice?.(0,500)||[],
    schedules:clean(data.schedules||[]),groups:clean(data.groups||[]),
    settings:clean(data.settings||{}),histories};
}
export async function runWithFallback(bot,prompt,runner,log=()=>{}){
  const engines=[bot.engine,...(bot.fallbacks||[]).filter(e=>e&&e!==bot.engine)];
  let last;
  for(const engine of engines){
    try{return {text:await runner({...bot,engine},prompt),engine};}
    catch(e){last=e;log({at:new Date().toISOString(),botId:bot.id,from:engine,error:e.message});}
  }
  throw last||new Error("No engine available");
}
export function vapidConfig(env=process.env){
  return {publicKey:env.VAPID_PUBLIC_KEY||"",privateKey:env.VAPID_PRIVATE_KEY||"",
    subject:env.VAPID_SUBJECT||"mailto:allbot@localhost"};
}
const b64url=(b)=>Buffer.from(b).toString("base64url");
export async function sendWebPush(store,title,body,fetchImpl=fetch,env=process.env){
  const v=vapidConfig(env); const subs=store.data.pushSubs||[];
  if(!v.publicKey||!v.privateKey) return {sent:0,note:"VAPID keys not configured; in-app notifications only"};
  let sent=0; const results=[];
  for(const sub of subs){
    try{
      const aud=new URL(sub.endpoint).origin;
      const header=b64url(JSON.stringify({typ:"JWT",alg:"ES256"}));
      const payload=b64url(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+3600,sub:v.subject}));
      const signer=createSign("SHA256"); signer.update(`${header}.${payload}`);
      const sig=signer.sign({key:v.privateKey,dsaEncoding:"ieee-p1363"});
      const jwt=`${header}.${payload}.${b64url(sig)}`;
      const r=await fetchImpl(sub.endpoint,{method:"POST",headers:{
        authorization:`vapid t=${jwt}, k=${v.publicKey}`,TTL:"3600","content-type":"application/json"},
        body:JSON.stringify({title,body})});
      results.push(r.status); if(r.ok) sent++;
    }catch(e){results.push(e.message);}
  }
  return {sent,total:subs.length,results,
    note:"Payload encryption depends on push service; service worker also shows in-app notifications"};
}
export async function checkUpdate(currentVersion,fetchImpl=fetch){
  const data=await req(fetchImpl,"https://api.github.com/repos/Corporationakht/AllBot/releases/latest",
    {headers:{"user-agent":"AllBot"}}).catch(e=>({error:e.message}));
  if(data.error) return {current:currentVersion,latest:null,updateAvailable:false,note:data.error};
  const latest=String(data.tag_name||"").replace(/^v/,"");
  const cmp=(a,b)=>a.split(".").map(Number).reduce((acc,n,i)=>acc||n-(b.split(".").map(Number)[i]||0),0);
  return {current:currentVersion,latest,updateAvailable:cmp(latest,currentVersion)>0,
    url:data.html_url,name:data.name};
}
