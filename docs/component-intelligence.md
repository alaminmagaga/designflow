# Component intelligence (v1.8)

DesignFlow recommends component strategies based on the real project stack and requirements, then enforces a reviewable component contract. It is not an automated installer, package security scanner, legal certification, or UI copying tool.

## Discovery and selection

```sh
designflow component-catalog
designflow component-plan --stack html --style bootstrap --needs navigation,table,field,button
designflow component-plan --stack react --style tailwind --needs dialog,combobox,table
```

Detection uses root package.json dependency names, manage.py and index.html hints. A nested web app may specify --manifest-path apps/web/package.json. Confirm the actual stack and styling system rather than trusting detection blindly; frameworks can coexist, Django may use React, and CDN dependencies may not be listed in package.json. Choose web stack html, react, vue, svelte or angular, and style tailwind, bootstrap, custom or unknown. Native mobile frameworks are outside the v1.8 web catalog.

Candidates are filtered by stack/style compatibility and ranked by requested pattern coverage, already declared dependencies and preference for reusable unstyled behavior or native HTML. Native HTML is always a defensible option, not an instruction to build all complex widgets from scratch. Do not add a dependency just to obtain a default appearance. For Django templates, prioritize native HTML and existing CSS (Bootstrap or Tailwind), progressive enhancement, and test necessary JS. For React/Vue/Svelte consider unstyled primitives where appropriate. Review package peer dependencies, security, maintenance, accessibility behavior, exact release, and license before use; do not install packages until user-approved implementation.

The original component catalog included Bootstrap, shadcn/ui, Radix Primitives, React Aria Components, Headless UI, Material UI core, Reka UI, Bits UI, Flowbite open-source core and daisyUI. The expanded contract catalog adds Base UI, Recharts, ECharts, Lucide React and Motion core; see component-foundation.md for discovery-only sources and paid-item restrictions. Registry entries link their upstream source and docs, name upstream core license and distinguish headless, styled and source-copy adoption. These are catalog snapshots, not guarantees about a particular release or paid add-on. PrimeVue is not recommended for new projects in this catalog because its [upstream repository](https://github.com/primefaces/primevue) reports security-only maintenance and migration to PrimeUI. Existing MIT releases are not invalidated by that announcement. For keyboard/semantic patterns consult the [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/). Prefer native semantics to unnecessary ARIA. Upstream accessibility claims do not certify your app.

## Enable before the direction gate

New projects requiring the critic also require components by default. Existing projects run `designflow component-enable` before direction approval. Changing config invalidates earlier approvals; do not bypass the gate. Optional mode can be selected explicitly at init with --component-mode optional; optional critic mode defaults component mode to optional.

After actual direction approval, complete the specification tokens and create the draft:

```sh
designflow component-init --stack html --style bootstrap --needs button,field,table
```

This creates .designflow/component-contract.json with native-first draft components, not installed code. Edit the inventory to represent the actual product and use cases. Remove irrelevant proposed patterns and add relevant components. The contract is bound to the current cycle and selected direction approval hash. If the selected direction changes, run component-rebase and review each component again.

### Library adoption

For native, complete reason and licenseEvidence describing original project-owned code. For an external library add a record like this (illustrative version, not a current release recommendation):

```json
{
  "id": "bootstrap",
  "adoption": "package",
  "package": "bootstrap",
  "version": "5.3.3",
  "license": "MIT",
  "licenseUrl": "https://github.com/twbs/bootstrap/blob/v5.3.3/LICENSE",
  "licenseEvidence": "Record the actual pinned release license inspection and any required notices.",
  "reason": "Keep the existing framework and customize its controls to the approved product identity."
}
```

Use package adoption for a known package with an exact reviewed semantic version. Implementation verifies that the selected package is declared and that either its exact manifest version or npm lock resolution matches. The implementation gate hashes the manifest and npm lock if present. Include them in sourcePaths too so browser evidence tracks dependency changes. Other lock managers should use an exact manifest version; this check does not inspect runtime installation or independently audit all transitive licenses. Vendored/source-copy adoption uses package:null and exact release or commit, with actual provenance and local copies retained; review every registry item, dependency and asset separately. Library records are restricted to the curated catalog; if a necessary library is unsupported, use a deliberately optional component gate or extend the catalog in a reviewed release, not a falsely labeled native component. More than one external library requires a concrete mixing rationale.

### Component specification

For each component:
- Use a unique kebab-case id, a supported pattern and an actual reviewed library.
- Supply real use, semantic accessibility, keyboard interaction, mobile behavior, visual adaptation, implementation mapping and concrete state descriptions. Each pattern defines a tailored state list; explain legitimate non-applicability rather than inventing behavior.
- Declare variants including default. Map at least two existing semantic token paths, including a color role, e.g. colors.text and spacing.m.
- Define product-specific styling. Describe how surfaces, hierarchy, type, density, focus, spacing and borders depart from generic defaults. Mark reviewed only after inspecting evidence.
- Set coverage to initial for a component visible in representative initial views; for hidden interactive states use manual and provide a specific manualScenario. At least one component must have initial coverage.
- Use stable markers in the prototype and production app:

```html
<button data-designflow-component="search-action" data-designflow-variant="default">
  Search services
</button>
```

Initial coverage requires a marker in static local prototype HTML and a visible rendered component sample in at least one representative implementation browser capture. Unknown IDs or variants fail the gate. Manual coverage is for components such as dialogs that open only after interaction; it is not a way to omit real implementation. Test the scenario and record current evidence.

Run component-check specification, capture critic specification if enabled, and validate specification. Studio presents the contract, choice and issues. Human approval remains required before production changes.

## Implementation review

Run browser-audit with representative routes. The implementation check consumes verified rendered metrics:
- missing initial markers, unknown components or unknown variants are blockers;
- same ID and variant at the same width with differing computed style requires resolution or explicit rationale;
- differences between declared variants are allowed. State/semantic/raster variations may be intentional, so exact computed style is not an aesthetic verdict.
- manual interaction scenarios require evidence from actual testing.

When needed, create .designflow/qa/component-review.json, using the digest printed by evidence-status:

```json
{
  "version": 1,
  "browserDigest": "CURRENT_VERIFIED_EVIDENCE_DIGEST",
  "scenarios": [
    {"id": "confirmation-dialog", "result": "pass", "evidence": "Explain actual keyboard opening, focus movement, dismissal and recovery tests."}
  ],
  "styleExceptions": [
    {"finding": "Review computed style differences: search-action/default at 390px", "reason": "Explain why the measured difference is intentional or revise the component."}
  ]
}
```

Then run component-check implementation, audit, validate implementation, and human approval. The contract and necessary review evidence are hash-bound. A new cycle archives the contract and starts a new inventory. MCP catalog, plan and check are read-only, and never install anything.

## Limits

Static marker detection is not a complete HTML parser, and rendered metrics are bounded samples of visible elements. They cannot discover every unmarked component, guarantee correctness, prove that a library's code is actually used, compare all interaction states, or certify design originality. License evidence is a declaration for human review, not independent legal or provenance verification. The checker reports inconsistent sampled component styles, not every token violation; continue using the anti-slop scanner, art direction, critic, visual QA, axe, keyboard tests and independent approval.
