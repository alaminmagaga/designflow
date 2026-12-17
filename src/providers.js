import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {safe,readJSON} from './workflow.js';
import {activeProfile} from './intelligence.js';
import {skillList} from './agents.js';
const catalog=JSON.parse(fs.readFileSync(fileURLToPath(new URL('../providers/catalog.json',import.meta.url)),'utf8'));
const stages=['direction','specification','implementation'];
const hosts=['generic','codex','claude','cursor','vscode'];
function stageCheck(stage) {if(!stages.includes(stage))throw new Error('Unknown provider stage: '+stage);}
export function providerList(stage) {
  if(stage!==undefined)stageCheck(stage);
  return structuredClone(catalog.filter(p=>!stage||p.stages.includes(stage)));
}
export function getProvider(id) {
  const item=catalog.find(p=>p.id===id);
  if(!item)throw new Error('Unknown provider: '+id);
  return structuredClone(item);
}
function stackHint(root) {
  try {
    const p=safe(root,'package.json');
    if(fs.existsSync(p)){
      const d=readJSON(p);
      const deps={...d.dependencies,...d.devDependencies};
      if(Object.hasOwn(deps,'react')||Object.hasOwn(deps,'next'))return 'react';
      if(Object.hasOwn(deps,'vue')||Object.hasOwn(deps,'nuxt'))return 'vue';
      if(Object.hasOwn(deps,'svelte')||Object.hasOwn(deps,'@sveltejs/kit'))return 'svelte';
      if(Object.hasOwn(deps,'@angular/core'))return 'angular';
      if(Object.hasOwn(deps,'tailwindcss')||Object.hasOwn(deps,'bootstrap'))return 'web-primitives';
    }
    if(fs.existsSync(safe(root,'manage.py')))return 'django';
  }catch{}
  return 'unknown';
}
export function planProviders(ctx,stage) {
  stageCheck(stage);
  const profile=activeProfile(ctx);
  const stack=stackHint(ctx.root);
  const recommended={
    direction:['designflow','local-html','designmd-app','awesome-design-md','playwright'],
    specification:['designflow','local-html',...(stack==='react'?['shadcn','untitled-ui']:stack==='django'||stack==='web-primitives'?['flowbite']:[]),'playwright'],
    implementation:['designflow','local-qa','playwright','chrome-devtools','context7']
  }[stage];
  return {stage,profile:profile.id,scope:ctx.config.mode,stackHint:stack,skills:skillList(stage),
    core:recommended.map(getProvider).filter(p=>['native','local'].includes(p.type)),
    optional:recommended.map(getProvider).filter(p=>!['native','local'].includes(p.type)),
    alternatives:providerList(stage).filter(p=>!recommended.includes(p.id)),
    profileReferences:profile.references,
    safeguards:[
      'No provider is connected or confirmed available by this plan.',
      'Stack hint is based on root manifests only; confirm monorepo or framework details. Select only relevant providers; use the existing stack and native local fallback.',
      'Research and design stages must not install production components or modify production source.',
      'Inspect host tool list and actual output after the user authorizes access. Record provider and provenance in stage evidence.',
      'For audit-only, extraction or design-only scope, do not perform production implementation.',
      'Do not approve on behalf of the human.'
    ]};
}
export function mcpConfig(id,host='generic',{root=process.cwd(),version}={}) {
  if(!hosts.includes(host))throw new Error('Unsupported MCP host: '+host);
  const p=getProvider(id),s=p.setup;
  if(!['mcp','native'].includes(p.type))throw new Error('No static MCP config for '+id+'; follow '+p.docs);
  let entry;
  if(s.transport==='http')entry={type:'http',url:s.url};
  else if(s.transport==='npm') {
    const pin=version??s.version;
    if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(pin))throw new Error('Provide an exact reviewed package version (no latest/ranges/URLs)');
    entry={type:'stdio',command:'npx',args:[s.package+'@'+pin,...s.args]};
  } else if(s.transport==='stdio')entry={type:'stdio',command:s.command,args:p.type==='native'?['--project',path.resolve(root)]:s.args??[]};
  else throw new Error('Unsupported transport');
  if(version&&s.transport!=='npm')throw new Error('Package version is valid only for npm providers');
  let output;
  if(host==='codex'){
    const lines=['[mcp_servers.'+id+']'];
    if(entry.type==='http')lines.push('url = '+JSON.stringify(entry.url));
    else lines.push('command = '+JSON.stringify(entry.command),'args = '+JSON.stringify(entry.args));
    output=lines.join('\n')+'\n';
  } else {
    const val={...entry};
    if(host==='generic'||host==='cursor')delete val.type;
    output=JSON.stringify({[host==='vscode'?'servers':'mcpServers']:{[id]:val}},null,2)+'\n';
  }
  return {provider:id,host,format:host==='codex'?'toml':'json',snippet:output,
    destination:({codex:'~/.codex/config.toml (or trusted project config)',claude:'.mcp.json',cursor:'.cursor/mcp.json',vscode:'.vscode/mcp.json',generic:'host MCP configuration'})[host],
    notice:'Review the official provider docs and package/version before manually enabling. This command does not write host settings, execute a process, connect, or authorize an account. Never commit secrets or private paths.',
    docs:p.docs};
}
// Read only the explicit project files; report presence, never values, credentials, commands, or a connection claim.
export function providerStatus(root,host='generic') {
  if(!hosts.includes(host))throw new Error('Unsupported MCP host: '+host);
  const files=({generic:['.mcp.json','.cursor/mcp.json','.vscode/mcp.json'],codex:['.codex/config.toml'],claude:['.mcp.json'],cursor:['.cursor/mcp.json'],vscode:['.vscode/mcp.json']})[host];
  return files.map(rel=>{
    try{
      const p=safe(root,rel);
      if(!fs.existsSync(p))return {path:rel,status:'not-present'};
      if(rel.endsWith('.toml'))return {path:rel,status:'present-unparsed',note:'TOML not inspected; use host MCP diagnostics'};
      const doc=JSON.parse(fs.readFileSync(p,'utf8'));
      const map=rel.endsWith('.vscode/mcp.json')?doc.servers:doc.mcpServers;
      if(!map||typeof map!=='object'||Array.isArray(map))return {path:rel,status:'invalid-shape'};
      return {path:rel,status:'config-present-not-connected',providers:catalog.filter(x=>Object.hasOwn(map,x.id)).map(x=>x.id),otherEntryCount:Object.keys(map).filter(k=>!catalog.some(x=>x.id===k)).length};
    }catch{return {path:rel,status:'unreadable-or-invalid'};}
  });
}
