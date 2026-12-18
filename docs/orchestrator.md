# Automated design orchestrator (v2.0)

DesignFlow derives the next action from local artifacts, enabled quality gates,
current approval hashes and trust policy. It does not maintain a second approval
ledger, and it never generates approvals or treats a machine review as human consent.

## Start and resume

From a project root, with DesignFlow installed:

```sh
designflow init --name "Community directory" --profile civic-tech
designflow pipeline next
designflow pipeline run --prepare
```

Give the JSON handoff to your coding agent, complete the requested artifacts,
then rerun `designflow pipeline next`. Set planned implementation source paths
before direction approval (they need not exist yet); changing config later
invalidates previously reviewed hashes. For an existing project, use the same
commands without running init. Optional gates stay optional; upgrade or enable them
explicitly before approval.

| Command | Behavior |
| --- | --- |
| `pipeline status` | Read-only stage, current gates, progress and next task |
| `pipeline next` | Read-only structured agent handoff, paths, blockers and suggested commands |
| `pipeline run` | Run eligible local QA report generation; stop for all other actions |
| `pipeline run --prepare` | Also create missing enabled reference/art/asset/component drafts |
| `pipeline run --prepare --stack html --style custom` | Confirm stack for a component draft |
| `pipeline run --capture` | Explicitly permit screenshot capture of existing design previews |
| `pipeline run --url http://localhost:3000/` | Explicitly permit implementation browser audit; repeat --url for each route |

Drafts require real research, original concepts, rights verification and actual
review before they pass. Prepare never overwrites an existing board or rebases
stale evidence. Capture requires the documented project-local Playwright setup;
browser-audit also requires axe. No dependency installation, downloads, remote
model calls, production code generation, or shell command execution is performed
by the orchestrator. Only use trusted local previews and applications: execution
of page code by Chromium is not a hardened sandbox.

## Approval and recovery

The next task has a stable ID and a kind: `agent`, `local-command`,
`human-approval`, `blocked`, or `complete`. A caller must stop at human
approval, open Studio, inspect the exact artifacts, and use the printed hash-bound
command. Replace reviewer and direction placeholders yourself. Standard mode
records a decision but does not authenticate the reviewer. Enforced mode
requires the independent signing workflow described in [Trust](trust-and-evidence.md).
MCP exposes only read-only pipeline status and handoff tools.

Changes to reviewed inputs invalidate approvals; the earliest affected gate
becomes current again. Restarting the CLI does not lose progress. A failed action
is reported and the run stops rather than retrying indefinitely. After fixing
issues, rerun the pipeline. In design-only, audit-only and extraction modes,
implementation approval remains prohibited; use specialized audit/extraction
guidance as applicable.

Completion means current approval records, not guaranteed design excellence or
independent identity assurance. CI must still enforce its own gate options,
including `designflow gate implementation --require-signed --require-visual`
where independently signed policy and visual baseline pins are configured.
An aesthetic judgment still requires a human reviewing real visuals and testing
the product with representative users.
