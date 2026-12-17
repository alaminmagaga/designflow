import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {PNG} from 'pngjs';
import {compareImages,analyzeRendered,createBaseline,visualCheck} from '../src/visual.js';
import {fixture} from './studio-fixture.js';
function solid(width,height,rgba){
  const png=new PNG({width,height});
  for(let i=0;i<png.data.length;i+=4)png.data.set(rgba,i);
  return PNG.sync.write(png);
}
test('pixel regression detects exact match, material change, dimension change and invalid PNG',()=>{
  const a=solid(10,10,[255,255,255,255]),b=solid(10,10,[0,0,0,255]);
  const match=compareImages(a,a);assert.equal(match.pass,true);assert.equal(match.changedPercent,0);
  const changed=compareImages(a,b);assert.equal(changed.pass,false);assert.equal(changed.changedPercent,100);assert.equal(PNG.sync.read(changed.diff).width,10);
  const dimensions=compareImages(a,solid(10,11,[255,255,255,255]));assert.equal(dimensions.pass,false);assert.equal(dimensions.reason,'dimensions-changed');
  assert.throws(()=>compareImages(a,Buffer.from('invalid')),/PNG/);
});
test('rendered heuristic reports color/font drift, cross-route canvas and declared component style differences',t=>{
  const f=fixture(t);
  f.put('.designflow/tokens.json',{colors:{canvas:'#ffffff',text:'#111111'},typography:{body:'system-ui'}});
  const page=(key,bg,font,weight)=>({key,rendered:{counts:{headings:1,gradients:0,roundedPanels:0},canvas:{background:bg,font},palettes:{background:{[bg]:1},foreground:{'rgb(17, 17, 17)':1},fonts:{[font]:1}},components:[{name:'button',style:{weight}}]}});
  const findings=analyzeRendered(f.c,[page('/a @ 390x844','rgb(255, 255, 255)','system-ui','400'),page('/b @ 390x844','rgb(0, 0, 0)','Georgia','700')]);
  for(const rule of ['rendered-color-drift','rendered-font-drift','cross-page-canvas-drift','component-style-drift'])assert.ok(findings.some(x=>x.rule===rule),rule);
  assert.ok(findings.every(x=>x.severity==='warn'));
});
test('baseline candidate requires approved implementation; pinned mode rejects missing external pin',t=>{
  const f=fixture(t);f.populate();
  assert.throws(()=>createBaseline(f.c),/Approve the current implementation/);
  assert.throws(()=>visualCheck(f.c,null,{requirePinned:true}),/independently controlled/);
  assert.throws(()=>visualCheck(f.c,'../../state.json'),/64-hex/);
});
