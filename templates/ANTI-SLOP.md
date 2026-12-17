# Anti-slop design standard
Good design is authored for its audience and task, not determined by a trendy style. Avoid universal bans: deliberate exceptions must cite a product reason, exact location and reviewer agreement.

- Color: choose a brand-specific neutral or tinted background, semantic surfaces, restrained accent, distinct state colors, accessible text contrast. Do not default to purple/blue gradients, glowing dark navy, or cream/terracotta without cause. Test the actual foreground/background pairs; never rely on color alone.
- Typography: define purposeful hierarchy, reading measure, density, local-language glyph coverage, and fallbacks. Use a limited type system, not the same oversized display heading on every page.
- Layout: avoid identical rounded cards everywhere, nested cards, generic hero + three features, centered everything, excessive whitespace and ornamental dividers. Use task hierarchy, alignment, grids, lists or tables when appropriate. Deliberate asymmetry or editorial rhythm may fit a public website but not an operational tool.
- Identity: create distinctive visual anchors tailored to actual users and brand. Use competitor references for patterns, not copies. Different directions must differ in hierarchy, composition, color strategy and typography, not only hue.
- Visual assets: prefer authentic, relevant, licensed photography or deliberately authored illustration; avoid meaningless stock, artificial portraits presented as real people, and generic decorative 3D. Use coherent icon weight, accessible labels, meaningful alt text.
- Copy: concise human language; remove unsupported claims, filler badges, emojis as generic icons, redundant labels, and boilerplate slogans. Use realistic data and local language conventions.
- Controls and motion: visible affordances, keyboard focus, reduced-motion behavior, useful feedback. No unsolicited animation, gratuitous blur, oversized radii or shadows. Ensure touch targets and predictable states.
- Accessibility and responsive: WCAG 2.2 AA as a target, test at 390/768/1440 and other relevant widths; zoom, keyboard, focus order, error messages, screen reader review and real device checks. Automated axe checks are partial.
- Design system: semantic tokens for colors, typography, spacing, borders, elevation and motion; document states and variants. Do not hardcode random values in components.
- Evidence: review real screenshots at each gate; compare to brief and approved prototype. A visual score is a structured human/agent judgement, not a calibrated AI detector.

Static checks are intentionally heuristics. Warnings require review; blockers must be fixed or documented in rules.json with a specific file, line and reason approved by the human. Never blanket-disable rules to pass.
