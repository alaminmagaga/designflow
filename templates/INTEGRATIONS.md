# Free-first integrations (optional)
Core DesignFlow uses local HTML prototypes and Node.js; no account or API key is required. The agent is responsible for design generation and research. Use these providers only when available and allowed; verify current docs, licensing and pricing before use.

| Need | Options | How to use |
|---|---|---|
| Design references | https://designmd.app/ ; https://github.com/voltagent/awesome-design-md | Analyze selected design principles; author original DESIGN.md |
| Design tools | https://penpot.app/ ; https://www.figma.com/ ; https://stitch.withgoogle.com/ | Create visual alternatives, export reviewable HTML/assets or images |
| UI primitives | https://ui.shadcn.com/ ; https://flowbite.com/ ; https://www.heroui.com/ ; https://www.untitledui.com/ | Install only needed accessible primitives; restyle to original tokens |
| Component examples | https://magicui.design/ ; https://www.kibo-ui.com/ | Reference relevant patterns, avoid decorative overuse |
| Agent design skills | https://github.com/anthropics/skills ; https://impeccable.style/ ; https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | Inspect provenance, license and scripts; activate only if compatible |
| Browser QA | https://playwright.dev/ ; https://github.com/dequelabs/axe-core-npm | Local optional browser-audit command |
| Component QA | https://storybook.js.org/ | Optional component/state stories in consuming project |
| Accessibility | https://www.w3.org/WAI/WCAG22/quickref/ | Manual review alongside automated checks |

Do not auto-install remote MCP servers or fetch untrusted code. Add vetted providers using the host agent's documented MCP configuration. Figma, Paper, Stitch, Untitled UI, Superdesign or other hosted tools may have account, tier, region or capability limitations. This registry is guidance, not a claim of connected accounts or bundled integrations. Local fallback: build original responsive HTML/CSS, open designflow preview, capture screenshots with local browser tools.

## v1.2 provider manager
DesignFlow includes a curated provider catalog and skill pack. Use `designflow providers [stage]`, `designflow provider ID`, `designflow plan <stage>`, and `designflow mcp-config ID --host codex|claude|cursor|vscode|generic`. Generated snippets are printed only; review the pinned package, official docs, license and credentials before enabling manually. `designflow provider-status` reads project configuration names only and never establishes a live connection. Manual-MCP providers require their documented host-specific setup. No account is connected automatically.

The stage plan prefers native local HTML/QA, and suggests component registries based on a coarse root stack hint. Confirm actual frameworks and monorepo structure. Provider usage and asset/source provenance belong in research/references before direction approval or the relevant later stage's evidence; do not edit an approved earlier stage without reapproval.
