# DesignFlow v1.1 — Advanced anti-slop and design intelligence

## Scope

Design intelligence contains original product-profile guidance, a playbook and a curated reference catalogue. It is not a remote model, automated image generator, visual classifier, or a catalogue of copied proprietary designs. It strengthens the upstream brief and direction gate, and surfaces explainable downstream warning signals.

## Start

```sh
designflow profiles
designflow intelligence --profile enterprise-saas
designflow init --name "Example product" --profile enterprise-saas
```

Use the profile closest to the user's task. Enterprise, civic, health, education and other contexts differ in required evidence and sensible density, color and interaction defaults. All must meet the user's brand and accessibility needs. Each initialized project gets intelligence.json (profile snapshot and source links), DESIGN-INTELLIGENCE.md (playbook), creative-brief.json (fillable), and existing workflow files. No external service is required.

## Creative brief

Every text field must contain concrete, project-specific evidence. The minimum length is only a completeness heuristic, never proof of quality. For each required state from intelligence.json include a status of planned or not-applicable and an evidence string explaining the actual design or reason for omission. Example state: {"status":"planned","evidence":"Show cached directory and last sync label during connectivity loss."}. Include actual brief, research, source URLs, asset provenance and user flows in existing files.

## Direction evidence

Each direction folder contains index.html, rationale.md, direction.json, and local styles/assets. See [metadata example](../intelligence/direction-example.json). The direction gate checks at least the configured number, complete creative evidence, complete metadata, exact duplicate normalized HTML plus local asset bytes, and differences on at least three axes including layout. The metadata is self-reported and cannot prove actual visual difference. Similar tag sequences generate warnings only; separate CSS may create truly different layouts using identical semantic markup.

```sh
designflow directions
designflow scan direction
designflow preview
designflow validate direction
```

Use screenshots at target viewports, examine the same task in each option, and evaluate the existing ten-category review and profile guidance before human selection.

## Advanced anti-slop rules

- Color: raw literal values, stock Tailwind color utilities, gradient uses and common blue/purple gradient classes, explicit palette complexity, literal colors missing from declared tokens. Scope metrics include explicit backgrounds and semantic CSS-variable background values.
- Composition: common card-class repetition, large radii, stacked decorative effects and excessive gradients.
- Type: explicit font-family count per scope, oversized heading utility classes.
- Spacing: arbitrary utility values and many explicit pixel spacing values.
- Voice: generic slogans, labels, decorative claims, ambiguous action copy and emoji cues.
- Interaction: recognizable CSS animation/transition without recognizable reduced-motion strategy.
- Accessibility: missing img alt attributes, unnamed empty buttons, suppressed outline, zoom-restricting viewport directives, autoplay media.

All are static regex heuristics, not CSS parsing, DOM inspection or WCAG conformance tests. For example, CSS variables and framework-generated class names may make counts incomplete; a legitimate map or editorial page can trigger warnings. The literal-color check compares only supported opaque hex-style values; it does not resolve cascade, aliases, CSS variables, dark mode or computed styles. Individual warnings are not definitive judgments. New projects default to warnings for style patterns and blockers for missing image alt, empty buttons and zoom restriction. No-source is a separate blocker. Override thresholds in rules.json limits only with design rationale; explicit line-specific exceptions are reported as waivers. Existing rules retain their explicit severity overrides.

## Existing projects

Install the new version and run designflow upgrade --profile ID. The command writes the profile snapshot and playbook, creates the creative brief if absent and appends the instruction marker if absent. It does not delete approved prototypes or rewrite research. Prior approvals become stale when the bound configuration or evidence changes. Existing project rules remain; any legacy maxFontFamilies setting is migrated as a limit. Before upgrading, commit project changes. Refill profile states and direction metadata; revalidate and obtain actual human approval. Legacy projects can continue with their old contract before upgrade; legacy scanner behavior does not automatically turn new heuristics on.

## Sources

The reference catalogue links official W3C WCAG, GOV.UK, USWDS, NHS design principles, Microsoft HAX, DTCG, IBM Carbon color/type/spacing, and Nielsen Norman Group usability guidance. These are starting points, not copied assets or a claim of endorsement, integration or regulatory conformance. DesignFlow's flat token format is not full DTCG. Recheck links and licensing before reuse.

## Remaining work

Rendered screenshot comparison, automatic computed-style extraction, visual similarity classification, product-specific design memory, hosted MCP integrations, and the visual approval studio are separate follow-up work. Keep real user research and manual accessibility testing in the process.
