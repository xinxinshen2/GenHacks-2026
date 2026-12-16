# EqualFlow — Accessibility Evidence Lab

**Tagline:** Detect a blocked task. Generate a candidate repair. Verify both input paths before accepting the patch.

## Inspiration
A scholarship application can work perfectly with a mouse while a keyboard user cannot reach a required control. A static audit is valuable, but it does not establish that a person can finish the task. EqualFlow is designed for developers and QA teams who need reproducible evidence of a task-level accessibility barrier before shipping.

## What it does
EqualFlow runs the same developer-defined task in independent Chromium mouse and keyboard sessions. It records the failed step, focus history, expected and observed application state, and screenshots. Optional local Qwen3 AI selects controls, while independent reference checks and assertions prevent a wrong model choice from silently becoming a successful action or a defect claim.

For a supported non-native JavaScript control, a deterministic source engine locates the unique DOM creation site and existing activation handler, generates a candidate patch, and serves it in a separate local build. It exports an accepted Git diff only if the original barrier is reproduced, both repaired paths pass, declared control tasks pass and the initial-page axe delta gate passes. Rejected candidates remain evidence, not verified patches.

Journey Studio creates reusable test contracts. A CLI batch gate exports JUnit and JSON for CI, and the evidence viewer provides a developer issue draft. The public showcase offers a manual interactive example and recorded evidence; actual browser audits run locally.

## How we built it
Node.js, Express, Playwright Chromium, axe-core, Acorn, and optional Ollama/Qwen3. GitHub Actions and Docker support reproducibility. The deterministic runner does not require a paid API.

## Results we can reproduce
- **Real upstream Kards:** original mouse rename passes, declared keyboard route fails. Automatically generated source candidate restores both paths, preserves card creation, introduces no new initial-page axe findings and passes Git apply check. Original source unchanged. A separate trusted-click-only negative test rejects a candidate. [Original CI](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49755785897)
- **32 controlled fixtures:** 23/23 seeded barriers detected; 0 false positives among 9 non-barrier cases; 15/15 constrained source transformations verified. [Fixture run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49236349068)
- **Independent applications:** six predeclared outcomes across three additional pinned demo applications match expectations; two TodoMVC implementations reproduce existing keyboard rename barriers. The earlier comparison overlays are developer-authored, not automatically generated. [Cross-domain study](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49640320199) · [TodoMVC study](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49519356373)
- **Local AI:** in the full Qwen3 8B regression, 23/24 semantic selections and 7/7 exact upstream target matches across two journeys. One wrong challenge selection was blocked before any action; keyboard replay was skipped and no repair was claimed. [AI evidence](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020)
- **Release validation:** 30 automated tests, 18 responsive showcase checks, and an independently verified release manifest. [Source repair release verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49757187166)

## Challenges and what we are proud of
The hardest problem was separating a real task barrier from a model mistake, stale success state, bounded navigation limit, or unrelated application failure. Our repair loop preserves unsupported and rejected outcomes and makes its evidence inspectable. The distinctive combination is local model assistance, independent task assertions, constrained source generation, and a fail-closed browser replay gate—not a claim to invent keyboard testing or automated accessibility repair.

## What we learned and what's next
Task completion and rule-based accessibility audits are complementary. These controlled and exploratory results are not a pooled accuracy estimate or WCAG certification. Source repair supports a narrow JavaScript pattern, not arbitrary frameworks; no upstream patch is deployed. Next steps are real-user validation, broader keyboard navigation and production-representative evaluation. No human usability or productivity study has been conducted.

## Links and disclosure
- [Final demonstration video (113.52 seconds)](https://youtu.be/wuN4Oib62Ow)
- [Live judge showcase](https://xinxinshen2.github.io/GenHacks-2026/)
- [Verified upstream repair and patch](https://xinxinshen2.github.io/GenHacks-2026/real-apps.html#verified-source-repair)
- [Public source and reproducibility](https://github.com/xinxinshen2/GenHacks-2026)

AI-assisted development: ChatGPT; optional local model inference: Ollama/Qwen. Third-party libraries and examples include Playwright, axe-core, Express, Acorn, Shoelace, esbuild, TodoMVC implementations and pinned cross-domain open-source demo applications. Upstream work is attributed in the repository; the Kards MIT notice accompanies its patch. Demo narration uses offline synthetic English speech. All measured claims come from actual recorded runs; no human results are invented.
