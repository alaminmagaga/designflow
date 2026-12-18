#!/usr/bin/env node
import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {createInterface} from 'node:readline/promises';
import {init,context,status,stageHash,record,reject,assertPrior,newCycle,harden,approvalRequest,recordSigned,evidenceStatus} from '../src/workflow.js';
import {validateStage,audit,scan} from '../src/quality.js';
import {browserAudit} from '../src/browser.js';
import {pipelineStatus,pipelineHandoff,pipelineRun} from '../src/orchestrator.js';
import {benchmarkCases,benchmarkInit,benchmarkCapture,benchmarkRegister,benchmarkPacket,benchmarkReview,benchmarkReport} from '../src/benchmark.js';
import {preview} from '../src/preview.js';
import {approvalBytes,trustPolicy} from '../src/trust.js';
import {foundationCatalog,foundationPlan,enableFoundation,initFoundation,foundationAssessment,inspectRegistry} from '../src/foundation.js';
import {enableAmbition,initAmbition,ambitionAssessment} from '../src/ambition.js';
import {assetCatalog,assetPlan,enableAssets,initAssets,rebaseAssets,assetAssessment,inspectAsset,optimizeAsset} from '../src/assets.js';
import {componentCatalog,componentPlan,enableComponents,initComponents,rebaseComponents,componentAssessment} from '../src/components.js';
import {enableCritic,captureCritic,criticAssessment,criticPrompt,importCritic,ollamaCritic,criticHistory} from '../src/critic.js';
import {artPlan,initArt,rebaseArt,artAssessment} from '../src/art.js';
import {referenceCatalog,discoverReferences,referencePlan,initReferenceBoard,rebaseReferenceBoard,referenceAssessment} from '../src/references.js';
import {createBaseline,visualAnalyze,visualCheck} from '../src/visual.js';
import {studio} from '../src/studio.js';
import {listProfiles,getProfile,activeProfile,activateIntelligence,directionAssessment} from '../src/intelligence.js';
import {skillList,skillContent,skillStatus,installSkills} from '../src/agents.js';
import {providerList,getProvider,planProviders,mcpConfig,providerStatus} from '../src/providers.js';
const help=`DesignFlow — design first, implement only after approval
  designflow init [--name NAME] [--mode MODE] [--profile ID] [--reference-mode required|optional] [--art-mode required|optional] [--critic-mode required|optional] [--component-mode required|optional] [--asset-mode required|optional] [--ambition-mode required|optional] [--foundation-mode required|optional]
  designflow profiles
  designflow skills [direction|specification|implementation]
  designflow skill ID
  designflow install-skills [--host portable|codex|claude|cursor|all]
  designflow skill-status [--host HOST]
  designflow providers [direction|specification|implementation]
  designflow provider ID
  designflow plan <direction|specification|implementation>
  designflow mcp-config ID [--host codex|claude|cursor|vscode|generic] [--package-version VERSION]
  designflow provider-status [--host HOST]
  designflow intelligence [--profile ID]
  designflow upgrade [--profile ID]
  designflow directions
  designflow reference-catalog
  designflow reference-discover [--profile ID] [--query TEXT] [--limit N] [--include-directories]
  designflow reference-plan [--query TEXT]
  designflow reference-init [--query TEXT] [--limit N]
  designflow reference-rebase
  designflow reference-check
  designflow art-plan [--brand-color HEX]
  designflow art-init [--brand-color HEX]
  designflow art-rebase
  designflow art-check
  designflow asset-catalog
  designflow asset-plan [--subject TEXT]
  designflow asset-enable
  designflow ambition-enable | ambition-init | ambition-check
  designflow asset-init <direction|specification>
  designflow asset-rebase <direction|specification>
  designflow asset-check <direction|specification|implementation>
  designflow asset-inspect FILE
  designflow asset-optimize FILE --out FILE.webp [--width PIXELS] [--quality NUMBER]
  designflow foundation-catalog | foundation-plan | foundation-enable | foundation-init | foundation-check
  designflow registry-inspect --file .designflow/registry-evidence/ITEM.json
  designflow component-catalog
  designflow component-plan [--stack STACK] [--style STYLE] [--manifest-path FILE] [--needs PATTERN,PATTERN]
  designflow component-enable
  designflow component-init [--stack STACK] [--style STYLE] [--manifest-path FILE] [--needs PATTERN,PATTERN]
  designflow component-rebase
  designflow component-check [specification|implementation]
  designflow critic-enable
  designflow critic-capture <direction|specification>
  designflow critic-check <direction|specification>
  designflow critic-history <direction|specification>
  designflow critic-prompt <direction|specification>
  designflow critic-import <direction|specification> --file FILE
  designflow critic-ollama <direction|specification> --model MODEL
  designflow scan [direction|specification|implementation]
  designflow status
  designflow benchmark cases
  designflow benchmark init CASE
  designflow benchmark capture baseline|designflow --url LOCAL_URL --url LOCAL_URL
  designflow benchmark register baseline|designflow --file RUN.json
  designflow benchmark packet
  designflow benchmark review --file REVIEW.json
  designflow benchmark report
  designflow pipeline [status|next|run] [--prepare] [--capture] [--url LOCAL_URL] [--stack STACK] [--style STYLE]
  designflow harden [--approval-mode standard|enforced]
  designflow approval-request <stage> --reviewer ID [--selected FOLDER]
  designflow approve-signed <stage> --request FILE --signature FILE
  designflow evidence-status
  designflow doctor
  designflow preview [--port 4173]
  designflow studio [--port 4180]
  designflow validate <direction|specification|implementation>
  designflow approve <stage> --reviewer NAME [--selected FOLDER] [--expected-hash SHA256]
  designflow reject <stage> --reason TEXT
  designflow gate <direction|specification|implementation> [--require-signed] [--require-visual]
  designflow browser-audit http://localhost:3000/ [more URLs]
  designflow audit
  designflow visual-analyze
  designflow visual-baseline [--max-diff 0.5]
  designflow visual-check [--baseline ID] [--require-visual]
  designflow new-cycle
  designflow report
All commands operate in the target project root. Approvals require interactive confirmation.`;
const print=x=>console.log(JSON.stringify(x,null,2));
const requirePass=x=>{print(x);if(!x.pass)process.exitCode=1;};
async function main() {
  const [command,...rest]=process.argv.slice(2);
  if(!command||['help','--help','-h'].includes(command)){console.log(help);return;}
  if(command==='--version'){console.log(JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version);return;}
  const {values,positionals}=parseArgs({args:rest,allowPositionals:true,options:{name:{type:'string'},mode:{type:'string'},port:{type:'string'},reviewer:{type:'string'},selected:{type:'string'},reason:{type:'string'},profile:{type:'string'},host:{type:'string'},'package-version':{type:'string'},'expected-hash':{type:'string'},'trust-policy':{type:'string'},'approval-mode':{type:'string'},request:{type:'string'},signature:{type:'string'},'require-signed':{type:'boolean'},'require-visual':{type:'boolean'},baseline:{type:'string'},'max-diff':{type:'string'},query:{type:'string'},limit:{type:'string'},'include-directories':{type:'boolean'},'reference-mode':{type:'string'},'art-mode':{type:'string'},'brand-color':{type:'string'},'critic-mode':{type:'string'},'component-mode':{type:'string'},'asset-mode':{type:'string'},'ambition-mode':{type:'string'},'foundation-mode':{type:'string'},subject:{type:'string'},out:{type:'string'},width:{type:'string'},quality:{type:'string'},stack:{type:'string'},style:{type:'string'},'manifest-path':{type:'string'},needs:{type:'string'},file:{type:'string'},model:{type:'string'},prepare:{type:'boolean'},capture:{type:'boolean'},url:{type:'string',multiple:true}}});
  const stage=positionals[0];
  if(command==='benchmark'){
    const root=process.cwd(),action=stage??'cases';
    if(action==='cases'&&positionals.length<=1)print(benchmarkCases());
    else if(action==='init'&&positionals.length===2)print(benchmarkInit(root,positionals[1]));
    else if(action==='capture'&&positionals.length===2)print(await benchmarkCapture(root,positionals[1],values.url));
    else if(action==='register'&&positionals.length===2)print(benchmarkRegister(root,positionals[1],values.file));
    else if(action==='packet'&&positionals.length===1)print(benchmarkPacket(root));
    else if(action==='review'&&positionals.length===1)print(benchmarkReview(root,values.file));
    else if(action==='report'&&positionals.length===1)print(benchmarkReport(root));
    else throw new Error('Use benchmark cases|init CASE|capture VARIANT --url LOCAL_URL|register VARIANT --file FILE|packet|review --file FILE|report');
    return;
  }

  if(command==='skills'){print(skillList(stage));return;}
  if(command==='skill'){console.log(skillContent(stage));return;}
  if(command==='providers'){print(providerList(stage));return;}
  if(command==='provider'){print(getProvider(stage));return;}
  if(command==='mcp-config'){const result=mcpConfig(stage,values.host??'generic',{version:values['package-version']});console.error(result.notice+' Destination: '+result.destination);process.stdout.write(result.snippet);return;}
  if(command==='provider-status'){print(providerStatus(process.cwd(),values.host??'generic'));return;}
  if(command==='asset-catalog'){print(assetCatalog());return;}
  if(command==='foundation-catalog'){print(foundationCatalog());return;}
  if(command==='component-catalog'){print(componentCatalog());return;}
  if(command==='reference-catalog'){print(referenceCatalog());return;}
  if(command==='reference-discover'){print(discoverReferences(values.profile??'general',values.query??'',Number(values.limit??10),{includeDirectories:values['include-directories']??false}));return;}
  if(command==='profiles'){print(listProfiles());return;}
  if(command==='intelligence'&&values.profile){print(getProfile(values.profile));return;}
  if(command==='init'){const c=init(process.cwd(),{...values,referenceMode:values['reference-mode']??'required',artMode:values['art-mode']??values['reference-mode']??'required',criticMode:values['critic-mode']??values['art-mode']??values['reference-mode']??'required',componentMode:values['component-mode']??values['critic-mode']??values['art-mode']??values['reference-mode']??'required',foundationMode:values['foundation-mode']??values['component-mode']??values['critic-mode']??values['art-mode']??values['reference-mode']??'required',ambitionMode:values['ambition-mode']??values['asset-mode']??values['component-mode']??values['critic-mode']??values['art-mode']??values['reference-mode']??'required',assetMode:values['asset-mode']??values['component-mode']??values['critic-mode']??values['art-mode']??values['reference-mode']??'required'});console.log('Initialized '+c.config.name+'. Read .designflow/AGENT.md and complete the brief.');return;}
  if(values['trust-policy'])process.env.DESIGNFLOW_TRUST_POLICY=values['trust-policy'];
  const c=context();
  switch(command) {
    case 'harden': print(harden(c,values['approval-mode']??c.config.approvalMode??'standard'));break;
    case 'evidence-status': {const result=evidenceStatus(c);print(result);if(result.status!=='verified')process.exitCode=1;break;}
    case 'approval-request': {
      const hash=stageHash(c,stage);
      if(values['expected-hash']!==undefined&&values['expected-hash']!==hash)throw new Error('Reviewed artifact hash no longer matches');
      if(!validateStage(c,stage).pass)throw new Error('Quality gate failed');
      process.stdout.write(approvalBytes(approvalRequest(c,stage,{hash,reviewer:values.reviewer,selected:values.selected})));break;
    }
    case 'approve-signed': {
      if(!values.request||!values.signature)throw new Error('Provide --request JSON and --signature raw Ed25519 signature');
      if(!validateStage(c,stage).pass)throw new Error('Quality gate failed');
      print(recordSigned(c,stage,{request:JSON.parse(fs.readFileSync(values.request,'utf8')),signature:fs.readFileSync(values.signature).toString('base64')}));break;
    }
    case 'visual-analyze': print(visualAnalyze(c));break;
    case 'visual-baseline': print(createBaseline(c,Number(values['max-diff']??0.5)));break;
    case 'visual-check': requirePass(visualCheck(c,values.baseline,{requirePinned:values['require-visual']??false}));break;
    case 'pipeline': {
      const action=stage??'status';
      if(positionals.length>1||!['status','next','run'].includes(action))throw new Error('Use pipeline status|next|run');
      if(action==='run'){const result=await pipelineRun(c,{prepare:values.prepare,capture:values.capture,urls:values.url,stack:values.stack,style:values.style,brandColor:values['brand-color']});print(result);if(result.actions.some(a=>a.status==='failed')||result.next.kind==='blocked')process.exitCode=1;}
      else print(action==='next'?pipelineHandoff(c):pipelineStatus(c));break;
    }
    case 'status': print({project:c.config.name,mode:c.config.mode,profile:c.config.profile??'legacy',cycle:c.state.cycle,gates:status(c)});break;
    case 'plan': print(planProviders(c,stage));break;
    case 'install-skills': print(installSkills(c.root,values.host??'portable'));break;
    case 'skill-status': print(skillStatus(c.root,values.host??'portable'));break;
    case 'intelligence': print(activeProfile(c));break;
    case 'upgrade': {const result=activateIntelligence(c,values.profile??c.config.profile??'general');const skills=installSkills(c.root,'portable');print({profile:result.id,skills,message:'Intelligence updated; inspect creative-brief.json and direction metadata. Changed artifacts invalidate previous approvals.'});break;}
    case 'asset-plan': print(assetPlan(c,{subject:values.subject}));break;
    case 'asset-enable': print(enableAssets(c));break;
    case 'ambition-enable': print(enableAmbition(c));break;
    case 'ambition-init': print(initAmbition(c));break;
    case 'ambition-check': {const a=ambitionAssessment(c);print(a);if(!a.pass)process.exitCode=1;break;}
    case 'asset-init': print(initAssets(c,stage));break;
    case 'asset-rebase': print(rebaseAssets(c,stage));break;
    case 'asset-check': {const r=assetAssessment(c,stage);requirePass({...r,pass:r.enabled&&r.pass});break;}
    case 'asset-inspect': print(inspectAsset(c,stage));break;
    case 'asset-optimize': print(await optimizeAsset(c,stage,values.out,{width:Number(values.width??1200),quality:Number(values.quality??82)}));break;
    case 'foundation-plan': case 'foundation-init': {const opts={stack:values.stack,style:values.style,manifestPath:values['manifest-path']};print(command==='foundation-plan'?foundationPlan(c,opts):initFoundation(c,opts));break;}
    case 'foundation-enable':print(enableFoundation(c));break;
    case 'foundation-check':requirePass(foundationAssessment(c));break;
    case 'registry-inspect':print(inspectRegistry(c,values.file));break;
    case 'component-enable': print(enableComponents(c));break;
    case 'component-plan': case 'component-init': {const opts={stack:values.stack,style:values.style,manifestPath:values['manifest-path'],needs:values.needs?.split(',').map(x=>x.trim())};print(command==='component-plan'?componentPlan(c,opts):initComponents(c,opts));break;}
    case 'component-rebase': print(rebaseComponents(c));break;
    case 'component-check': {const r=componentAssessment(c,stage??'specification');requirePass({...r,pass:r.enabled&&r.pass});break;}
    case 'critic-enable': print(enableCritic(c));break;
    case 'critic-capture': print(await captureCritic(c,stage));break;
    case 'critic-check': {const r=criticAssessment(c,stage);requirePass({...r,pass:r.enabled&&r.pass});break;}
    case 'critic-history': print(criticHistory(c,stage));break;
    case 'critic-prompt': print(criticPrompt(c,stage));break;
    case 'critic-import': {if(!values.file)throw new Error('Supply --file JSON');if(fs.statSync(values.file).size>1024*1024)throw new Error('Critique JSON exceeds 1 MiB');print(importCritic(c,stage,JSON.parse(fs.readFileSync(values.file,'utf8'))));break;}
    case 'critic-ollama': console.error('Sends screenshots and selected brief context to the local Ollama service. Use only an independently trusted offline vision model.');print(await ollamaCritic(c,stage,values.model));break;
    case 'art-plan': print(artPlan(c,values['brand-color']));break;
    case 'art-init': print(initArt(c,values['brand-color']));break;
    case 'art-rebase': print(rebaseArt(c));break;
    case 'art-check': {const result=artAssessment(c);requirePass({...result,pass:result.enabled&&result.pass});break;}
    case 'reference-plan': print(referencePlan(c,values.query??'',Number(values.limit??8)));break;
    case 'reference-init': print(initReferenceBoard(c,values.query??'',Number(values.limit??8)));break;
    case 'reference-rebase': print(rebaseReferenceBoard(c));break;
    case 'reference-check': {const result=referenceAssessment(c);requirePass({...result,pass:result.enabled&&result.pass});break;}
    case 'directions': requirePass(directionAssessment(c));break;
    case 'scan': {const targets={direction:['.designflow/directions'],specification:['.designflow/prototype'],implementation:c.config.sourcePaths};const target=stage??'implementation';if(!Object.hasOwn(targets,target))throw new Error('Unknown scan stage');requirePass(scan(c,targets[target]));break;}
    case 'doctor': print({node:process.version,project:c.config.name,mode:c.config.mode,sourcePaths:c.config.sourcePaths,notes:['Visual regression uses pinned PNG and pixel-comparison packages','Browser audit requires project-local playwright and @axe-core/playwright','MCP is optional; no remote dependencies required']});break;
    case 'studio': {
      const port=Number(values.port??4180);
      if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port');
      const s=studio(c.root,port);s.on('listening',()=>console.log('DesignFlow Studio: http://127.0.0.1:'+port));s.on('error',e=>{console.error(e.message);process.exitCode=1;});break;
    }
    case 'preview': {
      const port=Number(values.port??4173);
      if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port');
      const s=preview(c,port);s.on('listening',()=>console.log('Preview: http://127.0.0.1:'+port));s.on('error',e=>{console.error(e.message);process.exitCode=1;});break;
    }
    case 'validate': assertPrior(c,stage);stageHash(c,stage);requirePass(validateStage(c,stage));break;
    case 'approve': {
      if(trustPolicy(c))throw new Error('Enforced approval requires approval-request and approve-signed');
      if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('Human approval requires an interactive terminal; agents must not simulate this');
      if(!values.reviewer?.trim())throw new Error('--reviewer is required');
      if(['design-only','audit-only','extraction'].includes(c.config.mode)&&stage==='implementation')throw new Error('Project mode does not permit implementation approval');
      assertPrior(c,stage);
      const hash=stageHash(c,stage);
      if(values['expected-hash']!==undefined&&values['expected-hash']!==hash)throw new Error('Reviewed artifact hash no longer matches; refresh Studio and review again');
      const result=validateStage(c,stage);
      print(result);if(!result.pass)throw new Error('Quality gate failed');
      const rl=createInterface({input:process.stdin,output:process.stdout});
      let answer;
      try{answer=await rl.question('Reviewed '+stage+' '+(values.selected??'')+' SHA-256 '+hash+'? Type APPROVE to confirm: ');}finally{rl.close();}
      if(answer!=='APPROVE')throw new Error('Approval cancelled');
      const fresh=context();
      print(record(fresh,stage,{hash,reviewer:values.reviewer,selected:values.selected}));break;
    }
    case 'reject': reject(c,stage,values.reason);console.log('Rejected '+stage);break;
    case 'gate': {
      if(['design-only','audit-only','extraction'].includes(c.config.mode)&&stage==='implementation')throw new Error('Project mode does not permit implementation');
      const gate=status(c).find(s=>s.stage===stage);
      if(gate?.status!=='approved')throw new Error('Gate not approved: '+stage+(gate?.reason?' — '+gate.reason:''));
      if(values['require-signed']&&gate.assurance!=='signed')throw new Error('Gate requires independently verified signed approval');
      if(stage==='implementation'&&(values['require-visual']||process.env.DESIGNFLOW_VISUAL_BASELINE_SHA)){const visual=visualCheck(c,null,{requirePinned:true});print({...gate,visualRegression:visual.pass,baseline:visual.baseline});if(!visual.pass)process.exitCode=1;}else print(gate);break;
    }
    case 'browser-audit': assertPrior(c,'implementation');requirePass(await browserAudit(c,positionals));break;
    case 'audit': assertPrior(c,'implementation');requirePass(audit(c));break;
    case 'new-cycle': newCycle(c);console.log('Previous cycle archived; new cycle initialized.');break;
    case 'report': print({gates:status(c),history:c.state.history});break;
    default: throw new Error('Unknown command: '+command);
  }
}
main().catch(e=>{console.error('DesignFlow: '+e.message);process.exitCode=1;});
