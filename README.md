# EqualFlow — Accessibility Evidence Lab

GenHacks 2026 entry, V8 public showcase and V9 submission preparation. EqualFlow compares a mouse journey with a keyboard-only journey, locates the first observed task barrier, proposes a constrained repair, and replays both paths to verify the outcome. It is an experimental accessibility regression tool, not a WCAG certification service.

## Run locally (Windows, macOS or Linux)

Requires Node.js 20+ and internet access for initial dependencies.

```sh
npm install
npx playwright install chromium
npm start
```

Open http://127.0.0.1:3000. Select a scenario and run an investigation. Export the JSON report to preserve actual browser screenshots, assertions and focus traces. Linux systems may need `npx playwright install --with-deps chromium`.

### Optional local AI explanation

If Ollama is installed and a model is available locally, set `OLLAMA_MODEL` to its exact installed model name before starting the app. PowerShell example:

```powershell
ollama list
$env:OLLAMA_MODEL = "your-installed-model"
npm start
```

The fixture-lab model sees initially visible controls; the separate V5 custom journey planner observes each new page or step. Select the AI planning checkbox to request model-based planning; an invalid or unavailable model response falls back to the trusted reference plan and is labelled. Without Ollama, all browser testing and repair verification still work. Model explanations are advisory and not used to determine test outcomes. No paid API is required.

## Test your own application (V7)

Use a disposable test environment that you own or are authorized to test. The CLI accepts an explicit journey contract, CSS selectors, and independently declared state assertions. It supports navigation across same-origin pages and comparing two local builds.

Start the fixture lab in one terminal (`npm start`), then in another:

```sh
npm run audit -- examples/journey.json results/custom-journey.json
```

Open http://127.0.0.1:3000/studio.html to build a contract visually and export it without uploading target data. Alternatively, copy `examples/journey.json`, replace the URL and steps, and run the same command. `afterUrl` is optional. The expected state can be text, input value, URL path including query, visibility, or native checked state. Text entry can optionally submit via Enter (both user paths type and submit the same input). Activate controls with the declared Enter or Space key, or omit it for Auto (native checkbox/radio and checkbox role use Space; otherwise Enter). For mouse-double-click interactions set `mouseAction: "double-click"` on the activation step; the keyboard path still uses the independently declared key and the same expected state. The Studio supports this option. Optionally specify `expect.before` (or use the Studio initial-state field) to require a different observed state before the action. A failed initial-state check is classified as inconclusive rather than a keyboard barrier; this prevents stale success messages from satisfying a transition test. This guard is opt-in; a postcondition alone does not prove a state transition. Only loopback HTTP(S) addresses are accepted. Cross-origin browser requests are restricted; do not treat the CLI as a security sandbox for untrusted sites. Never use production credentials or real customer data. Each path uses a fresh browser context, but server-side state must be reset or isolated by the developer.

Open http://127.0.0.1:3000/report.html and choose the exported JSON to inspect evidence locally. The viewer does not upload it. The CLI exits nonzero if the required journey fails or execution errors. Set `planning` to `adaptive` (or enable the Studio checkbox), and set `OLLAMA_MODEL` to a local model. The adaptive planner observes visible, uniquely identifiable controls before each mouse action, including controls appearing on later pages. The keyboard journey and comparison build replay the same selected targets. Developer-authored expected states remain independent. Missing/invalid model selections are explicitly counted as fallbacks. This is semantic target selection, not open-ended autonomous task discovery. The implementation uses stable IDs, test attributes, unique names, unique semantic attributes or unique CSS classes. A selected target is compared independently with the declared reference element without exposing that reference to the model. Mismatched or unknown identities block the selected action and keyboard replay and produce an inconclusive result; no repair or comparison-build verification is attempted. Prior validated actions may already have changed disposable test state. This is a local testing guard, not a security sandbox. See [local model selection protocol](docs/model-selection.md). Run `npm run benchmark:adaptive` for the small live-model multi-page experiment.

### Experimental repair probes

Enable `probeRepair: true` in your custom contract or use the Studio checkbox. When a mouse journey succeeds and its identical keyboard journey fails on an observed custom button or checkbox, EqualFlow can try a constrained in-memory focus/activation patch. Both paths are replayed against the same app; rejected or unsupported candidates are reported explicitly. The probe does not modify source files, and a successful probe is not a verified deployment. The CLI still reports failure for an unfixed original build unless a separate passing comparison build is supplied. Use disposable test data and reset shared server state between journeys. Run `npm run benchmark:custom` to generate custom-app probe evidence, including negative controls and rejected repairs.

## Real verification

```sh
npm test
npm run benchmark
```

The test suite executes Chromium against 32 controlled fixtures spanning scholarship, clinic, checkout, public service, and career forms; five related variants per domain plus a shared application-failure control and six additional cases (consent dialog, notification preferences, and onboarding wizard). The benchmark writes measured results and raw evidence to `results/`. GitHub Actions is configured to run these commands and upload the evidence. Results are not pre-populated or claimed before execution.

## Independently authored application evaluation

The `Upstream application evaluation` workflow checks out [percy/example-todomvc](https://github.com/percy/example-todomvc), an MIT-licensed implementation based on TodoMVC, installs locked dependencies without lifecycle scripts, and serves its unmodified source on loopback. It runs five independently asserted task sequences: creating, completing, reopening, filtering, and clearing tasks. The exact upstream Git revision is recorded in `upstream-summary.json`; the workflow can be rerun with that revision. No upstream app files are copied into EqualFlow or claimed as original work. This is a small exploratory external evaluation, not a blinded accuracy benchmark, and keyboard barriers are not assumed in advance. The first [measured upstream run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49240186541) used revision `4a2344b2207a72c680e5c559c72617498fb5b75b` (now pinned by default). Both initial tasks completed using both input methods. The [expanded five-task evaluation](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49306062508) also passed all five with both input methods and reported one initial-page axe rule violation in each journey. Task completion and static conformance are distinct signals.

## Offline judge demonstration

After `npm run benchmark:custom`, run `npm run build:demo` to produce `results/equalflow-judge-demo.html`. Open the HTML directly in a browser, including offline. It embeds captured screenshots, outcomes, and repair evidence from the six measured custom-app cases; it does not simulate live testing. GitHub Actions generates and uploads this artifact after passing the checks. Run `node build-showcase.mjs` after the fixture and custom benchmarks and offline demo build. This produces `results/showcase/`, a static judge landing page with evidence and measured summaries. CI uploads a separate `judge-showcase-static` artifact. This is a recorded-evidence site, not a publicly hosted live browser test service. The [public showcase](https://xinxinshen2.github.io/GenHacks-2026/) was deployed successfully in [GitHub Actions](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49301939037). The publication workflow builds and verifies the site from measured evidence. The newer workflow also checks the published HTTPS assets against the exact build revision; check its run for the result. The manual browser interaction lab is an intentional teaching example, separate from automated test evidence. No user reports or live testing server are published.

## Competition video preparation

The `Record real browser demo` workflow records actual Playwright browser interactions, including the manual teaching example, local fixture investigation, source repair replay, Journey Studio and measured evidence. It produces a captioned MP4 review draft under three minutes if all assertions and encoding checks pass. The [140-second captioned MP4 competition recording](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49521051612/artifacts/16868894158) was generated successfully from real browser execution. It is silent. The current competition video is the 113.52-second Judge Final Edition, combining the recorded source repair demonstration with enlarged operation views and measured AI guard evidence. The entrant reports publishing it on [YouTube](https://youtu.be/wuN4Oib62Ow); signed-out playback and embedding still require confirmation.

## Scope

- Independent browser contexts for mouse and keyboard journeys.
- Actual task-state assertions, first failure localization, focus traces and screenshots.
- axe-core WCAG-tagged automated audit.
- Evidence-selected runtime patches and verified HTML source changes for custom buttons; known fixture replacement for unsupported repairs. Both paths are replayed, and source changes are exportable.
- Optional local LLM planning from live DOM controls, validated against observed controls and independent assertions; adaptive stepwise targeting on custom local journeys; optional evidence explanation.
- Fixture web lab plus a separate CLI for authorized loopback development applications. Arbitrary public-site scanning and automatic modification of repository files are intentionally not supported.

Runtime and HTML source repairs are deterministic constrained candidates, not AI-generated source code. The source candidate is replayed by intercepting the fixture response in isolated browser contexts; it is not automatically applied to project files. Reference fixture repairs are explicitly labelled. The 32 synthetic fixtures are not a statistically representative benchmark. A wrong but valid model-selected control can fail the independent assertion. If both journeys fail, the result is inconclusive, not an isolated keyboard barrier. The planner cannot modify the oracle or execute arbitrary code. A passing task does not prove full accessibility. The static baseline counts any axe violation, so its comparison with task barriers is exploratory rather than a category-matched evaluation.

## Development roadmap

1. Expand to externally authored, blinded multi-page journeys. The current six holdouts are structurally distinct synthetic cases, not blind external tests.
2. Extend source-code patch proposals to more defect classes and repository workflows.
3. Develop independent regression checks and holdout scenarios.
4. Publish reproducible benchmark results, demo and deployment instructions.

## AI and third-party disclosure

This project is being developed with ChatGPT-assisted coding. It uses Express, Playwright, axe-core and optionally Ollama with a user-selected model. Model outputs, when enabled, are not ground truth. Preserve the actual execution evidence for the competition submission.

## Container deployment (optional)

`docker build -t equalflow .` then `docker run --rm --init --memory=2g --shm-size=512m -p 127.0.0.1:3000:3000 equalflow`.
This exposes the fixture-only app locally. The container runs as an unprivileged user and provides `/healthz`. The `Container deployment verification` workflow builds the image and tests a real browser investigation over HTTP, not merely server startup. Public live hosting would additionally require authentication or rate limits, resource isolation and an appropriate hosting account; the static Pages showcase avoids exposing the browser service. Check the workflow for the actual verification result.

### Optional high-accuracy local AI

The [three-model CPU experiment](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185) measured Qwen3 8B at 24/24 semantic selections and 2/2 strict upstream journeys, versus Qwen2.5 1.5B at 18/24 and 0/2 and Qwen3 4B at 12/24 and 0/2. These are narrow, authored tests, not general accuracy. Install Ollama and run `ollama pull qwen3:8b`, then set `OLLAMA_MODEL=qwen3:8b` in your environment (PowerShell: `$env:OLLAMA_MODEL='qwen3:8b'`) before starting an adaptive audit. The deterministic engine works without this model. See [model selection protocol](docs/model-selection.md).

The subsequent [8B challenge run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511577125) achieved 3/5 flows and 4/6 exact targets, including one verified repair; two incorrect choices were recorded, one involving instruction-like page text. The improved [lightweight upstream run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511087338) achieved 2/2 strict journeys, but a separate [semantic run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49510957571) scored 14/24. All are historical results from specific revisions; no general accuracy or injection-resistance guarantee.

The [challenge regression run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49512770381) then passed the same five flows with 6/6 exact model selections, zero fallbacks and one verified runtime repair. This is a repeat on known tasks, not a blind benchmark; earlier failures remain documented. The [full regression workflow](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49512770359) passed all 19 automated tests and produced a checksummed submission kit.

Journey Studio can reopen an existing JSON contract, edit guarded expected-state transitions, and export it again. The public static showcase includes the editor and a local-only evidence viewer. Actual automated audits still run through the authorized local CLI. The browser test suite exercises the editor, a real audit of its sample contract, and the viewer.

The report viewer also creates a downloadable Markdown developer issue with the observed classification, failed action, state assertions, keyboard trace and repair status. Review/redact it before sharing; nothing is uploaded. Adaptive runs retain the independent reference selector and revalidate its DOM identity before every replay; changed or missing target identities invalidate the comparison rather than becoming false keyboard barriers. `node verify-submission-kit.mjs` independently checks all packaged bytes, source archive provenance and quality evidence after `node build-submission-kit.mjs`.

Fixture-lab AI and adaptive custom-journey AI both preserve the independent task oracle. The controlled fixture lab records incorrect model choices and explicitly runs the declared reference contract instead; adaptive custom journeys stop on a mismatched/unknown target and do not certify that comparison. These are test-contract safeguards, not a universal security sandbox. Qwen3 structured planning and optional explanations use bounded non-thinking inference.

The report viewer accepts original fixture-lab schema 3 and custom-journey schema 4 exports, retaining the original measured outcomes and clearly identifying the repair strategy. See the [model resource measurements](docs/model-selection.md#measured-resource-use-original-scale-comparison) for actual downloaded weights and sampled container memory. The high-accuracy 8B run observed approximately 6.22 GiB in its Ollama container; allow additional memory for the browser, operating system and model context.

The [complete 8B regression run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020) after per-replay reference validation scored 23/24 semantic targets, 2/2 strict upstream journeys (7/7 targets), and 4/5 challenge flows. The wrong challenge selection was blocked before action; its [raw evidence artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020/artifacts/16867266092) records empty interaction traces and an invalid-plan repair status. Earlier perfect runs and this imperfect repeat are both retained. The point of the reference guard is to make an incorrect AI plan inconclusive, not to pretend that the model never makes mistakes.

## Continuous integration task suite

Start an authorized disposable local application before running a suite. The included fixture example runs against `npm start`:

```sh
npm run audit:suite -- examples/suite.json results/my-ci-run
```

The manifest is schema version 1 with 1–30 uniquely named cases, each containing a journey and optional `gate: "comparison"`. The default gate checks the original application; the explicit comparison gate checks the supplied comparison build. Neither a runtime probe nor a passing comparison overrides an original-build gate. The output directory must be empty. Each case produces a raw JSON report when execution succeeds; the suite also writes `summary.json` and `junit.xml`. Exit codes: 0 = all selected gates pass, 1 = at least one confirmed keyboard task barrier and no errors, 2 = an inconclusive or non-keyboard task failure, invalid input, or execution error. A CI system can upload the entire output directory even when the command exits nonzero. Review test data before publishing artifacts. A runtime repair is not a deployed fix.

## Naturally occurring upstream task study

The pinned experiment covers the existing double-click editing workflow in Percy ES6 and Cypress React TodoMVC examples. Original tracked sources are unchanged; a separate developer-authored comparison overlay provides a keyboard entry to the existing editing handler. Completion controls and matched-state axe scans are run on both builds. The [measured run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49519356373) verified 2/2 comparison cases. Both original mouse rename paths succeeded, both declared keyboard paths failed, both corrected paths passed, and completion controls remained passing. Both automatic probes were unsupported. At equivalent pre-edit checkpoints, axe rule IDs were unchanged in each implementation. The public real-apps page preserves measured focus traces and source provenance. No claim of first discovery or full accessibility. These are two implementations of the same demonstration application, not two production deployments. See `real-application-benchmark.mjs` and `.github/workflows/real-application.yml`.

## Reliability hardening and third-party component regression

The custom journey engine follows open and nested shadow-root focus. A potentially focusable control not reached within the declared forward Tab budget is reported as `inconclusive-tab-limit` rather than a confirmed keyboard barrier; CI still fails closed. Omitted activation keys resolve on the original mouse path and are frozen for replay. Repair verification without an explicit `expect.before` requires the formerly failing step to start from a distinct observable state. These guards do not prove causality, exhaustively explore focus traps, or support closed shadow roots, iframes or arbitrary composite-widget navigation.

The independent review identified four boundary cases. Permanent real-browser regression tests cover the fixes and their negative controls. The CI workflow also installs the exact top-level versions of Shoelace 2.20.1 and esbuild 0.25.12 to reproduce open-shadow focus in a locally authored wrapper around an unmodified component; the two selectors refer to the same button, not two independent applications. Inspect the actual run result before quoting measurements. A verified fixture source transformation can be downloaded from the report viewer as a source snippet difference for manual adaptation, not a repository-ready automatic patch.

## Cross-domain application evidence

A separate [measured run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49640320199) evaluated six predeclared task contracts across three fixed-revision open-source demo applications. Five controls passed both paths, and the existing Kards heading-based rename editor blocked the keyboard route. A separately served developer overlay restored the rename and preserved the create control. The automatic repair probe was unsupported. All six outcomes matched the expected task classifications; original tracked source was unmodified. This complements the earlier TodoMVC study without implying production impact. See docs/cross-domain-evidence.json for exact hashes, URLs and limitations.

## Experimental verified external JavaScript source repair

For authorized, disposable static JavaScript applications, the local `repair:source` command derives a constrained source candidate from a measured mouse-success/keyboard-failure task. It parses the selected classic JavaScript file with Acorn and looks for one literal DOM creation site, matching tag/class and existing click or double-click handler. Ambiguous mappings, existing keyboard handlers, unsupported elements, and unproven barriers are rejected. The task and optional control contracts must contain explicit distinct preconditions. The command serves the candidate script in a separate loopback build, replays mouse and keyboard tasks and controls, and checks for new initial-page axe findings. Only a passing candidate produces `verified.patch`; rejected candidates are labeled separately. The original application files are never overwritten. This is a narrow deterministic source transformation, not a general AI source editing system, WCAG certification, or deployed repair.

Example configuration: `examples/source-audit.json`. Install dependencies, obtain the authorized original app into the configured local directory, then run:

```sh
npm run repair:source -- examples/source-audit.json results/my-source-audit
```

The output directory must be new/empty and outside the original application tree. Review a successful patch manually, including semantics, visible focus and other interaction states. The workflow `Verified external source repair` checks the original Kards revision and retains the actual candidate, replay, original-file hashes and patch applicability. The [actual measured run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49755785897) verified the generated Kards candidate, preserved the create-card control, observed no new initial-page axe findings, and passed Git apply check without altering tracked upstream files. A separate trusted-only click test rejected its candidate. The exact accepted [Git patch](docs/kards-verified.patch), [MIT notice](docs/kards-LICENSE.txt) and [measured summary](docs/external-source-evidence.json) are retained. The local browser runner is not a security sandbox for untrusted source.
