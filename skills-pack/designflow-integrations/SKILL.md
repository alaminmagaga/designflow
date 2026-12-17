---
name: designflow-integrations
description: "Select and verify optional design providers without auto-installing external code."
---

# Integrations

Read the target project .designflow/AGENT.md and WORKFLOW.md first. Local project approval gates take precedence over this skill.

Run `designflow providers`, `designflow plan <stage>` and inspect a provider with `designflow provider <id>`. Only connect the minimal necessary vetted tool. Generate a reviewed snippet with `designflow mcp-config <id> --host <host>` for supported providers. Do not automatically run npx, modify host MCP configuration, use credentials from project files, or authorize accounts. The user decides whether to enable provider and grant access. Check the host's actual tool list after authorization and record provider, operation, source/date and output provenance in stage evidence. Use built-in local preview, local HTML and browser audit if unavailable. Never infer a live connection from a catalog or config file.
