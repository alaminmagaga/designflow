import fs from 'node:fs';
import {safe,readJSON,writeJSON,digest} from './workflow.js';

const boardPath='.designflow/visual-ambition.json';
const criteria=['visualIdentity','composition','visualLanguage','expressiveQuality'];
const note=(s,min=35)=>typeof s==='string'&&s.trim().length>=min&&s.length<=2000&&!/^(todo|tbd|pending|placeholder)\b/i.test(s.trim());
const targets=c=>fs.readdirSync(safe(c.root,'.designflow/directions'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort();
const targetPath=name=>'.designflow/directions/'+name;
const targetDigest=(c,name)=>digest(c.root,[targetPath(name)],c.config.hashVersion??1);
export function enableAmbition(c){
  if(c.config.ambitionVersion!==1){c.config.ambitionVersion=1;writeJSON(safe(c.root,'.designflow/config.json'),c.config);}
  return {enabled:true,notice:'New direction evidence is required; existing approvals may become stale. Human approval is still required.'};
}
export function initAmbition(c){
  if(c.config.ambitionVersion!==1)throw new Error('Run ambition-enable first');
  const p=safe(c.root,boardPath);
  if(fs.existsSync(p))throw new Error('Ambition review already exists; update it after recapture');
  const names=targets(c);if(!names.length)throw new Error('Create directions first');
  const board={version:1,cycle:c.state.cycle,directions:names.map(target=>({target,digest:targetDigest(c,target),status:'draft',visualThesis:'',benchmarkDeparture:'',imagery:{decision:'',rationale:'',assetIds:[]},visualization:{decision:'',rationale:'',marker:''},criteria:Object.fromEntries(criteria.map(k=>[k,{score:null,evidence:''}])),tradeoff:''}))};
  writeJSON(p,board);return {path:boardPath,board,notice:'Review rendered results, not intentions. Scores are agent judgments, not proof of aesthetics.'};
}
export function ambitionAssessment(c,stage='direction'){
  if(!c.config.ambitionVersion||stage!=='direction')return {enabled:false,pass:true,issues:[],paths:[],directions:[]};
  const issues=[],directions=[];
  try{
    if(c.config.ambitionVersion!==1)throw new Error('Unsupported ambition gate version');
    const b=readJSON(safe(c.root,boardPath)),names=targets(c);
    if(b.version!==1||b.cycle!==c.state.cycle||!Array.isArray(b.directions)||b.directions.length!==names.length||!names.length)throw new Error('Ambition review must cover every current direction and cycle');
    let assets=[];try{assets=readJSON(safe(c.root,'.designflow/asset-direction.json')).assets??[];}catch{}
    for(const name of names){
      const matches=b.directions.filter(x=>x.target===name),r=matches[0],add=s=>issues.push(name+': '+s);
      if(matches.length!==1){add('Review exactly once');continue;}
      if(r.digest!==targetDigest(c,name))add('Rendered design evidence is stale; inspect the changed previews and update digest');
      if(r.status!=='reviewed'||!note(r.visualThesis)||!note(r.benchmarkDeparture)||!note(r.tradeoff))add('Record visual thesis, comparative departure and honest tradeoff after rendered review');
      const im=r.imagery;
      if(!im||!['use','omit'].includes(im.decision)||!note(im.rationale)||!Array.isArray(im.assetIds))add('Make an explicit imagery decision, with a task-specific rationale');
      else if(im.decision==='use'&&(!im.assetIds.length||im.assetIds.some(id=>!assets.some(a=>a.id===id&&a.target===name&&a.status==='reviewed'&&['photo','illustration','diagram'].includes(a.kind)))))add('Link actual reviewed visual assets for this direction');
      else if(im.decision==='omit'&&im.assetIds.length)add('Imagery omission cannot reference used imagery');
      const viz=r.visualization;
      if(!viz||!['use','omit'].includes(viz.decision)||!note(viz.rationale))add('Make an explicit visualization decision with a task-specific rationale');
      else if(viz.decision==='use'){
        if(typeof viz.marker!=='string'||!/^[-a-z0-9]{2,80}$/.test(viz.marker)||!fs.readFileSync(safe(c.root,targetPath(name)+'/index.html'),'utf8').includes('data-designflow-visualization="'+viz.marker+'"'))add('Identify actual visualization markup using data-designflow-visualization');
      }
      let total=0;
      for(const k of criteria){const v=r.criteria?.[k];if(!v||!Number.isInteger(v.score)||v.score<1||v.score>5||!note(v.evidence))add('Missing scored rendered evidence: '+k);else{total+=v.score;if(v.score<3)add(k+' below minimum 3/5; revise direction');}}
      if(total<16)add('Visual ambition score '+total+'/20 below 16; revise direction');
      directions.push({target:name,score:total,maximum:20});
    }
  }catch(e){issues.push(e.message);}
  return {enabled:true,pass:issues.length===0,issues,paths:[boardPath],directions,notice:'Evidence and per-direction floors are enforced. Human judgment is required; this does not objectively certify aesthetics.'};
}
