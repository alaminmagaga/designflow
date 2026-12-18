import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {safe,readJSON,writeJSON,digest} from './workflow.js';
import {detectStack} from './components.js';
import {activeProfile} from './intelligence.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../intelligence/foundation-catalog.json',import.meta.url),'utf8'));
const boardPath='.designflow/component-foundation.json';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const note=s=>typeof s==='string'&&s.trim().length>=30&&s.length<=2000&&!/^(todo|pending|tbd|placeholder)\b/i.test(s.trim());
const exact=/^(?:\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|[a-f0-9]{40}|[a-f0-9]{64})$/;
const compatible=(x,s,style)=>x.stacks.includes(s)&&(!x.styles.length||x.styles.includes(style));
const ids=()=>Object.fromEntries(catalog.map(x=>[x.id,x]));
export const foundationCatalog=()=>structuredClone(catalog);
export function foundationPlan(c,options={}){
  const detected=detectStack(c,options),profile=activeProfile(c).id;
  const {stack,style,dependencies}=detected;
  if(stack==='unknown'||style==='unknown')return {profile,detected,recommendation:null,candidates:[],notice:'Confirm project web stack/style; do not migrate or install anything by inference.'};
  const candidates=catalog.filter(x=>compatible(x,stack,style));
  const family=dependencies.includes('react-aria-components')?'react-aria':dependencies.some(x=>x==='radix-ui'||x.startsWith('@radix-ui/'))?'radix':'base-ui';
  const core=stack==='react'&&style==='tailwind'?'shadcn':style==='bootstrap'?'bootstrap':'native';
  const primitive=core==='shadcn'?family:stack==='vue'?'vue-reka':stack==='svelte'?'svelte-bits':null;
  const analytics=['healthcare','data-analytics','enterprise-saas','productivity','climate-geospatial'].includes(profile);
  const optional=candidates.filter(x=>['application','creative','visualization','motion','icons'].includes(x.role)).map(x=>({...x,recommended:x.id==='lucide'||x.id==='recharts'&&analytics||x.id==='echarts'&&analytics&&stack!=='react'||x.id==='untitled-ui'&&profile==='enterprise-saas',requiresItemReview:true}));
  return {profile,detected,recommendation:{core,primitive,visualization:analytics?(stack==='react'?'recharts':'echarts'):null,icons:'lucide'},candidates,optional,notice:'Free-first component strategy. Select only needed libraries, review exact source/license/peer dependencies, prototype in isolation, preserve existing production stack. No network or installation.'};
}
export function enableFoundation(c){if(c.config.foundationVersion!==1){c.config.foundationVersion=1;writeJSON(safe(c.root,'.designflow/config.json'),c.config);}return {enabled:true,notice:'Enable before direction approval; existing approval hash may become stale.'};}
export function initFoundation(c,options={}){
  if(c.config.foundationVersion!==1)throw new Error('Run foundation-enable first');
  const p=safe(c.root,boardPath);if(fs.existsSync(p))throw new Error('Foundation board already exists');
  const plan=foundationPlan(c,options);if(!plan.recommendation)throw new Error('Confirm web stack and style explicitly');
  const board={version:1,cycle:c.state.cycle,profile:plan.profile,stack:plan.detected.stack,style:plan.detected.style,manifestPath:plan.detected.manifestPath,foundation:plan.recommendation.core,primitive:plan.recommendation.primitive,libraries:[],stackRationale:'',designSystem:'',status:'draft',directions:[]};
  writeJSON(p,board);return {path:boardPath,board,plan};
}
// Inspect downloaded registry JSON as inert review evidence. No network, code execution, or installs.
export function inspectRegistry(c,rel){
  if(typeof rel!=='string'||!/^\.designflow\/registry-evidence\/[a-zA-Z0-9_-]+\.json$/.test(rel))throw new Error('Registry evidence must be a local .designflow/registry-evidence/<id>.json snapshot');
  const p=safe(c.root,rel);if(fs.statSync(p).size>2e6)throw new Error('Registry evidence exceeds 2 MB');
  const bytes=fs.readFileSync(p),item=JSON.parse(bytes);
  if(typeof item.name!=='string'||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(item.name)||!Array.isArray(item.files)||!item.files.length||item.files.length>40)throw new Error('Invalid registry item');
  const files=item.files.map(f=>{if(typeof f.path!=='string'||!/^[\w./-]+$/.test(f.path)||f.path.startsWith('/')||f.path.split('/').some(s=>s==='..'||s==='.'||!s)||typeof f.content!=='string')throw new Error('Registry file must have a safe relative path and inlined text');return {path:f.path,type:f.type,bytes:Buffer.byteLength(f.content),sha256:sha(f.content)};});
  if(['dependencies','devDependencies','registryDependencies'].some(k=>item[k]!==undefined&&!Array.isArray(item[k])))throw new Error('Invalid dependency array');
  const dependencies=[...(item.dependencies??[]),...(item.devDependencies??[]),...(item.registryDependencies??[])];if(dependencies.length>100||dependencies.some(d=>typeof d!=='string'||d.length>300))throw new Error('Invalid dependency list');
  return {name:item.name,sha256:sha(bytes),files,dependencies,notice:'Untrusted code snapshot: inspect code, provenance, version, license and dependencies manually before adoption; no execution.'};
}
export function foundationAssessment(c,stage='direction'){
 if(!c.config.foundationVersion||stage!=='direction')return {enabled:false,pass:true,issues:[],paths:[]};
 const issues=[],paths=[boardPath],add=s=>issues.push(s);
 try{
  if(c.config.foundationVersion!==1)throw new Error('Unsupported foundation version');
  const b=readJSON(safe(c.root,boardPath)),all=ids();
  if(b.version!==1||b.cycle!==c.state.cycle||b.profile!==activeProfile(c).id)throw new Error('Stale foundation review; re-review current cycle');
  const plan=foundationPlan(c,{stack:b.stack,style:b.style,manifestPath:b.manifestPath});
  if(!plan.recommendation||b.status!=='reviewed'||!note(b.stackRationale)||!note(b.designSystem))add('Confirm stack, reviewed foundation and original semantic design system');
  const core=all[b.foundation],primitive=all[b.primitive];
  if(!core||core.role!=='foundation'||!compatible(core,b.stack,b.style))add('Choose a compatible foundation');
  if(b.primitive!==null&&(!primitive||primitive.role!=='primitive'||!compatible(primitive,b.stack,b.style)))add('Choose one compatible primitive family or null');
  if(core?.families&&!core.families.includes(b.primitive))add('Select a compatible shadcn primitive family');
  if(!Array.isArray(b.libraries)||b.libraries.length>18)throw new Error('Invalid library inventory');
  const seen=new Set();
  for(const l of b.libraries){
    const x=all[l.id];
    if(!x||seen.has(l.id)||!compatible(x,b.stack,b.style)){add('Unknown, duplicate or incompatible library: '+l.id);continue;}seen.add(l.id);
    if(x.role==='primitive'&&l.id!==b.primitive)add('Do not mix primitive families: '+l.id);
    if(x.families&&x.role!=='foundation'&&!x.families.includes(b.primitive))add('Incompatible primitive family for '+l.id);
    if(!exact.test(l.version??'')||!note(l.licenseEvidence)||!note(l.dependencyReview)||!note(l.reason)||!note(l.visualAdaptation))add('Pin release/commit and review license, dependencies, use and visual adaptation: '+l.id);
    if(x.access!=='open-source'&&x.access!=='project-owned'&&(!note(l.permissionEvidence)||!['open-source-item','licensed-private'].includes(l.rights)))add('Document item-specific rights for '+l.id);
    const snapshots=l.snapshots??(l.snapshot?[{file:l.snapshot,sha256:l.snapshotSha256,sourceUrl:l.sourceUrl}]:[]);
    if(!Array.isArray(snapshots)||snapshots.length>30)throw new Error('Invalid registry snapshot inventory');
    if(l.id==='shadcn'&&!snapshots.length)add('Retain actual shadcn registry source snapshots');
    for(const snapshot of snapshots){
      const u=new URL(snapshot.sourceUrl??'');
      if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw new Error('Record a public HTTPS source URL without credentials or query');
      const item=inspectRegistry(c,snapshot.file);
      if(item.sha256!==snapshot.sha256)add('Registry snapshot changed: '+l.id);
      paths.push(snapshot.file);
    }
  }
  for(const required of [b.foundation,b.primitive].filter(x=>x&&x!=='native'))if(!seen.has(required))add('Missing reviewed library: '+required);
  const names=fs.readdirSync(safe(c.root,'.designflow/directions'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
  if(!Array.isArray(b.directions)||b.directions.length!==names.length||!names.length)throw new Error('Review every rendered direction');
  for(const name of names){
    const rows=b.directions.filter(x=>x.target===name),r=rows[0],dir='.designflow/directions/'+name;
    if(rows.length!==1||r.status!=='reviewed'||!note(r.composition)||!note(r.interactionEvidence)||!note(r.originality)) {add('Review rendered component composition for '+name);continue;}
    if(r.digest!==digest(c.root,[dir],c.config.hashVersion??1))add('Direction changed; re-review '+name);
    if(!Array.isArray(r.components)||!r.components.length||r.components.some(x=>!note(x)))add('Record actual component use: '+name);
    if(b.foundation!=='native'){
      if(!Array.isArray(r.sourceFiles)||!r.sourceFiles.length||!r.sourceFiles.some(f=>typeof f==='string'&&/\.(tsx|jsx|vue|svelte|js|ts)$/.test(f))) {add('Attach actual isolated prototype source and build evidence: '+name);continue;}
      for(const file of r.sourceFiles){if(typeof file!=='string'||!file.startsWith(dir+'/')||path.posix.normalize(file)!==file||!fs.statSync(safe(c.root,file)).isFile())add('Invalid prototype source: '+file);}
      if(!note(r.buildEvidence))add('Record actual prototype build and browser evidence: '+name);
    }
  }
 }catch(e){add(e.message);}
 return {enabled:true,pass:!issues.length,issues,paths:[...new Set(paths)],notice:'Evidence check, not independent proof of runtime imports, licensing or aesthetics.'};
}
