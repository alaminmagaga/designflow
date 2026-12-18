---
name: designflow-art-direction
description: "Create three distinct art directions with actual responsive visual artifacts."
---

# Art Direction

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Read the brief, active profile, DESIGN-INTELLIGENCE.md, research and reference board. Propose genuinely distinct approaches to layout, palette/surfaces, typography, density and visual anchor; retain equivalent core tasks. Create directions/<slug>/index.html, rationale.md, direction.json and local assets. Include realistic sample content (label fictional data). Run `designflow directions`, `designflow scan direction` and `designflow preview`; review actual desktop/mobile visual renderings and fill review evidence. Present alternatives with tradeoffs, then stop for human direction approval. Do not implement production code or self-approve.

## Art direction (v1.6)
Once reference evidence is ready, run designflow art-plan and art-init (optional --brand-color for an actual brand). Review and adapt every generated concept, fill rationale, tradeoffs and reviewNotes, mark reviewed, and link each direction.json to a distinct artConcept. Render the real concepts; check that layout and actual content differ, not merely color. Run art-check and visualize in Studio before stopping for human approval. For specification, carry selected semantic colors and heading/body typography into tokens.json or record exact from/to and substantive reason in tokens.artRefinements. Never silently alter approved art direction or claim that structural checks certify aesthetics.

## Rendered design critic (v1.7)
When enabled, run critic-capture direction and critic-capture specification before the corresponding human review. Inspect every actual screenshot at 390, 768 and 1440px plus the rest of the scrolling preview and interactions. Fix measured blockers and recapture; document concrete review notes and accepted advisory tradeoffs in the run review.json. Use critic-history to inspect prior revisions. Optional critic-prompt/import or explicitly authorized local critic-ollama can add vision observations; never invent evidence, send sensitive screenshots to unauthorized services, or interpret a model result as approval. Run critic-check then validate and Studio; stop for independent human approval.
