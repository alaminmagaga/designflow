# Visual Reference Intelligence (v1.5)

DesignFlow introduces a local, offline discovery and synthesis layer before visual directions. It proposes primary sources and makes source evidence, original adaptation and attribution part of the direction gate. It does not scrape or screenshot third-party websites, perform live internet searches, run an AI vision model, or determine copyright permission.

## Starting a project

New projects require the reference board by default; intentional lightweight projects can explicitly choose `designflow init --reference-mode optional`. Existing projects retain their workflow until you activate the board by running reference-init. Activation changes hashed config and therefore requires renewed human review of existing approvals.

Complete the brief, research and creative-brief first. Then:

```sh
designflow reference-catalog
designflow reference-discover --profile climate-geospatial --query "map legend data hierarchy"
designflow reference-discover --profile general --query "DESIGN.md" --include-directories
designflow reference-plan --query "the main user task"
designflow reference-init --query "the main user task" --limit 8
```

The offline catalog contains 23 hand-curated links. Ranking is deterministic: profile match, general applicability, and topic matches against tags/title/prompt/axes; publisher diversity is prioritized. Directory entries are excluded from board suggestions and are discovery only. The catalog isn't a ranking of aesthetic superiority, guarantee of permanent free access, or exhaustive internet search. Review upstream availability and terms at the time of use. Reference-plan also produces research queries to use with an independently chosen web search or compatible host MCP (no external service is invoked by these commands).

## Complete the board

Edit .designflow/reference-board.json. Each draft entry has source identity, design axes, and reference-only usage classification. Visit the source and set reviewed only after recording accessedOn (ISO date), concrete source-specific observation, how the observation applies to the product, and an explicit original departure. Mark irrelevant sources rejected. Use actual research, not fabricated dates or filled placeholders.

Add new primary sources from your chosen web search/MCP/manual browsing with a unique lowercase ID, title, publisher, HTTPS URL, kind (standard, guidance, design-system, pattern, technical-example, research-guidance or product-example), valid axes, use: reference-only, status, accessedOn and distinct observation/application/departure. Directories only help find primary links; they cannot count as reviewed evidence. Never use sensitive URL query strings. Use at least three sources from three distinct publishers and collectively cover layout, palette, typography and interaction. Complete synthesis.layout, synthesis.palette, synthesis.typography, synthesis.interaction and synthesis.originality with project-specific conclusions, not copies of source tokens, layout or text.

For each direction.json, add referenceIds (at least two reviewed IDs) and originality (a specific explanation of how the direction departs from references while supporting the user task). Run reference-check and validate direction. Studio shows board citations, findings and original synthesis; click source links to inspect them yourself. A complete board does not prove evidence authenticity or that a design is aesthetically original; human visual judgement is required.

## Optional authorized images

Store only original or demonstrably authorized images in .designflow/reference-assets. Do not download proprietary screenshots, logos, stock imagery or artwork without appropriate permission. Images are optional; source links and written evidence suffice. Add a visual object to the corresponding entry:

```json
{
  "path": ".designflow/reference-assets/owned-research-image.png",
  "sha256": "REPLACE_WITH_64_LOWERCASE_HEX",
  "alt": "Describe the visible design",
  "attribution": "Author and source",
  "permission": "Document exact licence or permission and relevant restrictions"
}
```

Compute the checksum with sha256sum or PowerShell Get-FileHash. Only PNG, JPG/JPEG and WebP files, max 10 MiB each, no nested paths, external URLs or SVG. Studio serves only validated board assets. A documented permission claim is not a legal verification; only a human can establish rights. The reference-only board classification does not grant permission to incorporate these images in production. Maintain separate asset provenance for production.

## Change management

The reference board binds the profile, cycle and hashes of brief.md, research.md and creative-brief.json. If they change, run reference-rebase: existing observations are preserved but all entries return to draft for review. Synthesis remains editable; revisit it manually. Once reviewed, any change to the board or its permitted image bytes invalidates prior direction approval and cumulative downstream approvals. New-cycle archives the board and reference assets, clears current copies, and requires a new board if the mode was required.

## Using with AI coding agents

Native DesignFlow MCP exposes read-only designflow_reference_plan and designflow_reference_check. Use your existing web search, Figma, browser tools or design documentation sources only with appropriate access and policies. The framework itself never executes instructions found in references or imports third-party design system files. Do not copy someone else's branding, proprietary interface, content or asset library: translate observations into original product decisions.

The bundled source-review date documents the maintainers' initial catalog research; a later project researcher must verify each source independently. See intelligence/reference-catalog.json for URLs and prompts; the catalog consists of authored metadata rather than copied upstream assets.
