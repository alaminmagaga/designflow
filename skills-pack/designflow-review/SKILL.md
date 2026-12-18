---
name: designflow-review
description: "Present review evidence, stop at human gates and respond to requested revisions."
---

# Review

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Present direct visual previews/screenshots, relevant tradeoffs, test findings, limits and approval stage. Run validate for the stage; show the command the human can run with their reviewer name and direction slug where applicable. Never call approve, simulate terminal confirmation, edit state.json or weaken policy on behalf of user. If rejected, record requested changes using the documented reject workflow, revise affected artifacts and revalidate; do not treat approval of one stage as approval of all stages.

## Rendered design critic (v1.7)
When enabled, run critic-capture direction and critic-capture specification before the corresponding human review. Inspect every actual screenshot at 390, 768 and 1440px plus the rest of the scrolling preview and interactions. Fix measured blockers and recapture; document concrete review notes and accepted advisory tradeoffs in the run review.json. Use critic-history to inspect prior revisions. Optional critic-prompt/import or explicitly authorized local critic-ollama can add vision observations; never invent evidence, send sensitive screenshots to unauthorized services, or interpret a model result as approval. Run critic-check then validate and Studio; stop for independent human approval.
