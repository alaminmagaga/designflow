import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {init,context,record,stageHash,status,writeJSON,sourceDigest,browserEvidence} from '../src/workflow.js';
import {audit,categories,validateStage} from '../src/quality.js';
import {studio} from '../src/studio.js';
import {createBaseline,visualCheck,visualAnalyze} from '../src/visual.js';
import {enableComponents,initComponents,componentAssessment} from '../src/components.js';
import {PNG} from 'pngjs';
import {enableAssets,initAssets,inspectAsset,assetAssessment} from '../src/assets.js';
import {pipelineRun,pipelineStatus} from '../src/orchestrator.js';
import {browserAudit} from '../src/browser.js';
import {activeProfile} from '../src/intelligence.js';
import {chromium} from 'playwright';
const repo=fileURLToPath(new URL('../',import.meta.url));
const cli=path.join(repo,'bin/designflow.js');
const fixturePage=(style='directory')=>{
  const styles={
    directory:'body{background:#f4f3ed;color:#19362d;font-family:system-ui}main{max-width:800px;margin:auto;padding:24px}li{border-bottom:1px solid #849489;padding:12px 0}',
    editorial:'body{background:#fff;color:#202020;font-family:Georgia}main{max-width:640px;margin:auto;padding:24px;border-top:8px solid #774822}li{padding:16px 0}',
    compact:'body{background:#eaf0f3;color:#142c3b;font-family:system-ui}main{max-width:720px;margin:auto;padding:16px}ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}li{padding:12px;border:1px solid #667d89}'
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Community service directory</title><style>*{box-sizing:border-box}body{margin:0} ${styles[style]} input,button{font:inherit;padding:12px;max-width:100%}button{background:#19362d;color:#fff;border:0} input{border:1px solid #667d89} label{display:block;margin-bottom:8px}form{display:flex;flex-wrap:wrap;gap:8px;align-items:end}h1{line-height:1.2}a{color:inherit} :focus-visible{outline:3px solid #9a4a0b;outline-offset:3px}</style></head><body><main><h1>Find community services</h1><p>Search this fictional public-service directory by service name.</p><form><div><label for="search">Service name</label><input id="search" name="search" type="search"></div><button type="submit" data-designflow-component="search-action">Search</button></form><p id="count" role="status">3 services</p><ul><li>Public library</li><li>Community learning centre</li><li>Citizen support desk</li></ul></main><script>document.querySelector('form').addEventListener('submit',event=>{event.preventDefault();const q=document.querySelector('#search').value.toLowerCase();let n=0;for(const li of document.querySelectorAll('li')){li.hidden=!li.textContent.toLowerCase().includes(q);if(!li.hidden)n++;}document.querySelector('#count').textContent=n+(n===1?' service':' services');});</script></body></html>`;
};
test('CLI workflow and live Chromium/axe quality gates on a representative civic directory', {timeout:120000}, async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-integration-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.symlinkSync(path.join(repo,'node_modules'),path.join(root,'node_modules'),'junction');
  fs.writeFileSync(path.join(root,'package.json'),'{"private":true}');
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8'});
  const put=(rel,content)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);};
  assert.equal(run('init','--name','Community directory','--profile','civic-tech','--reference-mode','optional').status,0);
  let c=context(root);
  c.config.sourcePaths=['src'];
  writeJSON(path.join(c.base,'config.json'),c.config);
  c=context(root);
  const score=stage=>put('.designflow/reviews/'+stage+'.json',JSON.stringify({categories:Object.fromEntries(categories.map(k=>[k,{score:9,evidence:'Synthetic test fixture evidence only; not a human design evaluation'}])),blockers:[]}));
  // The test uses internal record() only in this disposable fixture; no actual human approval is simulated in a real project.
  const fixtureApprove=stage=>record(c,stage,{hash:stageHash(c,stage),reviewer:'Regression fixture (not human approval)',selected:'directory'});
  assert.equal(run('gate','specification').status,1);
  const docs={brief:'Fictional civic directory; search local service names with a simple accessible form.',research:'Synthetic validation fixture. No actual field research claimed.',references:'Original CSS patterns authored for the integration fixture; no external references.'};
  for(const [n,value] of Object.entries(docs))put('.designflow/'+n+'.md',value);
  const evidence='Synthetic test fixture: evidence placeholder, not real field research.';
  put('.designflow/creative-brief.json',JSON.stringify({...Object.fromEntries(['audience','primaryTask','brandEvidence','visualObjective','contentStrategy','constraints','antiGenericStrategy'].map(k=>[k,evidence])),states:Object.fromEntries(activeProfile(c).requiredStates.map(k=>[k,{status:'planned',evidence}]))}));
  const concepts={directory:['Search-first stacked list','Muted warm green canvas','System sans type','Compact row density','Prominent result count'],editorial:['Narrow narrative reading column','White with warm brown border','Georgia editorial serif','Spacious narrative density','Editorial top border'],compact:['Responsive multi-column result grid','Cool pale blue canvas','System sans type','Dense modular tile layout','Modular directory grid']};
  for(const slug of ['directory','editorial','compact']){
    put('.designflow/directions/'+slug+'/index.html',fixturePage(slug));
    put('.designflow/directions/'+slug+'/rationale.md','Fixture direction: '+slug+'; test distinct visual treatment.');
    put('.designflow/directions/'+slug+'/direction.json',JSON.stringify({...Object.fromEntries(['layout','palette','typography','density','visualAnchor'].map((k,i)=>[k,concepts[slug][i]])),tradeoffs:'Synthetic fixture tradeoff for '+slug}));
  }
  enableComponents(c);enableAssets(c);
  const directionAssets=initAssets(c,'direction').board;
  for(const strategy of directionAssets.strategies)Object.assign(strategy,{status:'reviewed',visualAnchor:evidence,rationale:evidence,iconFamily:'none'});
  put('.designflow/asset-direction.json',JSON.stringify(directionAssets));
  score('direction');assert.equal(run('validate','direction').status,0);fixtureApprove('direction');
  for(const n of ['DESIGN','flows','components','implementation-plan'])put('.designflow/'+n+'.md','Selected directory concept; search by name with keyboard-operable form and result count.');
  const withAsset=html=>html.replace('</main>','<img src="service.png" data-designflow-asset="service-image" alt="Service directory fixture" width="48" height="32"></main>');
  const picture=new PNG({width:48,height:32});picture.data.fill(120);const originalImage=PNG.sync.write(picture);
  put('.designflow/prototype/index.html',withAsset(fixturePage()));
  fs.writeFileSync(path.join(root,'.designflow/prototype/service.png'),originalImage);
  const specAssets=initAssets(c,'specification').board;
  Object.assign(specAssets.strategies[0],{status:'reviewed',visualAnchor:evidence,rationale:evidence,iconFamily:'none'});
  specAssets.assets.push({id:'service-image',target:'prototype',kind:'illustration',source:'owned',status:'reviewed',creator:'Fixture author',license:'Project-owned',permission:evidence,rightsNotes:evidence,usage:evidence,visualFit:evidence,attribution:'',attributionReason:evidence,decorative:false,alt:'Service directory fixture',files:[{path:'.designflow/prototype/service.png',sha256:inspectAsset(c,'.designflow/prototype/service.png').sha256}]});
  put('.designflow/asset-specification.json',JSON.stringify(specAssets));
  put('.designflow/tokens.json',JSON.stringify({colors:{text:'#19362d',surface:'#f4f3ed'},contrastPairs:[{foreground:'text',background:'surface'}],typography:{body:'system-ui'},spacing:{m:12},radii:{none:0}}));
  const {board}=initComponents(c,{stack:'html',style:'custom',needs:['button']});
  board.stackNotes=evidence;board.libraries[0].reason=evidence;board.libraries[0].licenseEvidence=evidence;
  Object.assign(board.components[0],{id:'search-action',status:'reviewed',use:evidence,semantics:evidence,keyboard:evidence,responsive:evidence,visualAdaptation:evidence,implementation:evidence,tokenRefs:['colors.text','spacing.m']});
  for(const state of Object.keys(board.components[0].states))board.components[0].states[state]=evidence;
  put('.designflow/component-contract.json',JSON.stringify(board));
  score('specification');assert.equal(run('validate','specification').status,0);fixtureApprove('specification');
  assert.equal(run('gate','specification').status,0);
  put('src/index.html',withAsset(fixturePage()));
  fs.writeFileSync(path.join(root,'src/service.png'),originalImage);
  const server=http.createServer((req,res)=>{if(req.url==='/service.png'){const b=fs.readFileSync(path.join(root,'src/service.png'));res.setHeader('Content-Type','image/png');res.setHeader('Content-Length',b.length);return res.end(b);}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'src/index.html')));});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port+'/';
  score('implementation');put('.designflow/qa/manual.md','Fixture keyboard interaction to be verified by real browser; human review not claimed.');
  put('.designflow/changes.md','Implemented the synthetic directory fixture.');
  const stateBefore=fs.readFileSync(path.join(root,'.designflow/state.json'));
  const orchestrated=await pipelineRun(c,{urls:[url]});
  assert.deepEqual(orchestrated.actions.map(a=>[a.id,a.status]),[['browser-audit','completed'],['audit','completed']],JSON.stringify(orchestrated.next));
  assert.equal(orchestrated.next.kind,'human-approval');
  assert.deepEqual(fs.readFileSync(path.join(root,'.designflow/state.json')),stateBefore);
  const good=JSON.parse(fs.readFileSync(path.join(root,'.designflow/qa/browser.json'),'utf8'));
  assert.equal(good.pass,true,JSON.stringify(good.findings));assert.equal(good.pages.length,3);
  assert.equal(componentAssessment(c,'implementation').pass,true);
  assert.equal(assetAssessment(c,'implementation').pass,true,assetAssessment(c,'implementation').issues.join('; '));
  assert.ok(good.pages.every(p=>p.rendered.assets.some(a=>a.id==='service-image'&&a.sha256===specAssets.assets[0].files[0].sha256&&!('src' in a))));
  assert.ok(good.pages.every(p=>p.rendered.components.some(m=>m.name==='search-action'&&m.variant==='default')));
  const browser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.goto(url);await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('id'),'search');
    await page.keyboard.type('library');await page.keyboard.press('Tab');await page.keyboard.press('Enter');
    assert.equal(await page.locator('#count').textContent(),'1 service');
    assert.equal(await page.locator('li:visible').count(),1);
  } finally {await browser.close();}
  score('implementation');put('.designflow/qa/manual.md','Fixture keyboard interaction tested by real browser; human review not claimed.');
  put('.designflow/changes.md','Implemented the synthetic directory fixture.');
  assert.equal(audit(c).pass,true);assert.equal(validateStage(c,'implementation').pass,true);fixtureApprove('implementation');
  assert.equal(pipelineStatus(c).next.kind,'complete');
  assert.equal(run('gate','implementation').status,0);
  assert.ok(good.pages.every(p=>p.rendered?.counts.text>0));
  const candidate=createBaseline(c);
  assert.equal(candidate.created,true);
  assert.equal(createBaseline(c).created,false);
  const initial=visualCheck(c,candidate.id);assert.equal(initial.pass,true);assert.equal(initial.assurance,'candidate-only');
  assert.ok(initial.comparison.every(x=>x.changedPercent===0));
  assert.ok(visualAnalyze(c).pages.length===3);
  const pinEnv={...process.env,DESIGNFLOW_VISUAL_BASELINE_SHA:candidate.id};
  const pinned=spawnSync(process.execPath,[cli,'gate','implementation','--require-visual'],{cwd:root,encoding:'utf8',env:pinEnv});
  assert.equal(pinned.status,0,pinned.stderr);
  const baselineFile=path.join(c.base,'visual-baselines',candidate.id,'page-0-390.png');
  const original=fs.readFileSync(baselineFile);fs.appendFileSync(baselineFile,'tamper');
  assert.throws(()=>visualCheck(c,candidate.id),/Baseline screenshot altered/);fs.writeFileSync(baselineFile,original);
  // Material visual drift without an accessibility failure.
  put('src/index.html',withAsset(fixturePage()).replace('#f4f3ed','#9caecd'));
  assert.equal((await browserAudit(c,[url])).pass,true);
  const changed=visualCheck(c,candidate.id);
  assert.equal(changed.pass,false);
  assert.ok(changed.comparison.some(x=>x.changedPercent>0.5));
  assert.ok(changed.findings.some(x=>x.rule==='rendered-color-drift'));
  assert.ok(changed.comparison.some(x=>x.diff&&fs.existsSync(path.join(c.base,'visual-reports/diff',x.diff))));
  const studioServer=studio(root,0);await new Promise(resolve=>studioServer.once('listening',resolve));
  try{
    const studioURL='http://127.0.0.1:'+studioServer.address().port;
    const snap=await (await fetch(studioURL+'/api/snapshot')).json();assert.equal(snap.visual.current,true);assert.equal(snap.stages.find(s=>s.stage==='specification').components.pass,true);assert.equal(snap.stages.find(s=>s.stage==='specification').assets.pass,true);
    const studioBrowser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
    try{const page=await studioBrowser.newPage({viewport:{width:1440,height:1000}});await page.goto(studioURL);await page.getByRole('button',{name:/Design specification/}).click();await page.getByRole('heading',{name:'Component contract'}).waitFor();await page.getByRole('heading',{name:'search-action · native'}).waitFor();await page.getByRole('heading',{name:'Visual asset evidence'}).waitFor();await page.getByRole('heading',{name:'service-image · illustration'}).waitFor();}
    finally{await studioBrowser.close();}
    const item=changed.comparison.find(p=>p.diff);
    assert.equal((await fetch(studioURL+'/visual-diff/'+item.diff)).status,200);
    assert.equal((await fetch(studioURL+'/visual-baseline/'+item.baselineScreenshot)).status,200);
    assert.equal((await fetch(studioURL+'/visual-diff/diff-999.png')).status,404);
  }finally{await new Promise(resolve=>studioServer.close(resolve));}
  // Replacing an approved image with different valid bytes is not an axe error,
  // but the visual asset gate must reject it.
  picture.data.fill(220);fs.writeFileSync(path.join(root,'src/service.png'),PNG.sync.write(picture));
  assert.equal((await browserAudit(c,[url])).pass,true);
  assert.match(assetAssessment(c,'implementation').issues.join(' '),/reviewed local bytes/);
  assert.equal(audit(c).pass,false);
  fs.writeFileSync(path.join(root,'src/service.png'),originalImage);
  // A visually valid but undeclared variant blocks the component gate.
  put('src/index.html',withAsset(fixturePage()).replace('data-designflow-component="search-action"','data-designflow-component="search-action" data-designflow-variant="ghost"'));
  assert.equal((await browserAudit(c,[url])).pass,true);
  assert.match(componentAssessment(c,'implementation').issues.join(' '),/unknown variant/);
  assert.equal(audit(c).pass,false);
  // A repeated component with an intentional different style needs documented disposition.
  put('src/index.html',withAsset(fixturePage()).replace('</main>','<button data-designflow-component="search-action" style="background:#24344f">Other action</button></main>'));
  assert.equal((await browserAudit(c,[url])).pass,true);
  const drift=componentAssessment(c,'implementation');assert.ok(drift.warnings.length);assert.equal(drift.pass,false);
  put('.designflow/qa/component-review.json',JSON.stringify({version:1,browserDigest:browserEvidence(c),scenarios:[],styleExceptions:drift.warnings.map(finding=>({finding,reason:'Synthetic fixture intentionally different style, explicit review for test coverage.'}))}));
  assert.equal(componentAssessment(c,'implementation').pass,true);
  // Introduce an accessible-name violation and horizontal overflow in production.
  put('src/index.html',withAsset(fixturePage()).replace('</main>','<div style="width:2000px">Overflow test</div><button></button></main>'));
  assert.equal(run('gate','implementation').status,1);
  const bad=await browserAudit(c,[url]);
  assert.equal(bad.pass,false);
  assert.ok(bad.findings.some(x=>x.overflow));
  assert.ok(bad.findings.some(x=>x.violations?.some(v=>v.id==='button-name')));
  assert.equal(audit(c).pass,false);
  assert.equal(status(c)[2].status,'stale');
  assert.equal(run('reject','direction','--reason','Synthetic revision test').status,0);
  assert.deepEqual(status(context(root)).map(x=>x.status),['pending','pending','pending']);
});
