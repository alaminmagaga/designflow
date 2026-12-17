---
name: designflow-visual-qa
description: "Run rendered UI QA, accessibility checks and task interaction tests."
---

# Visual Qa

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Use authorized local test data and representative localhost routes. Run project tests, `designflow browser-audit <local-url>`, `designflow scan implementation` and `designflow audit`. Inspect actual screenshots at the required widths and manually exercise keyboard, error, loading and responsive behavior. Use optional browser MCP in an isolated session; do not attach to private browsing sessions. Record real results, limitations, manual QA and changes. Clear blockers, then request human implementation approval.
