import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {PNG} from 'pngjs';
import {safe,readJSON} from './workflow.js';

const catalog=JSON.parse(fs.readFileSync(new URL('../intelligence/benchmark-cases.json',import.meta.url),'utf8'));
const base='.designflow-benchmark';
const sizes=[{width:390,height:844},{width:768,height:1024},{width:1440,height:900}];
const variants=['baseline','designflow'];
const sides=['A','B'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const canonical=x=>JSON.stringify(x);
const digest=x=>hash(canonical(x));
const nonempty=(s,min=1,max=1000)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/^(todo|tbd|placeholder|pending)\b/i.test(s.trim());
const idPattern=/^[a-z][a-z0-9-]{0,49}$/;
const rubric={
  originality:'Recognizable product-specific identity; avoids interchangeable AI styling without sacrificing utility.',
  hierarchy:'Primary task, supporting information and actions have clear visual priority.',
  composition:'Purposeful layout, spacing, density and alignment; not gratuitous card repetition.',
  typography:'Readable type, deliberate scale, language coverage and hierarchy.',
  color:'Coherent semantic palette and appropriate contrast, without gratuitous decorative effects.',
  imagery:'Relevant visual anchors and coherent icons; deliberate absence of imagery can score highly.',
  content:'Specific, clear, useful copy and accurate status labels; no invented claims.',
  consistency:'Consistent components, states and visual patterns across screens.',
  responsiveness:'Usable visual composition at all three captured viewport sizes.',
  accessibilityCues:'Visible labels, contrast cues and legible controls; screenshots cannot prove accessibility compliance.'
};
const scale={1:'Fundamental problems',2:'Substantial revision needed',3:'Acceptable with noticeable weaknesses',4:'Strong with minor issues',5:'Excellent, purposeful and consistent'};
const notice='Descriptive paired screenshot review only; not proof of usability, accessibility compliance, causation or universal model superiority.';
export function benchmarkCases(){return structuredClone(catalog);}
function rootPath(root,rel){return safe(root,base+'/'+rel);}
function writeNew(file,data){fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});}
function json(root,rel){const p=safe(root,rel);if(!fs.statSync(p).isFile()||fs.statSync(p).size>1024*1024)throw new Error('Expected a JSON file of at most 1 MiB');return readJSON(p);}
function setup(root){root=fs.realpathSync(root);const c=json(root,base+'/study.json');if(c.version!==1||typeof c.studyId!=='string'||!catalog.some(x=>x.id===c.case?.id))throw new Error('Invalid benchmark study');return {root,c};}
function controls(c){
  if(!nonempty(c.controls?.model)||!nonempty(c.controls?.stack)||!nonempty(c.controls?.contentFixture)||!nonempty(c.controls?.allowedTools)||!nonempty(c.controls?.environment)||!Number.isInteger(c.controls?.timeBudgetMinutes)||c.controls.timeBudgetMinutes<1||c.controls.timeBudgetMinutes>1440)throw new Error('Complete model, stack, content fixture, allowed tools, capture environment and equal time budget in study.json');
  if(!Number.isInteger(c.minimumReviewers)||c.minimumReviewers<3||c.minimumReviewers>30)throw new Error('minimumReviewers must be 3–30');
  if(canonical(c.case)!==canonical(catalog.find(x=>x.id===c.case.id))||canonical(c.viewports)!==canonical(sizes))throw new Error('Case and viewport protocol cannot be changed');
  return digest(c);
}
export function benchmarkInit(root,caseId){
  root=fs.realpathSync(root);const selected=catalog.find(x=>x.id===caseId);
  if(!selected)throw new Error('Unknown case; run designflow benchmark cases');
  const folder=safe(root,base);fs.mkdirSync(folder);
  const c={version:1,studyId:crypto.randomUUID(),case:selected,viewports:sizes,minimumReviewers:3,controls:{model:'',stack:'',contentFixture:'',allowedTools:'',environment:'',timeBudgetMinutes:null}};
  writeNew(rootPath(root,'study.json'),c);
  fs.mkdirSync(rootPath(root,'runs'));fs.mkdirSync(rootPath(root,'reviews'));
  const example={version:1,elapsedMinutes:null,humanMinutes:null,toolCalls:null,notes:'',screenshots:selected.screens.flatMap(screen=>sizes.map(({width,height})=>({screen,width,path:'captures/'+screen+'-'+width+'.png'})))};
  writeNew(rootPath(root,'run-template.json'),example);
  return {study:base+'/study.json',runTemplate:base+'/run-template.json',case:selected,notice:'Complete shared controls before rendering either variant. Use separate workspaces and the same content, model, budget and environment.'};
}
function png(root,rel,width,height){
  const p=safe(root,rel),stat=fs.statSync(p);
  if(!stat.isFile()||stat.size<33||stat.size>16*1024*1024)throw new Error('PNG must be a regular file up to 16 MiB: '+rel);
  const b=fs.readFileSync(p);
  if(!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.toString('ascii',12,16)!=='IHDR'||b.readUInt32BE(16)!==width||b.readUInt32BE(20)!==height)throw new Error('Expected exact '+width+'x'+height+' PNG: '+rel);
  const decoded=PNG.sync.read(b);if(decoded.width!==width||decoded.height!==height)throw new Error('Invalid screenshot dimensions');
  return b;
}
export async function benchmarkCapture(root,variant,urls){
  if(!variants.includes(variant))throw new Error('Variant must be baseline or designflow');
  const x=setup(root);root=x.root;const c=x.c,studyDigest=controls(c);
  if(!Array.isArray(urls)||urls.length!==c.case.screens.length||new Set(urls).size!==urls.length)throw new Error('Supply distinct --url values in the case screen order: '+c.case.screens.join(', '));
  for(const u of urls){
    const url=new URL(u);
    if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password)throw new Error('Only trusted loopback HTTP(S) URLs are supported');
  }
  const dest=rootPath(root,'captures-'+variant),draft=rootPath(root,'capture-'+variant+'.json');
  if(fs.existsSync(dest)||fs.existsSync(draft)||fs.existsSync(rootPath(root,'runs/'+variant)))throw new Error('Capture or registration already exists; preserve evidence and start a new study if needed');
  const req=createRequire(safe(root,'package.json'));let chromium;
  try{({chromium}=req('playwright'));}catch{throw new Error('Install trusted local Playwright and Chromium in the study directory before capture');}
  const browser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
  let created=false;
  try{
    fs.mkdirSync(dest);created=true;const screenshots=[],observations=[];
    for(const [i,screen] of c.case.screens.entries())for(const {width,height} of sizes){
      const origin=new URL(urls[i]).origin;
      const bc=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block'});
      try{
        let blockedRequests=0;const errors=[];
        await bc.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin||['data:','blob:'].includes(u.protocol))return route.continue();blockedRequests++;return route.abort();});
        await bc.routeWebSocket('**/*',ws=>ws.close());
        const page=await bc.newPage();page.on('pageerror',e=>errors.push(e.message.slice(0,300)));
        const response=await page.goto(urls[i],{waitUntil:'load',timeout:30000});
        if(!response?.ok()||new URL(page.url()).origin!==origin)throw new Error('Capture failed for '+screen);
        await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,3000))]));
        const rel=base+'/captures-'+variant+'/'+screen+'-'+width+'.png';
        await page.screenshot({path:safe(root,rel),animations:'disabled',fullPage:false,timeout:15000});
        screenshots.push({screen,width,path:rel});
        observations.push({screen,width,blockedRequests,pageErrors:errors,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1)});
      }finally{await bc.close();}
    }
    if(controls(setup(root).c)!==studyDigest)throw new Error('Study controls changed during capture; restart with a fresh study');
    writeNew(draft,{version:1,studyDigest,elapsedMinutes:null,humanMinutes:null,toolCalls:null,notes:'',screenshots,captureEnvironment:{browser:browser.version(),platform:process.platform,arch:process.arch,deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce'},observations});
    return {draft:base+'/capture-'+variant+'.json',screenshots:screenshots.length,observations,notice:'Inspect screenshots and capture issues; fill measured timings, notes and register the draft. Capture blocks off-origin requests so use local assets. It does not assess real task completion.'};
  }catch(e){if(created)fs.rmSync(dest,{recursive:true,force:true});throw e;}finally{await browser.close();}
}
function runManifest(root,c,variant){
  const r=json(root,base+'/runs/'+variant+'/manifest.json');
  if(r.variant!==variant||r.studyDigest!==controls(c)||r.version!==1||!Array.isArray(r.screenshots))throw new Error('Run protocol changed or invalid: '+variant);
  const expected=c.case.screens.flatMap(screen=>sizes.map(v=>({screen,...v})));
  if(r.screenshots.length!==expected.length||!Number.isFinite(r.elapsedMinutes)||r.elapsedMinutes<0||!Number.isFinite(r.humanMinutes)||r.humanMinutes<0||r.humanMinutes>r.elapsedMinutes)throw new Error('Invalid run evidence: '+variant);
  for(const [i,e] of expected.entries()){
    const item=r.screenshots[i],filename=e.screen+'-'+e.width+'.png';
    if(item.screen!==e.screen||item.width!==e.width||item.height!==e.height||item.file!==filename||hash(png(root,base+'/runs/'+variant+'/'+filename,e.width,e.height))!==item.sha256)throw new Error('Screenshot evidence changed: '+variant+'/'+filename);
  }
  return r;
}
export function benchmarkRegister(root,variant,file){
  if(!variants.includes(variant))throw new Error('Variant must be baseline or designflow');
  const x=setup(root);root=x.root;const c=x.c,studyDigest=controls(c);
  for(const v of variants)if(fs.existsSync(rootPath(root,'runs/'+v+'/manifest.json')))runManifest(root,c,v);
  if(!file)throw new Error('Use --file with a completed run manifest');
  const r=json(root,file);if(r.studyDigest!==undefined&&r.studyDigest!==studyDigest)throw new Error('Capture protocol changed before registration');
  const expected=c.case.screens.flatMap(screen=>sizes.map(v=>({screen,...v})));
  if(r.version!==1||!Number.isFinite(r.elapsedMinutes)||r.elapsedMinutes<0||!Number.isFinite(r.humanMinutes)||r.humanMinutes<0||r.humanMinutes>r.elapsedMinutes||!(r.toolCalls===null||Number.isInteger(r.toolCalls)&&r.toolCalls>=0)||!nonempty(r.notes,12,4000)||!Array.isArray(r.screenshots)||r.screenshots.length!==expected.length)throw new Error('Complete elapsedMinutes, humanMinutes, toolCalls (null if unknown), notes and exact screenshot coverage');
  const dest=rootPath(root,'runs/'+variant);if(fs.existsSync(dest))throw new Error('Variant already registered; use a new study rather than replacing evidence');
  // Validate all input bytes before creating any run files.
  const images=expected.map(e=>{
    const found=r.screenshots.filter(s=>s.screen===e.screen&&s.width===e.width);
    if(found.length!==1)throw new Error('Missing or duplicate screenshot '+e.screen+' '+e.width);
    const bytes=PNG.sync.write(PNG.sync.read(png(root,found[0].path,e.width,e.height)));
    return {...e,file:e.screen+'-'+e.width+'.png',sha256:hash(bytes),bytes};
  });
  const manifest={version:1,variant,studyDigest,elapsedMinutes:r.elapsedMinutes,humanMinutes:r.humanMinutes,toolCalls:r.toolCalls,notes:r.notes, ...(r.captureEnvironment?{captureEnvironment:r.captureEnvironment}:{}),...(Array.isArray(r.observations)?{observations:r.observations}:{}),screenshots:images.map(({bytes,...rest})=>rest)};
  fs.mkdirSync(dest);
  try{for(const i of images)fs.writeFileSync(path.join(dest,i.file),i.bytes,{flag:'wx'});writeNew(path.join(dest,'manifest.json'),manifest);}catch(e){fs.rmSync(dest,{recursive:true,force:true});throw e;}
  return {registered:variant,screenshots:images.length,overBudget:r.elapsedMinutes>c.controls.timeBudgetMinutes,notice:'Registration records supplied evidence and self-reported time; it does not authenticate the run.'};
}
function verifiedPacket(root,c){
  const p=json(root,base+'/packet.json');
  const runs=Object.fromEntries(variants.map(v=>[v,runManifest(root,c,v)]));
  if(p.version!==1||!variants.includes(p.mapping?.A)||!variants.includes(p.mapping?.B)||p.mapping.A===p.mapping.B||p.studyDigest!==controls(c)||p.packetId!==digest({studyDigest:p.studyDigest,mapping:p.mapping,runs}))throw new Error('Review packet no longer matches registered evidence');
  for(const s of sides)for(const img of runs[p.mapping[s]].screenshots)if(hash(png(root,base+'/review-packet/'+s+'/'+img.file,img.width,img.height))!==img.sha256)throw new Error('Review packet screenshot changed');
  return {p,runs};
}
export function benchmarkPacket(root){
  const x=setup(root);root=x.root;const c=x.c;
  if(fs.existsSync(rootPath(root,'packet.json'))){const {p}=verifiedPacket(root,c);return {packet:base+'/review-packet',packetId:p.packetId,notice:'Existing packet verified; share only review-packet, not packet.json or run metadata.'};}
  const studyDigest=controls(c),runs=Object.fromEntries(variants.map(v=>[v,runManifest(root,c,v)]));
  const mapping=crypto.randomInt(2)?{A:'baseline',B:'designflow'}:{A:'designflow',B:'baseline'};
  const packetId=digest({studyDigest,mapping,runs}),dest=rootPath(root,'review-packet');
  fs.mkdirSync(dest);
  try{
    for(const s of sides){fs.mkdirSync(path.join(dest,s));for(const img of runs[mapping[s]].screenshots)fs.copyFileSync(rootPath(root,'runs/'+mapping[s]+'/'+img.file),path.join(dest,s,img.file),fs.constants.COPYFILE_EXCL);}
    writeNew(path.join(dest,'review-template.json'),{version:1,packetId,reviewer:'',preference:null,reason:'',scores:Object.fromEntries(sides.map(s=>[s,Object.fromEntries(Object.keys(rubric).map(k=>[k,{score:null,evidence:''}]))])),blockers:{A:[],B:[]}});
    writeNew(path.join(dest,'instructions.json'),{case:c.case,viewports:c.viewports,rubric,scale,notice,steps:['Inspect every paired screenshot without knowing the production method.','Use a unique pseudonymous reviewer ID and score both sides independently, 1–5, with a specific observation for each criterion.','Record blocking issues separately and choose A, B or tie; do not infer unobserved interaction behavior.']});
    const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
    const sections=c.case.screens.flatMap(screen=>sizes.map(v=>`<section><h2>${esc(screen.replaceAll('-',' '))} · ${v.width} × ${v.height}</h2><div class="pair">${sides.map(s=>`<figure><figcaption>Design ${s}</figcaption><a href="${s}/${screen}-${v.width}.png"><img src="${s}/${screen}-${v.width}.png" alt="Design ${s}, ${esc(screen)}, ${v.width} pixel viewport" loading="lazy"></a></figure>`).join('')}</div></section>`)).join('');
    fs.writeFileSync(path.join(dest,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Blind design review</title><style>body{margin:0 auto;padding:24px;max-width:1600px;background:#f6f5f2;color:#242621;font:16px/1.5 system-ui,sans-serif}h1{font-size:2rem;line-height:1.2;margin:0 0 16px}h2{font-size:1.1rem;margin:24px 0 8px;text-transform:none}section{border-top:1px solid #b9bcb3;margin-block:32px}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0;min-width:0}figcaption{font-weight:600;margin-bottom:8px}img{display:block;width:100%;height:auto;border:1px solid #b9bcb3}a{color:#134d39}p{max-width:75ch}@media(max-width:600px){.pair{grid-template-columns:1fr}body{padding:12px}}</style><main><h1>Blind design review: ${esc(c.case.label)}</h1><p>${esc(c.case.scenario)}</p><p>Inspect all pairs; click an image to view its original size. <a href="instructions.json">Scoring criteria and instructions</a> · <a href="review-template.json">Reviewer JSON template</a></p><p>Score each design independently. Screenshots are not evidence of functional accessibility or task completion.</p>${sections}</main></html>`,{flag:'wx'});
    writeNew(rootPath(root,'packet.json'),{version:1,packetId,studyDigest,mapping});
  }catch(e){fs.rmSync(dest,{recursive:true,force:true});throw e;}
  return {packet:base+'/review-packet',packetId,notice:'Share only review-packet. Assignment is hidden in local packet.json; reviewers should not have study-root access. PNGs may themselves contain identifying content; inspect before sharing.'};
}
function validateReview(r,p){
  if(r.version!==1||r.packetId!==p.packetId||!idPattern.test(r.reviewer??'')||!['A','B','tie'].includes(r.preference)||!nonempty(r.reason,12)||!r.scores||!r.blockers)throw new Error('Invalid review, packet ID, reviewer alias or preference');
  for(const s of sides){
    if(!r.scores[s]||Object.keys(r.scores[s]).length!==Object.keys(rubric).length||!Array.isArray(r.blockers[s])||r.blockers[s].length>20||r.blockers[s].some(b=>!nonempty(b,12)))throw new Error('Invalid score coverage or blockers for '+s);
    for(const k of Object.keys(rubric)){const a=r.scores[s][k];if(!Number.isInteger(a?.score)||a.score<1||a.score>5||!nonempty(a.evidence,12))throw new Error('Score 1–5 with concrete evidence required: '+s+' '+k);}
  }
}
export function benchmarkReview(root,file){
  const x=setup(root);root=x.root;const {p}=verifiedPacket(root,x.c);
  if(!file)throw new Error('Use --file with a completed reviewer JSON');
  const r=json(root,file);validateReview(r,p);
  writeNew(rootPath(root,'reviews/'+r.reviewer+'.json'),r);
  return {recorded:r.reviewer,notice:'Reviewer alias is not identity verification. Use independent, blinded reviewers.'};
}
const mean=xs=>Number((xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(2));
export function benchmarkReport(root){
  const {root:r,c}=setup(root);
  const registered=variants.filter(v=>fs.existsSync(rootPath(r,'runs/'+v+'/manifest.json')));
  const basic={case:c.case.id,studyId:c.studyId,registered,minimumReviewers:c.minimumReviewers,notice};
  let studyDigest;
  try{studyDigest=controls(c);}catch(e){
    if(registered.length||fs.existsSync(rootPath(r,'packet.json')))throw e;
    return {...basic,status:'awaiting-controls',reviewers:0,issues:[e.message]};
  }
  for(const v of registered)runManifest(r,c,v);
  if(!fs.existsSync(rootPath(r,'packet.json')))return {...basic,status:registered.length<2?'awaiting-runs':'awaiting-packet',reviewers:0};
  const {p,runs}=verifiedPacket(r,c),reviews=[];
  for(const f of fs.readdirSync(rootPath(r,'reviews')).sort()){
    if(!f.endsWith('.json'))continue;
    const v=json(r,base+'/reviews/'+f);validateReview(v,p);
    if(f!==v.reviewer+'.json'||reviews.some(x=>x.reviewer===v.reviewer))throw new Error('Duplicate reviewer or mismatched review filename');
    reviews.push(v);
  }
  const costs=Object.fromEntries(variants.map(v=>[v,{elapsedMinutes:runs[v].elapsedMinutes,humanMinutes:runs[v].humanMinutes,toolCalls:runs[v].toolCalls,overBudget:runs[v].elapsedMinutes>c.controls.timeBudgetMinutes}]));
  if(reviews.length<c.minimumReviewers)return {...basic,status:'awaiting-reviewers',reviewers:reviews.length,costs};
  const lookup=Object.fromEntries(sides.map(s=>[p.mapping[s],s]));
  const result=Object.fromEntries(Object.keys(rubric).map(k=>{
    const b=reviews.map(v=>v.scores[lookup.baseline][k].score),d=reviews.map(v=>v.scores[lookup.designflow][k].score);
    const deltas=d.map((v,i)=>v-b[i]);
    return [k,{baseline:mean(b),designflow:mean(d),pairedDelta:mean(deltas),deltaRange:[Math.min(...deltas),Math.max(...deltas)]}];
  }));
  const overall=Object.fromEntries(variants.map(v=>[v,mean(reviews.map(r=>mean(Object.values(r.scores[lookup[v]]).map(x=>x.score))))]));
  const preferences={baseline:0,designflow:0,tie:0};for(const r of reviews)preferences[r.preference==='tie'?'tie':p.mapping[r.preference]]++;
  const blockers=Object.fromEntries(variants.map(v=>[v,reviews.flatMap(r=>r.blockers[lookup[v]].map(issue=>({reviewer:r.reviewer,issue})))]));
  const reviewerDeltas=reviews.map(r=>({reviewer:r.reviewer,delta:Number((mean(Object.values(r.scores[lookup.designflow]).map(x=>x.score))-mean(Object.values(r.scores[lookup.baseline]).map(x=>x.score))).toFixed(2))}));
  const budgetMatched=!Object.values(costs).some(v=>v.overBudget);
  const captureEnvironmentMatched=runs.baseline.captureEnvironment&&runs.designflow.captureEnvironment?canonical(runs.baseline.captureEnvironment)===canonical(runs.designflow.captureEnvironment):null;
  return {...basic,status:'reviewed',reviewers:reviews.length,protocolDigest:studyDigest,criteria:result,overall,pairedDelta:mean(reviewerDeltas.map(r=>r.delta)),reviewerDeltas,preferences,blockers,costs,budgetMatched,captureEnvironmentMatched,interpretation:captureEnvironmentMatched===false?'Protocol deviation: recorded capture environments differ. Treat comparisons as exploratory.':budgetMatched?'Within declared time budget; controls are self-reported, not independently verified.':'Protocol deviation: at least one run exceeded the equal time budget. Treat comparisons as exploratory.'};
}
