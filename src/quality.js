import fs from 'node:fs';
import path from 'node:path';
import { files,safe,readJSON,sourceDigest,writeJSON } from './workflow.js';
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
  if(data.blockers?.length!==0) issues.push('Resolve all review blockers');
  return {score,issues,pass:issues.length===0};
}
const sourceExt=/\.(html?|css|scss|sass|less|jsx|tsx|vue|svelte|astro)$/i;
export function scan(ctx,paths) {
  const rules=readJSON(safe(ctx.root,'.designflow/rules.json'));
  const known=new Set(['raw-color','gradient','glow','decorative-badge','emoji-icon','font-count','missing-img-alt','empty-button','motion','card-density']);
  const findings=[];
  const fontFamilies=new Set();
  const supported=paths.flatMap(p=>files(ctx.root,p)).filter(p=>sourceExt.test(p));
  if(!supported.length) findings.push({rule:'no-source',severity:'block',file:'-',line:0,message:'No supported UI source files'});
  for(const file of [...new Set(supported)]) {
    const content=fs.readFileSync(safe(ctx.root,file),'utf8');
    // Heuristics, deliberately not a parser or an accessibility certification.
    const emit=(rule,index,message)=>{
      const severity=rules.severity?.[rule]??'warn';
      if(!['warn','block','off'].includes(severity)) throw new Error('Invalid severity: '+rule);
      if(severity==='off') return;
      const line=content.slice(0,index).split('\n').length;
      const exception=rules.exceptions?.find(x=>x.rule===rule&&x.file===file&&x.line===line&&typeof x.reason==='string'&&x.reason.trim().length>=12);
      if(!exception) findings.push({rule,severity,file,line,message});
    };
    for(const [rule,re,msg] of [
      ['raw-color',/(?:color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/gi,'Use a semantic color token outside token definitions'],
      ['gradient',/(?:linear|radial|conic)-gradient\(|\bbg-gradient-to-/gi,'Justify gradient in approved visual direction'],
      ['glow',/\b(?:shadow-2xl|shadow-xl|backdrop-blur(?:-\w+)?|drop-shadow-2xl)\b/gi,'Check effect against approved elevation system'],
      ['decorative-badge',/\b(?:AI-powered|cutting-edge|next-generation|revolutionize|unlock your potential)\b/gi,'Replace generic marketing copy unless justified'],
      ['emoji-icon',/\p{Extended_Pictographic}/gu,'Check emoji is meaningful, not a default UI icon'],
      ['missing-img-alt',/<img\b(?![^>]*\balt\s*=)[^>]*>/gi,'Image needs alt text (empty for decorative images)'],
      ['empty-button',/<button\b(?![^>]*(?:aria-label|aria-labelledby|title)\s*=)[^>]*>\s*<\/button>/gi,'Button needs an accessible name'],
      ['motion',/\banimate-(?:pulse|bounce|spin)\b/gi,'Check reduced motion and purposeful animation']
    ]) for(const match of content.matchAll(re)) emit(rule,match.index,msg);
    for(const m of content.matchAll(/font-family\s*:\s*([^;{}]+)/gi)) if(!m[1].includes('var(')) fontFamilies.add(m[1].trim().split(',')[0].replace(/['"]/g,''));
    const cards=[...content.matchAll(/class(?:Name)?\s*=\s*["'][^"']*\b(?:rounded-xl|rounded-2xl|card)\b[^"']*["']/gi)];
    if(cards.length>=8) emit('card-density',cards[0].index,'Review repetitive card layout; use meaningful grouping');
    if(fontFamilies.size>(rules.maxFontFamilies??2)) emit('font-count',0,'More unique explicit font families than configured');
  }
  for(const rule of Object.keys(rules.severity??{})) if(!known.has(rule)) throw new Error('Unknown rule: '+rule);
  const blocking=findings.filter(x=>x.severity==='block').length;
  return {pass:blocking===0,blocking,warnings:findings.length-blocking,files:supported.length,findings};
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
  return {pass:visual.pass&&lint.pass&&(contrast?.pass??true),visual,lint,contrast};
}
export function audit(ctx) {
  const source=scan(ctx,ctx.config.sourcePaths);
  const visual=review(ctx,'implementation');
  const browserPath=safe(ctx.root,'.designflow/qa/browser.json');
  const browser=fs.existsSync(browserPath)?readJSON(browserPath):null;
  const browserPass=browser?.pass===true&&browser.sourceDigest===sourceDigest(ctx);
  const contrast=tokenContrast(ctx);
  const report={...source,visual,contrast,browser:browserPass?'passed':'missing, failed or stale',sourceDigest:sourceDigest(ctx),blocking:source.blocking+visual.issues.length+contrast.issues.length+(browserPass?0:1),generatedAt:new Date().toISOString()};
  report.pass=report.blocking===0;
  writeJSON(safe(ctx.root,'.designflow/qa/report.json'),report);
  return report;
}
