import fs from 'node:fs';
import {foundationAssessment} from './foundation.js';
import {ambitionAssessment} from './ambition.js';
import {scan} from './anti-slop.js';
import {assetAssessment} from './assets.js';
import {componentAssessment} from './components.js';
import {criticAssessment} from './critic.js';
import {artAssessment,artSpecAssessment} from './art.js';
import {referenceAssessment} from './references.js';
import {directionAssessment} from './intelligence.js';
export {scan} from './anti-slop.js';
import { files,safe,readJSON,sourceDigest,writeJSON,browserEvidence } from './workflow.js';
export const categories=['identity','hierarchy','layout','color','typography','imagery','copy','interaction','accessibility','responsiveness'];
export function review(ctx,stage) {
  const data=readJSON(safe(ctx.root,'.designflow/reviews/'+stage+'.json'));
  const min=ctx.config.minimumReviewScore;
  if(!Number.isFinite(min)||min<70||min>100) throw new Error('minimumReviewScore must be 70–100');
  const issues=[];
  let score=0;
  for(const key of categories) {
    const item=data.categories?.[key];
    if(!item || !Number.isInteger(item.score)||item.score<0||item.score>10||typeof item.evidence!=='string'||item.evidence.trim().length<12) issues.push('Missing scored evidence: '+key);
    else score+=item.score;
  }
  if(score<min) issues.push('Visual review score '+score+' below '+min);
  if(!Array.isArray(data.blockers)||data.blockers.length!==0) issues.push('Resolve all review blockers');
  return {score,issues,pass:issues.length===0};
}
export function contrastRatio(a,b) {
  const lum=hex=>{
    if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Contrast pairs require six-digit opaque hex colors');
    const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
    return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
  };
  const x=lum(a),y=lum(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
export function tokenContrast(ctx) {
  const tokens=readJSON(safe(ctx.root,'.designflow/tokens.json'));
  const pairs=tokens.contrastPairs;
  if(!Array.isArray(pairs)||!pairs.length) return {pass:false,issues:['Specify actual foreground/background contrastPairs in tokens.json']};
  const issues=[],results=[];
  for(const p of pairs) {
    try {
      const ratio=contrastRatio(tokens.colors[p.foreground],tokens.colors[p.background]);
      const minimum=p.largeText===true?3:4.5;
      results.push({...p,ratio:Number(ratio.toFixed(2)),minimum});
      if(ratio<minimum)issues.push(p.foreground+' on '+p.background+' fails contrast');
    }catch(e){issues.push(e.message);}
  }
  return {pass:issues.length===0,issues,results};
}
export function validateStage(ctx,stage) {
  const visual=review(ctx,stage);
  let paths;
  if(stage==='direction') paths=['.designflow/directions'];
  else if(stage==='specification') paths=['.designflow/prototype'];
  else paths=ctx.config.sourcePaths;
  const lint=scan(ctx,paths);
  const contrast=stage==='direction'?null:tokenContrast(ctx);
  const directions=stage==='direction'?directionAssessment(ctx):null;
  const references=stage==='direction'?referenceAssessment(ctx):null;
  const art=stage==='direction'?artAssessment(ctx):stage==='specification'?artSpecAssessment(ctx):null;
  const critic=criticAssessment(ctx,stage);
  const components=componentAssessment(ctx,stage);
  const assets=assetAssessment(ctx,stage);
  const ambition=ambitionAssessment(ctx,stage);
  const foundation=foundationAssessment(ctx,stage);
  return {pass:foundation.pass&&ambition.pass&&assets.pass&&components.pass&&critic.pass&&(art?.pass??true)&&visual.pass&&lint.pass&&(contrast?.pass??true)&&(directions?.pass??true)&&(references?.pass??true),visual,lint,contrast,directions,references,art,critic,components,assets,ambition,foundation};
}
export function audit(ctx) {
  const source=scan(ctx,ctx.config.sourcePaths);
  const visual=review(ctx,'implementation');
  const browserDigest=browserEvidence(ctx);
  const browserPass=Boolean(browserDigest);
  const contrast=tokenContrast(ctx);
  const components=componentAssessment(ctx,'implementation');
  const assets=assetAssessment(ctx,'implementation');
  const report={...source,visual,contrast,components,assets,browserDigest,browser:browserPass?'passed':'missing, failed or stale',sourceDigest:sourceDigest(ctx),blocking:source.blocking+visual.issues.length+contrast.issues.length+components.issues.length+assets.issues.length+(browserPass?0:1),generatedAt:new Date().toISOString()};
  report.pass=report.blocking===0;
  writeJSON(safe(ctx.root,'.designflow/qa/report.json'),report);
  return report;
}
