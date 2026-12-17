import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {activateIntelligence,getProfile,directionAssessment} from './intelligence.js';
import {installSkills} from './agents.js';
const templateRoot = fileURLToPath(new URL('../templates/', import.meta.url));
export const modes = ['greenfield','brownfield','feature','redesign','quick-change','audit-only','design-only','extraction'];
export const stages = ['direction','specification','implementation'];
export const dirs = {
  direction: ['brief.md','research.md','references.md','directions'],
  specification: ['DESIGN.md','tokens.json','flows.md','components.md','prototype','implementation-plan.md'],
  implementation: ['qa','changes.md']
};
export const readJSON = p => JSON.parse(fs.readFileSync(p,'utf8'));
export function writeJSON(p, data) {
  const tmp = p + '.' + crypto.randomUUID() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  fs.renameSync(tmp,p);
}
export function safe(root, rel) {
  if (typeof rel !== 'string' || !rel || path.isAbsolute(rel)) throw new Error('Expected a project-relative path');
  const p = path.resolve(root,rel);
  if (p !== root && !p.startsWith(root+path.sep)) throw new Error('Path escapes project');
  let cur = root;
  for (const bit of path.relative(root,p).split(path.sep).filter(Boolean)) {
    cur = path.join(cur,bit);
    try { if (fs.lstatSync(cur).isSymbolicLink()) throw new Error('Symlinks are not allowed: '+rel); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return p;
}
export function files(root, rel, {ignore=[]}={}) {
  const p = safe(root,rel);
  if (!fs.existsSync(p)) throw new Error('Missing: '+rel);
  const stat = fs.lstatSync(p);
  if (stat.isSymbolicLink()) throw new Error('Symlinks are not allowed: '+rel);
  if (stat.isFile()) return [rel.split(path.sep).join('/')];
  if (!stat.isDirectory()) throw new Error('Not a regular file/directory: '+rel);
  return fs.readdirSync(p).sort().filter(n=>!ignore.includes(n)).flatMap(n=>files(root,path.join(rel,n),{ignore}));
}
export function digest(root, paths) {
  const items = [...new Set(paths.flatMap(p=>files(root,p)))].sort();
  if (!items.length) throw new Error('No artifacts to hash');
  const hash = crypto.createHash('sha256');
  for (const p of items) {
    const bytes = fs.readFileSync(safe(root,p));
    hash.update(JSON.stringify([p,bytes.length])); hash.update(bytes);
  }
  return hash.digest('hex');
}
export function context(root=process.cwd()) {
  root=fs.realpathSync(root);
  const base=safe(root,'.designflow');
  const state=readJSON(safe(root,'.designflow/state.json'));
  const config=readJSON(safe(root,'.designflow/config.json'));
  if (state.version!==1 || config.version!==1 || !modes.includes(config.mode)) throw new Error('Unsupported or invalid workflow configuration');
  return {root,base,state,config};
}
function create(p,content) {
  fs.mkdirSync(path.dirname(p),{recursive:true});
  try {fs.writeFileSync(p,content,{flag:'wx'});} catch(e) {if(e.code!=='EEXIST') throw e;}
}
export function init(root,{name=path.basename(root),mode='greenfield',profile='general'}={}) {
  root=fs.realpathSync(root);
  if (!modes.includes(mode)) throw new Error('Unknown mode: '+mode);
  getProfile(profile);
  const base=safe(root,'.designflow');
  if (fs.existsSync(base)) throw new Error('.designflow already exists; use status or new-cycle');
  for(const rel of ['brief.md','research.md','references.md','DESIGN.md','flows.md','components.md','implementation-plan.md','changes.md','tokens.json','rules.json','reviews/direction.json','reviews/specification.json','reviews/implementation.json','WORKFLOW.md','ANTI-SLOP.md','INTEGRATIONS.md','AGENT.md'])
    create(safe(root,'.designflow/'+rel),fs.readFileSync(path.join(templateRoot,rel)));
  for(const dir of ['directions','prototype','qa','archive']) fs.mkdirSync(safe(root,'.designflow/'+dir),{recursive:true});
  writeJSON(path.join(base,'config.json'),{version:1,name,mode,sourcePaths:[],directionCount:mode==='quick-change'?1:3,minimumReviewScore:80});
  writeJSON(path.join(base,'state.json'),{version:1,cycle:crypto.randomUUID(),approvals:{},history:[]});
  const block='\n<!-- designflow:start -->\nRead .designflow/AGENT.md and .designflow/WORKFLOW.md before any UI changes. Follow its approval gates; never approve on behalf of a user.\n<!-- designflow:end -->\n';
  for(const file of ['AGENTS.md','CLAUDE.md']) {
    const p=safe(root,file);
    if (!fs.existsSync(p)) create(p,'# Project agent instructions\n'+block);
    else if (!fs.readFileSync(p,'utf8').includes('<!-- designflow:start -->')) fs.appendFileSync(p,block);
  }
  const initialized=context(root);
  activateIntelligence(initialized,profile);
  installSkills(root,'portable');
  return context(root);
}
export function required(ctx,stage) {
  const {root,config}=ctx;
  if(!stages.includes(stage)) throw new Error('Unknown stage: '+stage);
  const prefix='.designflow/';
  const paths=dirs[stage].map(x=>prefix+x);
  if(stage==='direction') {
    const count=config.directionCount;
    if(!Number.isInteger(count)||count< (config.mode==='quick-change'?1:3)||count>10) throw new Error('Invalid direction count (3–10; quick-change 1–10)');
    const options=fs.readdirSync(safe(root,prefix+'directions'),{withFileTypes:true}).filter(x=>x.isDirectory());
    if(options.length<count) throw new Error('Create at least '+count+' direction directories');
    for(const opt of options) {
      for(const file of ['index.html','rationale.md']) nonempty(root,prefix+'directions/'+opt.name+'/'+file);
    }
  }
  if(stage==='direction'&&config.intelligenceVersion) {
    const assessment=directionAssessment(ctx);
    if(!assessment.pass)throw new Error(assessment.issues.join('; '));
    paths.push(prefix+'intelligence.json',prefix+'creative-brief.json',prefix+'DESIGN-INTELLIGENCE.md');
  }
  if(stage==='specification') {
    nonempty(root,prefix+'prototype/index.html');
    const tokens=readJSON(safe(root,prefix+'tokens.json'));
    if(!tokens.colors || !Object.keys(tokens.colors).length || !tokens.typography || !Object.keys(tokens.typography).length || !tokens.spacing || !Object.keys(tokens.spacing).length || !tokens.radii || !Object.keys(tokens.radii).length) throw new Error('Complete tokens.json: colors, typography, spacing, radii required');
  }
  if(stage==='implementation') {
    nonempty(root,prefix+'qa/report.json');
    nonempty(root,prefix+'qa/manual.md');
    nonempty(root,prefix+'changes.md');
    const report=readJSON(safe(root,prefix+'qa/report.json'));
    if(report.pass!==true || report.blocking!==0) throw new Error('QA report must pass without blocking findings');
    if(report.sourceDigest!==sourceDigest(ctx)) throw new Error('QA is stale for current source; run audit again');
    const currentBrowserDigest=browserEvidence(ctx);
    if(!currentBrowserDigest || report.browserDigest!==currentBrowserDigest) throw new Error('Browser evidence is missing, failed, or changed; run browser-audit and audit again');
  }
  for(const rel of paths) {
    const entries=files(root,rel);
    if(!entries.length) throw new Error('Empty artifact directory: '+rel);
    for(const p of entries) nonempty(root,p);
  }
  return [...paths,...(stage==='implementation'?config.sourcePaths:[]),prefix+'config.json',prefix+'rules.json',prefix+'reviews/'+stage+'.json'];
}
function nonempty(root,p) {
  const data=fs.readFileSync(safe(root,p));
  if(!data.length || !data.toString().trim()) throw new Error('Empty: '+p);
  if(/\.(md|html)$/.test(p) && data.toString().includes('<!-- TODO:')) throw new Error('Unfinished template: '+p);
}
export function sourceDigest(ctx) {
  if(!Array.isArray(ctx.config.sourcePaths)||!ctx.config.sourcePaths.length) throw new Error('Set sourcePaths in config.json to actual implementation directories/files');
  for(const rel of ctx.config.sourcePaths) {
    const p=safe(ctx.root,rel);
    if(p===ctx.root || p===ctx.base || p.startsWith(ctx.base+path.sep) || ctx.base.startsWith(p+path.sep) || /(^|\/)(\.git|node_modules)(\/|$)/.test(rel)) throw new Error('Use explicit source paths, excluding workflow and dependencies: '+rel);
  }
  return digest(ctx.root,ctx.config.sourcePaths);
}
export function browserEvidence(ctx) {
  try {
    const rel='.designflow/qa/browser.json';
    const report=readJSON(safe(ctx.root,rel));
    if(report.pass!==true || report.sourceDigest!==sourceDigest(ctx) || !Array.isArray(report.findings) || report.findings.length || !Array.isArray(report.pages) || !report.pages.length) return null;
    const groups=new Map(), screenshots=new Set();
    for(const p of report.pages) {
      if(typeof p.url!=='string'||![390,768,1440].includes(p.viewport?.width)||!/^page-\d+-(390|768|1440)\.png$/.test(p.screenshot)||screenshots.has(p.screenshot)) return null;
      screenshots.add(p.screenshot);
      const file=safe(ctx.root,'.designflow/qa/'+p.screenshot);
      if(!fs.readFileSync(file).subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return null;
      if(!groups.has(p.url))groups.set(p.url,new Set());
      groups.get(p.url).add(p.viewport.width);
    }
    if([...groups.values()].some(widths=>widths.size!==3)||report.pages.length!==groups.size*3) return null;
    return digest(ctx.root,[rel,...[...screenshots].map(p=>'.designflow/qa/'+p)]);
  } catch { return null; }
}
export function stageHash(ctx,stage) {
  const index=stages.indexOf(stage);
  if(index<0) throw new Error('Unknown stage: '+stage);
  const inputs=stages.slice(0,index+1).flatMap(s=>required(ctx,s));
  return digest(ctx.root,inputs);
}
export function status(ctx) {
  return stages.map((stage,i)=>{
    const approval=ctx.state.approvals[stage];
    if(!approval) return {stage,status:'pending'};
    try {
      return {stage,status:approval.hash===stageHash(ctx,stage) && stages.slice(0,i).every(s=>ctx.state.approvals[s]?.hash===stageHash(ctx,s))?'approved':'stale',hash:approval.hash,selected:approval.selected};
    } catch(e) {return {stage,status:'stale',reason:e.message};}
  });
}
export function assertPrior(ctx,stage) {
  const i=stages.indexOf(stage);
  if(i<0) throw new Error('Unknown stage: '+stage);
  for(const entry of status(ctx).slice(0,i)) if(entry.status!=='approved') throw new Error('Prior gate '+entry.stage+' is '+entry.status);
}
export function record(ctx,stage,{hash,reviewer,selected}) {
  assertPrior(ctx,stage);
  if(!reviewer?.trim()) throw new Error('Reviewer required');
  if(hash!==stageHash(ctx,stage)) throw new Error('Artifacts changed; review again');
  if(stage==='direction') {
    if(!selected || !/^[\w-]+$/.test(selected)) throw new Error('Select a direction folder name');
    nonempty(ctx.root,'.designflow/directions/'+selected+'/index.html');
  }
  const approval={hash,reviewer,selected:stage==='direction'?selected:undefined,at:new Date().toISOString()};
  for(const s of stages.slice(stages.indexOf(stage))) delete ctx.state.approvals[s];
  ctx.state.approvals[stage]=approval;
  ctx.state.history.push({action:'approve',stage,...approval});
  writeJSON(path.join(ctx.base,'state.json'),ctx.state);
  return approval;
}
export function reject(ctx,stage,reason) {
  if(!stages.includes(stage)||!reason?.trim()) throw new Error('Valid stage and reason required');
  for(const s of stages.slice(stages.indexOf(stage))) delete ctx.state.approvals[s];
  ctx.state.history.push({action:'reject',stage,reason,at:new Date().toISOString()});
  writeJSON(path.join(ctx.base,'state.json'),ctx.state);
}
export function newCycle(ctx) {
  if(!/^[0-9a-f-]{36}$/i.test(ctx.state.cycle)) throw new Error('Invalid cycle identifier');
  const archive=safe(ctx.root,'.designflow/archive/'+ctx.state.cycle);
  if(fs.existsSync(archive)) throw new Error('Cycle archive already exists');
  fs.mkdirSync(archive,{recursive:true});
  for(const n of fs.readdirSync(ctx.base).filter(n=>n!=='archive')) fs.cpSync(safe(ctx.root,'.designflow/'+n),path.join(archive,n),{recursive:true,errorOnExist:true,force:false});
  for(const n of ['directions','prototype','qa']) {fs.rmSync(safe(ctx.root,'.designflow/'+n),{recursive:true});fs.mkdirSync(safe(ctx.root,'.designflow/'+n));}
  for(const n of ['brief.md','research.md','references.md','DESIGN.md','flows.md','components.md','implementation-plan.md','changes.md','tokens.json','reviews/direction.json','reviews/specification.json','reviews/implementation.json',...(ctx.config.intelligenceVersion?['creative-brief.json']:[])]) fs.copyFileSync(path.join(templateRoot,n),safe(ctx.root,'.designflow/'+n));
  fs.rmSync(safe(ctx.root,'.designflow/studio-feedback.json'),{force:true});
  writeJSON(path.join(ctx.base,'state.json'),{version:1,cycle:crypto.randomUUID(),approvals:{},history:[]});
}
