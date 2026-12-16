# Competitive positioning and validation plan

EqualFlow does not claim to be the first keyboard tester or AI accessibility agent. Its specific contribution is a reproducible differential regression workflow: same task, independent expected-state transitions, frozen action plan, constrained candidate repair, and acceptance only after both input paths pass.

## Related tools

- [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing) combines browser tests and axe; its documentation recommends manual and inclusive user testing alongside automation.
- [Accessibility Insights FastPass](https://accessibilityinsights.io/docs/web/getstarted/fastpass/) provides automated checks and assisted tab-stop assessment.
- [BrowserStack Screen Reader Experience Agent](https://www.browserstack.com/docs/accessibility/screen-reader-launcher/screen-reader-experience-agent) provides AI-driven task-oriented screen-reader evaluation. EqualFlow does not currently test actual screen readers.

These descriptions are based on public product documentation, not hands-on comparative trials. Do not imply these tools cannot verify fixes or that EqualFlow is universally superior.

## Matched third-party mutation experiment

The pinned, independently authored TodoMVC app is run unchanged as the control. Three deliberately injected, labelled changes in separate served copies remove native controls from sequential focus or suppress keyboard activation. Test contracts, action sequence and assertions are identical between control and mutation. A separate axe checkpoint replays the verified prefix immediately before the target action, preserving actual rule IDs and affected selectors.

The experiment is not blinded, does not establish real defects in the upstream app, and does not represent the general web. Report every result, including failed baselines and unsupported repair candidates. The runtime native focus repair only restores a negative tabindex; it does not synthesize native clicks or modify deployed source.

## Small formative usability evaluation — not yet conducted

Recruit three to five consenting volunteers who have basic desktop web experience; ideally include developers and, where feasible, people who actually rely on keyboard access. Do not claim that nondisabled participants represent disabled users. No names, medical details, recordings or real application data are necessary.

1. Open the public interaction lab on a desktop browser. Ask the participant to complete the sample form using keyboard only in the original version, then repeat in the corrected version. Record completion, where they got stuck, and whether the trace helped. They may stop at any time.
2. Ask the participant to identify what failed and what changed using the measured evidence viewer without coaching. Record whether they identify the correct barrier and distinguish the recorded report from a live automated test.
3. Ask for clarity (1–5), usefulness (1–5), and one concrete improvement. For developer participants, optionally ask them to inspect the local CLI contract and say whether they would use it as a regression test.

Use anonymous participant codes, record actual observations and distinguish opinions from measured outcomes. Report counts and sample size, including negative feedback; no invented users, testimonials or survey results. Do not publish identifying information. If no volunteers participate, say so in the submission.

## Existing upstream behavior — measured case study

[Original workflow](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49519356373) on Percy ES6 and Cypress React pinned TodoMVC implementations: both original mouse rename tasks completed, both keyboard paths failed to reach the existing label within 40 Tab presses. The separately served developer overlay restored both paths, while create-and-complete controls passed on original and comparison builds. Both automatic probes were unsupported. At the matched pre-edit state, Percy reported color-contrast and label; Cypress reported label, unchanged by the comparison overlay. This is complementary task evidence, not proof of static-tool inferiority. Existing known behavior is reproduced, not claimed as a new discovery. Source hashes and full actual focus sequences are retained in docs/real-application-evidence.json; original screenshots and reports are in [the raw artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49519356373/artifacts/16868531925). The test covers two implementations of one demo application and not a real production user study.

## Cross-domain task validation

[Measured run 49640320199](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49640320199) fixed three upstream revisions before running six authored task contracts. Commerce add/quantity, calendar editor/create, and Kanban create passed both paths. Kards card rename failed to reach the existing heading in the bounded keyboard route; a developer-provided local overlay restored the complete rename while the create control remained passing. The automated probe was unsupported. Original tracked files remained unchanged. All six predeclared outcomes matched. This is exploratory task evidence, not population-level accuracy, production impact, or an independent user trial. Full source hashes, task outcomes, scope and raw-report link appear in docs/cross-domain-evidence.json. No external source is claimed as original work.

## Generated source repair on unmodified Kards

The [measured source repair run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49755785897) uses the same pinned original Kards revision as the cross-domain study. The engine maps the observed heading/class and existing click handler to a unique AST creation site, generates a bounded source modification, serves the candidate separately, and accepts it only if the original failure is reproduced and both candidate input paths, controls and initial-page axe-delta gate pass. The exact exported patch passes Git apply check. The original source hash and tracked files remain unchanged. A trusted-only activation negative test rejects a candidate; no verified patch is emitted. This is a deterministic transformation for a limited JavaScript pattern, not general source synthesis or an upstream deployment. No human study has been conducted.
