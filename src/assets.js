import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {PNG} from 'pngjs';
import {safe,files,readJSON,writeJSON,assertPrior,browserEvidence} from './workflow.js';
import {sha256} from './trust.js';
import {activeProfile} from './intelligence.js';

const catalog=JSON.parse(fs.readFileSync(new URL('../intelligence/asset-catalog.json',import.meta.url),'utf8'));
const ids=/^[a-z][a-z0-9-]{0,59}$/, hex=/^[a-f0-9]{64}$/;
const validStages=['direction','specification','implementation'], imageExt=/\.(png|jpe?g|webp|svg|avif|gif|ico|bmp|tiff?)$/i;
const note=(s,min=20)=>typeof s==='string'&&s.trim().length>=min&&s.length<=2000&&!/^(?:todo|tbd|pending|placeholder)\b/i.test(s.trim());
const url=s=>{try{const u=new URL(s);return typeof s==='string'&&u.protocol==='https:'&&!u.username&&!u.password&&s.length<=2048;}catch{return false;}};
const boardPath=stage=>'.designflow/asset-'+(stage==='implementation'?'specification':stage)+'.json';
const targets=(ctx,stage)=>stage==='direction'?fs.readdirSync(safe(ctx.root,'.designflow/directions'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort():['prototype'];
const targetRoot=(stage,target)=>stage==='direction'?'.designflow/directions/'+target:'.designflow/prototype';
const selected=ctx=>({selected:ctx.state.approvals.direction?.selected??null,hash:ctx.state.approvals.direction?.hash??null});
const iconSources=catalog.filter(x=>x.kind==='icons').map(x=>x.id);
const visualProfiles={
  'civic-tech':'Authentic local service settings, clear service diagrams and task-oriented icons; avoid fabricated citizen stories.',
  healthcare:'Respectful, consented photos or clear non-diagnostic illustrations; no fabricated patient identities.',
  'ngo-institutional':'Contextual documentary photography with permission, captions and actual programme context.',
  'enterprise-saas':'Prefer real interface content, diagrams and restrained consistent icons over ornamental stock photos.',
  productivity:'Prioritize task hierarchy and legible iconography; avoid decorative imagery in work areas.',
  'climate-geospatial':'Use attributable real maps, imagery and explanatory diagrams; do not invent scientific observations.',
  'data-analytics':'Prefer meaningful charts and accurate data visuals, not decorative graphics.',
  education:'Use task-relevant instructional diagrams and age/context-appropriate illustrations.',
  'mobile-low-bandwidth':'Minimize bytes; choose lightweight icons and essential images; provide usable text alternatives.',
  'ai-assistant':'Prioritize trustworthy task and source information; avoid generic glowing AI illustrations.'
};
export function assetCatalog(){return structuredClone(catalog);}
export function assetPlan(ctx,{subject=''}={}){
  if(typeof subject!=='string'||subject.length>500)throw new Error('Asset subject must be at most 500 characters');
  const profile=activeProfile(ctx).id,principle=visualProfiles[profile]??'Choose meaningful visual anchors based on real user tasks; imagery is optional when typography/content is stronger.';
  let brief={};try{brief=readJSON(safe(ctx.root,'.designflow/creative-brief.json'));}catch{}
  const context=[subject,brief.primaryTask,brief.visualObjective].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,300)).join(' | ');
  return {profile,principle,context,sourceCandidates:assetCatalog(),searchQuestions:[context+' authentic locally relevant documentary photography',context+' instructional diagram or product-specific illustration'].map(x=>x.trim()),generationPrompt:'Create original visual material for '+(context||profile)+'. '+principle+' Respect approved composition, crop and palette. No fake documentary claims, borrowed brand identity, embedded filler text or irrelevant decorative imagery.',notice:'Planning only. Inspect original sources and verify rights. Use authorized generation/search tools manually; no downloads, uploads or model calls.'};
}
export function enableAssets(ctx){
  if(ctx.config.assetVersion!==1){ctx.config.assetVersion=1;writeJSON(safe(ctx.root,'.designflow/config.json'),ctx.config);}
  return {enabled:true,notice:'Asset evidence is mandatory at all gates. Enable before direction approval; config changes invalidate old approvals.'};
}
export function initAssets(ctx,stage){
  if(!['direction','specification'].includes(stage))throw new Error('Asset init supports direction or specification');
  if(!ctx.config.assetVersion)throw new Error('Run asset-enable before direction approval');
  if(stage==='specification')assertPrior(ctx,stage);
  const p=safe(ctx.root,boardPath(stage));
  if(fs.existsSync(p))throw new Error('Asset board already exists; edit it or rebase');
  const names=targets(ctx,stage);if(!names.length||names.length>10||names.some(n=>!/^[\w-]{1,80}$/.test(n)))throw new Error('Create valid direction folders before asset-init');
  const board={version:1,stage,profile:activeProfile(ctx).id,cycle:ctx.state.cycle,direction:stage==='specification'?selected(ctx):null,strategies:names.map(target=>({target,status:'draft',visualAnchor:'',rationale:'',iconFamily:'none',iconMixReason:''})),assets:[]};
  writeJSON(p,board);return {path:boardPath(stage),board,notice:'Record only actual assets; a deliberate imagery-free approach is valid. Use asset-inspect to capture file checksum and dimensions.'};
}
export function rebaseAssets(ctx,stage){
  if(!['direction','specification'].includes(stage))throw new Error('Asset rebase supports direction or specification');
  if(stage==='specification')assertPrior(ctx,stage);
  const p=safe(ctx.root,boardPath(stage)),b=readJSON(p);
  if(b.version!==1||b.stage!==stage||!Array.isArray(b.assets)||!Array.isArray(b.strategies))throw new Error('Invalid asset board');
  b.profile=activeProfile(ctx).id;b.cycle=ctx.state.cycle;b.direction=stage==='specification'?selected(ctx):null;
  for(const s of b.strategies)s.status='draft';for(const a of b.assets)a.status='draft';
  writeJSON(p,b);return b;
}
function dimensions(bytes,ext){
  if(ext==='png'){
    if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('Invalid PNG');
    const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
    if(!width||!height||width*height>24000000)throw new Error('PNG exceeds 24 megapixels');
    const p=PNG.sync.read(bytes);return {width:p.width,height:p.height,format:'png'};
  }
  if(ext==='jpg'||ext==='jpeg'){
    if(bytes[0]!==255||bytes[1]!==216)throw new Error('Invalid JPEG');
    let i=2;while(i+8<bytes.length){
      if(bytes[i++]!==255)break;while(bytes[i]===255)i++;
      const marker=bytes[i++];if(marker===0xd9||marker===0xda)break;
      const length=bytes.readUInt16BE(i);if(length<2||i+length>bytes.length)break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8)return {height:bytes.readUInt16BE(i+3),width:bytes.readUInt16BE(i+5),format:'jpeg'};
      i+=length;
    }throw new Error('JPEG dimensions not found');
  }
  if(ext==='webp'){
    if(bytes.length<30||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')throw new Error('Invalid WebP');
    let i=12;while(i+8<=bytes.length){
      const tag=bytes.toString('ascii',i,i+4),len=bytes.readUInt32LE(i+4),j=i+8;
      if(j+len>bytes.length)break;
      if(tag==='VP8X'&&len>=10){if(bytes[j]&2)throw new Error('Animated WebP not supported; review motion separately');return {width:1+bytes.readUIntLE(j+4,3),height:1+bytes.readUIntLE(j+7,3),format:'webp'};}
      if(tag==='VP8L'&&len>=5&&bytes[j]===0x2f){const n=bytes.readUInt32LE(j+1);return {width:1+(n&0x3fff),height:1+((n>>>14)&0x3fff),format:'webp'};}
      if(tag==='VP8 '&&len>=10&&bytes.subarray(j+3,j+6).equals(Buffer.from([0x9d,1,0x2a])))return {width:bytes.readUInt16LE(j+6)&0x3fff,height:bytes.readUInt16LE(j+8)&0x3fff,format:'webp'};
      i=j+len+(len%2);
    }throw new Error('WebP dimensions not found');
  }
  if(ext==='svg'){
    const s=bytes.toString('utf8');
    if(bytes.length>256*1024||!/^\s*(?:<\?xml[^>]*\?>\s*)?<svg\b/i.test(s)||/<\s*(?:script|foreignObject|iframe|object|embed|style|image|animate|set|!DOCTYPE|!ENTITY)\b|\bon[a-z]+\s*=|\b(?:href|src)\s*=\s*["'](?!#)|url\s*\(|&#/i.test(s))throw new Error('SVG must be a small static vector without scripts, external references, animation or embedded images');
    return {width:null,height:null,format:'svg'};
  }
  throw new Error('Supported formats: PNG, JPEG, WebP and static SVG');
}
export function inspectAsset(ctx,rel){
  const p=safe(ctx.root,rel),stat=fs.statSync(p);
  if(!stat.isFile()||stat.size<1||stat.size>12*1024*1024)throw new Error('Asset must be a regular file of 1 byte–12 MiB');
  const bytes=fs.readFileSync(p),meta=dimensions(bytes,path.extname(p).slice(1).toLowerCase());
  if(meta.width!==null&&(!meta.width||!meta.height||meta.width*meta.height>24000000))throw new Error('Asset dimensions exceed limit');
  const warnings=[];
  if(stat.size>512000)warnings.push('Image exceeds 500 KiB; consider responsive WebP or JPEG variants');
  if(meta.width!==null&&meta.width>2400)warnings.push('Width exceeds 2400px; check actual display needs');
  return {path:rel,sha256:sha256(bytes),bytes:stat.size,...meta,warnings};
}
export async function optimizeAsset(ctx,input,output,{width=1200,quality=82}={}){
  if(!Number.isInteger(width)||width<64||width>2400||!Number.isInteger(quality)||quality<40||quality>95)throw new Error('Width must be 64–2400 and quality 40–95');
  if(typeof output!=='string'||!output.endsWith('.webp')||output===input)throw new Error('Provide a new project-relative .webp output path');
  const source=inspectAsset(ctx,input),dest=safe(ctx.root,output);
  if(source.format==='svg')throw new Error('Raster optimization only');
  if(fs.existsSync(dest))throw new Error('Output already exists; refusing overwrite');
  const req=createRequire(safe(ctx.root,'package.json'));let sharp;try{sharp=req('sharp');}catch{throw new Error('Optional optimizer requires user-installed project-local sharp (npm install -D sharp)');}
  const inBytes=fs.readFileSync(safe(ctx.root,input));if(sha256(inBytes)!==source.sha256)throw new Error('Input changed during optimization');
  const out=await sharp(inBytes,{limitInputPixels:24000000}).rotate().resize({width,withoutEnlargement:true}).webp({quality}).toBuffer();
  fs.writeFileSync(dest,out,{flag:'wx'});const result=inspectAsset(ctx,output);
  return {original:source,optimized:result,savedBytes:source.bytes-result.bytes,notice:'Review the derivative and add its checksum to the asset board. Original is unchanged; no approval is modified.'};
}
function localPath(root,html,ref){
  if(typeof ref!=='string'||!ref||/[?#\\]/.test(ref)||/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(ref))throw new Error('Use local relative asset URLs without query strings: '+String(ref).slice(0,100));
  const rel=path.posix.normalize(path.posix.join(path.posix.dirname(html),ref));
  if(!rel.startsWith(root+'/'))throw new Error('Asset URL escapes target: '+ref);
  return rel;
}
function staticUses(ctx,root,issues){
  const used=[],imagePaths=[];
  for(const file of files(ctx.root,root)){
    if(imageExt.test(file)){imagePaths.push(file);continue;}
    if(!/\.html?$/i.test(file))continue;
    const p=safe(ctx.root,file);if(fs.statSync(p).size>2*1024*1024)throw new Error('Oversized prototype HTML');
    const html=fs.readFileSync(p,'utf8').replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    const attr=(tag,name)=>tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'))?.slice(1).find(x=>x!==undefined);
    for(const match of html.matchAll(/<[a-z][^>]*>/gi)){
      const tag=match[0],id=attr(tag,'data-designflow-asset'),img=/^<img\b/i.test(tag),source=/^<source\b/i.test(tag);
      if(img&&!id){issues.push(file+': image missing data-designflow-asset');continue;}
      if(!id&&!source)continue;
      const paths=[];
      try{
        if(img)paths.push(localPath(root,file,attr(tag,'src')));
        const srcset=attr(tag,'srcset');
        if(srcset&&(img||source))for(const item of srcset.split(','))paths.push(localPath(root,file,item.trim().split(/\s+/)[0]));
      }catch(e){issues.push(file+': '+e.message);}
      if(id)used.push({id,paths,alt:img?attr(tag,'alt'):null,img,file});
      else for(const p of paths)used.push({id:null,paths:[p],file});
    }
  }
  return {used,imagePaths};
}
export function assetAssessment(ctx,stage='specification'){
  if(!ctx.config.assetVersion)return {enabled:false,pass:true,issues:[],warnings:[],assets:[],paths:[]};
  const issues=[],warnings=[],rows=[];
  try{
    if(ctx.config.assetVersion!==1||!validStages.includes(stage))throw new Error('Unsupported asset gate version or stage');
    const designStage=stage==='implementation'?'specification':stage,b=readJSON(safe(ctx.root,boardPath(stage)));
    if(b.version!==1||b.stage!==designStage||b.cycle!==ctx.state.cycle||b.profile!==activeProfile(ctx).id||(designStage==='specification'&&(b.direction?.selected!==selected(ctx).selected||b.direction?.hash!==selected(ctx).hash)))throw new Error('Asset board stale; run asset-rebase and re-review');
    const names=targets(ctx,designStage);
    if(!Array.isArray(b.strategies)||b.strategies.length!==names.length||!Array.isArray(b.assets)||b.assets.length>100)throw new Error('Asset board must cover every target and at most 100 assets');
    const idsSeen=new Set(),allFiles=new Map();
    for(const name of names){
      const ss=b.strategies.filter(x=>x.target===name),s=ss[0];
      if(ss.length!==1||s.status!=='reviewed'||!note(s.visualAnchor)||!note(s.rationale)||!['none','owned',...iconSources].includes(s.iconFamily))issues.push(name+': describe visual strategy, icon family and rationale; mark reviewed');
      const root=targetRoot(designStage,name),a=b.assets.filter(a=>a.target===name);
      const families=new Set(a.filter(x=>x.kind==='icon').map(x=>x.source));
      if(s&&((families.size>1||[...families].some(x=>x!==s.iconFamily))&&!note(s.iconMixReason)))issues.push(name+': justify mixed or different icon families');
      const used=staticUses(ctx,root,issues);
      for(const asset of a){
        const label=String(asset.id),add=m=>issues.push(label+': '+m);
        if(!ids.test(asset.id??'')||idsSeen.has(asset.id)){add('invalid or duplicate asset ID');continue;}
        idsSeen.add(asset.id);
        const source=catalog.find(x=>x.id===asset.source);
        if(!source||!['photo','illustration','diagram','icon','logo'].includes(asset.kind)||asset.status!=='reviewed')add('Choose supported source/kind and reviewed status');
        if(!note(asset.creator,2)||!note(asset.license,2)||!note(asset.permission)||!note(asset.rightsNotes)||!note(asset.usage)||!note(asset.visualFit)||typeof asset.attribution!=='string'||(!asset.attribution.trim()&&!note(asset.attributionReason)))add('Document creator, actual license/permission, attribution or reason, rights, use and visual relevance');
        if(!['owned','generated'].includes(asset.source)&&(!url(asset.originUrl)||!url(asset.licenseUrl)))add('Record actual asset origin and license URLs');
        if(asset.source==='generated'&&(!note(asset.generator,2)||!note(asset.prompt)||!note(asset.disclosure)))add('Record actual generation tool, prompt and synthetic-content disclosure');
        if(typeof asset.decorative!=='boolean'||typeof asset.alt!=='string'||(asset.decorative?asset.alt!=='':!note(asset.alt,5)))add('Give meaningful alt text or explicit decorative empty alt');
        if(!Array.isArray(asset.files)||!asset.files.length||asset.files.length>8){add('Register 1–8 original or responsive files');continue;}
        const details=[];
        for(const f of asset.files){
          try{
            if(typeof f.path!=='string'||!f.path.startsWith(root+'/')||!/^[-\w./]+$/.test(f.path)||path.posix.normalize(f.path)!==f.path||!hex.test(f.sha256??'')||allFiles.has(f.path))throw new Error('Invalid, duplicate or out-of-target registered path');
            const info=inspectAsset(ctx,f.path);
            if(info.sha256!==f.sha256)throw new Error('Checksum changed; inspect and re-review '+f.path);
            if(info.bytes>2000000&&!note(f.budgetReason))add('File exceeds 2 MB; optimize or explain budget: '+f.path);
            warnings.push(...info.warnings.map(x=>label+': '+x));
            allFiles.set(f.path,asset.id);details.push(info);
          }catch(e){add(e.message);}
        }
        const refs=used.used.filter(x=>x.id===asset.id);
        if(!refs.length)add('Mark actual prototype usage with data-designflow-asset');
        for(const r of refs){
          if(r.img&&r.alt!==asset.alt)add('Prototype alt does not match reviewed alt');
          if(!r.img&&!asset.decorative)add('Non-img usage must be decorative; use semantic img for meaningful visuals');
          for(const p of r.paths)if(!asset.files.some(f=>f.path===p))add('Unregistered image URL '+p);
        }
        rows.push({id:asset.id,target:name,kind:asset.kind,source:asset.source,creator:asset.creator,license:asset.license,usage:asset.usage,alt:asset.alt,decorative:asset.decorative,files:details,visualFit:asset.visualFit});
      }
      for(const u of used.used){if(u.id&&!a.some(x=>x.id===u.id))issues.push(name+': unknown asset marker '+u.id);for(const p of u.paths)if(!allFiles.has(p))issues.push(name+': unregistered image '+p);}
      for(const p of used.imagePaths)if(!allFiles.has(p))issues.push(name+': unregistered local image '+p);
    }
    if(b.assets.some(a=>!names.includes(a.target)))issues.push('Asset targets do not match current design');
    if(stage==='implementation'){
      if(!browserEvidence(ctx))issues.push('Current verified browser evidence required for asset usage');
      else{
        const browser=readJSON(safe(ctx.root,'.designflow/qa/browser.json')),seen=new Set(),renderedHashes=new Set();
        for(const p of browser.pages){
          if(!Array.isArray(p.rendered?.assets)||p.rendered.assetTruncated){issues.push('Recapture complete asset metrics with current browser audit');continue;}
          let budget=0;const loaded=new Set();
          for(const a of p.rendered.assets){
            const expected=rows.find(x=>x.id===a.id);
            if(!expected){issues.push('Rendered image has missing or unknown asset marker: '+(a.id||'(unmarked)'));continue;}
            seen.add(expected.id);if(hex.test(a.sha256??''))renderedHashes.add(a.sha256);
            if(!a.local||!a.loaded||!expected.files.some(f=>f.sha256===a.sha256))issues.push(expected.id+': rendered image must load reviewed local bytes');
            if(a.kind==='img'&&a.alt!==expected.alt||a.kind==='background'&&!expected.decorative)issues.push(expected.id+': rendered text alternative differs from asset contract');
            if(a.kind==='img'&&a.naturalWidth>0&&a.naturalWidth<a.displayWidth*0.8)warnings.push(expected.id+': image may be upscaled at '+p.viewport.width+'px');
            if(a.bytes&&!loaded.has(a.sha256)){loaded.add(a.sha256);budget+=a.bytes;}
          }
          if(budget>2500000)warnings.push('Image payload exceeds 2.5 MB at '+p.viewport.width+'px; review responsive delivery');
        }
        for(const a of rows)if(!seen.has(a.id))issues.push(a.id+': missing rendered representative usage');
        if(rows.length){
          const sourceFiles=[...new Set(ctx.config.sourcePaths.flatMap(p=>files(ctx.root,p)))].filter(f=>imageExt.test(f));
          if(sourceFiles.length>500)issues.push('Scope implementation asset paths to at most 500 image files');
          else{
            const approved=new Set(rows.flatMap(a=>a.files.map(f=>f.sha256))),found=new Set();
            for(const p of sourceFiles){const stat=fs.statSync(safe(ctx.root,p));if(stat.size<=12*1024*1024){const h=sha256(fs.readFileSync(safe(ctx.root,p)));if(approved.has(h))found.add(h);}}
            for(const a of rows)if(!a.files.some(f=>found.has(f.sha256)))issues.push(a.id+': reviewed file bytes missing from scoped production source');
            for(const h of renderedHashes)if(!found.has(h))issues.push('Rendered image bytes not present in scoped production source: '+h.slice(0,12));
          }
        }
      }
    }
    return {enabled:true,pass:!issues.length,issues:[...new Set(issues)],warnings:[...new Set(warnings)],strategies:b.strategies,assets:rows,paths:[boardPath(stage),...allFiles.keys()]};
  }catch(e){return {enabled:true,pass:false,issues:[...issues,e.message],warnings,assets:rows,paths:[]};}
}
