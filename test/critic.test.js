import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {PNG} from 'pngjs';
import {fixture} from './studio-fixture.js';
import {enableCritic,pixelMetrics,analyzeCritic,criticAssessment,validateVision,importCritic,criticPrompt,loadCritic} from '../src/critic.js';
import {context,digest,stageHash,newCycle,init} from '../src/workflow.js';
import {sha256} from '../src/trust.js';
const hash=x=>sha256(JSON.stringify(x));
const sourcePaths=['config.json','rules.json','brief.md','research.md','references.md','creative-brief.json','intelligence.json','DESIGN-INTELLIGENCE.md','directions'].map(x=>'.designflow/'+x);
function image(w,h,color){
  const p=new PNG({width:w,height:h});for(let i=0;i<p.data.length;i+=4){p.data[i]=color;p.data[i+1]=255-color;p.data[i+2]=88;p.data[i+3]=255;}return PNG.sync.write(p);
}
const g={text:5,tiny:0,headings:1,actions:1,rounded:0,gradients:0,shadows:0,broken:0,largest:32,median:16,overflow:false,truncated:false};
function synthetic(f,{blocker=false}={}){
  enableCritic(f.c);const pages=[],images=[];
  for(const [i,target] of ['a','b','c'].entries())for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
    const name='capture-'+i+'-'+width+'.png',bytes=image(width,height,80+i*45);
    pages.push({name,target,width,height,sha256:sha256(bytes),geometry:{...g,overflow:blocker&&i===0},pixels:pixelMetrics(bytes)});images.push([name,bytes]);
  }
  const manifest={version:1,stage:'direction',cycle:f.c.state.cycle,inputDigest:digest(f.root,sourcePaths,f.c.config.hashVersion),environment:{browser:'fixture'},pages,findings:analyzeCritic(f.c,pages)};
  const captureId=hash(manifest),dir='.designflow/critic/direction/'+captureId;
  f.put('.designflow/critic/direction/current.json',{captureId});f.put(dir+'/manifest.json',manifest);
  for(const [name,bytes] of images)fs.writeFileSync(path.join(f.root,dir,name),bytes);
  const review={version:1,captureId,pages:pages.map(p=>({name:p.name,status:'reviewed',notes:'Synthetic fixture reviewed composition and visual hierarchy.'})),findings:manifest.findings.map(x=>({id:x.id,decision:'accepted-tradeoff',reason:'Fixture only, this is not evidence of human approval.'})),revisionSummary:'Synthetic review fixture for approval hash tests.'};
  f.put(dir+'/review.json',review);return {manifest,dir,captureId,review};
}
test('pixel analysis and contextual rule findings have concrete evidence and recommendations',t=>{
  const f=fixture(t),p=pixelMetrics(image(100,100,120));
  assert.equal(p.dominantShare,100);assert.equal(p.edgeShare,0);
  assert.throws(()=>pixelMetrics(Buffer.alloc(5)),/Invalid/);
  const findings=analyzeCritic(f.c,[{name:'capture-0-390.png',target:'a',width:390,sha256:'abc',geometry:{...g,tiny:4,overflow:true,rounded:10,gradients:10},pixels:p}]);
  assert.ok(findings.some(x=>x.rule==='horizontal-overflow'&&x.severity==='blocker'));
  assert.ok(findings.some(x=>x.rule==='tiny-text'));assert.ok(findings.every(x=>x.evidence&&x.recommendation));
});
test('critic evidence binds screenshot, source, review and exact capture coverage',t=>{
  const f=fixture(t);f.populate();const s=synthetic(f);
  assert.equal(criticAssessment(f.c,'direction').pass,true);
  const initial=stageHash(f.c,'direction');s.review.revisionSummary+=' Reconsidered the alternatives.';f.put(s.dir+'/review.json',s.review);
  assert.notEqual(stageHash(f.c,'direction'),initial);
  s.review.pages[0].status='draft';f.put(s.dir+'/review.json',s.review);assert.match(criticAssessment(f.c,'direction').issues.join(' '),/Review screenshot/);
  s.review.pages[0].status='reviewed';f.put(s.dir+'/review.json',s.review);
  fs.appendFileSync(path.join(f.root,s.dir,s.manifest.pages[0].name),'tamper');assert.match(criticAssessment(f.c,'direction').issues.join(' '),/screenshot changed/);
  f.put('.designflow/research.md','New research');assert.match(criticAssessment(f.c,'direction').issues.join(' '),/stale/);
  newCycle(context(f.root));assert.equal(fs.existsSync(path.join(f.root,'.designflow/critic')),false);
});
test('measured blockers cannot be waived by editing a disposition',t=>{
  const f=fixture(t);f.populate();synthetic(f,{blocker:true});
  assert.match(criticAssessment(f.c,'direction').issues.join(' '),/Fix and recapture/);
  assert.throws(()=>stageHash(f.c,'direction'),/Fix and recapture/);
});
test('vision import is capture-bound, complete, resets review and never grants approval',t=>{
  const f=fixture(t);f.populate();const s=synthetic(f),prompt=criticPrompt(f.c,'direction');
  assert.equal(prompt.pages.length,9);assert.equal(prompt.captureId,s.captureId);
  const report={version:1,captureId:s.captureId,provider:'external-review',model:'Synthetic vision test',pages:s.manifest.pages.map(p=>({name:p.name,notes:'Primary visual hierarchy is inspected in this fixture only.',findings:[{category:'hierarchy',severity:'high',evidence:'The fixture has limited visible content above the fold.',recommendation:'Use explicit task directions in the primary viewport.'}]}))};
  assert.throws(()=>validateVision(s.manifest,{...report,pages:report.pages.slice(1)}),/cover every/);
  assert.throws(()=>importCritic(f.c,'direction',{...report,captureId:'a'.repeat(64)}),/capture ID/);
  importCritic(f.c,'direction',report);
  const result=criticAssessment(f.c,'direction');assert.equal(result.pass,false);assert.equal(result.findings.filter(f=>f.source==='vision').length,9);
  assert.equal(result.vision.model,report.model);assert.deepEqual(context(f.root).state.approvals,{});
  assert.equal(loadCritic(f.c,'direction').vision.pages.length,9);
});
test('default enables critic; legacy project remains optional until explicit activation',t=>{
  const f=fixture(t);assert.equal(criticAssessment(f.c,'direction').enabled,false);
  const root=path.join(f.root,'fresh');fs.mkdirSync(root);
  const c=init(root);assert.equal(c.config.criticVersion,1);assert.equal(criticAssessment(c,'direction').pass,false);
});
