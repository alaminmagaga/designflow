// Detached approval verification. Trust policy and private key must be controlled independently.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
export const sha256=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const stages=['direction','specification','implementation'];
const hex=/^[a-f0-9]{64}$/;
const keyId=/^[a-zA-Z0-9_.-]{1,80}$/;
const timestamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function trustPolicy(ctx) {
  const file=process.env.DESIGNFLOW_TRUST_POLICY;
  if(!file) {
    if(ctx.config.approvalMode==='enforced')throw new Error('Enforced approval requires independently supplied DESIGNFLOW_TRUST_POLICY');
    if(ctx.config.approvalMode!==undefined&&ctx.config.approvalMode!=='standard')throw new Error('Invalid approval mode');
    return null;
  }
  if(!path.isAbsolute(file))throw new Error('Trust policy must be an absolute path outside the project');
  const resolved=fs.realpathSync(file);
  const relative=path.relative(ctx.root,resolved);
  if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('Trust policy must be outside the project');
  const policy=JSON.parse(fs.readFileSync(resolved,'utf8'));
  if(policy.version!==1||typeof policy.projectId!=='string'||!policy.projectId||policy.projectId!==ctx.config.projectId||
      policy.cycle!==ctx.state.cycle||!plain(policy.reviewers)||!Object.keys(policy.reviewers).length||
      !Number.isInteger(policy.maxAgeDays)||policy.maxAgeDays<1||policy.maxAgeDays>90||
      !Array.isArray(policy.revoked)||policy.revoked.some(x=>typeof x!=='string'||!hex.test(x)))throw new Error('Invalid trust policy, project or active cycle');
  return policy;
}
function reviewerKey(policy,reviewer) {
  if(typeof reviewer!=='string'||!keyId.test(reviewer)||!Object.hasOwn(policy.reviewers,reviewer))throw new Error('Reviewer is not trusted');
  const key=crypto.createPublicKey(policy.reviewers[reviewer]);
  if(key.asymmetricKeyType!=='ed25519')throw new Error('Trust policy requires Ed25519 public keys');
  return key;
}
export function approvalBytes(request) {
  // Fixed field order and domain separation; the exported JSON is the exact signed message.
  const {version,projectId,cycle,stage,hash,selected,reviewer,prior,issuedAt,expiresAt,nonce}=request;
  return Buffer.from(JSON.stringify({version,projectId,cycle,stage,hash,selected,reviewer,prior,issuedAt,expiresAt,nonce},null,2)+'\n');
}
function priorDigest(ctx,stage) {
  return sha256(JSON.stringify(stages.slice(0,stages.indexOf(stage)).map(s=>ctx.state.approvals[s]?.signed??null)));
}
export function makeRequest(ctx,stage,{hash,reviewer,selected},policy=trustPolicy(ctx)) {
  if(!policy)throw new Error('Signed approval requires an external trust policy');
  reviewerKey(policy,reviewer);
  if(!stages.includes(stage)||!hex.test(hash)||stage==='direction'&&!/^[\w-]{1,100}$/.test(selected??''))throw new Error('Invalid approval request');
  const now=Date.now();
  return {version:1,projectId:policy.projectId,cycle:ctx.state.cycle,stage,hash,selected:stage==='direction'?selected:null,reviewer,
    prior:priorDigest(ctx,stage),issuedAt:new Date(now).toISOString(),expiresAt:new Date(now+policy.maxAgeDays*86400000).toISOString(),nonce:crypto.randomUUID()};
}
export function verifySigned(ctx,stage,signed,hash,policy=trustPolicy(ctx)) {
  if(!policy||!plain(signed)||!plain(signed.request)||typeof signed.signature!=='string')throw new Error('Detached signed approval required');
  const r=signed.request;
  if(r.version!==1||r.projectId!==policy.projectId||r.cycle!==ctx.state.cycle||r.stage!==stage||r.hash!==hash||
    r.prior!==priorDigest(ctx,stage)||!timestamp(r.issuedAt)||!timestamp(r.expiresAt)||
    Date.parse(r.issuedAt)>Date.now()+60000||Date.parse(r.expiresAt)<=Date.now()||Date.parse(r.expiresAt)<=Date.parse(r.issuedAt)||
    Date.parse(r.expiresAt)-Date.parse(r.issuedAt)>policy.maxAgeDays*86400000||
    typeof r.nonce!=='string'||!/^[-0-9a-f]{36}$/.test(r.nonce)||
    (stage==='direction'?!/^[\w-]{1,100}$/.test(r.selected??''):r.selected!==null))
      throw new Error('Signed approval is expired or does not bind current project, cycle, stage, selection, prior approvals and hash');
  const bytes=approvalBytes(r);
  if(policy.revoked.includes(sha256(bytes)))throw new Error('Signed approval revoked');
  const signature=Buffer.from(signed.signature,'base64');
  if(signature.length!==64||!crypto.verify(null,bytes,reviewerKey(policy,r.reviewer),signature))throw new Error('Invalid approval signature');
  return r;
}
