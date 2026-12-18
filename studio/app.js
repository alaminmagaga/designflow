const $=id=>document.getElementById(id);
const labels={direction:'Design directions',specification:'Design specification',implementation:'Implementation review'};
const descriptions={direction:'Compare original alternatives and choose a design direction.',specification:'Inspect the selected prototype, tokens and specification evidence.',implementation:'Compare the prototype with captured implementation screenshots and QA evidence.'};
const viewportHeight={390:844,768:1024,1440:900};
let data=null,stage='direction',selected=null,width=1440,compare=true,route=null,observers=[];
const make=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!==undefined&&text!==null)n.textContent=String(text);
  if(cls)n.className=cls;
  return n;
};
const empty=(container,text)=>container.append(make('p',text,'empty'));
const alert=(container,text,type='')=>container.append(make('p',text,'alert '+type));
const current=()=>data.stages.find(s=>s.stage===stage);
function notice(message,type=''){$('notice').replaceChildren();if(message)alert($('notice'),message,type);}
function clearCommand(){$('command-box').hidden=true;$('command').value='';}
function labelStatus(gate,s) {return gate.status==='approved'?(gate.assurance==='signed'?'Signed approval':'Recorded approval'):gate.status==='stale'?'Stale':gate.status==='unverified'?'Unverified':s.ready?'Ready for review':'Pending';}
function target(){return stage==='direction'?selected:stage;}
function renderNav(){
  $('stage-nav').replaceChildren();
  for(const gate of data.gates){
    const s=data.stages.find(x=>x.stage===gate.stage),btn=make('button',null,'stage-link');
    btn.type='button';btn.setAttribute('aria-current',String(stage===gate.stage));
    btn.append(make('span',null,'stage-dot '+gate.status));const title=make('span',null,'stage-label');
    title.append(make('span',labels[gate.stage]),make('small',labelStatus(gate,s)));btn.append(title);
    btn.onclick=()=>{stage=gate.stage;route=null;clearCommand();notice('');render();};$('stage-nav').append(btn);
  }
  $('history').replaceChildren();
  if(!data.history.length)$('history').append(make('p','No approval history yet.','muted'));
  for(const h of [...data.history].reverse()){
    const item=make('div',null,'history-entry');item.append(make('strong',h.action+' · '+(labels[h.stage]??h.stage)),make('p',h.reviewer??h.reason??'', 'muted'),make('small',h.at??''));$('history').append(item);
  }
}
function makeFrame(title,src,selection=null) {
  const card=make('article',null,'preview-card'+(selection&&selection===selected?' selected':''));
  const header=make('div',null,'card-top');header.append(make('strong',title));
  if(selection){
    const btn=make('button',selection===selected?'Selected':'Select');
    btn.type='button';btn.setAttribute('aria-label','Select '+title);btn.setAttribute('aria-pressed',String(selection===selected));
    btn.onclick=()=>{selected=selection;clearCommand();render();};header.append(btn);
  }
  const shell=make('div',null,'frame-shell'),frame=make('iframe');
  frame.title=title+' preview';frame.setAttribute('sandbox','allow-scripts');frame.src=src;
  frame.width=String(width);frame.height=String(viewportHeight[width]);shell.append(frame);
  const resize=()=>{const scale=Math.min(1,shell.clientWidth/width);frame.style.transform='scale('+scale+')';shell.style.height=Math.max(1,viewportHeight[width]*scale)+'px';};
  const observer=new ResizeObserver(resize);observer.observe(shell);observers.push(observer);
  card.append(header,shell,make('div',width+' × '+viewportHeight[width]+' px · fit to panel','preview-caption'));return card;
}
function renderCanvas(){
  for(const ob of observers)ob.disconnect();observers=[];
  const canvas=$('canvas');canvas.replaceChildren();canvas.classList.toggle('single',stage==='specification'||(stage==='direction'&&!compare));
  $('compare').hidden=stage!=='direction';$('compare').textContent=compare?'Show selected only':'Compare directions';$('compare').setAttribute('aria-pressed',String(compare));
  document.querySelectorAll('.device').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.width)===width)));
  if(stage==='direction'){
    const ready=data.directions.filter(d=>d.ready);
    if(!ready.length){empty(canvas,'No direction prototypes yet. Ask your design agent to create the required direction folders.');return;}
    for(const d of compare?ready:ready.filter(d=>d.id===selected))canvas.append(makeFrame(d.id.replace(/[-_]/g,' '),d.preview,d.id));
  }else if(stage==='specification'){
    if(data.prototype)canvas.append(makeFrame('Selected prototype',data.prototype));else empty(canvas,'No specification prototype yet.');
  }else{
    const routes=[...new Map(data.qa.pages.map(p=>[p.pageId,p])).values()];
    if(!routes.some(p=>p.pageId===route))route=routes[0]?.pageId??null;
    if(routes.length){
      const row=make('div',null,'route-picker'),label=make('label','Captured page'),select=make('select');select.id='route-select';label.htmlFor=select.id;
      for(const r of routes){const option=make('option',r.pageId+' · '+r.route);option.value=r.pageId;option.selected=r.pageId===route;select.append(option);}
      select.onchange=()=>{route=select.value;renderCanvas();};row.append(label,select);canvas.append(row);
    }
    if(data.prototype)canvas.append(makeFrame('Approved prototype reference',data.prototype));else empty(canvas,'No prototype reference available.');
    const item=data.qa.pages.find(p=>p.pageId===route&&p.width===width);
    if(item){
      const card=make('article',null,'preview-card'),head=make('div',null,'card-top');head.append(make('strong','Implementation capture'),make('span',data.qa.evidenceCurrent?'Current':'Unverified / stale','status '+(data.qa.evidenceCurrent?'ready':'warning')));
      const image=make('img');image.className='screenshot';image.alt='Captured implementation at '+width+' pixels';image.src=item.src;
      card.append(head,image,make('div',item.route+' · '+width+' px','preview-caption'));canvas.append(card);
    }else empty(canvas,'No captured implementation screenshot at this viewport. Run browser-audit in the target project.');
    const regression=data.visual;
    if(regression?.current&&item){
      const result=regression.comparison.find(p=>p.currentScreenshot===item.screenshot);
      if(result?.baselineScreenshot&&/^page-\d+-(390|768|1440)\.png$/.test(result.baselineScreenshot)){
        const card=make('article',null,'preview-card'),head=make('div',null,'card-top');head.append(make('strong','Reviewed baseline candidate'));
        const img=make('img');img.className='screenshot';img.alt='Baseline implementation capture at '+width+' pixels';img.src='/visual-baseline/'+result.baselineScreenshot;
        card.append(head,img,make('div',regression.assurance,'preview-caption'));canvas.append(card);
      }
      if(result?.diff&&/^diff-\d+\.png$/.test(result.diff)){
        const card=make('article',null,'preview-card'),head=make('div',null,'card-top');head.append(make('strong','Visual difference'),make('span',result.pass?'Within threshold':'Changed','status '+(result.pass?'ready':'warning')));
        const img=make('img');img.className='screenshot';img.alt='Pixel difference map for '+width+' pixels';img.src='/visual-diff/'+result.diff;
        card.append(head,img,make('div',result.changedPercent+'% changed · '+regression.maxDiffPercent+'% threshold','preview-caption'));canvas.append(card);
      }
    }
    if(!data.qa.evidenceCurrent)alert(canvas,'Browser QA evidence is missing, failed or stale. Captures, if shown, are not approval evidence.','blocked');
    if(data.qa.findings.length){const panel=make('div',null,'alert blocked');panel.append(make('strong','Browser findings'));for(const f of data.qa.findings.slice(0,8))panel.append(make('p',f.error??[f.overflow?'Horizontal overflow':null,...(f.errors??[]),...(f.violations??[]).map(x=>x.id)].filter(Boolean).join(' · ')??'Browser finding'));canvas.append(panel);}
  }
}
function renderDetails(){
  $('design-details').replaceChildren();$('tokens-panel').hidden=stage==='direction';
  if(stage==='direction'){
    const references=data.references;
    if(references?.enabled){
      const panel=make('section',null,'panel selected-detail');
      panel.append(make('h2','Reference board'),make('p',references.reviewed+' reviewed · '+(references.pass?'Ready for review':'Needs evidence'),'muted'));
      for(const issue of references.issues.slice(0,8))panel.append(make('p',issue,'alert blocked'));
      for(const r of references.entries.slice(0,20)){
        const row=make('div',null,'finding'),link=make('a',r.title);
        link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
        row.append(link,make('small',r.publisher+' · '+r.status+' · '+r.axes.join(', ')));
        if(r.visual){const img=make('img');img.src='/reference-image/'+encodeURIComponent(r.id);img.alt=r.visual.alt;img.className='screenshot';row.append(img,make('small',r.visual.attribution));}
        if(r.status==='reviewed'){row.append(make('p',r.observation),make('p','Apply: '+r.application),make('p','Depart: '+r.departure));}
        panel.append(row);
      }
      for(const [key,value] of Object.entries(references.synthesis??{}))if(typeof value==='string'&&value.trim())panel.append(make('p',key+': '+value,'finding'));
      $('design-details').append(panel);
    }
    const d=data.directions.find(x=>x.id===selected);
    if(data.art?.enabled){
      const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Art direction'),make('p',data.art.pass?'Ready for human review':'Draft or needs revision','muted'));
      for(const issue of data.art.issues.slice(0,8))panel.append(make('p',issue,'alert blocked'));
      const linked=data.art.concepts.filter(c=>c.id===d?.artConcept);
      for(const c of (linked.length?linked:data.art.concepts)){
        const row=make('div',null,'finding');row.append(make('h3',typeof c.title==='string'?c.title:c.id),make('p',c.layout?.desktopColumns??'','muted'));
        const palette=make('div',null,'token-grid');
        for(const [name,value] of Object.entries(c.palette??{}).filter(([k,v])=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))){
          const item=make('div',null,'token'),swatch=make('div',null,'swatch');swatch.style.backgroundColor=value;const label=make('div',null,'token-label');label.append(make('strong',name),make('span',value));item.append(swatch,label);palette.append(item);
        }
        row.append(palette,make('p','Heading: '+(c.typography?.heading??'Unspecified')),make('p','Body: '+(c.typography?.body??'Unspecified')),make('p','Mobile: '+(Array.isArray(c.layout?.mobileFlow)?c.layout.mobileFlow.join(' → '):'Unspecified')));
        if(c.rationale)row.append(make('p',c.rationale));if(c.tradeoffs)row.append(make('p',c.tradeoffs));panel.append(row);
      }
      $('design-details').append(panel);
    }
    if(!d)return;
    const section=make('section',null,'panel selected-detail');section.append(make('h2','Selected direction: '+d.id.replace(/[-_]/g,' ')));
    const grid=make('dl',null,'details-grid');
    for(const [k,v] of Object.entries(d.metadata))if(v){const detail=make('div',null,'detail');detail.append(make('dt',k.replace(/([a-z])([A-Z])/g,'$1 $2')),make('dd',v));grid.append(detail);}
    section.append(grid);if(d.referenceIds?.length)section.append(make('p','References: '+d.referenceIds.join(', '),'muted'));if(d.rationale)section.append(make('p',d.rationale,'rationale'));$('design-details').append(section);
  }else if(stage==='implementation'){
    const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Browser evidence'),make('p',data.qa.evidenceCurrent?'Browser captures match the current source evidence.':'Capture provenance is unverified or no longer current.','muted'));
    panel.append(make('p','Audit report: '+(data.qa.auditPassed?'Passed':'Missing, failed or stale'),'muted'),make('p','Prototype comparison is manual. Regression results below compare an independently reviewed implementation baseline.','muted'));for(const f of data.qa.findings){const item=make('div',null,'finding');item.append(make('strong',f.viewport?.width?f.viewport.width+' px · Browser finding':'Browser finding'));for(const msg of [f.message,f.error,f.overflow?'Horizontal overflow detected':null,...(f.errors??[]),...(f.violations??[]).map(v=>v.id+': '+(v.description??v.help??'Accessibility finding'))].filter(Boolean))item.append(make('p',msg));panel.append(item);}$('design-details').append(panel);
  }
  if(stage==='implementation'){
    const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Visual regression'));
    const v=data.visual;
    if(!v)panel.append(make('p','Run visual-baseline after approval and visual-check on subsequent captures.','muted'));
    else{
      panel.append(make('p',v.current?(v.pass?'Within baseline tolerance':'Regression detected'):'Report is stale — rerun visual-check','muted'));
      panel.append(make('p','Baseline '+v.baseline.slice(0,12)+' · '+v.assurance+' · '+(v.environmentCompatible?'Matching capture environment':'Capture environment changed'),'muted'));
      for(const r of v.comparison.slice(0,12))panel.append(make('p',r.key+' · '+(r.changedPercent==null?r.reason:r.changedPercent+'% changed'),'finding'));
      for(const f of v.findings.slice(0,12))panel.append(make('p',f.rule+' · '+f.message,'finding'));
      panel.append(make('p','Report display is advisory; the CLI recomputes verification.','muted'));
    }
    $('design-details').append(panel);
  }
  const assets=current().assets;
  if(assets?.enabled){
    const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Visual asset evidence'),make('p',assets.pass?'Asset checks passed — inspect visual relevance':'Needs asset review','muted'));
    for(const issue of [...assets.issues,...assets.warnings].slice(0,12))panel.append(make('p',issue,'finding'));
    for(const strategy of (assets.strategies??[]).filter(x=>stage!=='direction'||x.target===selected))panel.append(make('p',strategy.visualAnchor),make('p',strategy.rationale,'muted'));
    for(const a of assets.assets.filter(x=>stage!=='direction'||x.target===selected)){
      const row=make('div',null,'finding');row.append(make('h3',a.id+' · '+a.kind),make('p',a.source+' · '+a.license),make('p',a.usage),make('p',a.visualFit));
      const thumbnail=a.files.find(f=>['png','jpeg','webp'].includes(f.format));if(thumbnail){const image=make('img');image.className='screenshot';image.loading='lazy';image.alt=a.decorative?'':a.alt;image.src='/artifacts/'+thumbnail.path.slice('.designflow/'.length);row.append(image);}
      for(const f of a.files)row.append(make('small',f.format+' · '+Math.round(f.bytes/1024)+' KiB'+(f.width?' · '+f.width+' × '+f.height:'')));
      panel.append(row);
    }
    $('design-details').append(panel);
  }
  const components=current().components;
  if(components?.enabled){
    const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Component contract'),make('p',components.pass?'Contract checks passed — review real controls':'Needs component evidence','muted'));
    if(components.stack)panel.append(make('p',components.stack+' · '+components.style,'muted'));
    for(const issue of [...components.issues,...components.warnings].slice(0,12))panel.append(make('p',issue,'alert blocked'));
    for(const l of components.libraries)panel.append(make('p',l.id+' · '+(l.version??'project-owned')+' · '+l.license,'finding'));
    for(const c of components.components){
      const row=make('div',null,'finding');row.append(make('h3',c.id+' · '+c.library),make('p',c.use),make('p','Variants: '+c.variants.join(', ')),make('p','Coverage: '+c.coverage+' · '+c.status),make('p',c.visualAdaptation));
      panel.append(row);
    }
    $('design-details').append(panel);
  }
  const critic=current().critic;
  if(critic?.enabled){
    const panel=make('section',null,'panel selected-detail');panel.append(make('h2','Rendered design critique'),make('p',critic.pass?'Reviewed — ready for human inspection':'Needs capture or review','muted'));
    panel.append(make('p',critic.vision?'Vision observations: '+critic.vision.model:'Offline screenshot and layout heuristics only.','muted'));
    for(const issue of critic.issues.slice(0,8))panel.append(make('p',issue,'alert blocked'));
    const relevant=critic.pages.filter(p=>stage!=='direction'||p.target===selected);
    for(const p of relevant){
      const row=make('div',null,'finding'),img=make('img');img.className='screenshot';img.loading='lazy';img.src='/critic-image/'+stage+'/'+p.name;img.alt=p.target+' at '+p.width+' pixels';
      row.append(make('h3',p.target+' · '+p.width+' px'),img);
      const observation=critic.observations?.find(n=>n.name===p.name);if(observation)row.append(make('p',observation.notes));
      for(const f of critic.findings.filter(x=>x.target===p.target&&x.width===p.width)){
        const item=make('div',null,'finding');item.append(make('strong',f.severity+' · '+f.rule),make('p',f.evidence),make('p',f.recommendation));row.append(item);
      }
      panel.append(row);
    }
    $('design-details').append(panel);
  }
  if(stage!=='direction'){
    const target=$('tokens');target.replaceChildren();const grid=make('div',null,'token-grid');
    for(const [name,value] of data.tokens.colors){const item=make('div',null,'token'),swatch=make('div',null,'swatch');swatch.style.backgroundColor=value;
      const text=make('div',null,'token-label');text.append(make('strong',name),make('span',value));item.append(swatch,text);grid.append(item);}
    target.append(grid);
    for(const key of ['typography','spacing','radii']){
      const values=data.tokens[key]??{};if(!Object.keys(values).length)continue;
      const line=make('p',null,'token-list');line.append(make('strong',key+': '),document.createTextNode(Object.entries(values).map(([k,v])=>k+' '+(typeof v==='object'?JSON.stringify(v):String(v))).join(' · ')));target.append(line);
    }
    if(!data.tokens.colors.length)target.append(make('p','No color tokens declared yet.','muted'));
  }
}
function renderInspector(){
  const s=current(),g=data.gates.find(g=>g.stage===stage),statusText=labelStatus(g,s);
  $('gate-state').className='status '+(g.status==='approved'?'approved':g.status==='stale'?'stale':s.ready?'ready':'');
  $('gate-state').textContent=statusText;$('score').textContent=s.score??'—';
  $('meter-fill').style.width=(s.score??0)+'%';document.querySelector('.meter').setAttribute('aria-valuenow',String(s.score??0));$('score-note').textContent='Required score: '+s.minimum+' / 100. Human judgement remains required.';
  const readiness=$('readiness');readiness.replaceChildren();
  if(s.ready)alert(readiness,'Checks passed. Review the actual visuals before approval.','ok');
  else{
    if(s.blockedMode)alert(readiness,'Project mode does not permit implementation approval.','blocked');
    for(const error of [s.priorError,s.artifactError,s.validationError].filter(Boolean))alert(readiness,error,'blocked');
    for(const issue of s.reviewIssues.slice(0,5))alert(readiness,issue);
  }
  $('rubric').replaceChildren();
  for(const r of s.rubric){const item=make('div',null,'rubric-item'),part=make('div');part.append(make('strong',r.name));if(r.evidence)part.append(make('p',r.evidence));item.append(part,make('span',r.score===null?'—':r.score+'/10'));$('rubric').append(item);}
  $('findings').replaceChildren();
  $('finding-count').textContent=s.lint?'('+s.lint.blocking+' blockers · '+s.lint.warnings+' warnings)':'';
  if(!s.lint)empty($('findings'),'Scan not available yet.');
  else if(!s.lint.findings.length) $('findings').append(make('p','No scanner findings. This does not certify visual quality.','muted'));
  else{const list=make('div',null,'findings-list');
    for(const f of s.lint.findings){const item=make('div',null,'finding');item.append(make('strong',f.rule+' · '+f.severity),make('small',f.file+':'+f.line),make('span',f.message));list.append(item);}
    $('findings').append(list);}
  $('contrast-details').hidden=!s.contrast;$('contrast').replaceChildren();
  for(const r of s.contrast?.results??[])$('contrast').append(make('p',r.foreground+' / '+r.background+': '+r.ratio+' : 1 (min '+r.minimum+')','finding'));
  for(const issue of s.contrast?.issues??[])alert($('contrast'),issue,'blocked');
  $('prepare').disabled=!s.ready||!target();$('approval-help').textContent=s.ready?(data.project.approvalMode==='enforced'?'Prepare a detached request for independent signing.':'Prepare a hash-bound record. Standard mode does not verify reviewer identity.'):'Resolve required evidence and prior gates first.';
  $('feedback-form').querySelector('button').disabled=!target();
  renderFeedback();
}
function renderFeedback(){
  const list=$('feedback-list');list.replaceChildren();
  for(const n of data.feedback.filter(n=>n.stage===stage&&n.target===target()).reverse()){
    const item=make('div',null,'feedback-entry');
    item.append(make('strong',n.author+' · '+(n.kind==='revision'?'Revision requested':'Note')),make('p',n.text),make('small',n.at+(n.hash&&n.hash!==current().hash?' · Earlier artifact revision':'')));list.append(item);
  }
}
function render(){
  const pipeline=data.pipeline;
  if(pipeline){
    const panel=$('pipeline-next');
    panel.replaceChildren();
    const heading=document.createElement('strong');heading.textContent='Next action · '+pipeline.progress.approved+'/'+pipeline.progress.total+' gates';panel.append(heading);
    const body=document.createElement('p');body.textContent=pipeline.next.title;panel.append(body);
    const command=document.createElement('p');command.textContent='Run designflow pipeline next for the handoff.';panel.append(command);
  }
  $('project-name').textContent=data.project.name||'Project';$('project-context').textContent=data.project.profile+' · '+data.project.mode;
  const ids=data.directions.filter(d=>d.ready).map(d=>d.id);
  if(!ids.includes(selected)){const approved=data.gates.find(g=>g.stage==='direction')?.selected;selected=ids.includes(approved)?approved:ids[0]??null;}
  $('stage-title').textContent=labels[stage];$('stage-description').textContent=descriptions[stage];$('stage-context').textContent='Design review';
  renderNav();renderCanvas();renderDetails();renderInspector();
}
async function request(url,options={}) {
  const response=await fetch(url,options), result=await response.json();
  if(!response.ok)throw new Error(result.error??'Studio request failed');return result;
}
async function refresh(){
  $('refresh').disabled=true;
  try{data=await request('/api/snapshot');clearCommand();render();notice('Evidence refreshed.','ok');}
  catch(e){notice(e.message,'blocked');}finally{$('refresh').disabled=false;}
}
$('refresh').onclick=refresh;
$('history-toggle').onclick=()=>{const show=$('history').hidden;$('history').hidden=!show;$('history-toggle').setAttribute('aria-expanded',String(show));};
$('compare').onclick=()=>{if(!data)return;compare=!compare;renderCanvas();};
for(const choice of document.querySelectorAll('.device'))choice.onclick=()=>{if(!data)return;width=Number(choice.dataset.width);renderCanvas();};
$('feedback-form').onsubmit=async event=>{
  event.preventDefault();if(!data)return;const button=event.currentTarget.querySelector('button');button.disabled=true;
  try{
    const entry=await request('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json','X-DesignFlow-Token':data.sessionToken},body:JSON.stringify({cycle:data.project.cycle,stage,target:target(),kind:$('kind').value,author:$('author').value,text:$('feedback-text').value})});
    data.feedback.push(entry);$('feedback-text').value='';renderFeedback();notice('Feedback saved. Approval state is unchanged.','ok');
  }catch(e){notice(e.message,'blocked');}finally{button.disabled=false;}
};
$('prepare').onclick=async()=>{
  if(!data)return;const requestedStage=stage,requestedTarget=target();$('prepare').disabled=true;
  try{
    const query=new URLSearchParams({stage,selected:selected??''});const result=await request('/api/approval-command?'+query);
    if(stage!==requestedStage||target()!==requestedTarget)return;
    if(result.hash!==current().hash)throw new Error('Evidence changed. Refresh and re-review before preparing approval.');
    $('command').value=result.command;$('command-box').hidden=false;notice(result.notice,'ok');
  }catch(e){notice(e.message,'blocked');}finally{$('prepare').disabled=!current().ready||!target();}
};
$('copy-command').onclick=async()=>{try{await navigator.clipboard.writeText($('command').value);notice('Command copied. Confirm in the terminal.','ok');}catch{$('command').focus();$('command').select();notice('Copy the selected command manually.');}};
refresh();
