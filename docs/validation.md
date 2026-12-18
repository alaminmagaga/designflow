# DesignFlow 1.0.1 validation

The regression suite exercises isolated temporary projects; it does not approve an actual user's design or certify accessibility. The representative browser fixture is a fictional civic service directory with three directions, an approved-form test fixture, a responsive search form, and a deliberately broken variant.

## Verified locally

- Core suite: 12 tests on Node 20, 22 and 24.
- Live Chromium/Playwright/axe integration: 1 end-to-end test on Node 24, using a local Chromium executable. All three viewport widths (390, 768, 1440) successfully capture screenshots and pass automated axe checks for the good fixture.
- Real keyboard interaction: Tab to search, enter a query, Tab to search button, Enter submits; result count and visible rows verified.
- Negative case: intentional unnamed button and horizontal overflow detected by live browser audit; stale implementation approval rejected.
- Revision clears subsequent approvals. Missing/replaced screenshots invalidate evidence. Empty source files are allowed. Dangling symlinks are refused.
- The core package has no runtime package dependencies. The browser test has development dependencies.

## Reproduce

```sh
npm run check
npm ci
npx playwright install chromium --only-shell
npm run test:browser
```

If Chromium is already installed, set DESIGNFLOW_CHROMIUM_PATH to its trusted executable path before running the browser test or the audit. Playwright/axe dependency requirements may differ from the core's current Node 22 minimum.

## Remaining limitations

The first GitHub Actions run reported failure; job steps/logs were unavailable, so the cause was not established. The updated CI independently runs the core Node matrix and browser test. Local passing tests do not imply a successful hosted run, production-app pilot, visual originality certification, or human approval. Approval state remains local filesystem evidence; enforce independent PR review and trusted branch rules for stronger governance.

## v1.7 critic verification

The new core critic tests exercise PNG measurement, priority findings, current capture coverage, hash-bound reviews, stale source/screenshots, non-waivable measured blockers, vision import validation and default activation. The live integration test exercises actual Chromium captures at all three widths, overflow and recapture, blocked ordinary external requests, Studio screenshot display and an HTTP mock of the local Ollama adapter with paired direction/specification images. A mock response verifies transport and schema, not real vision-model inference quality.

```sh
npm run check
npm run test:browser
npm run test:studio
npm run test:critic
npm pack --dry-run
```

## v1.8 component verification

Tests exercise stack detection, read-only compatibility ranking, direction binding, valid token references, marker coverage, pinned release/license metadata, declared npm resolution, rebase and archival. The live Chromium fixture covers unknown rendered variants, actual component markers, a repeated-component style difference and current review evidence, and Studio display. No external UI library is installed or claimed independently audited by these tests.

## v1.9 visual asset verification

Core tests cover read-only planning, imagery-free strategies, reviewed local artifacts, checksums, remote/unregistered image rejection, alt and provenance evidence, static SVG restrictions, path safety, rebase and archival. The live Chromium fixture verifies actual response hashes, scoped source bytes, Studio asset display and rejection of substituted image bytes even when axe passes. An optional Sharp smoke test using a temporary installation converted a synthetic 640×480 PNG to a 320×240 WebP without changing the input. These are technical and fixture tests, not evidence that any external image was licensed or generated.

## v2.0 orchestrator verification

Local regression: 75 core tests passed, including read-only CLI/MCP handoff,
draft initialization without enabling optional gates, stale gate recovery,
design-only completion and fail-closed trust policy. The live Chromium suites
(browser, Studio and critic) each passed. The browser fixture exercises
orchestrated browser-audit and audit through the human-approval stop; the critic
fixture verifies explicit capture and no repeat of current capture. These
fixtures use synthetic test approvals, not real human sign-off. npm pack
--dry-run passed. Hosted CI is a separate verification step.

## v2.1 benchmark verification

79 core regression tests passed locally, including benchmark case setup,
preregistered controls, fixed screenshot dimensions, independent-review
minimum, paired score calculation, duplicate reviewer rejection, protocol
deviation and evidence tampering. A live Chromium integration captured 12
viewport screenshots of synthetic local fixture pages, checked off-origin
request blocking and opened the anonymous review packet. These synthetic
fixtures prove workflow behavior, not real-world comparative design quality.
