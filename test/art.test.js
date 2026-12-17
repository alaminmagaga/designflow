import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixture} from './studio-fixture.js';
import {artPlan,initArt,artAssessment,rebaseArt,artSpecAssessment,generatePalette,paletteIssues} from '../src/art.js';
import {context,stageHash,record,newCycle,init} from '../src/workflow.js';
import {studioSnapshot} from '../src/studio.js';

const rel='.designflow/art-direction.json';
function complete(f){
  const board=initArt(f.c);
  for(const [i,c] of board.concepts.entries()){
    c.status='reviewed';c.rationale='This composition prioritizes the primary task using real content.';
    c.tradeoffs='Alternative navigation may require more vertical space on mobile.';
    c.reviewNotes='Reviewed sample content, contrast and reading order for this concept.';
    const p='.designflow/directions/'+['a','b','c'][i]+'/direction.json';
    f.put(p,{...JSON.parse(fs.readFileSync(path.join(f.root,p))),artConcept:c.id});
  }
  f.put(rel,board);return board;
}
test('deterministic palettes preserve brand accents and pass role contrast across seeds',()=>{
  for(let i=0;i<40;i++)for(let j=0;j<10;j++){
    const palette=generatePalette(i,j);assert.deepEqual(palette,generatePalette(i,j));assert.deepEqual(paletteIssues(palette),[]);
    const branded=generatePalette(i,j,'#777777');assert.equal(branded.accent,'#777777');assert.deepEqual(paletteIssues(branded),[]);
  }
  assert.throws(()=>generatePalette('test',0,'red'),/six-digit/);
});
test('plan is read-only; draft art blocks direction and reviewed concepts bind gate',t=>{
  const f=fixture(t);f.populate();
  const plan=artPlan(f.c);assert.equal(plan.concepts.length,3);assert.equal(new Set(plan.concepts.map(c=>c.layout.strategy)).size,3);
  assert.equal(fs.existsSync(path.join(f.root,rel)),false);
  const board=complete(f);
  assert.equal(artAssessment(f.c).pass,true,artAssessment(f.c).issues.join('; '));
  assert.equal(studioSnapshot(f.c).art.concepts.length,3);
  const before=stageHash(f.c,'direction');
  board.concepts[0].status='draft';f.put(rel,board);
  assert.throws(()=>stageHash(f.c,'direction'),/reviewed status/);
  board.concepts[0].status='reviewed';board.concepts[0].rationale+=' Revised after inspecting the preview.';f.put(rel,board);
  assert.notEqual(stageHash(f.c,'direction'),before);
  board.concepts[1].layout.strategy=board.concepts[0].layout.strategy;f.put(rel,board);
  assert.match(artAssessment(f.c).issues.join(' '),/distinct composition/);
});
test('research changes invalidate a concept and rebase preserves notes as drafts',t=>{
  const f=fixture(t);f.populate();const board=complete(f);
  f.put('.designflow/research.md','Revised research');
  assert.match(artAssessment(f.c).issues.join(' '),/stale/);
  const rebased=rebaseArt(f.c);assert.equal(rebased.concepts[0].status,'draft');assert.equal(rebased.concepts[0].rationale,board.concepts[0].rationale);
  newCycle(context(f.root));assert.equal(fs.existsSync(path.join(f.root,rel)),false);
  assert.equal(fs.existsSync(path.join(f.root,'.designflow/archive',f.c.state.cycle,'art-direction.json')),true);
});
test('concept assignment and changed semantic tokens require concrete refinements',t=>{
  const f=fixture(t);f.populate();const board=complete(f);
  const p='.designflow/directions/b/direction.json',old=JSON.parse(fs.readFileSync(path.join(f.root,p)));
  f.put(p,{...old,artConcept:'concept-1'});assert.match(artAssessment(f.c).issues.join(' '),/unique artConcept/);f.put(p,old);
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic test',selected:'a'});
  const c=board.concepts[0],tokens={colors:c.palette,typography:{heading:c.typography.heading,body:c.typography.body}};
  f.put('.designflow/tokens.json',tokens);assert.equal(artSpecAssessment(f.c).pass,true);
  const previous=tokens.colors.accent,previousText=tokens.colors.accentText;tokens.colors.accent='#000000';tokens.colors.accentText='#ffffff';
  f.put('.designflow/tokens.json',tokens);assert.match(artSpecAssessment(f.c).issues.join(' '),/Document refinement/);
  tokens.artRefinements={'colors.accent':{from:previous,to:'#000000',reason:'Align interaction accent with approved monochrome brand.'},'colors.accentText':{from:previousText,to:'#ffffff',reason:'Maintain readable foreground on the revised brand accent.'}};
  f.put('.designflow/tokens.json',tokens);assert.equal(artSpecAssessment(f.c).pass,true,artSpecAssessment(f.c).issues.join('; '));
  tokens.colors.text=tokens.colors.canvas;f.put('.designflow/tokens.json',tokens);assert.match(artSpecAssessment(f.c).issues.join(' '),/below 4.5/);
});
test('required art is default in new projects and reference evidence must be reviewed before activation',t=>{
  const f=fixture(t);const root=path.join(f.root,'fresh');fs.mkdirSync(root);
  const c=init(root,{name:'Civic service',profile:'civic-tech'});
  assert.equal(c.config.artVersion,1);assert.equal(artAssessment(c).pass,false);
  assert.throws(()=>initArt(c),/Complete reference evidence first/);
});
