#!/usr/bin/env node
import readline from 'node:readline';
import {parseArgs} from 'node:util';
import path from 'node:path';
import fs from 'node:fs';
import {pipelineStatus,pipelineHandoff} from '../src/orchestrator.js';
import {context,status,safe} from '../src/workflow.js';
import {assetCatalog,assetPlan,assetAssessment} from '../src/assets.js';
import {foundationCatalog,foundationPlan,foundationAssessment,inspectRegistry} from '../src/foundation.js';
import {componentCatalog,componentPlan,componentAssessment} from '../src/components.js';
import {criticAssessment,criticPrompt} from '../src/critic.js';
import {artPlan,artAssessment} from '../src/art.js';
import {referencePlan,referenceAssessment} from '../src/references.js';
import {activeProfile,directionAssessment,listProfiles} from '../src/intelligence.js';
import {review,scan} from '../src/quality.js';
import {skillList,skillContent} from '../src/agents.js';
import {providerList,getProvider,planProviders} from '../src/providers.js';
const {values:options}=parseArgs({args:process.argv.slice(2),options:{project:{type:'string'}}});
const project=path.resolve(options.project??process.cwd());
const tools=[
  {name:'designflow_pipeline_status',description:'Recompute current design workflow and next action; read-only',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_pipeline_next',description:'Read agent handoff; never approves or executes commands',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_skills',description:'List bundled workflow skills',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},additionalProperties:false}},
  {name:'designflow_skill',description:'Read one bundled workflow skill',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false}},
  {name:'designflow_providers',description:'Browse optional provider catalog; no provider is connected by this tool',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},additionalProperties:false}},
  {name:'designflow_provider',description:'Read one provider setup and risk record',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false}},
  {name:'designflow_plan',description:'Recommend stage-specific skills and optional providers without writes',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},required:['stage'],additionalProperties:false}},
  {name:'designflow_intelligence',description:'Read active product profile and curated design references',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_profiles',description:'List available product design profiles',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_directions',description:'Evaluate direction evidence and diversity without writes',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_status',description:'Read current human approval status',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_instructions',description:'Read local workflow, anti-slop rules and agent instructions',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_review',description:'Read a stage visual review result',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},required:['stage'],additionalProperties:false}},
  {name:'designflow_reference_plan',description:'Read offline ranked primary reference candidates and suggested research questions',inputSchema:{type:'object',properties:{query:{type:'string'},limit:{type:'integer',minimum:1,maximum:50}},additionalProperties:false}},
  {name:'designflow_reference_check',description:'Read reference board readiness and evidence issues without writes',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_art_plan',description:'Generate draft semantic color palettes, typography and original composition options without writes',inputSchema:{type:'object',properties:{brandColor:{type:'string'}},additionalProperties:false}},
  {name:'designflow_art_check',description:'Read art direction board readiness without writes',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_critic_check',description:'Read screenshot critic readiness and findings; no writes or model requests',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification']}},required:['stage'],additionalProperties:false}},
  {name:'designflow_critic_prompt',description:'Read capture paths, per-screenshot prompts and JSON import schema; does not send images',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification']}},required:['stage'],additionalProperties:false}},
  {name:'designflow_foundation_catalog',description:'Read component ecosystem and access classifications',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_foundation_plan',description:'Read proposed coherent component foundation without installing anything',inputSchema:{type:'object',properties:{stack:{type:'string'},style:{type:'string'},manifestPath:{type:'string'}},additionalProperties:false}},
  {name:'designflow_foundation_check',description:'Read foundation evidence readiness',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_registry_inspect',description:'Inspect local untrusted registry JSON snapshot without executing source',inputSchema:{type:'object',properties:{file:{type:'string'}},required:['file'],additionalProperties:false}},
  {name:'designflow_component_catalog',description:'Read the curated open-source component registry',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_component_plan',description:'Read stack-aware component recommendations; no dependency installation',inputSchema:{type:'object',properties:{stack:{enum:['html','react','vue','svelte','angular','unknown']},style:{enum:['tailwind','bootstrap','custom','unknown']},manifestPath:{type:'string'},needs:{type:'array',items:{type:'string'}}},additionalProperties:false}},
  {name:'designflow_component_check',description:'Read component contract and rendered coverage readiness',inputSchema:{type:'object',properties:{stage:{enum:['specification','implementation']}},additionalProperties:false}},
  {name:'designflow_asset_catalog',description:'Read curated visual asset sources and usage caveats',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'designflow_asset_plan',description:'Read project-specific imagery planning and authorized source/generation guidance without network calls',inputSchema:{type:'object',properties:{subject:{type:'string'}},additionalProperties:false}},
  {name:'designflow_asset_check',description:'Read asset provenance and rendered evidence readiness',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},required:['stage'],additionalProperties:false}},
  {name:'designflow_scan',description:'Run read-only heuristic scan of direction, specification or implementation source',inputSchema:{type:'object',properties:{stage:{enum:['direction','specification','implementation']}},additionalProperties:false}}
];
function call(name,args) {
  if(name==='designflow_asset_catalog')return assetCatalog();
  if(name==='designflow_foundation_catalog')return foundationCatalog();
  if(name==='designflow_component_catalog')return componentCatalog();
  if(name==='designflow_skills')return skillList(args.stage);
  if(name==='designflow_skill')return skillContent(args.id);
  if(name==='designflow_providers')return providerList(args.stage);
  if(name==='designflow_provider')return getProvider(args.id);
  const c=context(project);
  switch(name) {
    case 'designflow_asset_plan':return assetPlan(c,args);
    case 'designflow_asset_check':return assetAssessment(c,args.stage);
    case 'designflow_foundation_plan':return foundationPlan(c,args);
    case 'designflow_foundation_check':return foundationAssessment(c);
    case 'designflow_registry_inspect':return inspectRegistry(c,args.file);
    case 'designflow_component_plan':return componentPlan(c,args);
    case 'designflow_component_check':return componentAssessment(c,args.stage??'specification');
    case 'designflow_critic_check':return criticAssessment(c,args.stage);
    case 'designflow_critic_prompt':return criticPrompt(c,args.stage);
    case 'designflow_art_plan':return artPlan(c,args.brandColor);
    case 'designflow_art_check':return artAssessment(c);
    case 'designflow_reference_plan':return referencePlan(c,args.query??'',args.limit??8);
    case 'designflow_reference_check':return referenceAssessment(c);
    case 'designflow_plan':return planProviders(c,args.stage);
    case 'designflow_pipeline_status':return pipelineStatus(c);
    case 'designflow_pipeline_next':return pipelineHandoff(c);
    case 'designflow_status':return status(c);
    case 'designflow_intelligence':return activeProfile(c);
    case 'designflow_profiles':return listProfiles();
    case 'designflow_directions':return directionAssessment(c);
    case 'designflow_instructions':return ['AGENT.md','WORKFLOW.md','ANTI-SLOP.md'].map(f=>fs.readFileSync(safe(c.root,'.designflow/'+f),'utf8')).join('\n\n');
    case 'designflow_review':if(!['direction','specification','implementation'].includes(args.stage))throw new Error('Invalid stage');return review(c,args.stage);
    case 'designflow_scan':{const targets={direction:['.designflow/directions'],specification:['.designflow/prototype'],implementation:c.config.sourcePaths};const stage=args.stage??'implementation';if(!Object.hasOwn(targets,stage))throw new Error('Invalid stage');return scan(c,targets[stage]);}
    default:throw new Error('Unknown tool');
  }
}
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of rl) {
  let m;
  const send=x=>process.stdout.write(JSON.stringify(x)+'\n');
  try {m=JSON.parse(line);}catch{send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});continue;}
  if(m.id===undefined)continue;
  let result;
  try {
    switch(m.method) {
      case 'initialize':result={protocolVersion:['2024-11-05','2025-03-26','2025-06-18'].includes(m.params?.protocolVersion)?m.params.protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'designflow',version:JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version}};break;
      case 'ping':result={};break;
      case 'tools/list':result={tools};break;
      case 'tools/call':try{const data=call(m.params.name,m.params.arguments??{});result={content:[{type:'text',text:typeof data==='string'?data:JSON.stringify(data,null,2)}]};}catch(e){result={isError:true,content:[{type:'text',text:e.message}]};}break;
      default:send({jsonrpc:'2.0',id:m.id,error:{code:-32601,message:'Method not found'}});continue;
    }
    send({jsonrpc:'2.0',id:m.id,result});
  }catch(e){send({jsonrpc:'2.0',id:m.id,error:{code:-32603,message:e.message}});}
}
