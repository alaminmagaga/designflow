import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {PNG} from 'pngjs';
import {fixture} from './studio-fixture.js';
import {assetCatalog,assetPlan,enableAssets,initAssets,rebaseAssets,inspectAsset,assetAssessment,optimizeAsset} from '../src/assets.js';
import {context,stageHash,record,newCycle,init} from '../src/workflow.js';
const note='Synthetic fixture evidence for asset review and original product fit; not actual human approval.';
const direction='.designflow/asset-direction.json',spec='.designflow/asset-specification.json';
function png(w=24,h=16){
  const p=new PNG({width:w,height:h});p.data.fill(160);return PNG.sync.write(p);
}
function fillStrategy(b){for(const s of b.strategies)Object.assign(s,{status:'reviewed',visualAnchor:note,rationale:note,iconFamily:'none'});}
function fixtureImage(f,root,id='service-photo'){
  const rel=root+'/service.png';fs.writeFileSync(path.join(f.root,rel),png());
  f.put(root+'/index.html','<!doctype html><html><body><img data-designflow-asset="'+id+'" src="service.png" alt="Community service desk"></body></html>');
  const meta=inspectAsset(f.c,rel);
  return {id,target:root.split('/').at(-1),kind:'photo',source:'owned',status:'reviewed',creator:'Fixture creator',license:'Project-owned',originUrl:null,licenseUrl:null,permission:note,rightsNotes:note,usage:note,visualFit:note,attribution:'',attributionReason:note,decorative:false,alt:'Community service desk',files:[{path:rel,sha256:meta.sha256}]};
}
test('asset planning uses profile guidance and never writes or downloads',t=>{
  const f=fixture(t);assert.equal(assetCatalog().length,11);const p=assetPlan(f.c,{subject:'Public service directory'});
  assert.match(p.generationPrompt,/Public service directory/);assert.equal(fs.existsSync(path.join(f.root,direction)),false);
});
test('asset review accepts deliberate no-imagery alternatives and binds provenance and checksums',t=>{
  const f=fixture(t);f.populate();enableAssets(f.c);
  const {board}=initAssets(f.c,'direction');assert.equal(assetAssessment(f.c,'direction').pass,false);
  fillStrategy(board);f.put(direction,board);
  assert.equal(assetAssessment(f.c,'direction').pass,true);
  const first=stageHash(f.c,'direction');
  const a=fixtureImage(f,'.designflow/directions/a');board.assets.push(a);f.put(direction,board);
  assert.equal(assetAssessment(f.c,'direction').pass,true,assetAssessment(f.c,'direction').issues.join('; '));
  assert.notEqual(stageHash(f.c,'direction'),first);
  fs.writeFileSync(path.join(f.root,a.files[0].path),png(30,16));
  assert.match(assetAssessment(f.c,'direction').issues.join(' '),/Checksum changed/);
});
test('reject remote or unregistered images, missing alt and source evidence',t=>{
  const f=fixture(t);f.populate();enableAssets(f.c);const {board}=initAssets(f.c,'direction');
  fillStrategy(board);const a=fixtureImage(f,'.designflow/directions/a');board.assets.push(a);f.put(direction,board);
  f.put('.designflow/directions/a/index.html','<img data-designflow-asset="service-photo" src="https://example.com/photo.png" alt="Wrong">');
  let result=assetAssessment(f.c,'direction');assert.match(result.issues.join(' '),/local relative/);assert.match(result.issues.join(' '),/alt does not match/);
  a.source='pexels';f.put(direction,board);assert.match(assetAssessment(f.c,'direction').issues.join(' '),/origin and license URLs/);
  a.source='generated';f.put(direction,board);assert.match(assetAssessment(f.c,'direction').issues.join(' '),/generation tool/);
});
test('file inspection rejects malformed/unsafe images and optimization never overwrites',async t=>{
  const f=fixture(t);f.put('unsafe.svg','<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.throws(()=>inspectAsset(f.c,'unsafe.svg'),/static vector/);
  f.put('safe.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0L24 24"/></svg>');
  assert.equal(inspectAsset(f.c,'safe.svg').format,'svg');
  fs.writeFileSync(path.join(f.root,'good.png'),png());assert.equal(inspectAsset(f.c,'good.png').width,24);
  f.put('bad.png','not an image');assert.throws(()=>inspectAsset(f.c,'bad.png'),/Invalid PNG/);
  f.put('existing.webp','do not overwrite');await assert.rejects(optimizeAsset(f.c,'good.png','existing.webp'),/refusing overwrite/);
  assert.equal(fs.readFileSync(path.join(f.root,'existing.webp'),'utf8'),'do not overwrite');
  assert.throws(()=>inspectAsset(f.c,'../bad.png'),/escapes project/);
});
test('specification board binds chosen direction, rebase drafts, archive clears boards',t=>{
  const f=fixture(t);f.populate();enableAssets(f.c);const {board}=initAssets(f.c,'direction');fillStrategy(board);f.put(direction,board);
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic fixture',selected:'a'});
  const s=initAssets(f.c,'specification').board;fillStrategy(s);f.put(spec,s);f.put('.designflow/prototype/index.html','<h1>Prototype</h1>');
  assert.equal(assetAssessment(f.c,'specification').pass,true);
  record(f.c,'direction',{hash:stageHash(f.c,'direction'),reviewer:'Synthetic fixture',selected:'b'});
  assert.match(assetAssessment(f.c,'specification').issues.join(' '),/stale/);
  rebaseAssets(f.c,'specification');assert.equal(assetAssessment(f.c,'specification').pass,false);
  newCycle(context(f.root));assert.equal(fs.existsSync(path.join(f.root,spec)),false);assert.equal(fs.existsSync(path.join(f.root,direction)),false);
});
test('asset gate defaults to required full pipeline but legacy stays compatible',t=>{
  const f=fixture(t);assert.equal(assetAssessment(f.c,'direction').enabled,false);
  const root=path.join(f.root,'new');fs.mkdirSync(root);assert.equal(init(root).config.assetVersion,1);
});
