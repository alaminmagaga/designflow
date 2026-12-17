import fs from 'node:fs';
import {files,safe,readJSON} from './workflow.js';
import {activeProfile} from './intelligence.js';
const sourceExt=/\.(html?|css|scss|sass|less|js|ts|jsx|tsx|vue|svelte|astro)$/i;
const detectors=[
  ['raw-color','color',/(?<![\w-])(?:color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*(?:#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/gi,'Use a semantic color token outside token definitions'],
  ['gradient','color',/(?:linear|radial|conic)-gradient\(|\bbg-gradient-to-|\bbg-linear-to-/gi,'Justify gradient in approved visual direction'],
  ['glow','layout',/\b(?:shadow-2xl|shadow-xl|backdrop-blur(?:-\w+)?|drop-shadow-2xl)\b/gi,'Check effect against approved elevation system'],
  ['decorative-badge','copy',/\b(?:AI-powered|cutting-edge|next-generation|revolutionize|unlock your potential)\b/gi,'Replace generic marketing copy unless justified'],
  ['emoji-icon','imagery',/\p{Extended_Pictographic}/gu,'Check emoji is meaningful, not a default UI icon'],
  ['missing-img-alt','accessibility',/<img\b(?![^>]*\balt\s*=)[^>]*>/gi,'Image needs alt text (empty for decorative images)'],
  ['empty-button','accessibility',/<button\b(?![^>]*(?:aria-label|aria-labelledby|title)\s*=)[^>]*>\s*<\/button>/gi,'Button needs an accessible name'],
  ['motion','interaction',/\banimate-(?:pulse|bounce|spin)\b/gi,'Check reduced motion and purposeful animation'],
  ['stock-palette','color',/\b(?:bg|text|border|ring|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/gi,'Check stock utility palette against approved semantic brand tokens'],
  ['arbitrary-value','tokens',/\b(?:bg|text|border|rounded|shadow|p[trblxy]?|m[trblxy]?|gap|w|h)-\[(?:#[0-9a-f]+|\d+(?:\.\d+)?(?:px|rem|em|%))\]/gi,'Check arbitrary value against documented token scale'],
  ['large-radius','layout',/\brounded-(?:2xl|3xl)|border-radius\s*:\s*(?:[2-9]\d|\d{3,})px\b/gi,'Review inflated corner radius; prefer purposeful shape hierarchy'],
  ['generic-copy','copy',/\b(?:seamless experience|empower your journey|transform your workflow|take your .{1,35} to the next level|the future of .{1,35} is here|designed for everyone)\b/gi,'Replace vague claims with concrete user outcomes'],
  ['decorative-eyebrow','copy',/\b(?:why choose us|what sets us apart|trusted by thousands|the ultimate solution)\b/gi,'Check whether this heading provides useful information and evidence'],
  ['focus-suppression','accessibility',/\b(?:outline-none|outline-0)\b|\boutline\s*:\s*(?:none|0)\b/gi,'Verify a visible replacement focus indicator in rendered UI'],
  ['zoom-restriction','accessibility',/<meta\b[^>]*\b(?:user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?)(?=[\s,"'])[^>]*>/gi,'Do not disable user zoom; inspect the viewport configuration'],
  ['oversized-heading','typography',/<h[1-3]\b[^>]*class(?:Name)?\s*=\s*["'][^"']*\btext-(?:7xl|8xl|9xl)\b[^"']*["'][^>]*>/gi,'Check oversized heading against task hierarchy and mobile reading'],
  ['autoplay-media','imagery',/<(?:video|audio)\b[^>]*\bautoplay\b[^>]*>/gi,'Review autoplay, reduced motion and bandwidth impact']
];
const summaryRules=['font-count','card-density','palette-complexity','gradient-density','template-gradient','token-spacing','unreduced-motion','repetitive-utility','generic-control','unapproved-color'];
export const ruleIds=[...detectors.map(x=>x[0]),...summaryRules];
const classMatches=content=>[...content.matchAll(/class(?:Name)?\s*=\s*["']([^"']*)["']/gi)];
const hexColors=content=>[...content.matchAll(/(?<![\w-])(?:--[\w-]+|color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*(#[0-9a-f]{3,8})\b/gi)].map(m=>m[1].toLowerCase());
function scopeOf(file) {
  const d=file.match(/^\.designflow\/directions\/([^/]+)\//);
  return d?'direction:'+d[1]:file.startsWith('.designflow/prototype/')?'prototype':'source';
}
export function scan(ctx,paths) {
  const rules=readJSON(safe(ctx.root,'.designflow/rules.json'));
  const profile=activeProfile(ctx);
  const limits={...profile.limits,...(rules.limits??{})};
  if(!ctx.config.intelligenceVersion && rules.maxFontFamilies!==undefined)limits.maxFontFamilies=rules.maxFontFamilies;
  for(const [k,v] of Object.entries(limits))if(!Number.isInteger(v)||v<1)throw new Error('Invalid anti-slop threshold: '+k);
  for(const [rule,severity] of Object.entries(rules.severity??{})){
    if(!ruleIds.includes(rule))throw new Error('Unknown rule: '+rule);
    if(!['warn','block','off'].includes(severity))throw new Error('Invalid severity: '+rule);
  }
  const findings=[],waivers=[], scopes=new Map();
  const tokenPath=safe(ctx.root,'.designflow/tokens.json');
  const approvedColors=new Set(fs.existsSync(tokenPath)?Object.values(readJSON(tokenPath).colors??{}).filter(v=>typeof v==='string'&&/^#[0-9a-f]{3,8}$/i.test(v)).map(v=>v.toLowerCase()):[]);
  const normalizeHex=c=>c.length===4?'#'+c.slice(1).split('').map(x=>x+x).join(''):c;
  const approvedNormalized=new Set([...approvedColors].map(normalizeHex));
  const supported=[...new Set(paths.flatMap(p=>files(ctx.root,p)).filter(p=>sourceExt.test(p)))];
  if(!supported.length)findings.push({rule:'no-source',severity:'block',category:'evidence',file:'-',line:0,message:'No supported UI source files'});
  function emit(rule,category,file,content,index,message) {
    const severity=rules.severity?.[rule]??(rule==='zoom-restriction'?'block':'warn');
    // Historical projects retain old rule behavior until explicitly upgraded.
    if(!ctx.config.intelligenceVersion && !Object.hasOwn(rules.severity??{},rule))return;
    if(severity==='off')return;
    const line=content.slice(0,index).split('\n').length;
    const exception=rules.exceptions?.find(x=>x.rule===rule&&x.file===file&&x.line===line&&typeof x.reason==='string'&&x.reason.trim().length>=12);
    const finding={rule,category,severity,file,line,message};
    if(exception){waivers.push({...finding,reason:exception.reason});return;}
    findings.push(finding);
  }
  for(const file of supported) {
    const content=fs.readFileSync(safe(ctx.root,file),'utf8');
    const key=scopeOf(file);
    if(!scopes.has(key))scopes.set(key,{fontFamilies:new Set(),colors:new Set(),stockColors:new Set(),backgrounds:new Set(),spacing:new Set(),gradients:0,files:[],motion:false,reducedMotion:false,cardCount:0,firstFile:file});
    const metrics=scopes.get(key);
    metrics.files.push(file);
    for(const [rule,category,re,msg] of detectors)for(const m of content.matchAll(re))emit(rule,category,file,content,m.index,msg);
    for(const m of content.matchAll(/font-family\s*:\s*([^;{}]+)/gi))if(!m[1].includes('var('))metrics.fontFamilies.add(m[1].trim().split(',')[0].replace(/['"]/g,'').toLowerCase());
    for(const c of hexColors(content))metrics.colors.add(c);
    for(const m of content.matchAll(/(?<![\w-])background(?:-color)?\s*:\s*(#[0-9a-f]{3,8}\b|var\(--[\w-]+\)|(?:rgb|hsl)a?\([^)]*\))/gi))metrics.backgrounds.add(m[1].toLowerCase());
    if(key!=='direction'&&!key.startsWith('direction:')&&approvedNormalized.size)for(const m of content.matchAll(/(?<![\w-])(?:color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*(#[0-9a-f]{3,8})\b/gi)) {
      if(!approvedNormalized.has(normalizeHex(m[1].toLowerCase())))emit('unapproved-color','tokens',file,content,m.index,'Literal color not found in declared specification tokens; check design fidelity');
    }
    for(const m of content.matchAll(/\b(?:bg|text|border|ring|from|via|to)-((?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/gi))metrics.stockColors.add(m[1].toLowerCase());
    for(const m of content.matchAll(/(?<![\w-])(?:margin(?:-[\w-]+)?|padding(?:-[\w-]+)?|gap|row-gap|column-gap)\s*:\s*([\d.]+px)\b/gi))metrics.spacing.add(m[1]);
    metrics.gradients+=[...content.matchAll(/(?:linear|radial|conic)-gradient\(|\bbg-gradient-to-|\bbg-linear-to-/gi)].length;
    metrics.motion||=/\b(?:animation(?:-name)?\s*:|animate-(?:pulse|bounce|spin)|transition\s*:)/i.test(content);
    metrics.reducedMotion||=/prefers-reduced-motion|\bmotion-(?:reduce|safe):/i.test(content);
    const classes=classMatches(content);
    const cards=classes.filter(m=>/\b(?:rounded-xl|rounded-2xl|card)\b/.test(m[1]));
    metrics.cardCount+=cards.length;
    if(cards.length>=limits.maxRepeatedCards)emit('card-density','layout',file,content,cards[0].index,'Review repetitive card layout; use meaningful grouping');
    for(const m of classes) {
      const c=m[1];
      if(/(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d+/.test(c)&&/(?:from|via|to)-(?:blue|cyan|sky)-\d+/.test(c)&&/(?:bg-gradient|bg-linear)/.test(c))emit('template-gradient','color',file,content,m.index,'Common AI-style blue/purple gradient; explain why it serves this product');
      if((c.match(/\b(?:rounded-2xl|rounded-3xl|shadow-xl|shadow-2xl|backdrop-blur\w*)\b/g)??[]).length>=3)emit('repetitive-utility','layout',file,content,m.index,'Multiple decorative effects on one element; simplify unless intentional');
    }
    for(const m of content.matchAll(/<button\b[^>]*>\s*(?:learn more|get started|explore more)\s*<\/button>/gi))emit('generic-control','copy',file,content,m.index,'Use a specific action label when the destination or outcome is ambiguous');
  }
  const metrics=[];
  for(const [scope,m] of scopes) {
    const file=m.firstFile,content='';
    const flags=[
      ['font-count','typography',m.fontFamilies.size>limits.maxFontFamilies,'Explicit font families exceed profile guidance'],
      ['palette-complexity','color',m.colors.size+m.stockColors.size>limits.maxRawColors,'Many distinct explicit colors or stock color utilities; review palette complexity'],
      ['gradient-density','color',m.gradients>limits.maxGradientUses,'Gradient count exceeds profile guidance; review purpose'],
      ['token-spacing','tokens',m.spacing.size>10,'Many distinct literal spacing values; consolidate into documented spacing tokens'],
      ['unreduced-motion','interaction',m.motion&&!m.reducedMotion,'Motion detected without a recognizable reduced-motion strategy in this scope']
    ];
    for(const [rule,category,flag,message] of flags)if(flag)emit(rule,category,file,content,0,message+' ('+scope+')');
    metrics.push({scope,files:m.files.length,fontFamilies:[...m.fontFamilies].sort(),explicitColors:[...m.colors].sort(),stockColors:[...m.stockColors].sort(),backgroundValues:[...m.backgrounds].sort(),literalSpacing:[...m.spacing].sort(),gradientUses:m.gradients,cardLikeClasses:m.cardCount,reducedMotionDetected:m.reducedMotion});
  }
  const blocking=findings.filter(x=>x.severity==='block').length;
  return {pass:blocking===0,blocking,warnings:findings.length-blocking,files:supported.length,profile:profile.id,limits,metrics,waivers,findings};
}
