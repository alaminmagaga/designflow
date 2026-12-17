import fs from 'node:fs';
import {createRequire} from 'node:module';
import { safe,sourceDigest,writeJSON } from './workflow.js';
export async function browserAudit(ctx,urls) {
  if(!urls.length) throw new Error('Provide one or more local page URLs');
  for(const u of urls) {
    const url=new URL(u);
    if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password) throw new Error('Only local HTTP(S) URLs are allowed');
  }
  const req=createRequire(safe(ctx.root,'package.json'));
  let chromium, AxeBuilder;
  try {({chromium}=req('playwright')); AxeBuilder=req('@axe-core/playwright').default;}
  catch {throw new Error('Install optional project dev dependencies: npm i -D playwright @axe-core/playwright; npx playwright install chromium');}
  const source=sourceDigest(ctx);
  const browser=await chromium.launch();
  const findings=[];
  const pages=[];
  try {
    for(const [index,url] of urls.entries()) for(const viewport of [{width:390,height:844},{width:768,height:1024},{width:1440,height:900}]) {
      const page=await browser.newPage({viewport});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      try {
        const response=await page.goto(url,{waitUntil:'load',timeout:30000});
        if(!response?.ok()) errors.push('HTTP status '+response?.status());
        const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
        const screenshot='page-'+index+'-'+viewport.width+'.png';
        await page.screenshot({path:safe(ctx.root,'.designflow/qa/'+screenshot),fullPage:true,animations:'disabled'});
        const violations=axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}));
        if(errors.length||overflow||violations.length) findings.push({url,viewport,errors,overflow,violations});
        pages.push({url,viewport,screenshot});
      } catch(e) {findings.push({url,viewport,error:e.message});}
      finally {await page.close();}
    }
  } finally {await browser.close();}
  const report={pass:findings.length===0&&source===sourceDigest(ctx),sourceDigest:source,pages,findings};
  writeJSON(safe(ctx.root,'.designflow/qa/browser.json'),report);
  return report;
}
