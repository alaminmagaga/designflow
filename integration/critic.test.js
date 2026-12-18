import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {fixture} from '../test/studio-fixture.js';
import {enableCritic,captureCritic,criticAssessment,loadCritic,criticPrompt,ollamaCritic,criticHistory} from '../src/critic.js';
import {pipelineRun} from '../src/orchestrator.js';
import {stageHash,record,context,writeJSON} from '../src/workflow.js';
import {studio} from '../src/studio.js';
const repo=fileURLToPath(new URL('../',import.meta.url));
const read=(f,p)=>JSON.parse(fs.readFileSync(path.join(f.root,p)));
const finish=(f,stage)=>{
  const c=loadCritic(f.c,stage),r=read(f,c.dir+'/review.json');
  for(const p of r.pages){p.status='reviewed';p.notes='Synthetic fixture: visual content and sizing inspected by browser test.';}
  for(const x of r.findings){x.decision='accepted-tradeoff';x.reason='Synthetic fixture; deliberate sparse content for browser regression.';}
  r.revisionSummary='Synthetic integration fixture only, not actual human approval.';
  f.put(c.dir+'/review.json',r);
};
test('live critic detects overflow, blocks external requests, recaptures, renders Studio, and compares specification', {timeout:120000},async t=>{
  const f=fixture(t);f.populate();fs.symlinkSync(path.join(repo,'node_modules'),path.join(f.root,'node_modules'),'junction');f.put('package.json',{private:true});
  f.c.config.sourcePaths=['src'];writeJSON(path.join(f.c.base,'config.json'),f.c.config);
  enableCritic(f.c);
  let calls=0;
  const outside=http.createServer((req,res)=>{calls++;res.end('private local service');});
  await new Promise(r=>outside.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>outside.close(r)));
  const original=fs.readFileSync(path.join(f.root,'.designflow/directions/a/index.html'),'utf8');
  f.put('.designflow/directions/a/index.html',original.replace('</body>','<div style="width:2200px">Overflow fixture</div><script>fetch("http://127.0.0.1:'+outside.address().port+'/").catch(()=>{});</script></body>'));
  const first=await captureCritic(f.c,'direction');assert.equal(first.pages,9);assert.ok(first.findings.some(x=>x.rule==='horizontal-overflow'));assert.equal(calls,0);
  finish(f,'direction');assert.equal(criticAssessment(f.c,'direction').pass,false);
  f.put('.designflow/directions/a/index.html',original);
  const orchestrated=await pipelineRun(f.c,{capture:true});assert.deepEqual(orchestrated.actions,[{id:'critic-capture',stage:'direction',status:'completed'}]);assert.equal(orchestrated.next.id,'critic-review');assert.deepEqual((await pipelineRun(f.c,{capture:true})).actions,[]);const second=loadCritic(f.c,'direction');assert.notEqual(second.captureId,first.captureId);assert.equal(criticHistory(f.c,'direction').runs.length,2);finish(f,'direction');
  assert.equal(criticAssessment(f.c,'direction').pass,true,criticAssessment(f.c,'direction').issues.join('; '));
  const server=studio(f.root,0);await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port;
  const screenshot=await fetch(base+'/critic-image/direction/capture-0-390.png');assert.equal(screenshot.status,200);assert.equal(screenshot.headers.get('content-type'),'image/png');
  assert.equal((await fetch(base+'/critic-image/direction/manifest.json')).status,404);
  const browser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.goto(base);
    await page.getByRole('heading',{name:'Rendered design critique'}).waitFor();
    assert.equal(await page.locator('img[src^="/critic-image/"]').count(),3);
    await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  }finally{await browser.close();}
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic fixture',selected:'a'});
  f.put('.designflow/prototype/index.html',original);
  const spec=await captureCritic(f.c,'specification');assert.equal(spec.pages,3);
  const plan=criticPrompt(f.c,'specification');assert.ok(plan.pages.every(p=>p.comparisonPath?.includes(second.captureId)));
  // Real HTTP adapter with a mock model service, not a real inference claim.
  const requests=[];
  const mock=http.createServer(async(req,res)=>{let body='';for await(const b of req)body+=b;const value=JSON.parse(body);requests.push(value);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({message:{content:JSON.stringify({notes:'Synthetic model response for transport and schema validation.',findings:[]})}}));});
  await new Promise((resolve,reject)=>{mock.once('error',reject);mock.listen(11434,'127.0.0.1',resolve);});t.after(()=>new Promise(r=>mock.close(r)));
  const imported=await ollamaCritic(f.c,'specification','fixture-vision');
  assert.equal(imported.findings,0);assert.equal(requests.length,3);
  assert.ok(requests.every(r=>r.model==='fixture-vision'&&r.messages[0].images.length===2&&r.format.type==='object'));
  assert.equal(criticAssessment(f.c,'specification').pass,false);
  finish(f,'specification');assert.equal(criticAssessment(f.c,'specification').pass,true);
  assert.deepEqual(Object.keys(context(f.root).state.approvals),['direction']);
});
