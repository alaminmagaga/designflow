import fs from 'node:fs';
import path from 'node:path';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';
import {safe,readJSON,writeJSON,evidenceStatus,status,sourceDigest} from './workflow.js';
import {sha256} from './trust.js';
import {activeProfile} from './intelligence.js';

const HEX=/^[a-f0-9]{64}$/;
const SCREEN=/^page-\d+-(390|768|1440)\.png$/;
const ROOT='.designflow/visual-baselines';
const OUT='.designflow/visual-reports';
const MAX_PIXELS=20000000;
const MAX_PAGES=120;
const hashJSON=value=>sha256(JSON.stringify(value));
function png(bytes){
  if(bytes.length<33||bytes.length>80*1024*1024||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('Invalid or oversized PNG');
  const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
  if(!w||!h||w*h>MAX_PIXELS)throw new Error('Capture exceeds 20 megapixel safety limit');
  return PNG.sync.read(bytes);
}
export function compareImages(a,b,maxDiffPercent=0.5){
  const before=png(a),after=png(b);
  const dimensions={before:[before.width,before.height],after:[after.width,after.height]};
  if(before.width!==after.width||before.height!==after.height)return {pass:false,reason:'dimensions-changed',dimensions,changedPercent:null,diff:null};
  const image=new PNG({width:before.width,height:before.height});
  const changed=pixelmatch(before.data,after.data,image.data,before.width,before.height,{threshold:0.1,includeAA:false});
  const percent=100*changed/(before.width*before.height);
  return {pass:percent<=maxDiffPercent,dimensions,changedPixels:changed,changedPercent:Number(percent.toFixed(6)),diff:PNG.sync.write(image)};
}
function routeKey(p){
  const u=new URL(p.url);
  return u.pathname+u.search+' @ '+p.viewport.width+'x'+p.viewport.height;
}
function captures(ctx){
  const evidence=evidenceStatus(ctx);
  if(evidence.status!=='verified')throw new Error('Current browser evidence is unverified: '+evidence.reason);
  const report=readJSON(safe(ctx.root,'.designflow/qa/browser.json'));
  if(!report.captureEnvironment||report.pages.length>MAX_PAGES||report.pages.some(p=>!p.rendered||p.rendered.version!==1||!SCREEN.test(p.screenshot)||!HEX.test(p.sha256)))throw new Error('Run v1.4 browser-audit to capture rendered metrics (maximum 120 captures)');
  const base=process.env.DESIGNFLOW_EVIDENCE_DIR?fs.realpathSync(process.env.DESIGNFLOW_EVIDENCE_DIR):safe(ctx.root,'.designflow/qa');
  const keys=new Set();let total=0;
  const pages=report.pages.map(p=>{
    const key=routeKey(p);if(keys.has(key))throw new Error('Duplicate route/viewport identity across local origins');
    keys.add(key);
    const file=safe(base,p.screenshot);total+=fs.statSync(file).size;if(total>256*1024*1024)throw new Error('Capture set exceeds 256 MiB');
    const bytes=fs.readFileSync(file);
    if(sha256(bytes)!==p.sha256)throw new Error('Screenshot changed while reading: '+p.screenshot);
    png(bytes);
    return {key,screenshot:p.screenshot,sha256:p.sha256,rendered:p.rendered,bytes};
  }).sort((a,b)=>a.key.localeCompare(b.key));
  return {evidenceDigest:evidence.digest,sourceDigest:report.sourceDigest,environment:report.captureEnvironment,pages};
}
export function createBaseline(ctx,maxDiffPercent=0.5){
  if(!Number.isFinite(maxDiffPercent)||maxDiffPercent<0||maxDiffPercent>5)throw new Error('max-diff must be 0–5 percent');
  const gate=status(ctx).find(g=>g.stage==='implementation');
  if(gate?.status!=='approved')throw new Error('Approve the current implementation before creating a baseline candidate');
  if(!ctx.config.projectId)throw new Error('Run harden to create a project identity');
  const current=captures(ctx);
  const fresh=status(ctx).find(g=>g.stage==='implementation');
  if(fresh?.status!=='approved'||fresh.hash!==gate.hash||evidenceStatus(ctx).digest!==current.evidenceDigest)throw new Error('Approval or capture changed before baseline creation');
  const manifest={version:1,projectId:ctx.config.projectId,cycle:ctx.state.cycle,approval:gate.hash,assurance:gate.assurance,
    evidenceDigest:current.evidenceDigest,sourceDigest:current.sourceDigest,environment:current.environment,maxDiffPercent,
    pages:current.pages.map(({bytes,...p})=>p)};
  const id=hashJSON(manifest);
  const dir=safe(ctx.root,ROOT+'/'+id);
  fs.mkdirSync(safe(ctx.root,ROOT),{recursive:true});
  // Never overwrite a previously reviewed candidate.
  if(fs.existsSync(dir)) {loadBaseline(ctx,id);return {id,created:false,assurance:manifest.assurance,maxDiffPercent,notice:'Pin this exact ID in independent CI after review.'};}
  fs.mkdirSync(dir);
  try{
    for(const p of current.pages)fs.writeFileSync(path.join(dir,p.screenshot),p.bytes,{flag:'wx'});
    writeJSON(path.join(dir,'manifest.json'),manifest);
  }catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e;}
  return {id,created:true,assurance:manifest.assurance,maxDiffPercent,notice:'This is a candidate, not authorization. Independently review and pin this exact ID.'};
}
function loadBaseline(ctx,id){
  if(typeof id!=='string'||!HEX.test(id))throw new Error('Provide an explicit 64-hex baseline ID');
  const dir=safe(ctx.root,ROOT+'/'+id),manifest=readJSON(safe(dir,'manifest.json'));
  if(hashJSON(manifest)!==id||manifest.version!==1||manifest.projectId!==ctx.config.projectId||
     !Number.isFinite(manifest.maxDiffPercent)||manifest.maxDiffPercent<0||manifest.maxDiffPercent>5||
     !Array.isArray(manifest.pages)||!manifest.pages.length||manifest.pages.length>MAX_PAGES)throw new Error('Baseline manifest altered or invalid');
  const keys=new Set(),names=new Set();let total=0;
  const pages=manifest.pages.map(p=>{
    if(typeof p.key!=='string'||keys.has(p.key)||names.has(p.screenshot)||!SCREEN.test(p.screenshot)||!HEX.test(p.sha256))throw new Error('Invalid baseline page');
    keys.add(p.key);names.add(p.screenshot);
    const file=safe(dir,p.screenshot);total+=fs.statSync(file).size;if(total>256*1024*1024)throw new Error('Baseline exceeds 256 MiB');
    const bytes=fs.readFileSync(file);
    if(sha256(bytes)!==p.sha256)throw new Error('Baseline screenshot altered: '+p.screenshot);
    png(bytes);return {...p,bytes};
  });
  return {manifest,pages};
}
const firstFont=s=>s?.split(',')[0]?.trim().replace(/['"]/g,'').toLowerCase();
function hex(s){
  if(typeof s!=='string')return null;
  if(/^#[\da-f]{6}$/i.test(s))return s.toLowerCase();
  if(/^#[\da-f]{3}$/i.test(s))return '#'+s.slice(1).toLowerCase().split('').map(c=>c+c).join('');
  const rgb=s.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);if(!rgb||rgb.slice(1).some(v=>+v>255))return null;
  return '#'+rgb.slice(1).map(v=>(+v).toString(16).padStart(2,'0')).join('');
}
export function analyzeRendered(ctx,pages){
  const tokens=readJSON(safe(ctx.root,'.designflow/tokens.json'));
  const profile=activeProfile(ctx);
  const colors=new Set(Object.values(tokens.colors??{}).map(hex).filter(Boolean));
  const fonts=new Set(Object.values(tokens.typography??{}).filter(x=>typeof x==='string').map(firstFont).filter(Boolean));
  const findings=[],sameComponent=new Map(),canvasByViewport=new Map();
  const emit=(rule,key,message,details)=>findings.push({rule,key,severity:'warn',message,...(details?{details}:{})});
  for(const p of pages){
    const r=p.rendered;if(!r?.counts||!r.palettes)throw new Error('Missing rendered metrics');
    const palette=[...Object.keys(r.palettes.background??{}),...Object.keys(r.palettes.foreground??{})].map(hex).filter(Boolean);
    const drift=[...new Set(palette.filter(c=>!colors.has(c)))];
    if(colors.size&&drift.length)emit('rendered-color-drift',p.key,'Rendered opaque colors not declared as semantic tokens',drift);
    const actualFonts=Object.keys(r.palettes.fonts??{}).map(firstFont).filter(Boolean);
    const foreign=[...new Set(actualFonts.filter(f=>!fonts.has(f)))];
    if(fonts.size&&foreign.length)emit('rendered-font-drift',p.key,'Rendered font families differ from declared typography strings; check fallback and token schema',foreign);
    if(new Set(actualFonts).size>profile.limits.maxFontFamilies)emit('rendered-font-count',p.key,'Too many rendered font families for profile guidance');
    if(r.counts.gradients>profile.limits.maxGradientUses)emit('rendered-gradient-density',p.key,'Review repeated rendered gradients');
    if(r.counts.roundedPanels>=profile.limits.maxRepeatedCards)emit('rendered-rounded-panels',p.key,'Review repetition of large rounded panels; composition may be overly uniform');
    if(r.counts.headings===0)emit('rendered-heading-structure',p.key,'No visible headings detected; review content hierarchy');
    if(r.truncated)emit('rendered-sample-limit',p.key,'DOM sample truncated; review unmeasured elements');
    const viewport=p.key.split(' @ ').at(-1);
    const canvasKey=JSON.stringify(r.canvas);
    if(canvasByViewport.has(viewport)&&canvasByViewport.get(viewport)!==canvasKey)emit('cross-page-canvas-drift',p.key,'Page canvas color or body font differs from another route at this viewport; check intentional variation');
    else canvasByViewport.set(viewport,canvasKey);
    for(const c of r.components??[]){
      const key=viewport+' '+c.name+' '+(c.variant??'default'),style=JSON.stringify(c.style);
      if(sameComponent.has(key)&&sameComponent.get(key)!==style)emit('component-style-drift',p.key,'Repeated declared component has different computed style: '+c.name);
      else sameComponent.set(key,style);
    }
  }
  return findings;
}
export function visualAnalyze(ctx){
  const c=captures(ctx);
  return {evidenceDigest:c.evidenceDigest,sourceDigest:c.sourceDigest,pages:c.pages.map(({key,rendered})=>({key,rendered})),findings:analyzeRendered(ctx,c.pages),notice:'Rendered heuristics are advisory; no originality or accessibility certification.'};
}
export function visualCheck(ctx,id,{requirePinned=false}={}){
  fs.rmSync(safe(ctx.root,OUT+'/current.json'),{force:true});
  const pinned=process.env.DESIGNFLOW_VISUAL_BASELINE_SHA;
  if(pinned&&id&&pinned!==id)throw new Error('Requested baseline differs from independently pinned ID');
  id=pinned??id;
  if(requirePinned&&!pinned)throw new Error('Set independently controlled DESIGNFLOW_VISUAL_BASELINE_SHA');
  const baseline=loadBaseline(ctx,id);
  const current=captures(ctx);
  const old=new Map(baseline.pages.map(p=>[p.key,p]));
  const comparison=[],findings=analyzeRendered(ctx,current.pages);
  const compatible=JSON.stringify(baseline.manifest.environment)===JSON.stringify(current.environment);
  const root=safe(ctx.root,OUT);fs.mkdirSync(root,{recursive:true});
  // New report replaces only generated results; baseline content is never overwritten.
  const diffDir=safe(ctx.root,OUT+'/diff');fs.rmSync(diffDir,{recursive:true,force:true});fs.mkdirSync(diffDir);
  for(const [i,p] of current.pages.entries()){
    const before=old.get(p.key);
    if(!before){comparison.push({key:p.key,pass:false,reason:'new-route-or-viewport'});continue;}
    old.delete(p.key);
    const {diff,...result}=compareImages(before.bytes,p.bytes,baseline.manifest.maxDiffPercent);
    const name='diff-'+i+'.png';if(diff)fs.writeFileSync(path.join(diffDir,name),diff);
    comparison.push({key:p.key,...result,...(diff?{diff:name,diffSha256:sha256(diff)}:{}),baselineScreenshot:before.screenshot,currentScreenshot:p.screenshot});
  }
  for(const key of old.keys())comparison.push({key,pass:false,reason:'missing-route-or-viewport'});
  const report={version:1,baseline:id,assurance:pinned?'externally-pinned':'candidate-only',baselineAssurance:baseline.manifest.assurance,maxDiffPercent:baseline.manifest.maxDiffPercent,
    evidenceDigest:current.evidenceDigest,sourceDigest:current.sourceDigest,environmentCompatible:compatible,pass:compatible&&comparison.every(p=>p.pass),comparison,findings,notice:'Pixel regression is not a design quality score. Rendered findings are advisory.'};
  if(evidenceStatus(ctx).digest!==current.evidenceDigest)throw new Error('Browser evidence changed during comparison; rerun');
  writeJSON(safe(ctx.root,OUT+'/current.json'),report);
  return report;
}
// Read-only Studio asset path, with manifest and screenshot integrity checks.
export function baselineImage(ctx,id,name){
  if(!HEX.test(id??'')||!SCREEN.test(name??''))throw new Error('Invalid baseline asset');
  const dir=safe(ctx.root,ROOT+'/'+id),manifest=readJSON(safe(dir,'manifest.json'));
  if(hashJSON(manifest)!==id||manifest.projectId!==ctx.config.projectId)throw new Error('Baseline manifest altered');
  const page=manifest.pages?.find(p=>p.screenshot===name);
  if(!page)throw new Error('Baseline asset not listed');
  const file=safe(dir,name);
  if(fs.statSync(file).size>80*1024*1024)throw new Error('Oversized baseline asset');
  const bytes=fs.readFileSync(file);
  if(sha256(bytes)!==page.sha256)throw new Error('Baseline asset changed');
  return bytes;
}
