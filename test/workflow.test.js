import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sha256} from '../src/trust.js';
import {writeEvidenceManifest} from '../src/workflow.js';
import {spawnSync} from 'node:child_process';
import {init,context,stageHash,record,status,assertPrior,reject,newCycle,writeJSON,digest,safe,sourceDigest} from '../src/workflow.js';
import {scan,review,categories,audit,contrastRatio,tokenContrast} from '../src/quality.js';
import {preview} from '../src/preview.js';
import {activeProfile} from '../src/intelligence.js';
function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,'AGENTS.md'),'Existing policy.\n');
  const c=init(root,{referenceMode:'optional',name:'Test'});
  const put=(rel,data)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data);};
  c.config.sourcePaths=['src'];
  writeJSON(path.join(c.base,'config.json'),c.config);
  put('src/index.html','<h1>Local product</h1>');
  return {root,c:context(root),put};
}
function fill(f,stage) {
  const data={categories:Object.fromEntries(categories.map(k=>[k,{score:9,evidence:'Evidence from actual screen review'}])),blockers:[]};
  f.put('.designflow/reviews/'+stage+'.json',JSON.stringify(data));
  if(stage==='direction') {
    const text='Concrete synthetic fixture evidence for the product';
    f.put('.designflow/creative-brief.json',JSON.stringify({...Object.fromEntries(['audience','primaryTask','brandEvidence','visualObjective','contentStrategy','constraints','antiGenericStrategy'].map(k=>[k,text])),states:Object.fromEntries(activeProfile(f.c).requiredStates.map(k=>[k,{status:'planned',evidence:text}]))}));

    for(const n of ['brief','research','references'])f.put('.designflow/'+n+'.md','Completed product evidence.');
    for(const slug of ['a','b','c']) {
      f.put('.designflow/directions/'+slug+'/index.html','<h1>Direction '+slug+'</h1>');
      f.put('.designflow/directions/'+slug+'/rationale.md','Direction '+slug+' rationale');
      f.put('.designflow/directions/'+slug+'/direction.json',JSON.stringify(Object.fromEntries(['layout','palette','typography','density','visualAnchor','tradeoffs'].map(k=>[k,'Synthetic '+k+' alternative '+slug]))));
    }
  } else if(stage==='specification') {
    for(const n of ['DESIGN','flows','components','implementation-plan'])f.put('.designflow/'+n+'.md','Completed specification.');
    f.put('.designflow/tokens.json',JSON.stringify({colors:{primary:'#000000',surface:'#ffffff'},contrastPairs:[{foreground:'primary',background:'surface'}],typography:{body:'system-ui'},spacing:{small:4},radii:{small:2}}));
    f.put('.designflow/prototype/index.html','<h1>Selected prototype</h1>');
  } else {
    f.put('.designflow/changes.md','Implemented approved screen.');
    f.put('.designflow/qa/manual.md','Keyboard and layout checks recorded.');
    const pages=[390,768,1440].map(width=>({url:'http://localhost:3000/',viewport:{width},screenshot:'page-0-'+width+'.png'}));
    for(const page of pages) f.put('.designflow/qa/'+page.screenshot,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZcAAAAASUVORK5CYII=','base64'));
    for(const p of pages)p.sha256=sha256(fs.readFileSync(path.join(f.c.base,'qa',p.screenshot)));
    f.put('.designflow/qa/browser.json',JSON.stringify({pass:true,sourceDigest:sourceDigest(f.c),pages,findings:[]}));
    writeEvidenceManifest(f.c);
    audit(f.c);
  }
}
function approve(f,stage) {
  return record(f.c,stage,{hash:stageHash(f.c,stage),reviewer:'Human test fixture',selected:'a'});
}
test('init preserves existing instructions and refuses overwrite',t=>{
  const f=fixture(t);
  assert.match(fs.readFileSync(path.join(f.root,'AGENTS.md'),'utf8'),/Existing policy/);
  assert.throws(()=>init(f.root),/already exists/);
  assert.throws(()=>stageHash(f.c,'direction'),/direction directories/);
});
test('stage gates, cumulative hashes and source drift',t=>{
  const f=fixture(t);
  assert.throws(()=>assertPrior(f.c,'specification'),/pending/);
  fill(f,'direction');approve(f,'direction');
  fill(f,'specification');approve(f,'specification');
  fill(f,'implementation');approve(f,'implementation');
  assert.deepEqual(status(f.c).map(s=>s.status),['approved','approved','approved']);
  f.put('src/index.html','<h1>Changed</h1>');
  assert.deepEqual(status(f.c).map(s=>s.status),['approved','approved','stale']);
  f.put('.designflow/directions/a/index.html','<h1>Changed prototype</h1>');
  assert.deepEqual(status(f.c).map(s=>s.status),['stale','stale','stale']);
});
test('rejection clears dependent approvals, new cycle archives evidence',t=>{
  const f=fixture(t);fill(f,'direction');approve(f,'direction');fill(f,'specification');approve(f,'specification');
  reject(f.c,'direction','Needs revision');
  assert.deepEqual(status(f.c).map(s=>s.status),['pending','pending','pending']);
  const old=f.c.state.cycle;newCycle(f.c);
  assert.notEqual(context(f.root).state.cycle,old);
  assert.ok(fs.existsSync(path.join(f.c.base,'archive',old,'directions/a/index.html')));
});
test('visual review requires evidence; lint flags accessible name and image alt',t=>{
  const f=fixture(t);assert.equal(review(f.c,'direction').pass,false);
  fill(f,'direction');assert.equal(review(f.c,'direction').pass,true);
  f.put('src/index.html','<img src="x"><button></button><style>body{background:#fff}</style>');
  const r=scan(f.c,['src']);assert.equal(r.blocking,2);assert.equal(r.warnings,1);
});
test('audit requires fresh browser evidence',t=>{
  const f=fixture(t);fill(f,'specification');fill(f,'implementation');
  assert.equal(audit(f.c).pass,true);
  f.put('src/index.html','<h1>Changed source</h1>');
  assert.equal(audit(f.c).pass,false);
});
test('safe paths and hashes',t=>{
  const f=fixture(t);
  assert.throws(()=>safe(f.root,'../escape'),/escapes/);
  fs.symlinkSync(os.tmpdir(),path.join(f.root,'link'),'junction');
  assert.throws(()=>safe(f.root,'link/file'),/Symlinks/);
  assert.notEqual(digest(f.root,['src']),digest(f.root,['AGENTS.md']));
});
test('preview renders choices and refuses private files',async t=>{
  const f=fixture(t);fill(f,'direction');
  const server=preview(f.c,0);t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  assert.match(await (await fetch(url)).text(),/directions\/a/);
  assert.equal((await fetch(url+'/directions/a/index.html')).status,200);
  assert.equal((await fetch(url+'/state.json')).status,404);
});
test('CLI refuses non-interactive approval and MCP exposes no write tools',t=>{
  const f=fixture(t);
  const cli=new URL('../bin/designflow.js',import.meta.url);
  const r=spawnSync(process.execPath,[fileURLToPath(cli),'approve','direction','--reviewer','test'],{cwd:f.root,encoding:'utf8'});
  assert.equal(r.status,1);assert.match(r.stderr,/interactive terminal/);
  const m=spawnSync(process.execPath,[fileURLToPath(new URL('../bin/mcp.js',import.meta.url))],{cwd:f.root,encoding:'utf8',input:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})+'\n'});
  assert.equal(m.status,0);assert.equal(JSON.parse(m.stdout).result.tools.length,16);assert.doesNotMatch(m.stdout,/"name":"[^"]*approve/);
});

test('contrast pairs calculate WCAG contrast and reject insufficient contrast',t=>{
  const f=fixture(t);fill(f,'specification');
  assert.equal(contrastRatio('#000000','#ffffff'),21);
  assert.equal(tokenContrast(f.c).pass,true);
  const p=path.join(f.c.base,'tokens.json');
  const tokens=JSON.parse(fs.readFileSync(p,'utf8'));tokens.colors.primary='#aaaaaa';
  writeJSON(p,tokens);assert.equal(tokenContrast(f.c).pass,false);
});

test('missing or replaced browser screenshots invalidate final gate even when a prior audit passed',t=>{
  const f=fixture(t);fill(f,'direction');approve(f,'direction');fill(f,'specification');approve(f,'specification');fill(f,'implementation');approve(f,'implementation');
  fs.unlinkSync(path.join(f.c.base,'qa/page-0-390.png'));
  assert.equal(status(f.c)[2].status,'stale');
  assert.throws(()=>stageHash(f.c,'implementation'));
  assert.equal(audit(f.c).pass,false);
});
test('empty source files do not reject a legitimate implementation',t=>{
  const f=fixture(t);fill(f,'direction');approve(f,'direction');fill(f,'specification');approve(f,'specification');
  f.put('src/__init__.py','');fill(f,'implementation');assert.doesNotThrow(()=>approve(f,'implementation'));
});
test('dangling symlinks cannot be written through',t=>{
  const f=fixture(t);
  fs.symlinkSync(path.join(f.root,'nonexistent'),path.join(f.root,'dangling'),'junction');
  assert.throws(()=>safe(f.root,'dangling'),/Symlinks/);
});
test('manifest verifies externally retained screenshot bytes without hashing unrelated QA files',t=>{
  const f=fixture(t);fill(f,'direction');approve(f,'direction');fill(f,'specification');approve(f,'specification');fill(f,'implementation');approve(f,'implementation');
  const original=stageHash(f.c,'implementation');
  const evidence=fs.mkdtempSync(path.join(os.tmpdir(),'df-evidence-'));t.after(()=>fs.rmSync(evidence,{recursive:true,force:true}));
  f.put('.designflow/qa/unrelated.txt','not part of verified evidence');
  assert.equal(stageHash(f.c,'implementation'),original);
  for(const width of [390,768,1440])fs.renameSync(path.join(f.c.base,'qa','page-0-'+width+'.png'),path.join(evidence,'page-0-'+width+'.png'));
  assert.equal(status(f.c)[2].status,'stale');
  const old=process.env.DESIGNFLOW_EVIDENCE_DIR;process.env.DESIGNFLOW_EVIDENCE_DIR=evidence;
  t.after(()=>{if(old===undefined)delete process.env.DESIGNFLOW_EVIDENCE_DIR;else process.env.DESIGNFLOW_EVIDENCE_DIR=old;});
  assert.equal(stageHash(f.c,'implementation'),original);
  assert.equal(status(f.c)[2].status,'approved');
  fs.appendFileSync(path.join(evidence,'page-0-390.png'),'tampered');
  assert.equal(status(f.c)[2].status,'stale');
});
