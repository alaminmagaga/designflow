---
name: designflow-design-system
description: "Translate the selected design direction into semantic tokens and component specifications."
---

# Design System

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Verify direction approval with `designflow gate direction`. Refine only the selected direction. Write DESIGN.md, tokens.json and components.md including surface, background, text, accent and semantic states; document typography, responsive layout, spacing, radii, motion and interaction variants. Define actual opaque contrast pairs and use tokenized values. Keep project stack and prior brand constraints. Use optional registries to inspect primitives only; do not install production components before specification approval. Validate specification and present actual prototype for human review.

## Component intelligence (v1.8)
Use component-plan to inspect compatible native/headless/styled/source-copy strategies and confirm actual stack. When enabled, after direction approval create component-init, review library releases/licenses, specify variants/states, actual semantic tokens, keyboard/responsive behavior and product-specific styling. Add stable data-designflow-component and optional data-designflow-variant markers in prototype and implementation. Run component-check specification before prototype critique and human approval; do not install production packages until approved. After browser-audit run component-check implementation and resolve coverage or variant blockers. For manual scenarios or measured style differences, record actual evidence in qa/component-review.json bound to current browserDigest. Never invent provenance, tests, or self-approve.
