import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PNG} from 'pngjs';
import {fixture} from './studio-fixture.js';
import {context,stageHash,record,status,newCycle} from '../src/workflow.js';
import {sha256} from '../src/trust.js';
import {validateStage} from '../src/quality.js';
import {referenceCatalog,discoverReferences,referencePlan,initReferenceBoard,rebaseReferenceBoard,referenceAssessment} from '../src/references.js';
import {studio} from '../src/studio.js';
const boardRel='.designflow/reference-board.json';
function completed(t){
  const f=fixture(t);f.populate();
  initReferenceBoard(f.c,'forms layout typography',8);
  const board=JSON.parse(fs.readFileSync(path.join(f.root,boardRel)));
  for(const r of board.entries){
    r.status='reviewed';r.accessedOn='2026-01-01';
    r.observation='Synthetic fixture observation '+r.id+' of a visual hierarchy, not actual research.';
    r.application='Apply a task-focused original hierarchy for this fictional project.';
    r.departure='Use distinct fictional layout, colors, and original typography rather than replicating.';
  }
  board.synthesis=Object.fromEntries(['layout','palette','typography','interaction','originality'].map(k=>[k,'Synthetic project-specific synthesis for '+k+'; not human research.']));
  f.put(boardRel,board);
  for(const slug of ['a','b','c']){
    const rel='.designflow/directions/'+slug+'/direction.json',meta=JSON.parse(fs.readFileSync(path.join(f.root,rel)));
    f.put(rel,{...meta,referenceIds:board.entries.slice(0,2).map(r=>r.id),originality:'Synthetic direction '+slug+' uses a different hierarchy and color arrangement.'});
  }
  const c=context(f.root);
  return {...f,c,board};
}
test('curated sources are unique, diversified and directories excluded from default board ranking',()=>{
  const catalog=referenceCatalog();assert.ok(catalog.length>=20);
  assert.equal(new Set(catalog.map(r=>r.id)).size,catalog.length);
  assert.ok(catalog.every(r=>r.use==='reference-only'&&new URL(r.url).protocol==='https:'));
  const ranked=discoverReferences('climate-geospatial','geospatial map layers',8);
  assert.equal(ranked[0].id,'maplibre-examples');
  assert.ok(new Set(ranked.map(r=>r.publisher)).size>=3);
  assert.ok(ranked.every(r=>r.kind!=='directory'));
  assert.ok(discoverReferences('general','design.md discovery',23,{includeDirectories:true}).some(r=>r.kind==='directory'));
  assert.throws(()=>discoverReferences('general','',0),/limit/);
});
test('draft reference board blocks direction gate and completed evidence is hash bound',t=>{
  const f=fixture(t);f.populate();
  assert.equal(referenceAssessment(f.c).enabled,false);
  const plan=referencePlan(f.c,'forms');assert.ok(plan.candidates.length);
  initReferenceBoard(f.c,'forms',8);
  assert.equal(referenceAssessment(f.c).pass,false);
  assert.equal(validateStage(f.c,'direction').pass,false);
  assert.throws(()=>stageHash(f.c,'direction'),/Review at least three/);
  assert.throws(()=>initReferenceBoard(f.c),/already exists/);
});
test('reviewed board enables direction approval; changes in research invalidate approval and rebase preserves drafts',t=>{
  const f=completed(t);
  const result=referenceAssessment(f.c);assert.equal(result.pass,true,JSON.stringify(result.issues));
  const hash=stageHash(f.c,'direction');record(f.c,'direction',{hash,reviewer:'Synthetic fixture',selected:'a'});
  assert.equal(status(f.c)[0].status,'approved');
  f.put('.designflow/research.md','Updated research evidence');
  assert.equal(status(f.c)[0].status,'stale');
  assert.ok(referenceAssessment(f.c).issues.some(x=>x.includes('stale')));
  rebaseReferenceBoard(f.c);
  const updated=JSON.parse(fs.readFileSync(path.join(f.root,boardRel)));
  assert.ok(updated.entries.every(x=>x.status==='draft'&&x.observation));
  assert.equal(referenceAssessment(f.c).pass,false);
  newCycle(f.c);assert.equal(fs.existsSync(path.join(f.root,boardRel)),false);
  assert.equal(referenceAssessment(context(f.root)).pass,false);
});
test('invalid source identity, dangerous links, directory evidence and unknown direction reference fail',t=>{
  const f=completed(t);
  f.board.entries[0].url='javascript:alert(1)';
  f.board.entries[1].publisher='Unrelated publisher';
  f.board.entries.push({id:'custom-directory',title:'Discovery index',publisher:'Example',url:'https://example.com/index',kind:'directory',axes:['layout'],use:'reference-only',status:'reviewed',accessedOn:'2026-01-01',observation:'Synthetic observation for test',application:'Synthetic application for test',departure:'Synthetic departure for test'});
  f.put(boardRel,f.board);
  const rel='.designflow/directions/a/direction.json',meta=JSON.parse(fs.readFileSync(path.join(f.root,rel)));
  f.put(rel,{...meta,referenceIds:['nonexistent','custom-directory']});
  const result=referenceAssessment(f.c);
  assert.equal(result.pass,false);assert.ok(result.issues.some(x=>x.includes('directory is not primary')));assert.ok(result.issues.some(x=>x.includes('curated source identity changed')));assert.ok(result.issues.some(x=>x.includes('cite at least two')));
});
test('permitted local reference visual is verified, served only through board metadata and bound to gate',async t=>{
  const f=completed(t),r=f.board.entries[0],rel='.designflow/reference-assets/fixture.png';
  const png=new PNG({width:2,height:2});png.data.fill(255);const bytes=PNG.sync.write(png);
  fs.writeFileSync(path.join(f.root,rel),bytes);
  r.visual={path:rel,sha256:sha256(bytes),alt:'White fixture image',attribution:'Original synthetic fixture',permission:'Test fixture is created locally; no external image rights claimed.'};
  f.put(boardRel,f.board);
  const result=referenceAssessment(f.c);assert.equal(result.pass,true,JSON.stringify(result.issues));assert.ok(result.assets.includes(rel));
  const hash=stageHash(f.c,'direction');
  const server=studio(f.root,0);await new Promise(resolve=>server.once('listening',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port;
  const snap=await (await fetch(url+'/api/snapshot')).json();assert.equal(snap.references.pass,true);
  assert.equal((await fetch(url+'/reference-image/'+r.id)).status,200);
  assert.equal((await fetch(url+'/reference-image/not-listed')).status,404);
  fs.appendFileSync(path.join(f.root,rel),'changed');
  assert.equal(referenceAssessment(f.c).pass,false);
  assert.throws(()=>stageHash(f.c,'direction'),/checksum/);
  assert.equal((await fetch(url+'/reference-image/'+r.id)).status,404);
});
test('CLI new projects require reference research by default; explicit optional mode remains backward compatible',t=>{
  const f=fixture(t),root=path.join(f.root,'new');fs.mkdirSync(root);
  const cli=fileURLToPath(new URL('../bin/designflow.js',import.meta.url));
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8'});
  assert.equal(run('init','--name','New').status,0);
  assert.equal(context(root).config.referenceVersion,1);
  assert.equal(run('reference-check').status,1);
  assert.equal(run('reference-init','--query','health').status,0);
  assert.equal(run('reference-check').status,1);
  const mcp=spawnSync(process.execPath,[fileURLToPath(new URL('../bin/mcp.js',import.meta.url))],{cwd:root,encoding:'utf8',input:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'designflow_reference_plan',arguments:{query:'forms'}}})+'\n'});
  assert.equal(mcp.status,0);assert.ok(JSON.parse(JSON.parse(mcp.stdout).result.content[0].text).candidates.length);
});
