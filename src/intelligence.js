import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {safe,readJSON,writeJSON,files} from './workflow.js';
const assets=fileURLToPath(new URL('../intelligence/',import.meta.url));
const profiles=JSON.parse(fs.readFileSync(path.join(assets,'profiles.json'),'utf8'));
const references=JSON.parse(fs.readFileSync(path.join(assets,'references.json'),'utf8'));
export const axes=['layout','palette','typography','density','visualAnchor'];
export function listProfiles() {return Object.entries(profiles).map(([id,p])=>({id,label:p.label}));}
export function getProfile(id='general') {
  if(!Object.hasOwn(profiles,id))throw new Error('Unknown design profile: '+id);
  return {version:1,id,...structuredClone(profiles[id]),references:references.filter(r=>profiles[id].references.includes(r.id))};
}
export function activateIntelligence(ctx,id='general') {
  const profile=getProfile(id);
  const rulePath=safe(ctx.root,'.designflow/rules.json');
  const rules=readJSON(rulePath);
  if(!ctx.config.intelligenceVersion && Number.isInteger(rules.maxFontFamilies)){rules.limits={...rules.limits,maxFontFamilies:rules.limits?.maxFontFamilies??rules.maxFontFamilies};writeJSON(rulePath,rules);}
  const brief=safe(ctx.root,'.designflow/creative-brief.json');
  if(!fs.existsSync(brief))fs.copyFileSync(new URL('../templates/creative-brief.json',import.meta.url),brief,fs.constants.COPYFILE_EXCL);
  writeJSON(safe(ctx.root,'.designflow/intelligence.json'),profile);
  fs.copyFileSync(path.join(assets,'PLAYBOOK.md'),safe(ctx.root,'.designflow/DESIGN-INTELLIGENCE.md'));
  const agent=safe(ctx.root,'.designflow/AGENT.md');
  const marker='<!-- designflow:intelligence-v1 -->';
  if(!fs.readFileSync(agent,'utf8').includes(marker))fs.appendFileSync(agent,'\n'+marker+'\nRead DESIGN-INTELLIGENCE.md and intelligence.json. Complete creative-brief.json using actual product evidence and all profile state requirements. Each direction needs direction.json with layout, palette, typography, density, visualAnchor and tradeoffs. Run designflow directions and scan direction before requesting approval.\n');
  ctx.config.intelligenceVersion=1;
  ctx.config.profile=id;
  writeJSON(safe(ctx.root,'.designflow/config.json'),ctx.config);
  return profile;
}
export function activeProfile(ctx) {
  if(!ctx.config.intelligenceVersion)return getProfile('general');
  const p=readJSON(safe(ctx.root,'.designflow/intelligence.json'));
  if(p.id!==ctx.config.profile||p.version!==1||!Object.hasOwn(profiles,p.id))throw new Error('Profile snapshot does not match configuration; run designflow upgrade --profile ID');
  if(!p.limits||!Array.isArray(p.requiredStates)||!Array.isArray(p.references))throw new Error('Invalid profile snapshot');
  for(const key of ['maxFontFamilies','maxRawColors','maxRepeatedCards','maxGradientUses'])if(!Number.isInteger(p.limits[key])||p.limits[key]<1)throw new Error('Invalid profile limit: '+key);
  return p;
}
const descriptive=(s)=>typeof s==='string'&&s.trim().length>=12;
const normalized=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
export function creativeAssessment(ctx) {
  if(!ctx.config.intelligenceVersion)return {pass:true,issues:[],legacy:true};
  const p=activeProfile(ctx);
  const brief=readJSON(safe(ctx.root,'.designflow/creative-brief.json'));
  const issues=[];
  for(const k of ['audience','primaryTask','brandEvidence','visualObjective','contentStrategy','constraints','antiGenericStrategy'])if(!descriptive(brief[k]))issues.push('Creative brief needs concrete evidence: '+k);
  for(const state of p.requiredStates) {
    const v=brief.states?.[state];
    if(!v||!['planned','not-applicable'].includes(v.status)||!descriptive(v.evidence))issues.push('Explain state '+state+' with planned or not-applicable status and evidence');
  }
  return {pass:issues.length===0,issues,profile:p.id};
}
export function directionAssessment(ctx) {
  if(!ctx.config.intelligenceVersion)return {pass:true,issues:[],warnings:[],legacy:true};
  const creative=creativeAssessment(ctx);
  const issues=[...creative.issues], warnings=[], directions=[];
  const base=safe(ctx.root,'.designflow/directions');
  for(const item of fs.readdirSync(base,{withFileTypes:true}).filter(x=>x.isDirectory())) {
    if(!/^[\w-]+$/.test(item.name)){issues.push('Direction folder must use letters, numbers, hyphens or underscores: '+item.name);continue;}
    const rel='.designflow/directions/'+item.name;
    try {
      const meta=readJSON(safe(ctx.root,rel+'/direction.json'));
      for(const key of [...axes,'tradeoffs'])if(!descriptive(meta[key]))issues.push(item.name+': explain '+key);
      const html=fs.readFileSync(safe(ctx.root,rel+'/index.html'),'utf8');
      // Exact normalized HTML duplicates are detectable; structural similarity is only a warning.
      const fingerprint=crypto.createHash('sha256').update(html.replace(/<!--.*?-->/gs,'').replace(/\s+/g,' ').trim());
      // Identical markup with separate CSS or images can produce genuinely different compositions.
      const assetHashes=files(ctx.root,rel).filter(x=>!['index.html','direction.json','rationale.md'].includes(path.posix.basename(x))).map(x=>crypto.createHash('sha256').update(fs.readFileSync(safe(ctx.root,x))).digest('hex')).sort();
      const hash=fingerprint.update(JSON.stringify(assetHashes)).digest('hex');
      const tags=[...html.replace(/<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>/gi,'').matchAll(/<([a-z][\w-]*)\b/gi)].map(m=>m[1].toLowerCase());
      directions.push({id:item.name,meta,hash,tags:tags.join(' ')});
    }catch(e){issues.push(item.name+': '+e.message);}
  }
  const min=ctx.config.directionCount;
  if(!Number.isInteger(min)||min<(ctx.config.mode==='quick-change'?1:3)||min>10)issues.push('Invalid configured direction count');
  else if(directions.length<min)issues.push('Create at least '+min+' complete design directions');
  const comparisons=[];
  for(let i=0;i<directions.length;i++)for(let j=i+1;j<directions.length;j++){
    const a=directions[i],b=directions[j], different=axes.filter(k=>descriptive(a.meta[k])&&descriptive(b.meta[k])&&normalized(a.meta[k])!==normalized(b.meta[k]));
    comparisons.push({a:a.id,b:b.id,differentAxes:different});
    if(a.hash===b.hash)issues.push(a.id+' and '+b.id+' contain duplicate HTML and local assets');
    if(different.length<3||!different.includes('layout'))issues.push(a.id+' and '+b.id+' must differ in layout plus at least two other design axes');
    if(a.tags===b.tags)warnings.push(a.id+' and '+b.id+' have identical HTML tag sequence; visually verify structural distinction (CSS grid may legitimately differ)');
  }
  return {pass:issues.length===0,profile:creative.profile,issues,warnings,comparisons,directions:directions.map(d=>({id:d.id,axes:Object.fromEntries(axes.map(k=>[k,d.meta[k]]))}))};
}
