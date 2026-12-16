# EqualFlow — GenHacks submission draft

Status: draft; the public showcase was deployed successfully. The entrant reports that the demo video has been published on YouTube; signed-out playback and embedding still require confirmation. Review current official competition rules before submitting.

## Project name

EqualFlow — Accessibility Evidence Lab

## Tagline

Every journey matters. Detect a blocked task, diagnose the exact step, verify a repair and reject ineffective fixes using real browser evidence.

## Inspiration

A page can look correct and pass an automated rule check while a keyboard user still cannot finish an important task. EqualFlow aims to complement static accessibility audits with task-level evidence. It asks whether a person can actually reach the controls and obtain the expected application state.

## What it does

EqualFlow uses independent Chromium browser contexts to execute equivalent mouse and keyboard journeys. Developer-authored assertions determine whether a task succeeds. Optional local AI selects controls from live page observations; selected actions are then frozen for a fair comparison. Reference target identity is checked independently. The adaptive implementation checks target identity before executing an action and rechecks the reference in each independent replay, blocking mismatched or unknown identities, rather than accepting coincidental success or repairing the wrong control. The controlled fixture lab instead explicitly falls back to the reference contract when a model chooses a different target, with the rejected model choices preserved. The tool identifies the first failed step, records focus traces and screenshots, and can evaluate a constrained repair candidate without modifying a deployed application. A separate local CLI supports custom authorized development sites and comparison builds.

The custom engine follows focus through open shadow roots, resolves omitted activation keys on the original path, and treats exhausted navigation to potentially focusable targets as inconclusive. Repair replays reject an already-satisfied failed-step result instead of certifying a stale state. The visual Journey Studio creates, reopens and exports editable regression contracts, including double-click mouse gestures. A batch CI gate runs ordered task contracts, reports confirmed keyboard failures separately from inconclusive or application errors, and exports JUnit plus raw per-case evidence. Its evidence viewer produces a Markdown developer handoff with failed actions, observed states, focus traces and repair status, and exports browser-verified fixture source snippet differences for manual review. A separate constrained AST-based source repair command maps a measured non-native activation barrier to a unique literal JavaScript creation site and existing event handler. It generates a candidate, replays the original task and control tasks on separate builds, checks initial-page axe deltas, and exports a Git patch only after verification. Runtime probes remain distinct from source repairs. The public site also includes a browser-only contract editor and local JSON evidence viewer; these do not execute remote audits or upload files. The public judge showcase displays recorded CI evidence and a separate manual interactive teaching example; it does not host automated browser testing.

## How we built it

- JavaScript / Node.js, Express, and Acorn for constrained JavaScript source mapping.
- Playwright Chromium for real browser execution.
- axe-core for complementary rule-based accessibility checks.
- Ollama for optional semantic control selection. Qwen3 8B is the recommended high-accuracy candidate from a measured three-model comparison; smaller models remain optional.
- Browser-based task builder, JSON evidence export and viewer.
- GitHub Actions and Docker for reproducibility and packaging.
- Shoelace 2.20.1 (third-party test component) and esbuild 0.25.12 (component test bundling), not product runtime dependencies.

## Measured results

The following numbers describe specific experiments, not population-level accuracy.

| Evaluation | Observed result | Evidence |
|---|---|---|
| 32 authored fixture cases | 23/23 seeded barriers detected; 0 false positives among 9 non-barrier cases | [Browser verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236349068) |
| Fixture source transformations | 15/15 verified; no observed mouse-task regressions in these cases | [Browser verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236349068) |
| Adaptive local model, two-page study-room booking | 2/2 target selections; no fallback; comparison build verified | [Model experiment](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236136742) |
| Six authored custom-app cases | 4/4 barriers detected, 0 false positives, 2 verified probes, 1 rejected probe, 1 unsupported repair | [Custom benchmark](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49238712092) |
| Unmodified upstream TodoMVC example | 5/5 task sequences passed with both input methods; one initial-page axe rule violation per journey | [Upstream evaluation](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49306062508) |
| Three-model semantic comparison | Qwen2.5 1.5B: 18/24; Qwen3 4B: 12/24; Qwen3 8B: 24/24, no fallback | [Model scale comparison](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185) |
| Strict AI upstream journeys | Qwen3 8B: 2/2 completed, 7/7 exact reference target matches; 1.5B and 4B: 0/2 | [Same model comparison](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185) |
| Matched-state upstream mutation study | 3/3 deliberately injected keyboard barriers detected, zero new axe rule IDs, two verified focus repairs | [Mutation study](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49507345224) |
| Authored AI challenge suite | Qwen3 8B: initial 3/5 flows, 4/6 exact targets; revised repeat 5/5 flows, 6/6 exact targets, zero fallback and one verified repair. This is a development regression suite, not blind evaluation. | [Initial run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511577125), [Repeat](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49512770381) |
| Contextual lightweight model | Qwen2.5 1.5B: 2/2 strict upstream journeys, 7/7 targets, zero fallback; separate semantic test 14/24 | [Upstream run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511087338), [semantic run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49510957571) |
| Full 8B regression with reference guards | 23/24 semantic targets; 2/2 strict upstream journeys with 7/7 exact targets; 4/5 challenge flows. One wrong challenge choice was blocked before action, with empty mouse/keyboard traces and no repair. | [Original run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020) |
| Generated upstream source repair | Original Kards rename barrier reproduced; generated source candidate restores mouse and keyboard rename, preserves the create-card control, introduces no new initial-page axe findings and passes Git apply check. Original source unchanged; trusted-only activation negative test rejected. | [Actual source repair](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49755785897) |
| Cross-domain original applications | 6/6 predeclared outcomes across three independently maintained static demos: five task controls passed with both input methods; Kanban rename had an existing keyboard barrier and the developer comparison restored both paths. | [Cross-domain study](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49640320199) |
| Existing upstream rename barriers | Percy ES6 and Cypress React TodoMVC: original mouse success and keyboard failure in 2/2 existing editing flows; developer-provided comparison restored both paths in 2/2; completion controls passed before and after; matched-state axe rule IDs unchanged. Automatic repair unsupported in both. | [Real application study](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49519356373) |

Do not add these sets together as an independent accuracy sample. The fixtures are authored, some scenarios share structures, and the original upstream studies cover two TodoMVC implementations and three separate static demo applications. The mutation study deliberately injects faults; the separate rename study reproduces existing double-click-only behavior in two independently maintained implementations of one demonstration app, not production deployments or newly discovered defects. The model comparison is small and does not establish general AI accuracy.

## Challenges

- Preventing the model from changing the pass/fail oracle or silently using a reference path.
- Handling new controls across navigation and collecting reliable focus evidence.
- Separating shared application failures from keyboard-specific barriers.
- Rejecting ineffective runtime repair probes instead of claiming they work.
- Distinguishing static rule violations, task completion, runtime experiments, source transformations, and deployed fixes.

## What we are proud of

The tool produces executable evidence instead of an unverified AI verdict. In the full model regression, a genuine wrong AI choice was blocked before execution; the raw trace confirms no click or keyboard action occurred. It preserves failed and unsupported repair outcomes and provides a no-paid-API deterministic path. Both the reference test and optional model-assisted path are reproducible from the source repository and CI artifacts.

## What we learned

Task accessibility and static conformance are complementary signals. A passing keyboard journey is not proof of complete WCAG compliance, and a static violation does not necessarily prevent a particular task. A repair must be replayed against independent assertions and checked for regression.

## What's next

Evaluate more production-representative independently authored applications and assistive technologies; improve keyboard navigation coverage and source-level repair proposals; validate with real users; add isolated, authenticated hosted testing.

## Links / submission checklist

- Source: https://github.com/xinxinshen2/GenHacks-2026
- Public judge showcase: https://xinxinshen2.github.io/GenHacks-2026/ ([successful deployment](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49301939037)).
- Final Judge Edition demonstration video (113.52 seconds): https://youtu.be/wuN4Oib62Ow (uploaded and published according to the entrant; signed-out playback and embedding still require confirmation).
- Live browser test service: local-only until a separate safe hosting configuration is verified.
- Confirm competition eligibility, track, submission deadline, AI disclosure requirements and third-party license obligations using current official rules.
- Disclose ChatGPT-assisted development and distinguish optional model outputs from execution evidence.

## Limitations

No claim of prompt-injection immunity, universal model accuracy, WCAG certification, universal website support, first-ever innovation, fully autonomous task discovery, or production-ready automatic source repair. Runtime probes only affect isolated browser sessions. Public showcase contains recorded synthetic evidence. The independent app evaluations are exploratory. The keyboard comparison tests the declared bounded route, not all possible assistive technology or keyboard routes.
