import fs from 'node:fs';
import {collectRenderedMetrics} from './render-metrics.js';
import {sha256} from './trust.js';
import {createRequire} from 'node:module';
import { safe,sourceDigest,writeJSON,writeEvidenceManifest } from './workflow.js';
export async function browserAudit(ctx,urls) {
  if(new Set(urls).size!==urls.length) throw new Error('Provide unique page URLs');
  if(!urls.length) throw new Error('Provide one or more local page URLs');
  for(const u of urls) {
    const url=new URL(u);
    if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password) throw new Error('Only local HTTP(S) URLs are allowed');
  }
  if(process.env.DESIGNFLOW_EVIDENCE_DIR)throw new Error("Capture locally before moving evidence; unset DESIGNFLOW_EVIDENCE_DIR");
  const source=sourceDigest(ctx);
  // Discard stale results before launching; a failed rerun must not preserve a pass.
  writeJSON(safe(ctx.root,'.designflow/qa/browser.json'),{pass:false,sourceDigest:source,pages:[],findings:[{message:'Browser audit started; no completed result'}]});
  const req=createRequire(safe(ctx.root,'package.json'));
  let chromium, AxeBuilder;
  try {({chromium}=req('playwright')); AxeBuilder=req('@axe-core/playwright').default;}
  catch {throw new Error('Install optional project dev dependencies: npm i -D playwright @axe-core/playwright; npx playwright install chromium');}
  const browser=await chromium.launch(process.env.DESIGNFLOW_CHROMIUM_PATH?{executablePath:process.env.DESIGNFLOW_CHROMIUM_PATH}:{});
  const captureEnvironment={browser:browser.version(),platform:process.platform,arch:process.arch,deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce'};
  const findings=[];
  const pages=[];
  try {
    for(const [index,url] of urls.entries()) for(const viewport of [{width:390,height:844},{width:768,height:1024},{width:1440,height:900}]) {
      const browserContext=await browser.newContext({viewport,deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce'});
      const page=await browserContext.newPage();
      const errors=[],imageResponses=new Map();
      if(ctx.config.assetVersion)page.on('response',r=>{if(r.request().resourceType()==='image'&&imageResponses.size<300)imageResponses.set(r.url(),r);});
      page.on('pageerror',e=>errors.push(e.message));
      try {
        const response=await page.goto(url,{waitUntil:'load',timeout:30000});
        if(!response?.ok()) errors.push('HTTP status '+response?.status());
        if(!['localhost','127.0.0.1','[::1]'].includes(new URL(page.url()).hostname)) throw new Error('Page redirected outside local origin');
        const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
        await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,3000))]));
        const screenshot='page-'+index+'-'+viewport.width+'.png';
        await page.screenshot({path:safe(ctx.root,'.designflow/qa/'+screenshot),fullPage:true,animations:'disabled'});
        const rendered=await page.evaluate(collectRenderedMetrics);
        // Source URLs are transient, not stored in browser evidence. Hash actual
        // same-origin responses without issuing new requests.
        const cached=new Map();let totalAssetBytes=0;
        for(const asset of rendered.assets??[]){
          const src=asset.src;delete asset.src;
          asset.local=false;asset.sha256=null;asset.bytes=0;
          if(!ctx.config.assetVersion)continue;
          try{
            asset.local=new URL(src).origin===new URL(page.url()).origin&&/^https?:/.test(src);
            if(!asset.local)continue;
            if(!cached.has(src)){
              const r=imageResponses.get(src),length=Number(r?.headers()['content-length']);
              if(!r?.ok()||!Number.isFinite(length)||length<1||length>12*1024*1024||totalAssetBytes+length>60*1024*1024){cached.set(src,null);continue;}
              const bytes=await r.body();
              if(bytes.length>12*1024*1024||totalAssetBytes+bytes.length>60*1024*1024){cached.set(src,null);continue;}
              totalAssetBytes+=bytes.length;cached.set(src,{sha256:sha256(bytes),bytes:bytes.length});
            }
            const evidence=cached.get(src);if(evidence)Object.assign(asset,evidence);
          }catch{}
        }
        const violations=axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}));
        if(errors.length||overflow||violations.length) findings.push({url,viewport,errors,overflow,violations});
        pages.push({url,viewport,screenshot,rendered,sha256:sha256(fs.readFileSync(safe(ctx.root,'.designflow/qa/'+screenshot)))});
      } catch(e) {findings.push({url,viewport,error:e.message});}
      finally {await browserContext.close();}
    }
  } finally {await browser.close();}
  const report={pass:findings.length===0&&source===sourceDigest(ctx),sourceDigest:source,captureEnvironment,pages,findings};
  writeJSON(safe(ctx.root,'.designflow/qa/browser.json'),report);
  if(report.pass)writeEvidenceManifest(ctx);
  return report;
}
