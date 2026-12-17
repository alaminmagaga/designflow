# Art direction and composition (v1.6)

DesignFlow creates draft creative options before coding a production UI. It is an offline planning engine, not an AI art director, screenshot judge, brand generator or automatic accessibility certification.

## Workflow

1. Complete actual audience, task, content, brand constraints and research in the brief and creative brief. Inspect the reference sources and write the synthesis. For new projects with required reference evidence, art-init checks the reference board without requiring completed direction prototypes.
2. Run `designflow art-plan` to inspect draft options without writing; use `--brand-color '#526b58'` if a real brand accent is prescribed. Run `designflow art-init` with that same optional flag to write .designflow/art-direction.json. No network or API key is needed.
3. Adapt each concept to the evidence. The 11 original composition patterns cover task directories, editorial narratives, operational workspaces, maps, timelines, forms, learning and assistant workflows. Profile matching determines initial pattern order. Palette roles are generated reproducibly from the project name/profile; explore light, warm-neutral and dark treatments. A supplied accent is kept exact; choose accessible foregrounds rather than assuming it works on every surface. Do not force dark mode or an arbitrary palette if the audience/brand demands otherwise; edit the generated options deliberately. The current gate requires at least two canvas treatments for multiple concepts.
4. For each concept, specify title, rationale, tradeoffs and reviewNotes with concrete product evidence. Review real content and language coverage, layout regions and mobile reading order, semantic palettes, type hierarchy, density, imagery and spacing. Change status to reviewed only after the planning evidence is reviewed. This is not the independent human approval.
5. Build genuinely different local responsive direction previews. Set each direction.json artConcept to its one unique concept ID, e.g. concept-1. Include existing referenceIds and originality evidence when required. Each concept gets one actual direction. Run art-check, directions, scan direction and validate direction. Use Studio to compare the rendered alternatives and planned palettes before stopping for the human's selection.
6. After human approval, carry the selected palette roles and typography heading/body into tokens.json. Intentional changes must specify exact from/to and reason in tokens.artRefinements; they are part of the specification for human review. Example:

```json
{
  "artRefinements": {
    "colors.accent": {
      "from": "#526b58",
      "to": "#435b49",
      "reason": "Slightly darker approved brand shade improves control readability."
    }
  }
}
```

Keep the other necessary tokens and contrastPairs. Recheck actual rendered UI, keyboard focus, control boundaries, disabled states, interactive backgrounds, responsive behavior and brand compliance. The planned palette checks normal text, muted text and links on canvas/surface/surfaceAlt at 4.5:1; focus color against those surfaces at 3:1; and accentText on accent at 4.5:1. Border contrast is contextual and is not certified by this check. Tokens being present does not prove CSS actually uses them; visually compare previews and run browser QA.

## Compatibility and trust

New projects default to mandatory art direction when references are required. Existing projects opt in via art-init (which changes config and invalidates existing approvals); upgrade intelligence first if necessary. Explicit `--art-mode optional` is available for projects that already have a design system or have narrowly scoped work, subject to the other gates. Optional reference mode defaults art to optional unless explicitly set to required. Research/brief/profile/reference board edits invalidate the plan; re-review references, then art-rebase preserves notes as drafts. new-cycle archives the board. The two MCP tools art_plan and art_check are read-only.

Structural checks cannot prove the quality of aesthetic judgments, text describing evidence, fidelity of the actual layout, or the motivation of a reviewer. The human must review previews and the specification; use independent signed approvals for stronger assurance.
