# Rendered design critic (v1.7)

DesignFlow evaluates screenshots before approving design direction or specification. This layer complements the static anti-slop scanner and implementation browser/axe/visual regression; it does not replace them. New projects using required art direction have this gate on by default. Existing projects opt in with `designflow critic-enable`, which changes configuration and requires new approval. At init, `--critic-mode optional` explicitly leaves the critic off; optional art mode defaults critic to optional as well.

## Local workflow (no model or API key required)

Install project-local Playwright and Chromium:

```sh
npm i -D playwright
npx playwright install chromium --only-shell
```

After completing the brief, research and structured art direction and building actual HTML options:

```sh
designflow critic-capture direction
designflow critic-check direction
designflow studio
```

The CLI outputs the capture directory under .designflow/critic/direction/<capture-id>. Every direction is captured at 390, 768 and 1440 CSS pixel viewport widths with deterministic viewport heights, reduced motion and device scale 1. The screenshot covers the first viewport, not the whole scrolling page. A bounded pixel sample measures coarse color concentration and edge density; a bounded rendered DOM sample measures hierarchy, text sizing, large rounded panels, shadows, gradients, overflow, visible broken images and blocked resources. Findings are prioritized and have concrete evidence plus suggested action; heuristics do not equate visual complexity with design quality.

Inspect every screenshot, scroll through every actual responsive preview, and check key user journeys. Fix real defects in HTML/CSS, then recapture. The prior run remains in the cycle for comparison:

```sh
designflow critic-history direction
designflow critic-capture direction
```

Complete the new run's review.json:
- For each screenshot set status to reviewed and add concrete notes grounded in that actual screenshot.
- Do not waive measured horizontal overflow or missing visible images: fix and recapture.
- For each remaining advisory finding, either fix and recapture or set decision to accepted-tradeoff with a substantive reason. There is intentionally no checkbox to claim a fix while retaining a screenshot that still shows it.
- Explain revisions or why none were needed in revisionSummary.

Run critic-check, validate direction and Studio. Only the human approves. After selection, build the specification and repeat with `critic-capture specification`. The latter binds the selected direction and its approval hash. Review the current prototype against that approved direction, including intentional refinements.

The gate verifies exact capture coverage, immutable capture manifest ID, screenshot checksums, input digest, current cycle and matching review. Edits to relevant research, design artifacts, config or assets make evidence stale. Critique evidence and PNG files are hash-bound into approval; retain the current run in the project for CI. Use fictional/sanitized data. Do not commit sensitive screenshots; keep private projects private, or do not activate this gate where screenshot retention is prohibited. Historical runs are not required by the gate. New-cycle archives the current evidence and removes it from the active workflow.

## Optional vision model: local Ollama

Install a compatible vision-capable model and run a trusted local Ollama service independently. The tool does not download models or install servers, and there is no paid API key requirement. Hardware, model licenses and performance depend on the selected model. Ollama's REST chat endpoint accepts base64 images and structured JSON: see [vision](https://docs.ollama.com/capabilities/vision), [structured outputs](https://docs.ollama.com/capabilities/structured-outputs) and [chat API](https://docs.ollama.com/api/chat).

After capture, explicitly choose your already-installed vision model:

```sh
designflow critic-ollama direction --model YOUR_LOCAL_VISION_MODEL
designflow critic-check direction
```

The command sends screenshots, a bounded subset of creative-brief context and a review prompt only to http://127.0.0.1:11434/api/chat, rejects redirects and cloud-named models, and validates the model response. For specification it sends the current prototype plus its corresponding approved direction screenshot. **Only use a trusted, verified offline service**: binding requests to loopback cannot prove that a local service will not forward them. No API calls are made during a normal local critique or MCP calls. The model provides observations and prioritized suggestions, not scores or approvals. It may hallucinate; inspect the real screenshots and never assume its claims are verified. Importing new vision observations resets the draft review.

## Optional external vision reviewer (agent/platform agnostic)

```sh
designflow critic-prompt direction > critique-plan.json
# Give the screenshots and per-image prompts to an authorized reviewer or vision-enabled agent.
# Ask for JSON following the importFormat and responseSchema.
designflow critic-import direction --file vision-review.json
designflow critic-check direction
```

The exported plan contains local paths and contextual prompts; it does not upload images. Explicitly authorize any external transfer, use sanitized screenshots/context, and observe provider privacy terms. The response covers every screenshot by name and includes notes and up to eight prioritized findings with category, severity, evidence and recommendation. No model is required. Import validates capture ID, coverage and schema but cannot establish reviewer identity or whether a real image was inspected. The native MCP exposes only read-only critic_check and critic_prompt.

## Limits and security

First-fold + DOM heuristics can miss below-fold issues, subjective aesthetic merit, interaction defects, inaccurate content and brand nuance. Browser capture allows only ordinary requests to the local preview origin, blocks WebSockets and service workers, and reports blocked requests. This is not a hardened browser sandbox; only render trusted project HTML. Use original local assets, not remote URLs. Use the existing full-page browser/axe audit and manual keyboard/interaction review for implementation. Approvals remain independent: no critic command writes approval state, and a critique pass is not a human or aesthetic certification. Use signed approval for stronger assurance.
