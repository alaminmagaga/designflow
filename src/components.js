import fs from 'node:fs';
import {safe,readJSON,writeJSON,files,assertPrior,browserEvidence} from './workflow.js';
import {activeProfile} from './intelligence.js';

const catalog=JSON.parse(fs.readFileSync(new URL('../intelligence/component-catalog.json',import.meta.url),'utf8'));
const boardPath='.designflow/component-contract.json';
const stacks=['html','react','vue','svelte','angular','unknown'];
const styleModes=['tailwind','bootstrap','custom','unknown'];
const idPattern=/^[a-z][a-z0-9-]{0,59}$/;
const longNote=v=>typeof v==='string'&&v.trim().length>=20&&v.length<=1600&&!/^(todo|tbd|placeholder|pending)\b/i.test(v.trim());
const exactVersion=/^(?:\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?|[a-f0-9]{40})$/;
const https=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&v.length<=2048;}catch{return false;}};
const patterns={
  button:['default','focus','disabled','busy'],
  field:['default','focus','disabled','invalid'],
  select:['default','focus','disabled','invalid'],
  checkbox:['default','focus','disabled','checked'],
  navigation:['default','focus','active'],
  table:['default','empty','loading','error'],
  list:['default','empty','loading','error'],
  status:['default','success','error'],
  disclosure:['default','focus','expanded','collapsed'],
  dialog:['default','focus','open','closed'],
  tabs:['default','focus','active','disabled'],
  search:['default','focus','empty','loading','error'],
  pagination:['default','focus','disabled','active'],
  card:['default'],
  combobox:['default','focus','expanded','empty','invalid'],
  calendar:['default','focus','selected','empty'],
  chart:['default','empty','loading','error'],
  progress:['default','complete'],
  icon:['default'],
  motion:['default','reduced-motion'],
  custom:['default']
};
const suggestions={
  general:['navigation','button','field'],
  'enterprise-saas':['navigation','table','search','status','button'],
  productivity:['navigation','list','button','status'],
  'civic-tech':['search','list','button','field'],
  healthcare:['field','button','status','navigation'],
  'climate-geospatial':['search','list','status','button'],
  'data-analytics':['table','select','status','button'],
  education:['navigation','list','button','status'],
  'ngo-institutional':['navigation','list','button'],
  'mobile-low-bandwidth':['navigation','field','button','status'],
  'ai-assistant':['field','button','list','status']
};
export function componentCatalog(){return structuredClone(catalog);}
function manifest(ctx,rel='package.json'){
  if(typeof rel!=='string'||!/(^|\/)package\.json$/.test(rel)||rel.split('/').some(x=>['node_modules','.git','.designflow'].includes(x)))throw new Error('Manifest must be a project-relative package.json outside workflow or dependencies');
  const file=safe(ctx.root,rel);
  if(!fs.existsSync(file))return {};
  if(fs.statSync(file).size>1024*1024)throw new Error('Package manifest exceeds 1 MiB');
  return readJSON(file);
}
export function detectStack(ctx,{manifestPath='package.json',stack,style}={}){
  const pkg=manifest(ctx,manifestPath),deps={...pkg.dependencies,...pkg.devDependencies,...pkg.peerDependencies};
  const has=(...keys)=>keys.some(k=>Object.hasOwn(deps,k));
  const detected=[];
  if(has('react','react-dom','next'))detected.push('react');
  if(has('vue','nuxt'))detected.push('vue');
  if(has('svelte','@sveltejs/kit'))detected.push('svelte');
  if(has('@angular/core'))detected.push('angular');
  const backend=fs.existsSync(safe(ctx.root,'manage.py'))?'django':null;
  const nativeMobile=has('react-native','expo')&&!has('react-dom','next');
  const inferred=nativeMobile?'unknown':detected.length===1?detected[0]:detected.length>1?'unknown':backend||fs.existsSync(safe(ctx.root,'index.html'))?'html':'unknown';
  const styles=[...(has('tailwindcss','@tailwindcss/vite','@tailwindcss/postcss')?['tailwind']:[]),...(has('bootstrap')?['bootstrap']:[])];
  if(stack!==undefined&&!stacks.includes(stack))throw new Error('Unknown stack: '+stack);
  if(style!==undefined&&!styleModes.includes(style))throw new Error('Unknown style system: '+style);
  return {stack:stack??inferred,style:style??(styles.length===1?styles[0]:styles.length>1?'unknown':'custom'),manifestPath,detected,detectedStyles:styles,backend,dependencies:Object.keys(deps).sort(),notice:nativeMobile?'Native mobile is not supported by this web component catalog. Explicitly confirm a web stack only if applicable.':detected.length>1||styles.length>1?'Multiple frameworks or style systems detected; confirm the actual target explicitly.':'Confirm the stack and style system with the project owner; detection uses manifest/file hints, not runtime inspection.'};
}
function compatible(lib,stack,style){return lib.stacks.includes(stack)&&(!lib.requiresStyles.length||lib.requiresStyles.includes(style));}
function stackPackageOK(lib,pkg,stack){return lib.packages.includes(pkg)&&!(lib.id==='headless-ui'&&pkg!=='@headlessui/'+stack);}
export function componentPlan(ctx,{stack,style,manifestPath='package.json',needs}={}){
  const detected=detectStack(ctx,{stack,style,manifestPath}),profile=activeProfile(ctx).id;
  const requested=needs??suggestions[profile]??suggestions.general;
  if(!Array.isArray(requested)||!requested.length||requested.length>20||requested.some(p=>!Object.hasOwn(patterns,p))||new Set(requested).size!==requested.length)throw new Error('Choose unique comma-separated component patterns: '+Object.keys(patterns).join(', '));
  const candidates=catalog.filter(c=>compatible(c,detected.stack,detected.style)).map(c=>{
    const coverage=requested.filter(p=>c.patterns.includes(p)),existing=c.packages.filter(p=>detected.dependencies.includes(p));
    const score=coverage.length*4+(existing.length?12:0)+(c.kind==='headless'?3:c.kind==='native'?2:0)+(c.id==='bootstrap'&&detected.style==='bootstrap'?4:0);
    return {...c,coverage,existing,score,reason:[existing.length?'already declared dependency':null,c.kind==='headless'?'unstyled behavior':c.kind==='native'?'no external dependency':null,coverage.length+'/'+requested.length+' requested patterns'].filter(Boolean).join('; ')};
  }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return {profile,detected,needs:requested,candidates,patterns,notice:'Offline curated candidates, not installation instructions. Confirm package, pinned release, license, dependencies and accessibility for actual use. Native HTML is a valid choice; avoid adding a library solely for generic styling.'};
}
export function enableComponents(ctx){
  if(ctx.config.componentVersion!==1){ctx.config.componentVersion=1;writeJSON(safe(ctx.root,'.designflow/config.json'),ctx.config);}
  return {enabled:true,notice:'Specification and implementation now require a component contract. Changed config invalidates earlier approvals; enable before direction approval.'};
}
function directionBinding(ctx){return {selected:ctx.state.approvals.direction?.selected??null,hash:ctx.state.approvals.direction?.hash??null};}
export function initComponents(ctx,options={}){
  if(!ctx.config.componentVersion)throw new Error('Run component-enable before direction approval (then reapprove if necessary)');
  assertPrior(ctx,'specification');
  const p=safe(ctx.root,boardPath);
  if(fs.existsSync(p))throw new Error('Component contract already exists; edit it or use component-rebase');
  const plan=componentPlan(ctx,options);
  if(plan.detected.stack==='unknown')throw new Error('Confirm the actual web stack with --stack html|react|vue|svelte|angular');
  const native={id:'native',adoption:'native',version:null,package:null,license:'project-owned',licenseUrl:null,licenseEvidence:'',reason:''};
  const board={version:1,cycle:ctx.state.cycle,profile:plan.profile,direction:directionBinding(ctx),stack:plan.detected.stack,style:plan.detected.style,manifestPath:plan.detected.manifestPath,stackNotes:'',mixingReason:'',libraries:[native],components:plan.needs.map(pattern=>({id:pattern,pattern,library:'native',status:'draft',use:'',variants:['default'],states:Object.fromEntries(patterns[pattern].map(s=>[s,''])),tokenRefs:[],semantics:'',keyboard:'',responsive:'',visualAdaptation:'',implementation:'',coverage:'initial'}))};
  writeJSON(p,board);return {path:boardPath,board,candidates:plan.candidates,notice:'Draft native-first inventory; add reviewed libraries only if useful. Remove irrelevant proposed patterns, add real components, and map each to prototype markers.'};
}
export function rebaseComponents(ctx){
  assertPrior(ctx,'specification');
  const file=safe(ctx.root,boardPath),b=readJSON(file);
  if(b.version!==1||!Array.isArray(b.components))throw new Error('Invalid component contract');
  b.cycle=ctx.state.cycle;b.profile=activeProfile(ctx).id;b.direction=directionBinding(ctx);
  for(const c of b.components)c.status='draft';
  writeJSON(file,b);
  return {path:boardPath,notice:'Component choices preserved as drafts; re-review against selected direction.'};
}
function tokensHave(tokens,ref){
  if(typeof ref!=='string'||! /^(colors|typography|spacing|radii)\.[a-zA-Z0-9_-]{1,80}$/.test(ref))return false;
  const [group,key]=ref.split('.');
  return tokens[group]&&Object.hasOwn(tokens[group],key)&&tokens[group][key]!==null&&tokens[group][key]!=='';
}
// Static marker evidence, not DOM parsing. Actual visible implementation markers checked in browser evidence.
function prototypeMarkers(ctx){
  const markers=[];
  for(const f of files(ctx.root,'.designflow/prototype').filter(f=>/\.html?$/i.test(f))){
    const file=safe(ctx.root,f);if(fs.statSync(file).size>2*1024*1024)throw new Error('Prototype HTML exceeds 2 MiB');
    const html=fs.readFileSync(file,'utf8').replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    for(const tag of html.matchAll(/<[^!/?][^>]*\bdata-designflow-component\s*=\s*["'][^"']+["'][^>]*>/gi)){
      const name=tag[0].match(/\bdata-designflow-component\s*=\s*["']([^"']+)["']/i)?.[1],variant=tag[0].match(/\bdata-designflow-variant\s*=\s*["']([^"']+)["']/i)?.[1]??'default';
      markers.push({name,variant});
    }
  }
  return markers;
}
function checkMarkers(components,markers,where){
  const issues=[],seen=new Set();
  for(const m of markers){
    const c=components.find(c=>c.id===m.name);
    if(!c){issues.push(where+': unknown component '+m.name);continue;}
    if(!c.variants.includes(m.variant??'default'))issues.push(where+': unknown variant '+m.name+'/'+m.variant);
    seen.add(c.id);
  }
  for(const c of components)if(c.coverage==='initial'&&!seen.has(c.id))issues.push(where+': missing initial component marker '+c.id);
  return [...new Set(issues)];
}
function verifyPackages(ctx,b){
  const issues=[],pkg=manifest(ctx,b.manifestPath),deps={...pkg.dependencies,...pkg.devDependencies,...pkg.peerDependencies};
  const lockPath=b.manifestPath.replace(/package\.json$/,'package-lock.json');
  let lock=null;const lp=safe(ctx.root,lockPath);
  if(fs.existsSync(lp)&&fs.statSync(lp).size<=32*1024*1024)lock=readJSON(lp);
  for(const l of b.libraries.filter(l=>l.adoption==='package')){
    const declared=deps[l.package],locked=lock?.packages?.['node_modules/'+l.package]?.version;
    if(typeof declared!=='string'||(locked??declared)!==l.version)issues.push('Implementation must declare '+l.package+' at reviewed version '+l.version+' (exact manifest or npm lock resolution)');
  }
  return issues;
}
export function componentAssessment(ctx,stage='specification'){
  if(!ctx.config.componentVersion||stage==='direction')return {enabled:false,pass:true,issues:[],warnings:[],components:[],libraries:[]};
  const issues=[],warnings=[];
  try{
    if(!['specification','implementation'].includes(stage)||ctx.config.componentVersion!==1)throw new Error('Invalid component gate stage or version');
    const b=readJSON(safe(ctx.root,boardPath)),tokens=readJSON(safe(ctx.root,'.designflow/tokens.json'));
    if(b.version!==1||b.cycle!==ctx.state.cycle||b.profile!==activeProfile(ctx).id||(b.direction?.selected!==directionBinding(ctx).selected||b.direction?.hash!==directionBinding(ctx).hash))throw new Error('Component contract is stale; run component-rebase and re-review');
    if(!stacks.filter(x=>x!=='unknown').includes(b.stack)||!styleModes.includes(b.style)||!longNote(b.stackNotes))issues.push('Confirm web stack, styling system and decision rationale');
    manifest(ctx,b.manifestPath);
    if(!Array.isArray(b.libraries)||!b.libraries.length||b.libraries.length>8||!Array.isArray(b.components)||!b.components.length||b.components.length>80)throw new Error('Contract requires 1–8 libraries and 1–80 components');
    const libIds=new Set();
    for(const l of b.libraries){
      const lib=catalog.find(x=>x.id===l?.id);
      if(!lib||libIds.has(l.id)){issues.push('Unknown or duplicate library');continue;}
      libIds.add(l.id);
      if(!compatible(lib,b.stack,b.style))issues.push(l.id+': incompatible with confirmed stack/style');
      if(!longNote(l.reason)||!longNote(l.licenseEvidence)||l.license!==lib.license)issues.push(l.id+': document license evidence and reason for choosing it');
      if(l.id==='native'){if(l.adoption!=='native'||l.version!==null||l.package!==null||l.licenseUrl!==null)issues.push('Native project-owned code may not declare external package or license URL');}
      else if(!['package','vendored'].includes(l.adoption)||!exactVersion.test(l.version??'')||!https(l.licenseUrl)||(l.adoption==='package'&&(!stackPackageOK(lib,l.package,b.stack)||!/^\d+\.\d+\.\d+/.test(l.version)))||(l.adoption==='vendored'&&l.package!==null))issues.push(l.id+': verify pinned release/commit, upstream license URL and package or vendored adoption');
    }
    if(b.libraries.filter(l=>l.id!=='native').length>1&&!longNote(b.mixingReason))issues.push('Explain why multiple external libraries are required and how their styles/behavior stay consistent');
    const ids=new Set(),valid=[];
    for(const c of b.components){
      const lib=catalog.find(x=>x.id===c?.library);
      if(!c||!idPattern.test(c.id??'')||ids.has(c.id)){issues.push('Invalid or duplicate component ID');continue;}
      ids.add(c.id);const add=x=>issues.push(c.id+': '+x);
      if(!libIds.has(c.library)||!lib?.patterns.includes(c.pattern)||!Object.hasOwn(patterns,c.pattern))add('Choose an approved library that covers this component pattern');
      const adopted=b.libraries.find(l=>l.id===c.library);
      if(c.library==='radix'&&adopted?.adoption==='package'&&adopted.package!=='radix-ui'&&adopted.package!==({'select':'@radix-ui/react-select','checkbox':'@radix-ui/react-checkbox','dialog':'@radix-ui/react-dialog','tabs':'@radix-ui/react-tabs','disclosure':'@radix-ui/react-accordion'})[c.pattern])add('The selected Radix package does not cover this pattern; choose the bundled radix-ui package or another compatible library');
      if(c.status!=='reviewed'||!['use','semantics','keyboard','responsive','visualAdaptation','implementation'].every(k=>longNote(c[k])))add('Complete purpose, semantics, keyboard, responsive, original visual adaptation and implementation mapping; mark reviewed');
      if(!Array.isArray(c.variants)||!c.variants.length||c.variants.length>16||!c.variants.includes('default')||c.variants.some(v=>!idPattern.test(v))||new Set(c.variants).size!==c.variants.length){add('Declare unique variants including default');continue;}
      if(!patterns[c.pattern]?.every(s=>longNote(c.states?.[s])))add('Specify relevant states: '+(patterns[c.pattern]??[]).join(', '));
      if(!Array.isArray(c.tokenRefs)||c.tokenRefs.length<2||c.tokenRefs.length>30||new Set(c.tokenRefs).size!==c.tokenRefs.length||!c.tokenRefs.every(r=>tokensHave(tokens,r))||!c.tokenRefs.some(r=>r.startsWith('colors.')))add('Map at least two unique existing semantic tokens including a color role');
      if(!['initial','manual'].includes(c.coverage)||c.coverage==='manual'&&!longNote(c.manualScenario))add('Declare initial coverage or a concrete manual interaction scenario');
      valid.push(c);
    }
    if(!valid.some(c=>c.coverage==='initial'))issues.push('At least one component requires actual initial-view coverage');
    issues.push(...checkMarkers(valid,prototypeMarkers(ctx),'Prototype'));
    if(stage==='implementation'){
      if(!browserEvidence(ctx))issues.push('Current verified browser evidence required for component coverage');
      else{
        const report=readJSON(safe(ctx.root,'.designflow/qa/browser.json')),markers=[],styles=new Map();
        for(const p of report.pages){
          if(!Array.isArray(p.rendered?.components)){issues.push('Recapture using current rendered component metrics');continue;}
          for(const m of p.rendered.components){
            markers.push(m);const key=[p.viewport.width,m.name,m.variant??'default'].join('|'),style=JSON.stringify(m.style);
            if(styles.has(key)&&styles.get(key)!==style)warnings.push('Review computed style differences: '+m.name+'/'+(m.variant??'default')+' at '+p.viewport.width+'px');
            else styles.set(key,style);
          }
        }
        issues.push(...checkMarkers(valid,markers,'Rendered implementation'));
        // Manual-only components are permitted if explicit evidence for each scenario is recorded.
        const manual=valid.filter(c=>c.coverage==='manual');
        if(manual.length||warnings.length){
          let qa;try{qa=readJSON(safe(ctx.root,'.designflow/qa/component-review.json'));}catch{}
          if(qa?.version!==1||qa.browserDigest!==browserEvidence(ctx)||!Array.isArray(qa.scenarios)||!Array.isArray(qa.styleExceptions))issues.push('Complete qa/component-review.json for manual scenarios and style exceptions, bound to current browser evidence');
          else {for(const c of manual){const row=qa.scenarios.filter(x=>x.id===c.id);if(row.length!==1||row[0].result!=='pass'||!longNote(row[0].evidence))issues.push('Manual scenario not demonstrated: '+c.id);}
            for(const w of new Set(warnings)){const row=qa.styleExceptions.filter(x=>x.finding===w);if(row.length!==1||!longNote(row[0].reason))issues.push('Resolve or justify style difference: '+w);}}
        }
      }
      issues.push(...verifyPackages(ctx,b));
    }
    return {enabled:true,pass:!issues.length,issues:[...new Set(issues)],warnings:[...new Set(warnings)],stack:b.stack,style:b.style,libraries:b.libraries,components:valid,paths:[boardPath,...(stage==='implementation'&&(valid.some(c=>c.coverage==='manual')||warnings.length)?['.designflow/qa/component-review.json']:[]),...(stage==='implementation'&&b.libraries.some(l=>l.adoption==='package')?[b.manifestPath,...(fs.existsSync(safe(ctx.root,b.manifestPath.replace(/package\.json$/,'package-lock.json')))?[b.manifestPath.replace(/package\.json$/,'package-lock.json')]:[])]:[])]};
  }catch(e){return {enabled:true,pass:false,issues:[...issues,e.message],warnings,components:[],libraries:[],paths:[]};}
}
