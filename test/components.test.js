import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixture} from './studio-fixture.js';
import {componentCatalog,componentPlan,detectStack,enableComponents,initComponents,rebaseComponents,componentAssessment} from '../src/components.js';
import {stageHash,record,context,newCycle,init} from '../src/workflow.js';
const contract='.designflow/component-contract.json';
const note='Synthetic test fixture explanation for component review, not actual human evidence.';
function reviewed(f){
  f.populate();enableComponents(f.c);
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic test',selected:'a'});
  const {board}=initComponents(f.c,{stack:'html',style:'custom',needs:['button']});
  board.stackNotes=note;board.libraries[0].reason=note;board.libraries[0].licenseEvidence=note;
  const c=board.components[0];Object.assign(c,{status:'reviewed',use:note,semantics:note,keyboard:note,responsive:note,visualAdaptation:note,implementation:note,tokenRefs:['colors.text','spacing.m']});
  for(const state of Object.keys(c.states))c.states[state]=note;
  f.put(contract,board);
  f.put('.designflow/tokens.json',{colors:{text:'#111111',surface:'#ffffff'},typography:{body:'system-ui'},spacing:{m:12},radii:{none:0},contrastPairs:[{foreground:'text',background:'surface'}]});
  f.put('.designflow/prototype/index.html','<!doctype html><html><button data-designflow-component="button">Save</button></html>');
  for(const n of ['DESIGN','flows','components','implementation-plan'])f.put('.designflow/'+n+'.md',note);
  return board;
}
test('registry is free-first and recommendations filter stack, style, and installed dependencies',t=>{
  const f=fixture(t);assert.equal(componentCatalog().length,11);
  f.put('manage.py','# fixture');f.put('package.json',{dependencies:{bootstrap:'5.3.3'}});
  let plan=componentPlan(f.c,{needs:['button','field']});assert.equal(plan.detected.stack,'html');assert.equal(plan.detected.backend,'django');assert.equal(plan.candidates[0].id,'bootstrap');assert.ok(!plan.candidates.some(c=>c.id==='shadcn'));
  f.put('package.json',{dependencies:{react:'19.0.0',tailwindcss:'4.0.0','@headlessui/react':'2.0.0'}});
  plan=componentPlan(f.c,{needs:['dialog','tabs']});assert.equal(plan.detected.stack,'react');assert.ok(plan.candidates.some(c=>c.id==='shadcn'));assert.ok(!plan.candidates.some(c=>c.id==='reka'));
  f.put('package.json',{dependencies:{react:'19.0.0',vue:'3.0.0'}});assert.equal(detectStack(f.c).stack,'unknown');
  assert.throws(()=>componentPlan(f.c,{manifestPath:'../package.json'}),/escapes project/);
  assert.equal(fs.existsSync(path.join(f.root,contract)),false);
});
test('native component contract blocks drafts, missing semantic token mappings and unknown prototype markers',t=>{
  const f=fixture(t),b=reviewed(f);
  assert.equal(componentAssessment(f.c).pass,true,componentAssessment(f.c).issues.join('; '));
  const hash=stageHash(f.c,'specification');
  b.components[0].tokenRefs=['colors.missing','spacing.m'];f.put(contract,b);
  assert.throws(()=>stageHash(f.c,'specification'),/semantic tokens/);
  b.components[0].tokenRefs=['colors.text','spacing.m'];b.components[0].visualAdaptation+=' Explicit spacing refinement.';f.put(contract,b);
  assert.notEqual(stageHash(f.c,'specification'),hash);
  f.put('.designflow/prototype/index.html','<button data-designflow-component="button" data-designflow-variant="ghost">Save</button>');
  assert.match(componentAssessment(f.c).issues.join(' '),/unknown variant/);
  f.put('.designflow/prototype/index.html','<!-- <button data-designflow-component="button">Fake</button> --><button>Save</button>');
  assert.match(componentAssessment(f.c).issues.join(' '),/missing initial component/);
});
test('external libraries require compatible stack, pinned adoption and license evidence',t=>{
  const f=fixture(t),b=reviewed(f);
  b.libraries.push({id:'shadcn',adoption:'vendored',version:'latest',package:null,license:'MIT',licenseUrl:'https://github.com/shadcn-ui/ui',licenseEvidence:note,reason:note});b.components[0].library='shadcn';f.put(contract,b);
  assert.match(componentAssessment(f.c).issues.join(' '),/incompatible/);assert.match(componentAssessment(f.c).issues.join(' '),/pinned/);
  b.stack='react';b.style='tailwind';b.libraries[1].version='a'.repeat(40);f.put(contract,b);
  assert.equal(componentAssessment(f.c).pass,true);
  b.components[0].library='radix';f.put(contract,b);assert.match(componentAssessment(f.c).issues.join(' '),/approved library/);
});
test('contract binds direction selection and rebase resets reviewed status; new cycle archives',t=>{
  const f=fixture(t),b=reviewed(f);
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic test',selected:'b'});
  assert.match(componentAssessment(f.c).issues.join(' '),/stale/);
  rebaseComponents(f.c);assert.match(componentAssessment(f.c).issues.join(' '),/mark reviewed/);
  const cycle=f.c.state.cycle;newCycle(context(f.root));assert.ok(!fs.existsSync(path.join(f.root,contract)));assert.ok(fs.existsSync(path.join(f.root,'.designflow/archive',cycle,'component-contract.json')));
});
test('new projects require component contract by default; existing projects opt in',t=>{
  const f=fixture(t);assert.equal(componentAssessment(f.c).enabled,false);
  const root=path.join(f.root,'new');fs.mkdirSync(root);const c=init(root);
  assert.equal(c.config.componentVersion,1);assert.equal(componentAssessment(c).pass,false);
});

test('package adoption checks actual manifest and exact resolution without installing anything',t=>{
  const f=fixture(t),b=reviewed(f);
  b.stack='html';b.style='bootstrap';
  b.libraries.push({id:'bootstrap',adoption:'package',package:'bootstrap',version:'5.3.3',license:'MIT',licenseUrl:'https://github.com/twbs/bootstrap/blob/v5.3.3/LICENSE',licenseEvidence:note,reason:note});
  b.components[0].library='bootstrap';f.put(contract,b);
  assert.equal(componentAssessment(f.c).pass,true);
  assert.match(componentAssessment(f.c,'implementation').issues.join(' '),/must declare bootstrap/);
  f.put('package.json',{dependencies:{bootstrap:'^5.3.3'}});
  assert.match(componentAssessment(f.c,'implementation').issues.join(' '),/must declare bootstrap/);
  f.put('package-lock.json',{packages:{'node_modules/bootstrap':{version:'5.3.3'}}});
  const result=componentAssessment(f.c,'implementation');
  assert.ok(!result.issues.some(i=>i.includes('must declare bootstrap')));
  assert.ok(result.paths.includes('package-lock.json'));
  assert.equal(result.pass,false); // no browser evidence in this isolated fixture
});
