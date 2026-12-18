import {pipelineStatus} from './orchestrator.js';
import {trustPolicy,sha256} from './trust.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {context,safe,readJSON,writeJSON,stages,status,stageHash,assertPrior,browserEvidence,sourceDigest} from './workflow.js';
import {assetAssessment} from './assets.js';
import {componentAssessment} from './components.js';
import {criticAssessment,loadCritic} from './critic.js';
import {artAssessment} from './art.js';
import {referenceAssessment} from './references.js';
import {baselineImage} from './visual.js';
import {validateStage,review} from './quality.js';
const ui=fileURLToPath(new URL('../studio/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
const feedbackFile='.designflow/studio-feedback.json';
const slugPattern=/^[\w-]{1,100}$/;
const screenshotPattern=/^page-\d+-(390|768|1440)\.png$/;
const limited=(value,max=1200)=>typeof value==='string'?value.slice(0,max):'';
function optionalJSON(ctx,rel) {
  try{const p=safe(ctx.root,rel);if(fs.statSync(p).size>4*1024*1024)return null;return readJSON(p);}catch{return null;}
}
function optionalText(ctx,rel) {
  try{const p=safe(ctx.root,rel);if(fs.statSync(p).size>256*1024)return '';return fs.readFileSync(p,'utf8').slice(0,4000);}catch{return '';}
}
function existsFile(ctx,rel) {try{return fs.statSync(safe(ctx.root,rel)).isFile();}catch{return false;}}
export function directionsFor(ctx) {
  return fs.readdirSync(safe(ctx.root,'.designflow/directions'),{withFileTypes:true})
    .filter(x=>x.isDirectory()&&slugPattern.test(x.name)).map(x=>x.name).sort().map(id=>{
      const base='.designflow/directions/'+id;
      const meta=optionalJSON(ctx,base+'/direction.json')??{};
      return {id,ready:existsFile(ctx,base+'/index.html'),rationale:optionalText(ctx,base+'/rationale.md'),
        metadata:Object.fromEntries(['layout','palette','typography','density','visualAnchor','tradeoffs','originality'].map(k=>[k,limited(meta[k])])),
        artConcept:limited(meta.artConcept,80),referenceIds:Array.isArray(meta.referenceIds)?meta.referenceIds.slice(0,20):[],preview:'/artifacts/directions/'+id+'/index.html'};
    });
}
function feedback(ctx) {
  const value=optionalJSON(ctx,feedbackFile);
  return Array.isArray(value?.entries)?value.entries.filter(x=>x.cycle===ctx.state.cycle).slice(-200):[];
}
function summarizeStage(ctx,stage) {
  let hash=null,priorError=null,artifactError=null,result=null,validationError=null,visual=null;
  try{assertPrior(ctx,stage);}catch(e){priorError=e.message;}
  try{hash=stageHash(ctx,stage);}catch(e){artifactError=e.message;}
  try{result=validateStage(ctx,stage);}catch(e){validationError=e.message;}
  try{visual=review(ctx,stage);}catch{}
  const blockedMode=['design-only','audit-only','extraction'].includes(ctx.config.mode)&&stage==='implementation';
  const ready=Boolean(hash&&!priorError&&!artifactError&&!validationError&&result?.pass&&!blockedMode);
  const rubric=optionalJSON(ctx,'.designflow/reviews/'+stage+'.json');
  return {stage,hash,ready,priorError,artifactError,validationError,blockedMode,
    score:visual?.score??null,minimum:ctx.config.minimumReviewScore,
    reviewIssues:visual?.issues??[],lint:result?.lint?{blocking:result.lint.blocking,warnings:result.lint.warnings,findings:(result.lint.findings??[]).slice(0,100),metrics:result.lint.metrics,waivers:result.lint.waivers}:null,
    assets:result?.assets??assetAssessment(ctx,stage),components:result?.components??componentAssessment(ctx,stage),critic:result?.critic??criticAssessment(ctx,stage),art:result?.art??null,contrast:result?.contrast??null,directions:result?.directions??null,
    rubric:Object.entries(rubric?.categories??{}).slice(0,20).map(([name,v])=>({name,score:v?.score??null,evidence:limited(v?.evidence,600)}))};
}
function qaInfo(ctx) {
  const browser=optionalJSON(ctx,'.designflow/qa/browser.json'),report=optionalJSON(ctx,'.designflow/qa/report.json');
  const pages=(Array.isArray(browser?.pages)?browser.pages:[]).filter(p=>screenshotPattern.test(p?.screenshot)&&existsFile(ctx,'.designflow/qa/'+p.screenshot)).slice(0,120).map(p=>{
    let route='Local page';try{const url=new URL(p.url);route=url.pathname;}catch{}
    return {pageId:p.screenshot.split('-').slice(0,2).join('-'),route,width:p.viewport?.width,height:p.viewport?.height,screenshot:p.screenshot,src:'/screenshots/'+p.screenshot};
  });
  let sourceCurrent=false;try{sourceCurrent=browser?.sourceDigest===sourceDigest(ctx);}catch{}
  const digest=browserEvidence(ctx);
  return {available:!!browser,sourceCurrent,browserPassed:browser?.pass===true,evidenceCurrent:!!digest,
    auditPassed:Boolean(digest&&report?.pass===true&&report?.browserDigest===digest&&sourceCurrent),
    generatedAt:report?.generatedAt??null,pages,findings:(Array.isArray(browser?.findings)?browser.findings:[]).slice(0,50)};
}
function visualInfo(ctx) {
  const report=optionalJSON(ctx,'.designflow/visual-reports/current.json');
  if(!report||!Array.isArray(report.comparison)||!Array.isArray(report.findings)||!/^[a-f0-9]{64}$/.test(report.baseline??''))return null;
  const current=browserEvidence(ctx);
  return {current:!!current&&current===report.evidenceDigest&&(!process.env.DESIGNFLOW_VISUAL_BASELINE_SHA||process.env.DESIGNFLOW_VISUAL_BASELINE_SHA===report.baseline),baseline:report.baseline,assurance:report.assurance,pass:report.pass===true,
    environmentCompatible:report.environmentCompatible===true,maxDiffPercent:report.maxDiffPercent,
    comparison:report.comparison.slice(0,120),findings:report.findings.slice(0,100)};
}
export function studioSnapshot(ctx) {
  const tokens=optionalJSON(ctx,'.designflow/tokens.json')??{};
  return {project:{name:limited(ctx.config.name,160),profile:ctx.config.profile??'legacy',mode:ctx.config.mode,approvalMode:ctx.config.approvalMode==='enforced'||process.env.DESIGNFLOW_TRUST_POLICY?'enforced':'standard',cycle:ctx.state.cycle},
    pipeline:pipelineStatus(ctx),art:artAssessment(ctx),references:referenceAssessment(ctx),gates:status(ctx),stages:stages.map(s=>summarizeStage(ctx,s)),directions:directionsFor(ctx),
    prototype:existsFile(ctx,'.designflow/prototype/index.html')?'/artifacts/prototype/index.html':null,
    tokens:{colors:Object.entries(tokens.colors??{}).filter(([k,v])=>typeof v==='string'&&/^#[0-9a-f]{3,8}$/i.test(v)).slice(0,80),typography:tokens.typography??{},spacing:tokens.spacing??{},radii:tokens.radii??{}},
    qa:qaInfo(ctx),visual:visualInfo(ctx),feedback:feedback(ctx),history:(ctx.state.history??[]).slice(-30)};
}
export function prepareApproval(ctx,stage,selected) {
  if(!stages.includes(stage))throw new Error('Invalid stage');
  const state=summarizeStage(ctx,stage);
  if(!state.ready)throw new Error('Stage is not ready for human approval: '+(state.priorError??state.artifactError??state.validationError??'Resolve review blockers or project scope.'));
  if(stage==='direction'&&!directionsFor(ctx).some(d=>d.id===selected&&d.ready))throw new Error('Select an existing direction');
  const enforced=Boolean(trustPolicy(ctx));
  return {stage,hash:state.hash,selected:stage==='direction'?selected:null,
    command:'designflow '+(enforced?'approval-request':'approve')+' '+stage+' --reviewer "'+(enforced?'REVIEWER_ID':'YOUR NAME')+'"'+(stage==='direction'?' --selected '+selected:'')+' --expected-hash '+state.hash+(enforced?' > approval-request.json':''),
    notice:enforced?'Take the request to the independent signer, then import the signed approval. See the Trust guide.':'An approval command is not an approval. Review the exact artifacts and confirm interactively in your project terminal. Standard mode records approval but does not verify reviewer identity.'};
}
export function addFeedback(ctx,input) {
  const {stage,target,kind,author,text,cycle}=input??{};
  if(cycle!==ctx.state.cycle)throw new Error('Project cycle changed; refresh Studio.');
  if(!stages.includes(stage)||!['note','revision'].includes(kind)||typeof author!=='string'||!author.trim()||author.length>80||typeof text!=='string'||!text.trim()||text.length>2000)throw new Error('Valid stage, note type, reviewer (1–80 chars) and feedback (1–2000 chars) required.');
  if(stage==='direction'&&!directionsFor(ctx).some(d=>d.id===target&&d.ready))throw new Error('Select an existing direction.');
  if(stage!=='direction'&&target!==stage)throw new Error('Invalid review target.');
  const file=safe(ctx.root,feedbackFile);
  if(fs.existsSync(file)&&!Array.isArray(optionalJSON(ctx,feedbackFile)?.entries))throw new Error('Feedback file is invalid; repair it before saving.');
  const current=feedback(ctx);
  if(current.length>=200)throw new Error('Feedback limit reached for this cycle.');
  let hash=null;try{hash=stageHash(ctx,stage);}catch{}
  const entry={id:crypto.randomUUID(),cycle,stage,target,kind,author:author.trim(),text:text.trim(),hash,at:new Date().toISOString()};
  writeJSON(safe(ctx.root,feedbackFile),{version:1,entries:[...current,entry]});
  return entry;
}
function json(res,code,data) {res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
async function body(req) {
  let size=0,parts=[];
  for await(const part of req){size+=part.length;if(size>8192){throw new Error('Feedback payload exceeds 8 KB');}parts.push(part);}
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
export function studio(root,port=4180) {
  root=context(root).root;
  const key=crypto.randomBytes(32).toString('hex');
  const server=http.createServer(async(req,res)=>{
    const origin='http://127.0.0.1:'+server.address().port;
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    if(req.headers.host!==origin.slice(7))return json(res,403,{error:'Only the local Studio host is accepted'});
    try {
      const url=new URL(req.url,origin);
      const rel=decodeURIComponent(url.pathname);
      if(rel.includes('\\')||rel.split('/').some(p=>p.startsWith('.')))return json(res,404,{error:'Not found'});
      if(req.method==='POST'&&rel==='/api/feedback') {
        if(req.headers.origin!==origin||req.headers['x-designflow-token']!==key||!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return json(res,403,{error:'Invalid Studio request'});
        let payload;try{payload=await body(req);}catch{return json(res,400,{error:'Malformed or oversized feedback'});}
        try{return json(res,201,addFeedback(context(root),payload));}catch(e){return json(res,400,{error:e.message});}
      }
      if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
      if(rel==='/api/snapshot')return json(res,200,{...studioSnapshot(context(root)),sessionToken:key});
      if(rel==='/api/approval-command') {
        try{return json(res,200,prepareApproval(context(root),url.searchParams.get('stage'),url.searchParams.get('selected')));}catch(e){return json(res,409,{error:e.message});}
      }
      const staticFiles={'/':'index.html','/styles.css':'styles.css','/app.js':'app.js'};
      if(Object.hasOwn(staticFiles,rel)) {
        const file=path.join(ui,staticFiles[rel]);res.setHeader('Content-Type',mime[path.extname(file)]);return res.end(fs.readFileSync(file));
      }
      const ctx=context(root);
      if(rel.startsWith('/artifacts/')) {
        const asset=rel.slice('/artifacts/'.length);
        if(!/^(?:directions\/[\w-]+\/|prototype\/)[\w./-]+$/.test(asset))return json(res,404,{error:'Not found'});
        const p=safe(root,'.designflow/'+asset);
        const ext=path.extname(p).toLowerCase();
        if(!mime[ext]||!fs.statSync(p).isFile())return json(res,404,{error:'Not found'});
        // Untrusted project HTML cannot read the Studio API or parent DOM. Only local artifact assets may be loaded.
        const allow=origin+'/artifacts/';
        res.setHeader('Content-Security-Policy',"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' "+allow+"; style-src 'unsafe-inline' "+allow+"; img-src data: "+allow+"; font-src "+allow+"; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors "+origin);
        res.setHeader('Content-Type',mime[ext]);return res.end(fs.readFileSync(p));
      }
      if(rel.startsWith('/critic-image/')) {
        const [, ,stage,name]=rel.split('/');
        if(!['direction','specification'].includes(stage)||!/^capture-\d+-(390|768|1440)\.png$/.test(name??'')||rel.split('/').length!==4)return json(res,404,{error:'Not found'});
        const capture=loadCritic(ctx,stage),p=capture.pages.find(x=>x.name===name);
        if(!p)return json(res,404,{error:'Not found'});
        const bytes=fs.readFileSync(safe(root,p.path));if(sha256(bytes)!==p.sha256)return json(res,404,{error:'Capture changed'});
        res.setHeader('Content-Type','image/png');return res.end(bytes);
      }
      if(rel.startsWith('/reference-image/')) {
        const id=rel.slice('/reference-image/'.length);
        const item=referenceAssessment(ctx,{directions:false}).entries.find(r=>r.id===id);
        if(!item?.visual)return json(res,404,{error:'Not found'});
        const asset=safe(root,item.visual.path),bytes=fs.readFileSync(asset);
        if(sha256(bytes)!==item.visual.sha256)return json(res,404,{error:'Reference image changed'});
        res.setHeader('Content-Type',mime[path.extname(asset).toLowerCase()]);return res.end(bytes);
      }
      if(rel.startsWith('/visual-baseline/')) {
        const name=rel.slice('/visual-baseline/'.length),report=visualInfo(ctx);
        if(!report?.current||!screenshotPattern.test(name)||!report.comparison.some(p=>p.baselineScreenshot===name))return json(res,404,{error:'Not found'});
        const bytes=baselineImage(ctx,report.baseline,name);
        res.setHeader('Content-Type','image/png');return res.end(bytes);
      }
      if(rel.startsWith('/visual-diff/')) {
        const name=rel.slice('/visual-diff/'.length);const report=visualInfo(ctx);
        const item=report?.current&&report.comparison.find(p=>p.diff===name);
        if(!item||!/^diff-\d+\.png$/.test(name))return json(res,404,{error:'Not found'});
        const bytes=fs.readFileSync(safe(root,'.designflow/visual-reports/diff/'+name));
        if(sha256(bytes)!==item.diffSha256)return json(res,404,{error:'Diff changed'});
        res.setHeader('Content-Type','image/png');return res.end(bytes);
      }
      if(rel.startsWith('/screenshots/')) {
        const name=rel.slice('/screenshots/'.length);
        if(!screenshotPattern.test(name)||!qaInfo(ctx).pages.some(p=>p.screenshot===name))return json(res,404,{error:'Not found'});
        res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync(safe(root,'.designflow/qa/'+name)));
      }
      return json(res,404,{error:'Not found'});
    }catch(e){return json(res,404,{error:'Requested Studio resource is unavailable'});}
  });
  return server.listen(port,'127.0.0.1');
}
