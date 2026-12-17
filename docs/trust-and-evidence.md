# Trust and evidence (v1.3.1)

## Pick an approval mode

Standard mode is free and convenient, but the state file can be edited by an agent. A successful gate explicitly returns assurance: recorded-only. Do not treat this as authenticated human approval.

Enforced mode verifies an Ed25519 signature, independent reviewer public key, project identity, active cycle, exact stage and artifact hash, direction selection, prior signed approvals, expiry and revocation. You must independently supply the trust policy (absolute path outside the project); setting DESIGNFLOW_TRUST_POLICY enforces signatures even if the project config is changed to standard. Keep the policy and signing key out of the agent's access. A trusted CI job must use a pinned verifier and supply its own protected policy. An unrestricted agent can rewrite local commands or omit environment variables, so a project-local check is not a security boundary.

## Set up enforced approval

1. Commit/backup your project, install 1.3.1, then run `designflow harden --approval-mode enforced`. It returns projectId and cycle. Existing approval hashes become stale and must be reviewed. For standard mode use `designflow harden --approval-mode standard`. New projects already use hash version 2.
2. On a separate trusted device/account, create a signing key (never put the private key into a project, agent environment, or CI):

```sh
openssl genpkey -algorithm ED25519 -out reviewer-private.pem
openssl pkey -in reviewer-private.pem -pubout -out reviewer-public.pem
```

3. Create an independently controlled JSON policy with these fields. Replace all placeholders; public PEM newlines must be JSON escaped.

```json
{
  "version": 1,
  "projectId": "PROJECT_ID_FROM_HARDEN",
  "cycle": "ACTIVE_CYCLE_FROM_HARDEN",
  "maxAgeDays": 7,
  "reviewers": {
    "owner": "-----BEGIN PUBLIC KEY-----\nPUBLIC_KEY_CONTENT\n-----END PUBLIC KEY-----\n"
  },
  "revoked": []
}
```

Supply the policy using the absolute path environment variable DESIGNFLOW_TRUST_POLICY (or CLI --trust-policy). Protect it from the agent. Pin the active cycle in the external policy; after new-cycle, independently update the policy before approving anything. maxAgeDays is 1–90.

4. In the project shell, export the exact request (UTF-8, LF, no BOM; PowerShell versions with different redirection encoding must use a UTF-8 LF-preserving shell):

```sh
designflow approval-request direction --reviewer owner --selected chosen-slug > approval-request.json
```

Transfer to the separate signing environment, personally inspect the reviewed artifacts/hash and selection, check project identity, cycle, prior approvals and expiry. Never sign blindly. The request contains no private key. Sign the exact exported bytes using OpenSSL 3:

```sh
openssl pkeyutl -sign -rawin -inkey reviewer-private.pem -in approval-request.json -out approval.sig
```

Transfer the request and raw signature back (not the key), and import:

```sh
designflow approve-signed direction --request approval-request.json --signature approval.sig
designflow gate direction --require-signed
```

Repeat for specification and implementation, omitting --selected. Gate returns assurance: signed. Studio prepares the request command but cannot sign. Detached signing is intentionally external; the project CLI never generates or reads signing private keys.

To revoke a request, put its lowercase SHA-256 (of exact exported request bytes) into independently controlled policy.revoked. Removing its reviewer's public key also revokes that reviewer's approvals. A local reject clears state and dependent approvals but cannot revoke an already-issued detached signature independently; use the external revocation list and keep policy current. Expired or revoked predecessors invalidate subsequent stages.

## Evidence retention

Hash version 2 normalizes CRLF in recognized, valid UTF-8 text; binary files and unknown source types retain byte-exact hashing. Existing projects retain v1 until harden. Add repository .gitattributes with text=auto eol=lf and explicit binary patterns for assets; do not rewrite trusted content unexpectedly. Run audit again after migration.

Browser capture records per-file SHA-256; evidence.json binds the browser report, source digest, screenshot names, sizes and hashes. Implementation hashes only required QA documents, not incidental files. Every required capture must be independently available and match the manifest. Missing, tampered or unverified evidence fails the gate.

- **Local:** leave screenshots in .designflow/qa. Keep private data out of Git.
- **Repository:** commit safe screenshots only; same default verifier.
- **External directory:** retain screenshots outside Git (or download trusted CI artifacts into a directory). Set DESIGNFLOW_EVIDENCE_DIR to its absolute path for audit/gate verification. The verifier checks actual bytes, not just manifest claims. Unset during browser-audit; capture locally first and transfer to your selected secure storage. No uploader, cloud service, or external screenshot preview is included. Studio displays project-local previews only. A manifest alone does not grant approval.

Run designflow evidence-status for verification status. If CI cannot retrieve evidence, the implementation gate must fail; run a separate protected audit or securely provision the captures. Never upload sensitive captures publicly.
