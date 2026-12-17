import {spawn} from 'node:child_process';
import readline from 'node:readline';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const executable=process.argv[2];
if(!executable||!path.isAbsolute(executable))throw new Error('Pass an absolute path to a trusted, separately installed playwright-mcp executable. No packages are installed by this test.');
const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'designflow-external-mcp-'));
const server=http.createServer((_,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="en"><head><title>DesignFlow provider test</title></head><body><main><h1>DesignFlow smoke fixture</h1><button>Find services</button></main></body></html>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const args=['--isolated','--headless','--allowed-origins='+url];
if(process.env.DESIGNFLOW_CHROMIUM_PATH)args.push('--executable-path='+process.env.DESIGNFLOW_CHROMIUM_PATH);
const proc=spawn(executable,args,{cwd,stdio:['pipe','pipe','pipe']});
const rl=readline.createInterface({input:proc.stdout});
const pending=new Map();
let seq=0;
proc.on('error',error=>{for(const p of pending.values())p.reject(error);});
proc.stderr.on('data',b=>process.stderr.write(b));
rl.on('line',line=>{
  try{const response=JSON.parse(line);pending.get(response.id)?.resolve(response);}catch{}
});
function call(method,params={}) {
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const done=(err,result)=>{clearTimeout(timer);pending.delete(id);err?reject(err):resolve(result);};
    const timer=setTimeout(()=>done(new Error('MCP timeout: '+method)),20000);
    pending.set(id,{resolve:r=>done(r.error?new Error(JSON.stringify(r.error)):null,r.result),reject:e=>done(e)});
    proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n',e=>{if(e)done(e);});
  });
}
try {
  const init=await call('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'DesignFlow external smoke',version:'1.2.0'}});
  proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const {tools}=await call('tools/list');
  assert.ok(tools.some(t=>t.name==='browser_navigate'));
  const result=await call('tools/call',{name:'browser_navigate',arguments:{url}});
  assert.equal(Boolean(result.isError),false);
  const text=result.content.filter(x=>x.type==='text').map(x=>x.text).join('\n');
  const match=text.match(/\(\.playwright-mcp\/(page-[\w.-]+\.yml)\)/);
  let snapshot=text;
  if(match){
    const f=path.join(cwd,'.playwright-mcp',match[1]);
    const real=fs.realpathSync(f);
    assert.ok(real.startsWith(fs.realpathSync(cwd)+path.sep));
    snapshot=fs.readFileSync(real,'utf8');
  }
  assert.match(snapshot,/DesignFlow smoke fixture/);
  if(tools.some(t=>t.name==='browser_close'))await call('tools/call',{name:'browser_close',arguments:{}});
  console.log(JSON.stringify({pass:true,server:init.serverInfo,tools:tools.length,verified:'isolated localhost navigation and accessibility heading snapshot'},null,2));
}finally{
  rl.close();proc.stdin.end();proc.kill();
  await new Promise(resolve=>server.close(resolve));fs.rmSync(cwd,{recursive:true,force:true});
}
