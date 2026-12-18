# DesignFlow

A free-first, agent-agnostic design engineering workflow for vibe coding without default AI aesthetics. It makes research, original visual alternatives, a human-approved design specification and evidence-based quality checks part of every project.

## v2.1 Design Quality Benchmarking

Compare ordinary vibe-coded designs against DesignFlow-assisted designs using the
same brief, model, time budget and viewport sizes:

```sh
designflow benchmark cases
designflow benchmark init paios
designflow benchmark report
```

Five project-inspired case briefs, anonymized paired screenshot packets,
human scoring with concrete evidence, preference counts, blockers and time
comparison. Capture both designs and collect at least three independent
reviews before reporting comparative scores. No fabricated benchmark outcomes
or automatic quality claims. See [Benchmarking](docs/benchmarking.md).

## v2.0 Automated Design Orchestrator

Use one resumable workflow from research to human-approved design and QA:

```sh
designflow pipeline next
designflow pipeline run --prepare
designflow pipeline run --capture
# after specification approval and local implementation:
designflow pipeline run --url http://localhost:3000/
```

The CLI, Studio and read-only MCP tools surface the next concrete action,
blockers, relevant artifacts and gate progress. Draft generation and browser
capture are explicitly enabled; approval never happens automatically. Resume
from actual project artifacts rather than a separate checklist. See the
[orchestrator guide](docs/orchestrator.md).

## v1.9 Visual Asset Intelligence

Plan meaningful original visuals, record provenance and verify local asset bytes:

```sh
designflow asset-plan --subject "Community service directory"
designflow asset-init direction
designflow asset-check direction
```

The curated registry covers owned/generated visuals, stock and open media discovery, and icon families. Each direction and the selected specification has its own reviewable asset board, including deliberate imagery-free strategies, permissions, visual purpose, alt text, and checksums. Optional local Sharp conversion creates responsive WebP files without overwriting originals. Implementation browser evidence matches observed local image bytes with scoped, reviewed assets. See [Visual Asset Intelligence](docs/asset-intelligence.md).

## v1.8 Component Intelligence

Use the curated, stack-aware component registry before implementation:

```sh
designflow component-plan --stack html --style bootstrap --needs button,field,table
# after direction approval
designflow component-init --stack html --style bootstrap --needs button,field,table
designflow component-check specification
```

The reviewable component contract covers library provenance and pinned releases, state/variant specifications, accessible semantics, responsive behavior and semantic tokens. Actual browser evidence checks declared marker coverage and same-variant style differences; intentional exceptions require current review evidence. No automatic dependency installation. Native HTML remains a first-class option. New projects requiring the critic require components by default; existing projects opt in with component-enable before direction approval. See [Component Intelligence](docs/component-intelligence.md).

## v1.7 Rendered Design Critic

Before each direction or specification approval, capture and inspect actual responsive previews:

```sh
npm i -D playwright
npx playwright install chromium --only-shell
designflow critic-capture direction
designflow critic-check direction
designflow studio
```

Opt-in local Ollama vision review or external reviewer JSON import provides screenshot-grounded suggestions; offline heuristics work without a model. Review each screenshot, resolve measured blockers, document considered tradeoffs and recapture after revisions. Specification vision review compares the prototype with the approved direction at matching widths. Capture evidence and review are hash-bound. New projects using required art direction require the critic; existing projects opt in with critic-enable. See [Rendered Design Critic](docs/design-critic.md) for setup, privacy, evidence retention and limitations.

## v1.6 Art Direction and Composition

After preparing and reviewing reference evidence, use:

```sh
designflow art-plan
designflow art-init --brand-color '#526b58' # omit the flag if no brand accent is prescribed
designflow art-check
designflow studio
```

The offline engine generates original profile-ranked composition plans, semantic contrast-checked light/warm/dark palettes, typography scales, mobile region order, spacing, radius and imagery strategies. Complete the draft evidence, adapt it to real product needs, render each direction and link its artConcept. The gate checks distinct structural plans and binds the art board; specification tokens must preserve the selected concept or document precise refinements for human review. Studio displays each concept and its colors. These are planning aids, not automated aesthetic approval. New projects require this by default; existing ones opt in using art-init. See [Art Direction](docs/art-direction.md).

## v1.5 Visual Reference Intelligence

New projects require reference evidence by default. After completing the brief and product research, use:

```sh
designflow reference-discover --profile civic-tech --query "multilingual service directory"
designflow reference-plan --query "service search and information hierarchy"
designflow reference-init --query "service search and information hierarchy"
designflow reference-check
designflow studio
```

The 23-source curated catalog ranks by product profile and topic, diversifies publishers, and separates primary guidance from discovery directories. Complete the draft reference-board.json with actual date, observed principle, project application and original departure; each candidate direction must cite reviewed reference IDs. Optional authorized local reference images are checksum-bound. The direction gate requires complete evidence, including original synthesis, and binds the board to the reviewed artifacts. Existing projects remain compatible until reference-init activates the board. See [Reference Intelligence](docs/reference-intelligence.md).

## v1.4 Visual Quality Engine

After a successful browser audit and reviewed implementation approval, generate a content-addressed candidate with `designflow visual-baseline`. Independently review and pin its ID in trusted CI with DESIGNFLOW_VISUAL_BASELINE_SHA. Rerun browser-audit and `designflow visual-check --require-visual` to compare new captures and generate difference maps. Use `designflow visual-analyze` for rendered color, typography, composition, and declared component consistency findings even before baseline creation. Studio shows the latest matching regression report. See [Visual Quality Engine](docs/visual-quality.md).

## v1.3.1 Trust and reliability

Standard approvals now explicitly report recorded-only assurance. For production, provision independently managed Ed25519 reviewer keys and an external trust policy, then use detached signed approvals. New projects use portable v2 hashes and evidence manifests; existing projects can opt in using designflow harden. Missing screenshots still fail verification, including when stored outside Git. See [trust and evidence guide](docs/trust-and-evidence.md) and [consumer CI](docs/ci.md). Node.js 22+ is supported; MIT licence.

## v1.3 Visual Design Studio

```sh
cd /path/to/your/project
designflow studio
# Open http://127.0.0.1:4180
```

Compare design alternatives at mobile, tablet and desktop widths; review the chosen prototype, tokens, anti-slop findings and browser QA screenshots; record notes and revision requests. The Studio prepares a hash-bound terminal approval command only when validation and prior gates are satisfied. The human confirms in the terminal; Studio never writes approvals. Existing initialized projects can use Studio without changing their design artifacts. See [Studio guide](docs/studio.md).

## v1.2 agent skills and external MCP integrations

New projects include 12 original portable skills under .designflow/skills. Activate native skill discovery in a particular host only when desired:

```sh
designflow skills
designflow skill designflow-art-direction
designflow install-skills --host codex
designflow install-skills --host claude
designflow skill-status --host all
designflow plan direction
```

A provider catalog of 20 entries distinguishes local tools, MCP servers, manual MCP setups, design references and external skills. Eight have static reviewable MCP config adapters. Other providers require their own setup. Examples:

```sh
designflow providers
designflow provider figma
designflow mcp-config figma --host claude
designflow mcp-config playwright --host codex
designflow mcp-config designflow --host cursor
designflow provider-status --host claude
```

Copy only approved snippets into the relevant host configuration; the generator does not modify config, download packages, launch servers or connect accounts. Npm providers use exact catalog versions; review provenance, versions, licensing and provider docs before running. The native DesignFlow MCP accepts an explicit --project path and remains read-only. See [agent and provider guide](docs/agents-and-providers.md).

## Install in any project

Requires Node.js 22+. No service or API key; the package includes pinned PNG and pixel-diff dependencies. This repository is not published to npm; install from GitHub or clone and install the local directory.

```sh
npm install -g github:alaminmagaga/designflow
cd /path/to/your/project
designflow init --name "My Product" --mode greenfield --profile general
```

Or use `npm install --save-dev github:alaminmagaga/designflow` and prefix commands with `npx`. For reproducible installs pin a reviewed commit SHA. Commit the generated .designflow configuration and artifacts if appropriate; avoid sensitive research, real personal data and credentials. Existing AGENTS.md and CLAUDE.md are preserved and receive an appended instruction.

**Give your coding agent this instruction:**

> Read .designflow/AGENT.md, WORKFLOW.md, ANTI-SLOP.md and DESIGN-INTELLIGENCE.md. Inspect my repository and complete the research and brief. Build and review a source-backed reference board using designflow reference-init and reference-check. Generate and review a structured art board using designflow art-init, then render three genuinely distinct visual directions as responsive local HTML previews, capture and critique the actual alternatives using critic-capture direction, run the quality checks and present them for my selection. Stop before production implementation. Do not approve anything on my behalf.

## Workflow

1. Set the intended production UI sourcePaths (e.g. ["src", "public/styles.css"]) in .designflow/config.json before first approval. Narrow paths to actual UI source; do not include dependencies or the whole repo. Paths can be created during implementation.
2. Agent completes brief/research/references and creative-brief.json, then runs reference-init and completes the structured board (required by default for new projects), then runs art-init and completes the art board before creating directions/<slug>/index.html, rationale.md and direction.json for each of at least 3 directions (quick-change permits one). Run designflow directions and designflow scan direction. Complete asset-init direction and review asset evidence when enabled. Capture and critique the previews with critic-capture direction, resolve findings and complete direction review evidence.
3. Run `designflow studio` (or `designflow preview`), inspect each desktop/mobile direction and compare tradeoffs. Run `designflow validate direction`. **You**, the human, run `designflow approve direction --reviewer "Your Name" --selected SLUG` and confirm the hash in your terminal.
4. Agent refines chosen direction, writes DESIGN.md, semantic tokens, flows, component inventory, plan, prototype/index.html and specification review. Complete the component contract with component-init and component-check specification when enabled. Complete asset-init specification and review asset evidence when enabled. Capture and critique the prototype with critic-capture specification. Review the polished prototype and run `designflow validate specification`, then `designflow approve specification --reviewer "Your Name"`.
5. Agent checks `designflow gate specification` before building production UI. Implement only the approved design.
6. Run project tests, install optional QA tooling below, review real screenshots and record keyboard/flows/manual checks in qa/manual.md. Fill implementation review and changes.md. Run `designflow browser-audit http://localhost:3000/` (include all representative local route URLs), `designflow audit`, and `designflow validate implementation`. Then human runs `designflow approve implementation --reviewer "Your Name"`.
7. `designflow gate implementation` checks final approval. Reject a stage with `designflow reject direction --reason "Needs clearer hierarchy"`; downstream approvals are invalidated. `designflow new-cycle` archives evidence for another feature or design iteration.

A new project gets:
- project brief, source-backed research and reference board
- visual directions and accepted prototype
- DESIGN.md, tokens, UX flows, component matrix and plan
- anti-slop rules and separate scored reviews
- human approval history, SHA-256 artifact binding, QA reports and archive
- AGENTS.md / CLAUDE.md cross-agent entry points

Modes: greenfield, brownfield, feature, redesign, quick-change, audit-only, design-only, extraction. Read the generated workflow for scope differences. Audit-only/extraction are discovery guidance; design-only blocks final implementation approval.

## Design intelligence (v1.1)

```sh
designflow profiles
designflow intelligence --profile civic-tech
designflow init --name "Community services" --profile civic-tech
# In an existing initialized project:
designflow upgrade --profile civic-tech
designflow intelligence
designflow directions
designflow scan direction
designflow scan specification
designflow scan implementation
```

Profiles: general, enterprise-saas, productivity, civic-tech, healthcare, climate-geospatial, data-analytics, education, ngo-institutional, mobile-low-bandwidth, ai-assistant. They provide design goals, composition, color and typography guidance, anti-patterns, required states, context-sensitive review thresholds and curated source links. No profile forces a specific visual aesthetic or copies a design system.

New projects receive a profile snapshot, design intelligence playbook, and a creative brief. Complete the creative brief and each direction's structured metadata; see [intelligence guide](docs/intelligence.md). Exact duplicate HTML plus local asset content and alternatives that differ only in declared palette fail review. A similar tag sequence is an advisory signal, not a visual similarity judgment. Human visual review remains essential.

Existing v1.0 projects keep their legacy workflow until explicitly upgraded. Upgrade installs or updates the profile snapshot and playbook, preserves previous research and designs, and makes changed approvals stale. Revalidate before continuing. Back up your project or commit changes before upgrading.

## Anti-slop engine

Ten visual review dimensions (identity, hierarchy, layout, color, typography, imagery, copy, interaction, accessibility, responsiveness). Each requires concrete evidence and a score out of 10. Default threshold 80/100; unresolved blockers fail validation. Human judgement and actual screenshots remain mandatory.

Specification and implementation validation also calculate contrast for explicitly declared semantic foreground/background token pairs (4.5:1 normal text; 3:1 large text). This does not check every rendered color combination.

The advanced source scanner includes 27 configured rule IDs and reports scope-specific metrics such as background values, palette complexity, stock color utilities, font families, gradients, literal spacing, card-like containers, token drift and motion. It flags raw colors, gradients, glow, generic copy, emojis, oversize headings, focus suppression, missing image alt, empty buttons, zoom restrictions and other patterns. The no-source guard is separate. Profile thresholds are heuristics, not universal aesthetics. Configure severities and specific reasoned exceptions in rules.json before review. Heuristics have false positives and false negatives; they do not determine originality or guarantee WCAG compliance.

## Browser QA

In the consuming project (Node 22.12+ is recommended for current axe development dependencies):

```sh
npm install -D playwright @axe-core/playwright
npx playwright install chromium
# run your normal local development server in another terminal
designflow browser-audit http://localhost:3000/ http://localhost:3000/dashboard
designflow audit
```

Browser runner requires fresh successful evidence for every audited page at all three widths. Removing or changing screenshots invalidates approval; rerun browser-audit and audit. It captures screenshots at 390, 768 and 1440px, checks page errors/HTTP failure, vertical-page horizontal overflow and WCAG 2.0/2.1 AA tagged axe checks. It blocks missing/stale/failed browser evidence. It does not perform authenticated scenario automation or visual regression comparisons; add project-specific Playwright tests, keyboard, screen reader and device testing. Local URLs only; use non-sensitive test accounts/data.

## MCP

Optional read-only stdio server with no external MCP service. Example host configuration (adjust paths to host documentation):

```json
{
  "mcpServers": {
    "designflow": {
      "command": "designflow-mcp",
      "args": ["--project", "/absolute/path/to/your/project"]
    }
  }
}
```

It exposes status, instructions, rubric review, stage-specific source scan, profile list, active intelligence, direction assessment, bundled skill list/content, provider catalog/details and stage plan. It cannot approve or write files. Use an explicit project argument to avoid relying on the MCP host's working directory. Third-party services are optional; see [integration registry](templates/INTEGRATIONS.md).

## Security and CI

Approval hashes detect changed evidence and source. Interactive confirmation is a convention, not strong authentication; a user or agent with write access could edit local files or simulate a terminal. Protect the default branch, require independent human PR reviews and trusted CI, protect policy and workflow files, and do not grant autonomous agents the human review role. See [CI guidance](docs/ci.md). This is a tool for design governance, not a sandbox, autonomous designer, or certified accessibility scanner.

## Develop

```sh
npm run check
npm pack --dry-run
# Optional browser integration test (Node 24 recommended)
npm ci
npx playwright install chromium --only-shell
npm run test:browser
```

The core is portable JavaScript (ES modules), with two pinned packages for image comparison. Optional browser packages are installed in the consuming project. The framework delegates visual generation to the user's coding/design agent, and works without a commercial design tool.

### Visual ambition
New CLI projects with required visual assets also require a per-direction visual ambition review (use `--ambition-mode required|optional` explicitly if needed). Existing projects can opt in with `designflow ambition-enable` before seeking approval again. After actual screenshot critique, `designflow ambition-init` creates the review; `designflow ambition-check` verifies it. The pipeline can prepare the draft automatically. Every direction needs a visual thesis, benchmark departure, tradeoff, purposeful imagery and visualization decisions, and four separately scored areas: identity, composition, visual language and expressive quality. Each needs 3/5 or more, with a total of at least 16/20. Asset references must match reviewed local visual assets when used; visualization markers must exist in the design HTML. Thoughtful omission is valid. Reviews bind to the direction digest and cycle; editing the design requires re-review. This structural gate cannot objectively establish aesthetics or replace independent human approval.

### Component-first architecture
See [component foundation](docs/component-foundation.md). The new foundation planner and gate choose a coherent ecosystem before direction approval, record actual per-direction component composition and registry provenance, and preserve existing stack and independent approval. Provides a read-only registry snapshot inspector, native MCP planning tools and original shadcn-compatible registry source items. No automatic package installation, migration or deployment.
