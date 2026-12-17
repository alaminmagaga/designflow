import fs from 'node:fs';
import {sha256} from './trust.js';
import {fileURLToPath} from 'node:url';
import {safe,readJSON,writeJSON,digest} from './workflow.js';
import {activeProfile,listProfiles} from './intelligence.js';

const catalog=JSON.parse(fs.readFileSync(fileURLToPath(new URL('../intelligence/reference-catalog.json',import.meta.url)),'utf8'));
const boardPath='.designflow/reference-board.json';
const assetPattern=/^\.designflow\/reference-assets\/[a-zA-Z0-9_-]{1,100}\.(?:png|jpe?g|webp)$/i;
const fields=['layout','palette','typography','density','interaction','accessibility','content','imagery'];
const idPattern=/^[a-z0-9][a-z0-9_-]{0,79}$/;
const text=(v,min=20,max=2000)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!/^(?:todo|tbd|placeholder|n\/a|pending)\b/i.test(v.trim());
const words=s=>new Set(String(s??'').toLowerCase().match(/[a-z0-9][a-z0-9.-]+/g)??[]);
const URLok=s=>{try{const u=new URL(s);return typeof s==='string'&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!/\s/.test(s)&&s.length<=2048;}catch{return false;}};
const canonical=s=>{const u=new URL(s);return u.origin+u.pathname.replace(/\/$/,'')+u.search;};
const dateOK=s=>{try{return /^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s).toISOString().slice(0,10)===s&&s<=new Date().toISOString().slice(0,10);}catch{return false;}};
const normalized=s=>String(s??'').toLowerCase().replace(/\s+/g,' ').trim();
const contextHash=ctx=>digest(ctx.root,['.designflow/brief.md','.designflow/research.md','.designflow/creative-brief.json'],ctx.config.hashVersion??1);
export function referenceCatalog(){return structuredClone(catalog);}
export function discoverReferences(profile='general',query='',limit=10,{includeDirectories=false}={}){
  if(!listProfiles().some(p=>p.id===profile))throw new Error('Unknown reference profile');
  if(!Number.isInteger(limit)||limit<1||limit>50)throw new Error('Reference limit must be 1–50');
  const q=words(query);
  const ranked=catalog.filter(r=>includeDirectories||r.kind!=='directory').map(r=>{
    const topic=words(r.tags.join(' ')),headline=words(r.title+' '+r.prompt+' '+r.axes.join(' '));
    const matches=[...q].filter(x=>topic.has(x)||headline.has(x));
    const score=(r.profiles.includes(profile)?8:0)+(r.profiles.includes('general')?2:0)+matches.length*3+(r.kind==='directory'?-2:0);
    return {...r,score,matched:matches,reason:[r.profiles.includes(profile)?'profile match':null,matches.length?'topic: '+matches.join(', '):null,r.kind==='directory'?'discovery only':null].filter(Boolean).join('; ')||'cross-domain reference'};
  }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  // Diversify publishers, then fill remaining slots. A directory is never evidence.
  const result=[],seen=new Set();
  for(const r of ranked)if(!seen.has(r.publisher)&&result.length<limit){result.push(r);seen.add(r.publisher);}
  for(const r of ranked)if(result.length<limit&&!result.some(x=>x.id===r.id))result.push(r);
  return result;
}
export function referencePlan(ctx,query='',limit=8){
  const profile=activeProfile(ctx).id;
  const brief=readJSON(safe(ctx.root,'.designflow/creative-brief.json'));
  const terms=[query,brief.primaryTask,brief.visualObjective,brief.constraints].filter(x=>typeof x==='string').join(' ').slice(0,2400);
  return {profile,method:'offline curated ranking; visit primary sources to confirm observations',candidates:discoverReferences(profile,terms,limit),
    searches:[profile+' '+query+' accessible service interaction examples',profile+' '+query+' visual hierarchy typography color actual use cases',profile+' '+query+' regional language mobile low bandwidth design'].map(x=>x.trim()),
    researchRules:['Prefer first-party sources and real comparable user journeys.','Record observation, applicability and a deliberate departure from the source.','Reference directory links alone are not evidence.','Do not copy brand assets, text, screenshots or interface identity.']};
}
export function initReferenceBoard(ctx,query='',limit=8){
  const file=safe(ctx.root,boardPath);
  if(fs.existsSync(file))throw new Error('Reference board already exists; edit it or run reference-rebase after changing the brief');
  if(!ctx.config.intelligenceVersion)throw new Error('Run designflow upgrade --profile before creating a reference board');
  if(!Number.isInteger(limit)||limit<3||limit>20)throw new Error('Board size must be 3–20');
  const plan=referencePlan(ctx,query,limit);
  const board={version:1,profile:plan.profile,cycle:ctx.state.cycle,contextDigest:contextHash(ctx),query,
    entries:plan.candidates.map(r=>({id:r.id,title:r.title,publisher:r.publisher,url:r.url,kind:r.kind,axes:r.axes,use:'reference-only',status:'draft',accessedOn:'',observation:'',application:'',departure:''})),
    synthesis:{layout:'',palette:'',typography:'',interaction:'',originality:''}};
  fs.mkdirSync(safe(ctx.root,'.designflow/reference-assets'),{recursive:true});
  writeJSON(file,board);
  ctx.config.referenceVersion=1;writeJSON(safe(ctx.root,'.designflow/config.json'),ctx.config);
  return {created:boardPath,candidates:board.entries.length,notice:'Draft only. Inspect actual sources, complete evidence and direction reference IDs, then request human approval.'};
}
export function rebaseReferenceBoard(ctx){
  const file=safe(ctx.root,boardPath),board=readJSON(file);
  if(board.version!==1||!Array.isArray(board.entries))throw new Error('Invalid reference board');
  board.profile=activeProfile(ctx).id;board.cycle=ctx.state.cycle;board.contextDigest=contextHash(ctx);
  for(const r of board.entries)r.status='draft';
  writeJSON(file,board);
  return {notice:'Observations preserved as drafts; re-review each reference and synthesis against the revised brief.'};
}
export function referenceAssessment(ctx,{directions=true}={}){
  if(!ctx.config.referenceVersion)return {enabled:false,pass:true,issues:[],reviewed:0,entries:[]};
  const issues=[],entries=[],assets=[];let board;
  try{board=readJSON(safe(ctx.root,boardPath));}catch(e){return {enabled:true,pass:false,issues:['Create reference board: '+e.message],reviewed:0,entries:[]};}
  if(ctx.config.referenceVersion!==1||board?.version!==1||!Array.isArray(board.entries)||board.entries.length<3||board.entries.length>30)return {enabled:true,pass:false,issues:['Invalid reference board schema (3–30 entries required)'],reviewed:0,entries:[]};
  if(board.profile!==activeProfile(ctx).id||board.cycle!==ctx.state.cycle||board.contextDigest!==contextHash(ctx))issues.push('Reference board is stale for this profile, cycle or brief; run reference-rebase and re-review');
  const used=new Set(),urls=new Set(),publishers=new Set(),covered=new Set(),reviewed=new Set(),seenObservations=new Set();
  for(const r of board.entries){
    if(!r||typeof r!=='object'||!idPattern.test(r.id??'')||used.has(r.id)){issues.push('Invalid or duplicate reference ID');continue;}
    used.add(r.id);
    const curated=catalog.find(c=>c.id===r.id);
    if(curated&&(r.url!==curated.url||r.publisher!==curated.publisher||r.kind!==curated.kind))issues.push(r.id+': curated source identity changed; use a new custom ID');
    if(!URLok(r.url)||urls.has(canonical(r.url))||!text(r.publisher,2,200)||!text(r.title,3,240)||!['standard','guidance','design-system','pattern','technical-example','research-guidance','product-example','directory'].includes(r.kind)||r.use!=='reference-only'||!Array.isArray(r.axes)||!r.axes.length||r.axes.some(a=>!fields.includes(a))||!['draft','reviewed','rejected'].includes(r.status)){
      issues.push(r.id+': invalid attribution, source kind, design axes, status or reference-only declaration');continue;
    }
    urls.add(canonical(r.url));
    const known=catalog.find(c=>canonical(c.url)===canonical(r.url));
    if(known&&(r.publisher!==known.publisher||r.kind!==known.kind))issues.push(r.id+': known source attribution or kind changed');
    let visual=null;
    if(r.visual!==undefined){
      try{
        const v=r.visual;
        if(!v||!assetPattern.test(v.path??'')||!text(v.permission,20,1000)||!text(v.attribution,3,500)||!text(v.alt,3,240)||!/^([a-f0-9]{64})$/.test(v.sha256??''))throw new Error('Visual requires local asset path, checksum, alt, attribution and permission evidence');
        const image=safe(ctx.root,v.path);
        if(!fs.statSync(image).isFile()||fs.statSync(image).size>10*1024*1024)throw new Error('Invalid or oversized visual asset');
        const bytes=fs.readFileSync(image),extension=v.path.toLowerCase().split('.').at(-1);
        const format=extension==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):extension==='webp'?bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP':bytes[0]===255&&bytes[1]===216;
        if(!format||sha256(bytes)!==v.sha256)throw new Error('Visual asset format or checksum mismatch');
        assets.push(v.path);visual={path:v.path,sha256:v.sha256,alt:v.alt,attribution:v.attribution,permission:v.permission};
      }catch(e){issues.push(r.id+': '+e.message);}
    }
    entries.push({id:r.id,title:r.title,publisher:r.publisher,url:r.url,status:r.status,axes:r.axes,observation:r.observation,application:r.application,departure:r.departure,visual});
    if(r.status!=='reviewed')continue;
    if(r.kind==='directory'||curated?.kind==='directory'||known?.kind==='directory'){issues.push(r.id+': directory is not primary visual evidence');continue;}
    if(!dateOK(r.accessedOn)||!text(r.observation)||!text(r.application)||!text(r.departure)){
      issues.push(r.id+': record reviewed date, concrete original observation, project application and deliberate departure');continue;
    }
    if(new Set([r.observation,r.application,r.departure].map(normalized)).size!==3){issues.push(r.id+': observation, application and departure must be distinct');continue;}
    if(seenObservations.has(normalized(r.observation))){issues.push(r.id+': repeated observation; use source-specific evidence');continue;}
    seenObservations.add(normalized(r.observation));
    reviewed.add(r.id);publishers.add(normalized(r.publisher));r.axes.forEach(a=>covered.add(a));
  }
  if(reviewed.size<3||publishers.size<3)issues.push('Review at least three primary references from three distinct publishers');
  for(const axis of ['layout','palette','typography','interaction'])if(!covered.has(axis))issues.push('Reviewed evidence must cover '+axis);
  for(const field of ['layout','palette','typography','interaction','originality'])if(!text(board.synthesis?.[field]))issues.push('Complete synthesis: '+field);
  if(directions){
    const base=safe(ctx.root,'.designflow/directions');
    for(const dir of fs.readdirSync(base,{withFileTypes:true}).filter(x=>x.isDirectory())){
      try{
        const meta=readJSON(safe(ctx.root,'.designflow/directions/'+dir.name+'/direction.json'));
        if(!Array.isArray(meta.referenceIds)||new Set(meta.referenceIds).size<2||meta.referenceIds.some(x=>!reviewed.has(x))||!text(meta.originality))issues.push(dir.name+': cite at least two reviewed reference IDs and describe a specific original departure');
      }catch(e){issues.push(dir.name+': '+e.message);}
    }
  }
  return {enabled:true,pass:issues.length===0,issues,reviewed:reviewed.size,publishers:publishers.size,axes:[...covered].sort(),entries,assets:[...new Set(assets)],synthesis:board.synthesis,notice:'Checks metadata completeness, not truth, permission or aesthetic quality. Human review required.'};
}
