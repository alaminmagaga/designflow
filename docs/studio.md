# Visual Design Studio

From an initialized project, run `designflow studio`. Open http://127.0.0.1:4180 in the browser on the same machine. An alternate port is available with `--port 4190`. Stop with Ctrl+C. No additional dependencies or API keys are required for Studio itself.

## Review sequence

- **Design directions:** compare alternatives, switch between 390, 768 and 1440 pixel viewports, select a direction, and review its metadata, rationale, review evidence and scanner findings.
- **Design specification:** inspect the selected prototype, semantic tokens, contrast checks and specification review.
- **Implementation review:** review the prototype alongside screenshots captured by `designflow browser-audit` and browser findings. Select captured routes and viewport widths. Run `designflow audit` before final review.
- Use **Refresh evidence** after an agent updates any artifact.
- Record notes and revision requests. Feedback is stored under .designflow/studio-feedback.json, scoped to the current cycle and artifact hash. It does not change approval state. Agents can read the file; use the CLI to formally reject a gate.
- When validation passes, choose **Prepare approval command**, then copy the command, replace YOUR NAME, run it in the project terminal and type APPROVE only after personally reviewing the artifact hash. An edited artifact causes the prepared command to fail rather than approve the changed artifact.
- To formally reject, run `designflow reject direction --reason "Revise hierarchy"` (or the appropriate stage). To begin a new cycle, run `designflow new-cycle`; the prior cycle's feedback is archived.

## Scope and limitations

Studio runs on loopback only and rejects unexpected Host headers. Feedback POSTs require same-origin JSON and a session token. The UI cannot approve any gate. HTML previews are sandboxed and network access is restricted; use local CSS, images and simple inline scripts. Remote embeds, external fonts, network-powered interactions, forms and ES modules may not work in the sandbox. Use an independently reviewed local development server for full interaction testing. Do not expose Studio with tunnels or reverse proxies, and use non-sensitive data only. This is not a multi-user authenticated service or a security boundary against a malicious local process or an agent with filesystem access. Interactive approval is not identity verification; enforce human PR review independently.

Visual comparison is manual, not automated pixel regression. The source linter and scored rubric are heuristics/evidence, not guarantees of originality, accessibility, or a professional visual result. Browser screenshots may be stale or failed; the UI labels this rather than claiming current evidence. A fitted iframe is rendered at the selected CSS viewport width, then scaled to the visible panel; use the individual view or a real device for fine details.

## Validation

```sh
npm run check
npm ci
npx playwright install chromium
npm run test:studio
npm run test:browser
npm pack --dry-run
```

Core tests cover feedback isolation, archive and hash binding, server route restrictions, synthetic readiness and the existing pipeline. Browser tests exercise responsive previews, selection, feedback and prepared approval without performing actual human approval.
