import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {init,context,stageHash,record,status,writeJSON,newCycle} from '../src/workflow.js';
import {activeProfile,listProfiles,activateIntelligence,creativeAssessment,directionAssessment} from '../src/intelligence.js';
import {scan} from '../src/anti-slop.js';
function fixture(t,profile='general'){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-intelligence-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const ctx=init(root,{referenceMode:'optional',profile});
  const put=(rel,v)=>{let p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v));};
  const brief=()=>put('.designflow/creative-brief.json',{...Object.fromEntries(['audience','primaryTask','brandEvidence','visualObjective','contentStrategy','constraints','antiGenericStrategy'].map(k=>[k,'Synthetic product research evidence for '+k])),states:Object.fromEntries(activeProfile(ctx).requiredStates.map(k=>[k,{status:'planned',evidence:'Synthetic fixture expected state '+k}]))});
  const direction=(id,meta={},html='<main><h1>'+id+'</h1></main>')=>{
    put('.designflow/directions/'+id+'/index.html',html);put('.designflow/directions/'+id+'/rationale.md','Test rationale for '+id);
    put('.designflow/directions/'+id+'/direction.json',{...Object.fromEntries(['layout','palette','typography','density','visualAnchor','tradeoffs'].map(k=>[k,'Concept '+id+' with distinct '+k])),...meta});
  };
  return {root,ctx,put,brief,direction};
}
test('profiles are available and have valid references and thresholds',t=>{
  assert.equal(listProfiles().length,11);
  const f=fixture(t,'civic-tech');const p=activeProfile(f.ctx);
  assert.equal(p.id,'civic-tech');assert.ok(p.requiredStates.includes('offline'));assert.ok(p.references.some(r=>r.id==='govuk'));
  assert.throws(()=>init(f.root,{profile:'invalid'}),/Unknown design profile/);
});
test('creative brief and profile-specific states must be addressed',t=>{
  const f=fixture(t,'healthcare');assert.equal(creativeAssessment(f.ctx).pass,false);
  f.brief();assert.equal(creativeAssessment(f.ctx).pass,true);
  const p=path.join(f.ctx.base,'creative-brief.json'),data=JSON.parse(fs.readFileSync(p));delete data.states['help-unavailable'];writeJSON(p,data);
  assert.match(creativeAssessment(f.ctx).issues.join(' '),/help-unavailable/);
});
test('direction diversity refuses duplicate HTML and color-only variations',t=>{
  const f=fixture(t);f.brief();f.direction('a');f.direction('b');f.direction('c');
  assert.equal(directionAssessment(f.ctx).pass,true);
  const meta=JSON.parse(fs.readFileSync(path.join(f.ctx.base,'directions/a/direction.json')));
  f.direction('b',{...meta,palette:'Different blue palette'},'<main><h1>Different</h1></main>');
  assert.equal(directionAssessment(f.ctx).pass,false);assert.match(directionAssessment(f.ctx).issues.join(' '),/at least two/);
  f.direction('b',{},'<main><h1>a</h1></main>');assert.match(directionAssessment(f.ctx).issues.join(' '),/duplicate HTML/);
});
test('profile changes invalidate approved direction and preserve research',t=>{
  const f=fixture(t);f.brief();for(const id of ['a','b','c'])f.direction(id);
  for(const file of ['brief','research','references'])f.put('.designflow/'+file+'.md','Preserved research evidence');
  record(f.ctx,'direction',{hash:stageHash(f.ctx,'direction'),reviewer:'Synthetic regression fixture only',selected:'a'});
  assert.equal(status(f.ctx)[0].status,'approved');
  activateIntelligence(f.ctx,'ai-assistant');
  assert.equal(status(context(f.root))[0].status,'stale');
  assert.equal(fs.readFileSync(path.join(f.ctx.base,'research.md'),'utf8'),'Preserved research evidence');
  assert.equal(activeProfile(context(f.root)).id,'ai-assistant');
});
test('scanner reports profile-scoped color, effects, zoom and motion signals',t=>{
  const f=fixture(t,'civic-tech');
  f.direction('a',{},'<meta name="viewport" content="width=device-width,user-scalable=no"><div class="bg-gradient-to-r from-purple-500 to-blue-500 rounded-3xl shadow-2xl backdrop-blur-sm animate-spin"><button class="outline-none">Learn more</button></div>');
  f.direction('b',{},'<style>p{font-family:Georgia;color:#123456}</style>');
  let r=scan(f.ctx,['.designflow/directions']);
  assert.equal(r.pass,false);for(const id of ['zoom-restriction','template-gradient','repetitive-utility','unreduced-motion','generic-control','focus-suppression'])assert.ok(r.findings.some(x=>x.rule===id),id);
  assert.equal(r.metrics.length,2);assert.equal(r.metrics.find(x=>x.scope==='direction:b').fontFamilies[0],'georgia');
  const rules=JSON.parse(fs.readFileSync(path.join(f.ctx.base,'rules.json')));rules.exceptions=[{rule:'zoom-restriction',file:'.designflow/directions/a/index.html',line:1,reason:'Synthetic regression test waiver only'}];writeJSON(path.join(f.ctx.base,'rules.json'),rules);
  r=scan(f.ctx,['.designflow/directions']);assert.equal(r.pass,true);assert.equal(r.waivers.length,1);
});
test('font metrics do not combine distinct directions',t=>{
  const f=fixture(t);
  f.direction('a',{},'<style>p{font-family:Georgia}h1{font-family:Arial}</style>');
  f.direction('b',{},'<style>p{font-family:Verdana}h1{font-family:Tahoma}</style>');
  const r=scan(f.ctx,['.designflow/directions']);assert.equal(r.findings.some(x=>x.rule==='font-count'),false);
});
test('new cycle resets creative brief without changing selected profile',t=>{
  const f=fixture(t,'education');f.brief();newCycle(f.ctx);
  assert.equal(activeProfile(context(f.root)).id,'education');assert.equal(creativeAssessment(context(f.root)).pass,false);
});
test('CLI lists profiles without initialized project and supports upgrade',t=>{
  const f=fixture(t);const cli=fileURLToPath(new URL('../bin/designflow.js',import.meta.url));
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:f.root,encoding:'utf8'});
  assert.equal(JSON.parse(run('profiles').stdout).length,11);
  assert.equal(run('upgrade','--profile','enterprise-saas').status,0);
  assert.equal(JSON.parse(run('intelligence').stdout).id,'enterprise-saas');
});
test('external local styles differentiate otherwise identical markup, missing directions fail',t=>{
  const f=fixture(t);f.brief();assert.equal(directionAssessment(f.ctx).pass,false);
  for(const slug of ['a','b','c']){
    f.direction(slug,{},'<link rel="stylesheet" href="styles.css"><main><h1>Same task</h1></main>');
    f.put('.designflow/directions/'+slug+'/styles.css','main { display: '+({a:'grid',b:'flex',c:'block'}[slug])+'; }');
  }
  assert.equal(directionAssessment(f.ctx).pass,true);
});
test('source scan exposes background values and literal color drift',t=>{
  const f=fixture(t);
  f.put('.designflow/tokens.json',{colors:{surface:'#ffffff',text:'#000000'}});
  f.put('src/index.html','<style>body{background:#f5f5f5;color:#000; } .panel{background:var(--surface)}</style>');
  const r=scan(f.ctx,['src']);assert.deepEqual(r.metrics[0].backgroundValues,['#f5f5f5','var(--surface)']);
  assert.equal(r.findings.filter(x=>x.rule==='unapproved-color').length,1);
});
