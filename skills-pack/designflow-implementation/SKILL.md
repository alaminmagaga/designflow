---
name: designflow-implementation
description: "Implement the approved UI with stack-appropriate components and tokens."
---

# Implementation

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Check `designflow gate specification` before editing production; stop in audit-only, extraction or design-only scope. Follow implementation-plan.md and approved tokens, routes, component variants and UX states. Inspect registry package identity, license and scripts; add only necessary dependencies and get user approval for externally consequential changes. Keep existing functionality and tests. Do not replace design with a provider default. Record changes/deviations and obtain new approval when design changes materially.

## Component intelligence (v1.8)
Use component-plan to inspect compatible native/headless/styled/source-copy strategies and confirm actual stack. When enabled, after direction approval create component-init, review library releases/licenses, specify variants/states, actual semantic tokens, keyboard/responsive behavior and product-specific styling. Add stable data-designflow-component and optional data-designflow-variant markers in prototype and implementation. Run component-check specification before prototype critique and human approval; do not install production packages until approved. After browser-audit run component-check implementation and resolve coverage or variant blockers. For manual scenarios or measured style differences, record actual evidence in qa/component-review.json bound to current browserDigest. Never invent provenance, tests, or self-approve.

## Visual asset intelligence (v1.9)
When enabled, use asset-plan for contextual imagery and sources, asset-init direction after creating direction folders, and asset-init specification after actual direction approval. Record actual creator, origin, permission, rights, attribution, visual purpose, alt and local file checksums; generated visuals need actual generator, prompt and disclosure. Imagery-free designs are valid with concrete rationale. Mark file-based images with data-designflow-asset, register all responsive variants, and verify asset-check before critic capture and human review. No unapproved uploads, automatic download, fake provenance or copied branding. Optional asset-optimize needs a trusted project-local Sharp installation and never overwrites originals; review derivatives. After browser-audit, asset-check implementation verifies observed local image bytes, markers, alt and scoped source. Review visual relevance and dynamic/inline assets manually.
