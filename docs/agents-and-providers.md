# DesignFlow v1.2 — Agent skills and external MCP provider setup

## Bundled skills
The package contains 12 original, standard-style SKILL.md directories. They are process instructions, not executable autonomous agents or third-party skill copies. Each names its purpose, artifact contract, stop conditions and relevant existing CLI checks.

| Skill | Stage |
|---|---|
| discovery, research, art-direction | Direction |
| assets | Direction, specification |
| design-system, accessible-ux, prototype | Specification |
| implementation, visual-qa | Implementation |
| anti-slop, review, integrations | All stages |

New init installs the portable copy under .designflow/skills. Existing projects can use designflow install-skills --host portable without changing their design profile. Explicit host setup copies the skills project-locally:

| Host | Directory |
|---|---|
| portable | .designflow/skills |
| codex | .agents/skills |
| claude | .claude/skills |
| cursor | .cursor/skills |
| all | all four directories |

The installer never overwrites existing files, including customized skills; matching hashes are reported as already installed. Review custom versions for policy conflicts. Symlinks/unsafe paths are refused. Reopen the host session and verify skill discovery; host discovery behavior varies. Codex/Claude project paths are documented by OpenAI and Claude; Cursor path is an intended project folder, not a guarantee of automatic discovery in every host version. Portable use works by directly instructing the agent to read the relevant skill. Stable approval logic remains in the framework, even if a host ignores a skill.

## Provider categories and generated setup

Use:
```sh
designflow providers [stage]
designflow provider ID
designflow plan direction
designflow mcp-config ID --host generic
designflow provider-status --host cursor
```

The catalog distinguishes:
- Native DesignFlow MCP and local HTML/QA. Local QA depends on deliberately installed Playwright and axe packages.
- Config-generating external MCP providers: Figma, Paper, DESIGNmd, shadcn, Untitled UI, Playwright, Chrome DevTools. The native DesignFlow MCP is also generated. Paper requires the official Paper Desktop/CLI. Figma may require OAuth and account access. Untitled UI provides free components and optional licensed PRO content. DESIGNmd search/browse is available without a key; keys and write operations are deliberately excluded from default setup.
- Manual MCP setup: Penpot, Stitch, Context7. Their environment, plugin or credential-specific setup follows the current official docs; no invented endpoints or keys.
- Reference websites/catalogs and external skills: use as research inputs after source/license review; they are not auto-installed integrations.

The catalog uses source-checked official MCP documentation and pinned package versions verified in the npm registry at implementation time. They are not security-certified or guaranteed current. Use --package-version X.Y.Z to produce a snippet with a different reviewed exact version; ranges and arbitrary shell strings are refused.

## Configure the host

The generator prints one config snippet, not an entire merged config, and never writes host settings. Merge the approved entry manually into existing host settings, preserving unrelated servers. Do not copy personal credentials into repo files.

- Codex: TOML entry for ~/.codex/config.toml or a trusted project-level configuration.
- Claude Code: JSON mcpServers entry for .mcp.json.
- Cursor: JSON mcpServers entry for .cursor/mcp.json.
- VS Code/Copilot: JSON servers entry for .vscode/mcp.json.
- Generic: JSON mcpServers fragment; follow actual host transport docs.

Example:
```sh
designflow mcp-config designflow --host codex
designflow mcp-config figma --host claude
designflow mcp-config playwright --host cursor
```

Read official docs linked by designflow provider, review package/version, and perform any host login/authorization yourself. Run the host's MCP tool discovery and check actual allowed tools. Do not infer connection success from the generator output or provider-status, which reads only project config presence and known IDs, never credentials. Codex project TOML is only detected, not parsed. Global configs are not inspected.

## Stage routing and guardrails

designflow plan direction/specification/implementation recommends skills and local fallbacks. It includes the active profile's curated design references and a coarse stack hint (root manifest only). React-focused registries are not automatically recommended for non-React projects; confirm actual frontend architecture. Optional providers remain suggestions, never dependencies. The local HTML representation is still required when using a visual design provider; browser QA evidence remains mandatory for production gate.

Do not let an external provider install code or edit production files before specification approval. For any external design read/write, authorize the exact account/file and avoid sensitive data. Use isolated browser contexts and trusted localhost for application QA. Chrome DevTools snippets opt out of usage statistics and CrUX performance query and select an isolated profile; Playwright snippets select isolated mode. These flags do not make a general browser safe or sandbox third-party tools. Review all operations. Returned commands must be inspected and explicitly authorized before use.

For provenance, document provider ID, operation, source link/date, licensing and relevant result in references/research, specification or changes/QA according to the stage. Do not mutate an earlier approved artifact without reapproval. Never report a provider as connected unless the host actually confirms live connectivity.

## Native MCP
The local server accepts `designflow-mcp --project /absolute/project/path`; all project reads use that root. It exposes 12 read-only tools, including bundled skills, catalog, provider details and stage plans. No write, install, host config editing, browser control or approval tools are exposed. It does not proxy external API calls.

## Sources
The catalog embeds official links, including:
- Figma remote server setup, Untitled UI MCP, shadcn MCP documentation.
- Microsoft Playwright MCP, Chrome DevTools MCP official repositories.
- Penpot, Paper, Google Stitch, DESIGNmd, Context7 official setup guidance.
- Agent Skills project installation paths: https://developers.openai.com/api/reference/cli and https://code.claude.com/docs/en/skills.

Free access and account limits can change; verify current terms. No third-party account is connected by this release.

## v1.2 local validation
- Core 31 tests passed on Node 20, 22 and 24; package install/init, skill copy, and generated configuration smoke checks passed.
- Live local Chromium/axe end-to-end regression passed on the representative civic directory.
- A separately installed, pinned Microsoft Playwright MCP 0.0.87 was smoke-tested against a disposable localhost page using isolated Chromium. MCP initialization and tools/list (25 tools) succeeded; browser_navigate returned an accessibility snapshot with the expected heading. No external account or production page was used.
- Reproduction: after separately reviewing/installing the exact external package in a temporary directory, run `npm run test:mcp-external -- /absolute/path/to/playwright-mcp`. Optionally set DESIGNFLOW_CHROMIUM_PATH. The test never installs a provider or connects accounts.
- Other external MCP configuration shapes and catalog entries were tested locally, not through live user accounts. Hosted GitHub Actions previously reported failure; the new run still requires verification.
