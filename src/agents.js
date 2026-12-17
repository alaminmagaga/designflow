import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {safe} from './workflow.js';
const pack=fileURLToPath(new URL('../skills-pack/',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(path.join(pack,'manifest.json'),'utf8'));
const hostRoots={portable:'.designflow/skills',codex:'.agents/skills',claude:'.claude/skills',cursor:'.cursor/skills'};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export function skillList(stage) {
  if(stage!==undefined&&!['direction','specification','implementation'].includes(stage))throw new Error('Unknown skill stage: '+stage);
  return structuredClone(manifest.filter(s=>!stage||s.stages.includes(stage)));
}
export function skillContent(id) {
  if(!manifest.some(s=>s.id===id))throw new Error('Unknown bundled skill: '+id);
  return fs.readFileSync(path.join(pack,id,'SKILL.md'),'utf8');
}
function targetHosts(host) {
  if(host==='all')return Object.keys(hostRoots);
  if(!Object.hasOwn(hostRoots,host))throw new Error('Unknown skill host: '+host);
  return [host];
}
export function skillStatus(root,host='portable') {
  const rows=[];
  for(const h of targetHosts(host))for(const s of manifest) {
    const rel=hostRoots[h]+'/'+s.id+'/SKILL.md';
    const expected=sha(skillContent(s.id));
    try {
      const p=safe(root,rel);
      const exists=fs.existsSync(p);
      const actual=exists?sha(fs.readFileSync(p)):null;
      rows.push({host:h,id:s.id,path:rel,status:!exists?'missing':actual===expected?'matches-bundled':'customized',expectedHash:expected});
    }catch(e){rows.push({host:h,id:s.id,path:rel,status:'blocked',reason:e.message});}
  }
  return rows;
}
export function installSkills(root,host='portable') {
  const before=skillStatus(root,host);
  const failed=before.filter(r=>r.status==='blocked');
  if(failed.length)throw new Error('Cannot install skills: '+failed.map(r=>r.path+' '+r.reason).join('; '));
  const installed=[];
  for(const s of before) {
    if(s.status!=='missing'){installed.push({...s,status:s.status==='customized'?'preserved-custom':'already-installed'});continue;}
    const p=safe(root,s.path);
    fs.mkdirSync(path.dirname(p),{recursive:true});
    fs.writeFileSync(p,skillContent(s.id),{flag:'wx'});
    installed.push({...s,status:'installed'});
  }
  if(targetHosts(host).includes('portable')) {
    const p=safe(root,'.designflow/AGENT.md');
    const marker='<!-- designflow:skills-v1 -->';
    if(fs.existsSync(p)&&!fs.readFileSync(p,'utf8').includes(marker))fs.appendFileSync(p,'\n'+marker+'\nUse designflow skills or .designflow/skills for bundled workflows, and designflow plan <stage> for optional providers. Review third-party setup and obtain user authorization; never auto-install external servers or self-approve.\n');
  }
  return {host,installed:installed.filter(s=>s.status==='installed').length,preserved:installed.filter(s=>s.status==='preserved-custom').length,entries:installed};
}
