import fs from 'node:fs';
import crypto from 'node:crypto';
import {safe,readJSON,writeJSON,digest} from './workflow.js';
import {activeProfile} from './intelligence.js';
import {referenceAssessment} from './references.js';
import {contrastRatio} from './quality.js';

const file='.designflow/art-direction.json';
const catalog=JSON.parse(fs.readFileSync(new URL('../intelligence/art-catalog.json',import.meta.url),'utf8'));
const roles=['canvas','surface','surfaceAlt','text','textMuted','border','accent','accentText','link','focus'];
const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const note=x=>typeof x==='string'&&x.trim().length>=20&&x.length<=2000&&!/^(todo|tbd|placeholder|pending)\b/i.test(x.trim());
const hash=ctx=>digest(ctx.root,['.designflow/brief.md','.designflow/research.md','.designflow/creative-brief.json','.designflow/intelligence.json',...(ctx.config.referenceVersion?['.designflow/reference-board.json']:[])],ctx.config.hashVersion??1);
function hsl(h,s,l){
  h=((h%360)+360)%360;s/=100;l/=100;
  const a=s*Math.min(l,1-l);
  const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};
  return '#'+f(0)+f(8)+f(4);
}
function hue(color){
  const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);
  return !d?0:60*(mx===r?(g-b)/d:mx===g?(b-r)/d+2:(r-g)/d+4);
}
const safest=(candidates,backgrounds,min)=>candidates.find(c=>backgrounds.every(b=>contrastRatio(c,b)>=min));
export function generatePalette(seed,index=0,brandColor){
  if(brandColor!==undefined&&!hex(brandColor))throw new Error('Brand color must be six-digit hex');
  const n=crypto.createHash('sha256').update(String(seed)).digest().readUInt32BE();
  const h=brandColor?hue(brandColor):((n%360)+index*71)%360;
  const dark=index%3===2, warm=index%3===1;
  const neutral=warm?42:(h+24)%360;
  const canvas=hsl(neutral,warm?24:10,dark?10:97);
  const surface=hsl(neutral,warm?18:8,dark?15:100);
  const surfaceAlt=hsl(neutral,warm?22:13,dark?20:93);
  const backgrounds=[canvas,surface,surfaceAlt];
  const text=dark?'#f8fafc':'#15191d';
  const textMuted=safest([hsl(neutral,12,dark?69:39),text],backgrounds,4.5);
  const accent=brandColor??hsl(h,58,dark?70:37);
  const accentText=safest(['#ffffff','#000000'],[accent],4.5);
  const link=safest([accent,hsl(h,65,dark?78:29),text],backgrounds,4.5);
  const focus=safest([accent,hsl(h,78,dark?80:25),text],backgrounds,3);
  return {canvas,surface,surfaceAlt,text,textMuted,border:hsl(neutral,13,dark?34:79),accent,accentText,link,focus};
}
export function paletteIssues(p){
  if(!p||roles.some(k=>!hex(p[k])))return ['Palette requires opaque six-digit hex for all semantic roles: '+roles.join(', ')];
  const issues=[];
  for(const bg of ['canvas','surface','surfaceAlt'])for(const [fg,min] of [['text',4.5],['textMuted',4.5],['link',4.5],['focus',3]])if(contrastRatio(p[fg],p[bg])<min)issues.push(fg+' on '+bg+' below '+min+':1');
  if(contrastRatio(p.accentText,p.accent)<4.5)issues.push('accentText on accent below 4.5:1');
  return issues;
}
const stacks={sans:'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',serif:'Georgia, Cambria, "Times New Roman", serif',mono:'ui-monospace, Consolas, monospace'};
export function artPlan(ctx,brandColor){
  const profile=activeProfile(ctx).id,count=ctx.config.directionCount;
  if(!Number.isInteger(count)||count<1||count>10)throw new Error('Direction count must be 1–10');
  const ranked=[...catalog].sort((a,b)=>Number(b.profiles.includes(profile))-Number(a.profiles.includes(profile)));
  return {version:1,profile,cycle:ctx.state.cycle,contextDigest:hash(ctx),brandColor:brandColor??null,concepts:ranked.slice(0,count).map((layout,i)=>{
    const editorial=layout.type==='editorial',dense=layout.type==='dense';
    const heading=editorial?stacks.serif:stacks.sans;
    return {id:'concept-'+(i+1),status:'draft',title:layout.title,palette:generatePalette(ctx.config.name+'|'+profile,i,brandColor),typography:{heading,body:stacks.sans,label:stacks.sans,scale:{small:13,body:16,subheading:20,heading:editorial?40:32,display:editorial?56:44},bodyLineHeight:1.55},layout:{strategy:layout.id,regions:layout.regions,mobileFlow:layout.mobileFlow,desktopColumns:layout.columns,density:dense?'compact':'comfortable'},spacing:[4,8,12,16,24,32,48,64],radius:dense?4:8,elevation:'Use borders and surface contrast first; shadow only for overlays',imagery:layout.imagery,rationale:'',tradeoffs:'',reviewNotes:''};
  }),notice:'Generated starting points, not rendered designs or aesthetic approval. Adapt to reference synthesis and user tasks; verify language coverage, controls, focus and real content.'};
}
export function initArt(ctx,brandColor){
  const p=safe(ctx.root,file);
  if(fs.existsSync(p))throw new Error('Art direction already exists; edit it or run art-rebase');
  if(ctx.config.referenceVersion){const r=referenceAssessment(ctx,{directions:false});if(!r.pass)throw new Error('Complete reference evidence first: '+r.issues.join('; '));}
  const board=artPlan(ctx,brandColor);
  writeJSON(p,board);ctx.config.artVersion=1;writeJSON(safe(ctx.root,'.designflow/config.json'),ctx.config);
  return board;
}
export function rebaseArt(ctx){
  const board=readJSON(safe(ctx.root,file));
  if(board.version!==1||!Array.isArray(board.concepts))throw new Error('Invalid art direction board');
  if(ctx.config.referenceVersion&&!referenceAssessment(ctx,{directions:false}).pass)throw new Error('Re-review reference evidence first');
  board.profile=activeProfile(ctx).id;board.cycle=ctx.state.cycle;board.contextDigest=hash(ctx);
  for(const c of board.concepts)c.status='draft';
  writeJSON(safe(ctx.root,file),board);return board;
}
export function artAssessment(ctx,{directions=true}={}){
  if(!ctx.config.artVersion)return {enabled:false,pass:true,issues:[],concepts:[]};
  const issues=[];let board;
  try{board=readJSON(safe(ctx.root,file));
    if(board.version!==1||ctx.config.artVersion!==1||!Array.isArray(board.concepts)||board.concepts.length<ctx.config.directionCount||board.concepts.length>10)throw new Error('Invalid concept count or version');
    if(board.profile!==activeProfile(ctx).id||board.cycle!==ctx.state.cycle||board.contextDigest!==hash(ctx))issues.push('Art direction stale; run art-rebase and re-review');
  }catch(e){return {enabled:true,pass:false,issues:['Create or repair art direction: '+e.message],concepts:[]};}
  if(board.brandColor!==null&&!hex(board.brandColor))issues.push('Invalid declared brand color');
  const ids=new Set(),strategies=new Set(),structures=new Set(),canvases=new Set(),concepts=[];
  for(const c of board.concepts){
    if(!c||typeof c!=='object'||!/^concept-[a-z0-9-]{1,40}$/.test(c.id??'')||ids.has(c.id)){issues.push('Invalid or duplicate concept ID');continue;}
    ids.add(c.id);
    const add=m=>issues.push(c.id+': '+m);
    if(c.status!=='reviewed'||!note(c.rationale)||!note(c.tradeoffs)||!note(c.reviewNotes))add('Complete rationale, tradeoffs, review notes and reviewed status');
    for(const p of paletteIssues(c.palette))add(p);
    if(hex(board.brandColor)&&(!hex(c.palette?.accent)||c.palette.accent.toLowerCase()!==board.brandColor.toLowerCase()))add('Preserve the declared brand accent (or revise the board intentionally)');
    const l=c.layout,t=c.typography;
    if(!catalog.some(x=>x.id===l?.strategy)||strategies.has(l?.strategy))add('Choose a distinct composition strategy');
    strategies.add(l?.strategy);
    if(!Array.isArray(l?.regions)||l.regions.length<2||l.regions.length>12||!l.regions.every(x=>typeof x==='string'&&x.trim())||new Set(l.regions).size!==l.regions.length||!Array.isArray(l.mobileFlow)||l.mobileFlow.length!==l.regions.length||new Set(l.mobileFlow).size!==l.regions.length||!l.mobileFlow.every(x=>l.regions.includes(x))||!note(l.desktopColumns)||!['compact','comfortable','spacious'].includes(l.density))add('Specify distinct regions, desktop arrangement and complete mobile reading order');
    else {const fingerprint=l.regions.map(x=>x.trim().toLowerCase()).sort().join('|');if(structures.has(fingerprint))add('Region structure duplicates another concept');structures.add(fingerprint);}
    if(hex(c.palette?.canvas))canvases.add(c.palette.canvas.toLowerCase());
    if(!['heading','body','label'].every(k=>typeof t?.[k]==='string'&&t[k].trim()&&t[k].length<=300)||!['small','body','subheading','heading','display'].every((k,i,a)=>Number.isFinite(t?.scale?.[k])&&t.scale[k]>=12&&t.scale[k]<=96&&(!i||t.scale[k]>t.scale[a[i-1]]))||!Number.isFinite(t?.bodyLineHeight)||t.bodyLineHeight<1.4||t.bodyLineHeight>2)add('Specify type stacks, increasing size scale and readable line height');
    if(!Array.isArray(c.spacing)||c.spacing.length<4||c.spacing.length>12||!c.spacing.every((n,i,a)=>Number.isFinite(n)&&n>0&&n<=128&&(!i||n>a[i-1]))||!Number.isFinite(c.radius)||c.radius<0||c.radius>32||!note(c.imagery)||!note(c.elevation))add('Specify spacing scale, radius, imagery and elevation strategy');
    concepts.push(c);
  }
  if(board.concepts.length>1&&canvases.size<2)issues.push('Explore more than one canvas treatment');
  if(directions){const seen=new Set();for(const d of fs.readdirSync(safe(ctx.root,'.designflow/directions'),{withFileTypes:true}).filter(d=>d.isDirectory())){
    try{const meta=readJSON(safe(ctx.root,'.designflow/directions/'+d.name+'/direction.json'));if(!ids.has(meta.artConcept)||seen.has(meta.artConcept))throw new Error('Link a unique artConcept');seen.add(meta.artConcept);}catch(e){issues.push(d.name+': '+e.message);}
  }if(seen.size!==ids.size)issues.push('Render one direction for every art concept');}
  return {enabled:true,pass:issues.length===0,issues,concepts};
}
export function artSpecAssessment(ctx){
  if(!ctx.config.artVersion)return {enabled:false,pass:true,issues:[]};
  const result=artAssessment(ctx);if(!result.pass)return result;
  const issues=[];
  try{
    const selected=ctx.state.approvals.direction?.selected;
    if(!selected||!/^[-\w]+$/.test(selected))throw new Error('Select an approved direction first');
    const meta=readJSON(safe(ctx.root,'.designflow/directions/'+selected+'/direction.json'));
    const concept=result.concepts.find(c=>c.id===meta.artConcept);
    const tokens=readJSON(safe(ctx.root,'.designflow/tokens.json'));
    for(const [group,fields,original] of [['colors',roles,concept.palette],['typography',['heading','body'],concept.typography]]){
      for(const k of fields){
        const value=tokens[group]?.[k],from=original[k],change=tokens.artRefinements?.[group+'.'+k];
        if(typeof value!=='string'||!value.trim())issues.push('Missing '+group+'.'+k);
        else if(value!==from&&!(change?.from===from&&change?.to===value&&note(change.reason)))issues.push('Document refinement for '+group+'.'+k+' with exact from/to and reason');
      }
    }
    issues.push(...paletteIssues(tokens.colors));
  }catch(e){issues.push(e.message);}
  return {enabled:true,pass:issues.length===0,issues};
}
