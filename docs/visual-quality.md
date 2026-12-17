# Visual Quality Engine (v1.4)

This release adds deterministic screenshot comparison and rendered-style inspection. It does not predict design originality, compare arbitrary design mocks automatically, or replace the visual judgment of a person.

## Workflow

1. Install DesignFlow 1.4 and the consuming project's optional Playwright/axe dependencies. Set sourcePaths to relevant production files. Start your local app.
2. Run browser-audit against every representative stable local route. Captures use 390, 768 and 1440 CSS pixel widths, light mode, reduced motion, device scale 1 and full-page screenshots. Metrics include visible text colors, font families and sizes, canvas color, backgrounds, gradients, shadows, large rounded panels, visible headings and images. Avoid sensitive data and query strings; use static fixtures and consistent fonts.
3. Run `designflow visual-analyze` to see heuristic rendered findings. Review those plus the prototype and score the implementation normally. Run audit and obtain human implementation approval.
4. Run `designflow visual-baseline --max-diff 0.5`. This creates a content-addressed candidate under .designflow/visual-baselines/<ID>. The manifest binds project identity, cycle, source, review hash, capture environment, per-route/per-viewport images and threshold. It never overwrites an existing baseline. A candidate is not independent approval: manually inspect its images, then pin its exact 64-hex ID in independently controlled CI or reviewer environment. Do not let the coding agent change the pin or choose another baseline in trusted CI.

```sh
# independently configured by reviewer or protected CI, not agent
export DESIGNFLOW_VISUAL_BASELINE_SHA=APPROVED_64_HEX_ID
# after a change, recapture the same routes using the same browser/OS
designflow browser-audit http://localhost:3000/ http://localhost:3000/dashboard
designflow visual-check --require-visual
# after approval of the current implementation, enforce both gates
designflow gate implementation --require-signed --require-visual
```

Use the equivalent PowerShell environment variable assignment on Windows. Alternatively, for local candidate-only review, run visual-check --baseline ID. This is explicitly marked candidate-only and is not a trusted gate. A supplied external pin takes precedence, and any explicit different ID is rejected. A pinned environment variable also enforces visual regression when running gate implementation. Preserve baseline files as reviewed Git assets or restore them from access-controlled storage to the same project directory. New cycles retain baselines; refreshing a baseline requires generating a new approved candidate and independent repinning. A new route is a reviewable change and fails comparison against the old route set. For legitimate redesigns, review new captures and approve independently before repinning.

## What is measured

- Pixelmatch perceptual differences at per-pixel threshold 0.1, anti-aliased edge pixels excluded; default maximum changed pixels 0.5 percent per capture, configurable 0–5 percent when creating a candidate. Dimensions changed, new or missing captures, mismatched browser/platform environment, bad screenshot hashes, missing captures and incorrect baseline IDs fail the comparison. Identical captures pass. Subtle changes below tolerance can pass; inspect visuals.
- Difference maps are PNGs in .designflow/visual-reports/diff. current.json records comparisons, baseline ID, environment compatibility, evidence/source hashes and advisory findings. Studio displays current reports and difference maps; the report is not the gate authority. Trusted CI recomputes against verified images, never trusting an edited current.json. Failed preflight removes the previous report.
- Rendered token drift flags opaque RGB values outside declared hex color values and font families outside directly declared typography strings. Legitimate variants, opacity, font stacks, CSS functions and complex token schemas can require manual review.
- Composition signals flag excess gradients, repeated large rounded panels, heading absence and font counts using active profile guidance. They are not semantic layout understanding or measurements of visual beauty.
- Cross-page canvas/body font variation is advisory and compared at matching viewport sizes. To compare logical reusable components, add a stable label like data-designflow-component="primary-button" to the same semantic component on multiple routes. Computed style mismatches trigger advisory findings. Intentional variants should have distinct labels. No full DOM or user text is captured by the metrics collector. Samples are bounded (3000 visible elements, 200 labeled components, 30 per palette); hidden, shadow DOM, embedded iframe content and dynamic states are not comprehensively assessed.

## Limitations and security

Baseline is reviewed production UI, not an automatically matched Figma or specification prototype. A separate manual prototype-to-implementation review remains required. Use the same browser build, OS, fonts, device scale, test data and routes in controlled CI. Dynamic timestamps, ads, animation, external fonts or network variation may produce false positives. Maximum 120 captures, 20 megapixels per image, 256 MiB aggregate input per set. For size-changed captures the report includes both dimensions rather than a pixel map. Baselines and screenshots may include private material; keep them out of public repos unless safe. The evidence manifest and screenshot byte verification apply; external evidence directory supported for current captures, but baseline files must be restored in project baseline directory. The independently pinned ID prevents undetected baseline replacement, not malicious local code execution. Use trusted pinned verifier and independent signer/CI policy. Reports, raw screenshots and source evidence are not proof of honest capture by an untrusted agent. No paid API, external model, or image-upload service is required.

Dependencies: exact pixelmatch 7.1.0 and pngjs 7.0.0 (MIT); browser audit requires Playwright/axe in consuming project.
