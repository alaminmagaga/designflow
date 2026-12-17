# Consumer CI
Add a trusted check after setting up Node and installing the reviewed DesignFlow version. Example:
```yaml
name: Design review
on: [pull_request]
jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@08c6903cd8c0fde910a37f88322edcfb5dd907a8 # v5.0.0
      - uses: actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444 # v5.0.0
        with:
          node-version: 22
      - run: npm ci
      - run: npx --no-install designflow gate implementation
```
This verifies recorded hashes, not human identity. Require a human PR review, dismiss stale reviews, protect configuration and CI from self-authored weakening, and use a trusted check definition where possible. Limit required checks to UI-changing PRs or use an independently enforced scoped policy. Never use pull_request_target to execute untrusted fork code with secrets. Commit generated evidence and approval state only if safe to share. Do not commit private user data, credentials or screenshots containing sensitive information.

For production, configure branch rules requiring code-owner approval from independent reviewers, dismissal of stale reviews, blocked direct pushes and no agent bypass. Protect .github/CODEOWNERS, .github/workflows/, package lock, agent policy, .designflow/state.json, config, rules and all approval evidence. For example, in the consumer repository (replace OWNER with a trusted user/team):

```
/.designflow/ @OWNER
/.github/ @OWNER
/package-lock.json @OWNER
```

CODEOWNERS alone does not enforce reviews; configure repository protection. A local gate only verifies evidence and recorded approval; use an independently trusted, pinned DesignFlow executable with DESIGNFLOW_TRUST_POLICY supplied by protected CI for signed mode and run gate implementation --require-signed (fail closed even if the external policy was omitted). Do not execute untrusted PR code with secrets or trust a verifier the PR can replace. If screenshots are private, retrieve restricted evidence into a protected directory and set DESIGNFLOW_EVIDENCE_DIR before the gate. Missing evidence must fail. See [trust and evidence](trust-and-evidence.md).

For visual regression, separately protect DESIGNFLOW_VISUAL_BASELINE_SHA, restore its exact reviewed baseline files and run a fresh trusted browser capture under a controlled environment. Run visual-check --require-visual before approval review and gate implementation --require-signed --require-visual for release. Do not take the baseline ID from the PR or permit the agent to replace the protected pin. See [Visual Quality Engine](visual-quality.md).
