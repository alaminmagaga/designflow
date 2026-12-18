import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {init} from '../src/workflow.js';
import {skillList,skillContent,skillStatus,installSkills} from '../src/agents.js';
import {providerList,getProvider,mcpConfig,planProviders,providerStatus} from '../src/providers.js';
function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-agent-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return {root,ctx:init(root,{referenceMode:'optional',name:'Provider fixture',profile:'civic-tech'})};
}
test('bundled skills have standard frontmatter, unique IDs and stage contracts',()=>{
  const all=skillList();assert.equal(all.length,12);
  assert.equal(new Set(all.map(s=>s.id)).size,12);
  for(const s of all){
    const text=skillContent(s.id);
    assert.ok(text.startsWith('---\nname: '+s.id+'\n'));
    assert.match(text,/description: "/);
    assert.match(text,/approval gates/i);
    assert.ok(s.stages.length);
  }
  assert.throws(()=>skillContent('../package.json'),/Unknown bundled skill/);
  assert.throws(()=>skillList('invalid'),/Unknown skill stage/);
});
test('init installs portable skills; explicit host install preserves edited files',t=>{
  const {root}=fixture(t);
  assert.equal(skillStatus(root).filter(x=>x.status==='matches-bundled').length,12);
  const custom=path.join(root,'.claude/skills/designflow-discovery/SKILL.md');
  fs.mkdirSync(path.dirname(custom),{recursive:true});fs.writeFileSync(custom,'Existing custom instructions');
  const r=installSkills(root,'claude');assert.equal(r.installed,11);assert.equal(r.preserved,1);
  assert.equal(fs.readFileSync(custom,'utf8'),'Existing custom instructions');
  assert.equal(installSkills(root,'claude').installed,0);
  assert.equal(installSkills(root,'codex').installed,12);
  assert.equal(installSkills(root,'cursor').installed,12);
  assert.equal(skillStatus(root,'all').filter(x=>x.status==='matches-bundled').length,47);
});
test('skill installer refuses symlinks and does not write outside project',t=>{
  const {root}=fixture(t);
  fs.symlinkSync(os.tmpdir(),path.join(root,'.agents'),'junction');
  assert.throws(()=>installSkills(root,'codex'),/Cannot install skills/);
});
test('provider catalog is transparent and provider plan uses local fallbacks',t=>{
  const {ctx}=fixture(t);const all=providerList();
  assert.equal(all.length,20);assert.equal(new Set(all.map(p=>p.id)).size,20);
  assert.ok(all.every(p=>p.docs&&p.risk&&p.fallback&&p.setup));
  assert.equal(getProvider('figma').type,'mcp');
  assert.throws(()=>getProvider('unrecognized'),/Unknown provider/);
  const plan=planProviders(ctx,'direction');
  assert.equal(plan.profile,'civic-tech');
  assert.ok(plan.core.some(p=>p.id==='local-html'));
  assert.ok(plan.skills.some(s=>s.id==='designflow-art-direction'));
  assert.match(plan.safeguards.join(' '),/No provider is connected/);
  assert.ok(plan.profileReferences.some(x=>x.id==='govuk'));
  assert.throws(()=>planProviders(ctx,'invalid'),/Unknown provider stage/);
});
test('config generator supports JSON, Codex TOML and exact package pins without writing',t=>{
  const {root}=fixture(t);
  const v=mcpConfig('playwright','claude',{root});
  const obj=JSON.parse(v.snippet).mcpServers.playwright;
  assert.deepEqual(obj.args,['@playwright/mcp@0.0.87','--isolated']);
  assert.equal(obj.type,'stdio');
  assert.equal(JSON.parse(mcpConfig('figma','cursor').snippet).mcpServers.figma.url,'https://mcp.figma.com/mcp');
  assert.equal(JSON.parse(mcpConfig('untitled-ui','vscode').snippet).servers['untitled-ui'].type,'http');
  assert.match(mcpConfig('figma','codex').snippet,/\[mcp_servers.figma\]\nurl = "https:\/\/mcp.figma.com\/mcp"/);
  assert.deepEqual(JSON.parse(mcpConfig('designflow','generic',{root}).snippet).mcpServers.designflow.args,['--project',root]);
  assert.match(mcpConfig('shadcn','codex',{version:'4.1.0'}).snippet,/shadcn@4.1.0/);
  assert.throws(()=>mcpConfig('shadcn','generic',{version:'latest'}),/exact reviewed/);
  assert.throws(()=>mcpConfig('shadcn','generic',{version:'1.2.0;evil'}),/exact reviewed/);
  assert.throws(()=>mcpConfig('penpot','claude'),/No static MCP config/);
  assert.throws(()=>mcpConfig('figma','unknown'),/Unsupported MCP host/);
  assert.equal(fs.existsSync(path.join(root,'.mcp.json')),false);
  assert.equal(fs.existsSync(path.join(root,'.cursor/mcp.json')),false);
});
test('provider doctor never exposes values or claims a connection',t=>{
  const {root}=fixture(t);
  fs.writeFileSync(path.join(root,'.mcp.json'),JSON.stringify({mcpServers:{figma:{url:'secret-url',headers:{Authorization:'SecretKey'}},private:{command:'secret-command'}}}));
  const r=providerStatus(root,'claude');
  assert.deepEqual(r,[{path:'.mcp.json',status:'config-present-not-connected',providers:['figma'],otherEntryCount:1}]);
  assert.doesNotMatch(JSON.stringify(r),/SecretKey|secret-url|secret-command|private/);
  fs.writeFileSync(path.join(root,'.mcp.json'),'{not-json');
  assert.equal(providerStatus(root,'claude')[0].status,'unreadable-or-invalid');
});
test('CLI provider commands and skill setup run without editing host MCP settings',t=>{
  const {root}=fixture(t);
  const cli=fileURLToPath(new URL('../bin/designflow.js',import.meta.url));
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8'});
  assert.equal(JSON.parse(run('providers').stdout).length,20);
  assert.equal(JSON.parse(run('skills').stdout).length,12);
  assert.equal(run('install-skills','--host','codex').status,0);
  const conf=run('mcp-config','figma','--host','cursor');
  assert.equal(conf.status,0);assert.equal(JSON.parse(conf.stdout).mcpServers.figma.url,'https://mcp.figma.com/mcp');
  assert.equal(fs.existsSync(path.join(root,'.cursor/mcp.json')),false);
  assert.equal(JSON.parse(run('plan','direction').stdout).stage,'direction');
});
test('native MCP project root selection and new read-only tools work via stdio',t=>{
  const {root}=fixture(t);
  const mcp=fileURLToPath(new URL('../bin/mcp.js',import.meta.url));
  const reqs=[
    {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}},
    {jsonrpc:'2.0',id:2,method:'tools/list'},
    {jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'designflow_plan',arguments:{stage:'direction'}}},
    {jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'designflow_skill',arguments:{id:'designflow-research'}}},
    {jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'designflow_provider',arguments:{id:'figma'}}}
  ];
  const r=spawnSync(process.execPath,[mcp,'--project',root],{cwd:os.tmpdir(),encoding:'utf8',input:reqs.map(JSON.stringify).join('\n')+'\n'});
  assert.equal(r.status,0,r.stderr);
  const lines=r.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(lines[0].result.serverInfo.version,'2.0.0');
  assert.equal(lines[1].result.tools.length,26);
  assert.ok(lines[1].result.tools.every(t=>!/(approve|install|write|connect)/.test(t.name)));
  assert.equal(JSON.parse(lines[2].result.content[0].text).profile,'civic-tech');
  assert.match(lines[3].result.content[0].text,/name: designflow-research/);
  assert.equal(JSON.parse(lines[4].result.content[0].text).id,'figma');
});
test('provider plan does not recommend React registries for a Django app',t=>{
  const {root,ctx}=fixture(t);
  fs.writeFileSync(path.join(root,'manage.py'),'# synthetic Django marker');
  let p=planProviders(ctx,'specification');
  assert.equal(p.stackHint,'django');assert.ok(p.optional.some(x=>x.id==='flowbite'));
  assert.ok(!p.optional.some(x=>x.id==='shadcn'));
  fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({dependencies:{react:'19.0.0'}}));
  p=planProviders(ctx,'specification');
  assert.equal(p.stackHint,'react');assert.ok(p.optional.some(x=>x.id==='shadcn'));
});
