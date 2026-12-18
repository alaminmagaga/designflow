import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {init,context,writeJSON,safe} from '../src/workflow.js';
import {enableAmbition,initAmbition,ambitionAssessment} from '../src/ambition.js';
test('visual ambition is per-direction, rejects low scores and stale content, and requires real asset registration',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-ambition-'));
  try{
    let c=init(root,{mode:'quick-change',referenceMode:'optional'});
    assert.equal(ambitionAssessment(c).enabled,false);
    enableAmbition(c);c=context(root);
    assert.equal(ambitionAssessment(c).pass,false);
    const dir=safe(root,'.designflow/directions/one');fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir,'index.html'),'<section data-designflow-visualization="chart">Sample chart</section>');
    const {board}=initAmbition(c);const p=safe(root,'.designflow/visual-ambition.json');
    assert.equal(ambitionAssessment(c).pass,false);
    const r=board.directions[0],evidence='Rendered example with a distinctive composition and concrete evidence.';
    Object.assign(r,{status:'reviewed',visualThesis:evidence,benchmarkDeparture:evidence,tradeoff:evidence,imagery:{decision:'omit',rationale:'The task is a dense specialist workspace where data graphics take precedence.',assetIds:[]},visualization:{decision:'use',rationale:'Labeled chart supports the primary comparison task and uses example values.',marker:'chart'}});
    Object.values(r.criteria).forEach(v=>Object.assign(v,{score:4,evidence}));
    writeJSON(p,board);assert.equal(ambitionAssessment(c).pass,true);
    r.criteria.visualIdentity.score=2;r.criteria.composition.score=5;r.criteria.visualLanguage.score=5;r.criteria.expressiveQuality.score=5;writeJSON(p,board);assert.match(ambitionAssessment(c).issues.join(' '),/below minimum/);
    r.criteria.visualIdentity.score=4;r.imagery={decision:'use',rationale:evidence,assetIds:['made-up']};writeJSON(p,board);assert.match(ambitionAssessment(c).issues.join(' '),/reviewed visual assets/);
    r.imagery={decision:'omit',rationale:evidence,assetIds:[]};r.visualization.marker='missing';writeJSON(p,board);assert.match(ambitionAssessment(c).issues.join(' '),/actual visualization markup/);
    r.visualization.marker='chart';writeJSON(p,board);assert.equal(ambitionAssessment(c).pass,true);
    fs.appendFileSync(path.join(dir,'index.html'),'changed');assert.match(ambitionAssessment(c).issues.join(' '),/stale/);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
