import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {benchmarkInit,benchmarkCapture,benchmarkRegister,benchmarkPacket,benchmarkReport} from '../src/benchmark.js';
const repo=fileURLToPath(new URL('../',import.meta.url));
const base='.designflow-benchmark';
test('live benchmark captures both local variants and renders an unlabeled comparison packet', {timeout:120000},async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-benchmark-live-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.symlinkSync(path.join(repo,'node_modules'),path.join(root,'node_modules'),'junction');
  benchmarkInit(root,'paios');
  const configPath=path.join(root,base,'study.json'),c=JSON.parse(fs.readFileSync(configPath));
  c.controls={model:'Synthetic regression fixture, no AI generation',stack:'html',contentFixture:'Same mock tasks',allowedTools:'Local Playwright',environment:'Same local Chromium',timeBudgetMinutes:30};
  fs.writeFileSync(configPath,JSON.stringify(c));
  let remoteCalls=0;
  const outside=http.createServer((req,res)=>{remoteCalls++;res.end('should not load');});
  await new Promise(r=>outside.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>outside.close(r)));
  const site=http.createServer((req,res)=>{
    const candidate=req.url.startsWith('/candidate');
    const screen=req.url.endsWith('inbox')?'Inbox':'Today';
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+screen+'</title><style>body{font:16px system-ui;background:'+(candidate?'#e4f1e9':'#f1ece8')+';color:#202020;margin:24px}main{max-width:36rem;margin:auto}h1{font-size:32px}</style><main><h1>'+screen+'</h1><p>Fictional demonstration tasks</p><ul><li>Review agenda</li><li>Finish report</li></ul><button>New task</button></main><script>fetch("http://127.0.0.1:'+outside.address().port+'/").catch(()=>{})</script></html>');
  });
  await new Promise(r=>site.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>site.close(r)));
  const origin='http://127.0.0.1:'+site.address().port;
  await assert.rejects(benchmarkCapture(root,'baseline',['https://example.com/today',origin+'/baseline/inbox']),/loopback/);
  for(const [variant,prefix] of [['baseline','baseline'],['designflow','candidate']]){
    const capture=await benchmarkCapture(root,variant,[origin+'/'+prefix+'/today',origin+'/'+prefix+'/inbox']);
    assert.equal(capture.screenshots,6);assert.ok(capture.observations.every(x=>x.blockedRequests>0&&!x.overflow));assert.equal(remoteCalls,0);
    const file=path.join(root,capture.draft),data=JSON.parse(fs.readFileSync(file));
    data.elapsedMinutes=1;data.humanMinutes=0;data.notes='Synthetic regression run, not an actual comparative benchmark.';
    fs.writeFileSync(file,JSON.stringify(data));
    assert.equal(benchmarkRegister(root,variant,capture.draft).screenshots,6);
  }
  const packet=benchmarkPacket(root);
  assert.equal(benchmarkReport(root).status,'awaiting-reviewers');
  const browser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
  try{const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.goto(pathToFileURL(path.join(root,packet.packet,'index.html')).href);
    assert.equal(await page.locator('img').count(),12);
    assert.equal(await page.locator('figcaption').allTextContents().then(x=>x.every(y=>['Design A','Design B'].includes(y))),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  }finally{await browser.close();}
});
