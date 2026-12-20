import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateConfig } from "../src/config.mjs";
import { createAllBotServer } from "../src/server.mjs";
import { htmlToText, runWithFallback, exportBackup, importBackup, loadSkills } from "../src/platform.mjs";

const team = () => validateConfig({ bots: [
  { id:"chief", name:"Chief", engine:"mock", role:"Chief.", fallbacks:["mock"] },
  { id:"research", name:"Research", engine:"mock", role:"Research." },
]});
async function withServer(fn){
  const dir=mkdtempSync(join(tmpdir(),"allbot-plat-"));
  const fetchImpl=async(url,opts={})=>{
    const u=String(url);
    const reply=(body,status=200)=>({ok:status<300,status,text:async()=>typeof body==="string"?body:JSON.stringify(body)});
    if(u.includes("api.github.com/user")) return reply({login:"octo"});
    if(u.includes("api.telegram.org")) return reply({ok:true,result:{username:"allbot"}});
    if(u.includes("zernio.com")) return reply({accounts:[]});
    if(u.includes("gmail.googleapis.com")) return reply({messages:[{id:"1"}]});
    if(u.includes("releases/latest")) return reply({tag_name:"v9.9.9",html_url:"https://example.com",name:"x"});
    if(u.includes("example.com/feed")) return reply("<rss><channel><item><title>Hello</title><link>https://example.com/a</link></item></channel></rss>");
    if(u.includes("example.com")) return reply("<html><head><title>Ex</title></head><body><h1>Hi</h1><a href='/x'>X</a><form action='/go' method='post'></form></body></html>");
    return reply({ok:true,echo:opts.body||null});
  };
  const server=createAllBotServer(team(),{configPath:join(dir,"config.json"),dataDir:dir,fetchImpl,version:"0.2.0"});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(path,method="GET",body)=>{const res=await fetch(base+path,{method,
    headers:{"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:res.status,text:await res.text()};};
  const json=async(...a)=>{const r=await call(...a);return {...r,data:JSON.parse(r.text||"{}")};};
  try{await fn({call,json});}finally{server.close();}
}

test("platform helpers: html, fallback, backup, skills", async () => {
  assert.equal(htmlToText("<p>Hi <b>there</b></p>"), "Hi there");
  const logs=[];
  const out=await runWithFallback({id:"chief",engine:"bad",fallbacks:["mock"]},"hi",
    async(bot)=>{if(bot.engine==="bad")throw new Error("quota");return "ok";},e=>logs.push(e));
  assert.equal(out.engine,"mock"); assert.equal(logs.length,1);
  const backup=exportBackup({config:{bots:[]},store:{data:{memory:[],schedules:[],groups:[],settings:{}}},histories:{}});
  assert.equal(importBackup(backup).bots.length,0);
  assert.throws(()=>importBackup({app:"nope"}));
  assert.ok(loadSkills().length>=5);
});

test("connectors, browser, computer approval, skills, onboarding", async () => {
  await withServer(async ({json,call})=>{
    const list=await json("/api/connectors");
    assert.ok(list.data.length>=7);
    await json("/api/connectors/github",{method:"POST"}).catch(()=>{});
    let r=await json("/api/connectors/github","POST",{fields:{token:"secret-token"}});
    assert.equal(r.data.connected,true);
    assert.ok(!JSON.stringify(r.data).includes("secret-token"));
    r=await json("/api/connectors/github/run","POST",{action:"me"});
    assert.equal(r.data.result.login,"octo");
    r=await json("/api/connectors/telegram/run","POST",{action:"send_message",params:{text:"hi"}});
    assert.equal(r.status,202); assert.equal(r.data.approvalRequired,true);
    r=await json("/api/connectors/rss/run","POST",{action:"fetch_feed",params:{url:"https://example.com/feed"}});
    assert.equal(r.data.result.items[0].title,"Hello");
    r=await json("/api/browser/open","POST",{url:"https://example.com"});
    assert.equal(r.data.title,"Ex"); assert.equal(r.data.forms.length,1);
    r=await json("/api/browser/form","POST",{action:"https://example.com/go",method:"post",fields:{q:"x"}});
    assert.equal(r.status,202);
    r=await json("/api/computer/run","POST",{command:"disk"});
    assert.equal(r.status,202);
    r=await json("/api/computer/run","POST",{command:"disk",approved:true});
    assert.equal(r.status,202); // approved:true alone never self-approves
    await json(`/api/approvals/${r.data.approval.id}/decide`,"POST",{decision:"approved"});
    r=await json("/api/computer/run","POST",{command:"disk",approvalId:r.data.approval.id});
    assert.match(r.data.output,/Filesystem|Size|\//);
    r=await json("/api/computer/run","POST",{command:"rm-rf"});
    await json(`/api/approvals/${r.data.approval.id}/decide`,"POST",{decision:"approved"});
    r=await json("/api/computer/run","POST",{command:"rm-rf",approvalId:r.data.approval.id});
    assert.equal(r.status,400);
    const skills=await json("/api/skills");
    assert.ok(skills.data.length>=5);
    r=await json("/api/bots/chief/skills","POST",{skills:[skills.data[0].id]});
    assert.deepEqual(r.data.skills,[skills.data[0].id]);
    r=await json("/api/onboarding","POST",{done:true,step:3});
    assert.equal(r.data.done,true);
    const chat=await call("/api/bots/chief/chat","POST",{message:"/browse https://example.com"});
    assert.match(chat.text,/Ex/);
  });
});

test("backup export/import, push, update check, fallback log", async () => {
  await withServer(async ({json})=>{
    await json("/api/memory","POST",{text:"likes tea"});
    const backup=await json("/api/backup/export");
    assert.equal(backup.data.app,"allbot");
    assert.ok(!JSON.stringify(backup.data).includes("secret-token"));
    const imported=await json("/api/backup/import","POST",backup.data);
    assert.equal(imported.data.ok,true);
    let r=await json("/api/push/config");
    assert.equal(r.data.subscriptions,0);
    r=await json("/api/push/subscribe","POST",{endpoint:"https://push.example/x",keys:{}});
    assert.equal(r.status,201);
    r=await json("/api/push/test","POST",{});
    assert.ok("sent" in r.data);
    r=await json("/api/update-check");
    assert.equal(r.data.updateAvailable,true);
    r=await json("/api/fallbacks");
    assert.ok(Array.isArray(r.data));
    r=await json("/api/audit");
    assert.ok(Array.isArray(r.data));
  });
});
