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
