// Runs inside Chromium. Measurements are heuristic, not visual-design certification.
export function collectRenderedMetrics() {
  const counts={elements:0,text:0,gradients:0,shadows:0,largeRadii:0,roundedPanels:0,images:0,headings:0};
  const palettes={foreground:Object.create(null),background:Object.create(null),fonts:Object.create(null),sizes:Object.create(null)},components=[],assets=[];let assetTruncated=false;
  const bump=(obj,key)=>{if(key&&key.length<=200)obj[key]=(obj[key]??0)+1;};
  const body=getComputedStyle(document.body);
  const root=getComputedStyle(document.documentElement);
  const background=body.backgroundColor==='rgba(0, 0, 0, 0)'?root.backgroundColor:body.backgroundColor;
  let truncated=false,scanned=0;
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT);
  for(let el=document.body;el;el=walker.nextNode()){
    if(++scanned>6000||counts.elements>=3000){truncated=true;break;}
    const r=el.getBoundingClientRect(),s=getComputedStyle(el);
    if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none'||Number(s.opacity)===0)continue;
    counts.elements++;
    const text=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    if(text){counts.text++;bump(palettes.foreground,s.color);bump(palettes.fonts,s.fontFamily);bump(palettes.sizes,s.fontSize);}
    if(s.backgroundColor!=='rgba(0, 0, 0, 0)')bump(palettes.background,s.backgroundColor);
    if(/gradient\(/.test(s.backgroundImage))counts.gradients++;
    if(s.boxShadow!=='none')counts.shadows++;
    if(parseFloat(s.borderTopLeftRadius)>=24){counts.largeRadii++;if(r.width>=120&&r.height>=100)counts.roundedPanels++;}
    if(el.matches('img,picture,svg,video'))counts.images++;
    if(el.matches('h1,h2,h3,h4,h5,h6'))counts.headings++;
    const assetId=(el.getAttribute('data-designflow-asset')??'').slice(0,81);
    const addAsset=value=>{if(assets.length<200)assets.push(value);else assetTruncated=true;};
    if(el.matches('img'))addAsset({id:assetId,kind:'img',src:el.currentSrc||el.src,alt:el.getAttribute('alt'),loaded:el.complete&&el.naturalWidth>0,naturalWidth:el.naturalWidth,displayWidth:Math.round(r.width)});
    for(const match of s.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g))addAsset({id:assetId,kind:'background',src:match[1],alt:null,loaded:true,naturalWidth:0,displayWidth:Math.round(r.width)});
    const name=el.getAttribute('data-designflow-component');
    if(name!==null&&components.length<200){
      components.push({name:/^[\w.-]{1,80}$/.test(name)?name:'__invalid-marker__',variant:(el.getAttribute('data-designflow-variant')??'default').slice(0,81),style:{color:s.color,background:s.backgroundColor,font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,radius:s.borderRadius,padding:s.padding,gap:s.gap,border:s.borderTopWidth+' '+s.borderTopStyle+' '+s.borderTopColor,shadow:s.boxShadow}});
    }
  }
  const compact=obj=>Object.fromEntries(Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0,30));
  return {version:1,truncated,counts,canvas:{background,foreground:body.color,font:body.fontFamily},palettes:Object.fromEntries(Object.entries(palettes).map(([k,v])=>[k,compact(v)])),components,assets,assetTruncated:assetTruncated||truncated};
}
