# EqualFlow — GenHacks submission draft

Status: draft; the public showcase was deployed successfully. The final video still requires review and upload. Review current official competition rules before submitting.

## Project name

EqualFlow — Accessibility Evidence Lab

## Tagline

Every journey matters. Test the same task with a mouse and a keyboard, diagnose the barrier, and verify a repair using real browser evidence.

## Inspiration

A page can look correct and pass an automated rule check while a keyboard user still cannot finish an important task. EqualFlow aims to complement static accessibility audits with task-level evidence. It asks whether a person can actually reach the controls and obtain the expected application state.

## What it does

EqualFlow uses independent Chromium browser contexts to execute equivalent mouse and keyboard journeys. Developer-authored assertions determine whether a task succeeds. Optional local AI selects controls from live page observations; selected actions are then frozen for a fair comparison. The tool identifies the first failed step, records focus traces and screenshots, and can evaluate a constrained repair candidate without modifying a deployed application. A separate local CLI supports custom authorized development sites and comparison builds.

The visual Journey Studio builds an editable task contract. The evidence viewer opens exported JSON locally. The public judge showcase displays recorded CI evidence and a separate manual interactive teaching example; it does not host automated browser testing.

## How we built it

- JavaScript / Node.js and Express.
- Playwright Chromium for real browser execution.
- axe-core for complementary rule-based accessibility checks.
- Ollama with Qwen2.5 1.5B for optional semantic control selection.
- Browser-based task builder, JSON evidence export and viewer.
- GitHub Actions and Docker for reproducibility and packaging.

## Measured results

The following numbers describe specific experiments, not population-level accuracy.

| Evaluation | Observed result | Evidence |
|---|---|---|
| 32 authored fixture cases | 23/23 seeded barriers detected; 0 false positives among 9 non-barrier cases | [Browser verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236349068) |
| Fixture source transformations | 15/15 verified; no observed mouse-task regressions in these cases | [Browser verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236349068) |
| Adaptive local model, two-page study-room booking | 2/2 target selections; no fallback; comparison build verified | [Model experiment](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236136742) |
| Six authored custom-app cases | 4/4 barriers detected, 0 false positives, 2 verified probes, 1 rejected probe, 1 unsupported repair | [Custom benchmark](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49238712092) |
| Unmodified upstream TodoMVC example | 5/5 task sequences passed with both input methods; one initial-page axe rule violation per journey | [Upstream evaluation](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49306062508) |

Do not add these sets together as an independent accuracy sample. The fixtures are authored, some scenarios share structures, and the external evaluation contains only five task sequences from one application.

## Challenges

- Preventing the model from changing the pass/fail oracle or silently using a reference path.
- Handling new controls across navigation and collecting reliable focus evidence.
- Separating shared application failures from keyboard-specific barriers.
- Rejecting ineffective runtime repair probes instead of claiming they work.
- Distinguishing static rule violations, task completion, runtime experiments, source transformations, and deployed fixes.

## What we are proud of

The tool produces executable evidence instead of an unverified AI verdict. It preserves failed and unsupported repair outcomes and provides a no-paid-API deterministic path. Both the reference test and optional model-assisted path are reproducible from the source repository and CI artifacts.

## What we learned

Task accessibility and static conformance are complementary signals. A passing keyboard journey is not proof of complete WCAG compliance, and a static violation does not necessarily prevent a particular task. A repair must be replayed against independent assertions and checked for regression.

## What's next

Evaluate more independently authored applications and assistive technologies; improve keyboard navigation coverage and source-level repair proposals; validate with real users; add isolated, authenticated hosted testing.

## Links / submission checklist

- Source: https://github.com/xinxinshen2/GenHacks-2026
- Public judge showcase: https://xinxinshen2.github.io/GenHacks-2026/ ([successful deployment](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49301939037)).
- Demonstration video: [109-second captioned MP4 review draft](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49305208193/artifacts/16761067543) generated successfully. Review, narration as appropriate and public video upload remain pending.
- Live browser test service: local-only until a separate safe hosting configuration is verified.
- Confirm competition eligibility, track, submission deadline, AI disclosure requirements and third-party license obligations using current official rules.
- Disclose ChatGPT-assisted development and distinguish optional model outputs from execution evidence.

## Limitations

No claim of WCAG certification, universal website support, first-ever innovation, fully autonomous task discovery, or production-ready automatic source repair. Runtime probes only affect isolated browser sessions. Public showcase contains recorded synthetic evidence. The independent app evaluation is exploratory.
