# Design quality benchmarking (v2.1)

The benchmark kit measures **paired human judgments of screenshots**, using five
fictionalized briefs inspired by productivity, enterprise transparency, AI SaaS,
maternal-health navigation and civic-service products. It does not claim that
DesignFlow improves designs until real evidence has been collected. It is an
optional research workflow, separate from the approval and implementation gates.

## 1. Preregister the comparison

In an empty study directory:

```sh
designflow benchmark cases
designflow benchmark init paios
designflow benchmark report
```

Supported case IDs: `paios`, `veriore`, `nativeai`, `lafimora`, `kadaguide`.
Each is a generic design brief, not an audit of a live product. Review the
scenario, required screens, tasks and constraints in
`.designflow-benchmark/study.json`. Complete the shared controls **before** both
runs: exact model/version, stack, the identical content fixture identifier
(prefer a commit/hash), available tools, capture environment and time budget.
Use the same task prompt, input assets, access to tools and representative data.
Do not give one side privileged examples or extra polishing time. The treatment
is the DesignFlow process (including its planning, critique and approval stages),
not a different model or a richer toolset. Run both in isolated fresh workspaces.
Alternate run order across cases; avoid selecting only a favorable treatment run.
Record any protocol deviations. All controls are recorded declarations, not
automatic verification of how the runs were produced.

## 2. Collect matching evidence

Build the baseline using your ordinary coding-agent workflow; build treatment
using DesignFlow v2.1. Use the same shared brief, time budget and model. Record
actual elapsed and human time separately; tool call count may be null if unknown.
Do not pretend a design is approved to finish within the budget.

Capture each prescribed screen in the identical initial UI state at 390×844,
768×1024 and 1440×900, device scale factor 1, matching browser, fonts, color
scheme and content. Use **viewport screenshots**, not full-page shots. Six images
per run (two screens, three widths). Use a trusted browser, a local app and
fictional data. Keep results even if the design has flaws.

Copy `.designflow-benchmark/run-template.json` to `baseline.json` and
`designflow.json`, set timings, notes (including any deviations) and screenshot
paths relative to the study root. Import each once:

```sh
designflow benchmark register baseline --file baseline.json
designflow benchmark register designflow --file designflow.json
designflow benchmark packet
```

The tool validates PNG viewport dimensions, strips image metadata by
re-encoding, copies screenshots into immutable-by-convention run directories and
hashes evidence/protocol. It never edits production sources or approvals.
Do not replace a run; start a new study to repeat. Existing evidence is checked
on later reads. Hashes detect accidental edits, not an adversary who can rewrite
all local files.

## 3. Blind review

Open `.designflow-benchmark/review-packet/index.html` to compare images.
Share only that **review-packet directory** (not parent study, runs or
`packet.json`) with at least three independent reviewers. The A/B assignment
is randomized once per study. Reviewers should not know which method produced
which side; remove identifying names in screenshot content before registering.
A/B order may still introduce presentation bias; counterbalance across studies.

Reviewers assess originality, hierarchy, composition, typography, color, imagery,
content, consistency, responsiveness and visible accessibility cues using a
1–5 anchored scale. A purposeful imagery-free design can score well. Each score
requires a concrete observation. Keep blocking issues separate, and record
overall preference with rationale. Use unique pseudonymous aliases (lowercase
letters, digits and hyphens, starting with a letter). Do not use repeated
LLM responses as substitutes for independent human reviewers.

Return completed copies of `review-template.json` to the study root and import:

```sh
designflow benchmark review --file reviewer-one.json
designflow benchmark review --file reviewer-two.json
designflow benchmark review --file reviewer-three.json
designflow benchmark report
```

Until the reviewer minimum is met, no comparative score is generated.
The report returns paired mean differences by criterion, overall mean (equal
weights), preference counts, blockers and reported elapsed/human time. A budget
overrun is explicitly flagged as a protocol deviation. Use descriptive results,
not significance tests or universal causal claims from such a small sample.

## 4. Separate appearance from usability

Screenshots cannot prove keyboard interaction, accessibility, performance or
task completion. Test the three case tasks with representative users on both
interactive versions; record actual completion, time and errors separately.
Use DesignFlow browser QA, axe findings and manual keyboard checks for both
variants with identical conditions. Treat failures as blockers rather than
allowing an average aesthetic score to cancel them.

A pilot should report each case separately, outcomes across multiple paired
runs, reviewer disagreement and resource cost. The five case briefs are
ready; there are **no real comparative outcomes supplied by this package**.

### Optional repeatable screenshot capture

If trusted local Playwright and Chromium are installed in the study directory,
capture the two prescribed routes (in case screen order):

```sh
designflow benchmark capture baseline --url http://localhost:3000/today --url http://localhost:3000/inbox
designflow benchmark capture designflow --url http://localhost:3001/today --url http://localhost:3001/inbox
```

The tool creates viewport PNGs and `capture-baseline.json` or
`capture-designflow.json` inside `.designflow-benchmark/`. Inspect the
screenshots and observation metadata, fill time and notes, then register each
draft with `--file .designflow-benchmark/capture-baseline.json` (or treatment).
It blocks off-origin browser requests and WebSockets, so ensure assets are
local and render correctly. It is not a hardened sandbox. It records browser
environment, overflow, page errors and blocked requests; differences in recorded
capture environments are flagged in the report. Manually imported screenshots
do not establish equivalent environments. No private data or credentials.
