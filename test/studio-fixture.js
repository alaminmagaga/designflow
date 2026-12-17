import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {init,context,stageHash,newCycle} from '../src/workflow.js';
import {categories} from '../src/quality.js';
import {activeProfile} from '../src/intelligence.js';
export function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-studio-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const c=init(root,{referenceMode:'optional',name:'Studio fixture'});
  const put=(rel,value)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof value==='string'?value:JSON.stringify(value));};
  const populate=()=>{
    const evidence='Synthetic review fixture evidence, not human approval.';
    for(const n of ['brief','research','references'])put('.designflow/'+n+'.md',evidence);
    put('.designflow/creative-brief.json',{...Object.fromEntries(['audience','primaryTask','brandEvidence','visualObjective','contentStrategy','constraints','antiGenericStrategy'].map(k=>[k,evidence])),states:Object.fromEntries(activeProfile(c).requiredStates.map(k=>[k,{status:'planned',evidence}]))});
    for(const [i,slug] of ['a','b','c'].entries()){
      put('.designflow/directions/'+slug+'/index.html','<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Alternative '+slug+'</title><body style="background:'+['#f3f0e7','#eff7f1','#eaf1ff'][i]+'"><h1>Direction '+slug+'</h1></body></html>');
      put('.designflow/directions/'+slug+'/rationale.md',evidence);
      put('.designflow/directions/'+slug+'/direction.json',Object.fromEntries(['layout','palette','typography','density','visualAnchor','tradeoffs'].map(k=>[k,k+' approach '+slug])));
    }
    put('.designflow/reviews/direction.json',{categories:Object.fromEntries(categories.map(k=>[k,{score:9,evidence}])),blockers:[]});
  };
  return {root,c,put,populate};
}
