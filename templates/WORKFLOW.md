# Workflow and approval gates

| Gate | Evidence | Human decision |
|---|---|---|
| direction | brief, research, references, 3 distinct prototypes and rationales, direction rubric | choose one direction |
| specification | selected polished prototype, DESIGN.md, tokens, UX flows, components, implementation plan, rubric | approve exact visual specification |
| implementation | scoped source, changes log, browser images/axe, manual QA, audit report, rubric | accept or request revision |

Start with designflow init. Set .designflow/config.json sourcePaths to the intended implementation files or directories (e.g. ["src","public/styles.css"]); paths can be created later. In tokens.json define actual opaque six-digit colors and contrastPairs (e.g. [{"foreground":"text","background":"surface"}]); validate checks 4.5:1 for normal text or 3:1 when largeText is true. Also test rendered UI with axe. Configuration and rules are hash-bound; changing them invalidates all earlier gates. Open designflow preview; it serves only the directions and prototype on loopback. Keep assets beside prototypes. Each review is a separate JSON file with 10 criteria rated 0–10 and factual evidence; remove blockers only when resolved. No reviewer score substitutes for human visual judgement.

Commands: validate direction; approve direction --reviewer NAME --selected SLUG; validate specification; approve specification --reviewer NAME; gate specification; browser-audit http://localhost:3000/; audit; validate implementation; approve implementation --reviewer NAME; gate implementation.

For greenfield design every first-order workflow; brownfield inventory existing patterns and prioritize consistency; feature focus on impacted screens; redesign map retained functionality and migration; quick-change permits one direction; design-only stop at specification; audit-only and extraction are analysis modes, no production implementation by default. For audit-only, inventory existing UI and review evidence without treating it as a certified delivery gate. Extraction distills existing design tokens and components into the spec and must use original/licensed assets. Modes set guidance, not a sandbox.

Local hashes detect edits, not identities: anyone with filesystem access can forge state, code or policy. Human reviewers should inspect actual artifacts; enforce trusted required CI checks and human PR reviews in GitHub branch rules. No agent should write state.json directly. Approve only after visual review, not by copying approval text into chat.
