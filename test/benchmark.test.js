import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PNG} from 'pngjs';
import {benchmarkCases,benchmarkInit,benchmarkRegister,benchmarkPacket,benchmarkReview,benchmarkReport} from '../src/benchmark.js';
const cli=fileURLToPath(new URL('../bin/designflow.js',import.meta.url));
const base='.designflow-benchmark';
const fixtureEvidence='Synthetic test observation only; not a real reviewer score.';
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'df-benchmark-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(rel,v)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,Buffer.isBuffer(v)?v:JSON.stringify(v));};
  const get=rel=>JSON.parse(fs.readFileSync(path.join(root,rel),'utf8'));
  benchmarkInit(root,'paios');
  const c=get(base+'/study.json');
  const configure=()=>{c.controls={model:'fixture model',stack:'html',contentFixture:'Identical fixture data',allowedTools:'Local fixture generator',environment:'Test generated PNGs, not actual browser',timeBudgetMinutes:30};put(base+'/study.json',c);};
  function run(variant,elapsed=20){
    const screenshots=c.case.screens.flatMap(screen=>c.viewports.map(({width,height})=>{
      const p=new PNG({width,height});p.data.fill(variant==='baseline'?100:200);
      const rel='captures/'+variant+'/'+screen+'-'+width+'.png';put(rel,PNG.sync.write(p));
      return {screen,width,path:rel};
    }));
    const rel=variant+'.json';put(rel,{version:1,elapsedMinutes:elapsed,humanMinutes:5,toolCalls:null,notes:fixtureEvidence,screenshots});
    return rel;
  }
  function review(id,baseline=2,designflow=4){
    const v=get(base+'/review-packet/review-template.json'),mapping=get(base+'/packet.json').mapping;
    v.reviewer=id;v.preference=mapping.A==='designflow'?'A':'B';v.reason=fixtureEvidence;
    for(const side of ['A','B'])for(const key of Object.keys(v.scores[side]))v.scores[side][key]={score:mapping[side]==='designflow'?designflow:baseline,evidence:fixtureEvidence};
    v.blockers[mapping.A==='baseline'?'A':'B']=[fixtureEvidence];put(id+'.json',v);return id+'.json';
  }
  return {root,c,put,get,configure,run,review};
}
test('five project-inspired cases are available without initializing a design workflow',t=>{
  const f=fixture(t);assert.equal(benchmarkCases().length,5);
  assert.equal(benchmarkReport(f.root).status,'awaiting-controls');
  assert.throws(()=>benchmarkInit(f.root,'nativeai'),/EEXIST/);
  const r=spawnSync(process.execPath,[cli,'benchmark','cases'],{cwd:f.root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).length,5);
  assert.equal(fs.existsSync(path.join(f.root,'.designflow')),false);
});
test('paired report remains pending until three blinded reviews; reports scores, preference, blockers and time separately',t=>{
  const f=fixture(t);f.configure();assert.equal(benchmarkReport(f.root).status,'awaiting-runs');
  benchmarkRegister(f.root,'baseline',f.run('baseline'));benchmarkRegister(f.root,'designflow',f.run('designflow',31));
  assert.equal(benchmarkReport(f.root).status,'awaiting-packet');
  const p=benchmarkPacket(f.root);assert.equal(benchmarkPacket(f.root).packetId,p.packetId);
  assert.equal(fs.existsSync(path.join(f.root,base,'review-packet','packet.json')),false);
  benchmarkReview(f.root,f.review('reviewer-one'));benchmarkReview(f.root,f.review('reviewer-two',3,4));
  assert.equal(benchmarkReport(f.root).status,'awaiting-reviewers');assert.equal(benchmarkReport(f.root).overall,undefined);
  assert.throws(()=>benchmarkReview(f.root,'reviewer-one.json'),/EEXIST/);
  benchmarkReview(f.root,f.review('reviewer-three',4,3));
  const report=benchmarkReport(f.root);assert.equal(report.status,'reviewed');assert.equal(report.reviewers,3);
  assert.deepEqual(report.overall,{baseline:3,designflow:3.67});assert.equal(report.pairedDelta,.67);
  assert.deepEqual(report.preferences,{baseline:0,designflow:3,tie:0});
  assert.equal(report.blockers.baseline.length,3);assert.equal(report.budgetMatched,false);assert.match(report.interpretation,/Protocol deviation/);
});
test('incomplete, invalid and altered evidence is rejected and cannot silently replace a run',t=>{
  const f=fixture(t);f.configure();
  const a=f.run('baseline'),b=f.get(a);b.screenshots.pop();f.put('incomplete.json',b);
  assert.throws(()=>benchmarkRegister(f.root,'baseline','incomplete.json'),/exact screenshot coverage/);
  b.screenshots.push({screen:'inbox',width:1440,path:'captures/baseline/inbox-390.png'});f.put('bad-size.json',b);
  assert.throws(()=>benchmarkRegister(f.root,'baseline','bad-size.json'),/exact 1440x900/);
  assert.throws(()=>benchmarkRegister(f.root,'baseline','../outside.json'),/escapes project/);
  benchmarkRegister(f.root,'baseline',a);assert.throws(()=>benchmarkRegister(f.root,'baseline',a),/already registered/);
  benchmarkRegister(f.root,'designflow',f.run('designflow'));benchmarkPacket(f.root);
  const r=f.review('bad-review'),v=f.get(r);v.scores.A.color.score=6;f.put(r,v);
  assert.throws(()=>benchmarkReview(f.root,r),/Score 1–5/);
  v.scores.A.color.score=4;v.packetId='other';f.put(r,v);assert.throws(()=>benchmarkReview(f.root,r),/Invalid review/);
  const file=base+'/review-packet/A/today-390.png';f.put(file,Buffer.from('not a png'));
  assert.throws(()=>benchmarkReport(f.root),/PNG/);
});
test('changed study controls invalidate registration and verified packet',t=>{
  const f=fixture(t);f.configure();benchmarkRegister(f.root,'baseline',f.run('baseline'));
  f.c.controls.timeBudgetMinutes=40;f.put(base+'/study.json',f.c);
  assert.throws(()=>benchmarkReport(f.root),/protocol changed/);
});
