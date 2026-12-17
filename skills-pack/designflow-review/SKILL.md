---
name: designflow-review
description: "Present review evidence, stop at human gates and respond to requested revisions."
---

# Review

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Present direct visual previews/screenshots, relevant tradeoffs, test findings, limits and approval stage. Run validate for the stage; show the command the human can run with their reviewer name and direction slug where applicable. Never call approve, simulate terminal confirmation, edit state.json or weaken policy on behalf of user. If rejected, record requested changes using the documented reject workflow, revise affected artifacts and revalidate; do not treat approval of one stage as approval of all stages.
