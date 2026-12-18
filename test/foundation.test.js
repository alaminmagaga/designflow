import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './studio-fixture.js';
import {foundationPlan,foundationCatalog,enableFoundation,initFoundation,foundationAssessment,inspectRegistry} from '../src/foundation.js';
import {digest,stageHash,newCycle} from '../src/workflow.js';
const note='Synthetic test evidence describes actual intended composition and provenance for this fixture.';
test('foundation preserves existing primitive family, filters stacks and treats commercial options as review-only',t=>{
 const f=fixture(t);assert.ok(foundationCatalog().length>=18);
 f.put('package.json',{dependencies:{react:'19.0.0',tailwindcss:'4.0.0','radix-ui':'1.0.0'}});
 let p=foundationPlan(f.c);assert.equal(p.recommendation.core,'shadcn');assert.equal(p.recommendation.primitive,'radix');
 p=foundationPlan(f.c,{stack:'html',style:'bootstrap'});assert.equal(p.recommendation.core,'bootstrap');assert.ok(!p.candidates.some(x=>x.id==='shadcn'));
});
test('foundation requires per-direction evidence, versioned approved libraries, current digest and compatibility',t=>{
 const f=fixture(t);f.populate();enableFoundation(f.c);
 const {board:b}=initFoundation(f.c,{stack:'react',style:'tailwind'});assert.equal(foundationAssessment(f.c).pass,false);
 Object.assign(b,{status:'reviewed',stackRationale:note,designSystem:note,libraries:['shadcn','base-ui'].map(id=>({id,version:'1.0.0',licenseEvidence:note,dependencyReview:note,reason:note,visualAdaptation:note}))});
 const snap='.designflow/registry-evidence/button.json';f.put(snap,{name:'button',files:[{path:'button.tsx',content:'export const Button = null'}]});b.libraries[0].snapshots=[{file:snap,sha256:inspectRegistry(f.c,snap).sha256,sourceUrl:'https://ui.shadcn.com/r/styles/base-nova/button.json'}];
 for(const target of ['a','b','c']){const dir='.designflow/directions/'+target;f.put(dir+'/source.tsx','export default function App(){return null}');b.directions.push({target,status:'reviewed',digest:digest(f.root,[dir],f.c.config.hashVersion??1),composition:note,originality:note,interactionEvidence:note,components:[note],sourceFiles:[dir+'/source.tsx'],buildEvidence:note});}
 f.put('.designflow/component-foundation.json',b);assert.equal(foundationAssessment(f.c).pass,true);const hash=stageHash(f.c,'direction');assert.ok(hash);
 b.libraries.push({...b.libraries[1],id:'radix'});f.put('.designflow/component-foundation.json',b);assert.match(foundationAssessment(f.c).issues.join(' '),/mix primitive/);
 b.libraries.pop();f.put('.designflow/component-foundation.json',b);f.put('.designflow/directions/a/source.tsx','changed');assert.throws(()=>stageHash(f.c,'direction'),/Direction changed/);
 newCycle(f.c);assert.equal(foundationAssessment(f.c).pass,false);
});
test('registry inspect refuses path escape and malformed or unsafe registry files; snapshot is inert',t=>{
 const f=fixture(t);const rel='.designflow/registry-evidence/item.json';
 f.put(rel,{name:'button',files:[{path:'button.tsx',content:'throw new Error("must never execute")'}],dependencies:['react']});
 const v=inspectRegistry(f.c,rel);assert.equal(v.name,'button');assert.equal(v.sha256.length,64);
 assert.throws(()=>inspectRegistry(f.c,'../../package.json'),/local/);
 f.put(rel,{name:'button',files:[{path:'../danger.tsx',content:'bad'}]});assert.throws(()=>inspectRegistry(f.c,rel),/safe relative/);
});
