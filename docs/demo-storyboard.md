# EqualFlow — three-minute demo storyboard

Target duration: 2:45–2:55. Record the actual interface and actual investigation; do not replace browser evidence with fabricated animations or results. English narration draft below. Adjust the final video to the current competition requirements.

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:20 | Scholarship application, original fixture. Mouse can select programme; keyboard cannot reach it. | "Imagine completing a scholarship application, except the programme selector is impossible to reach with a keyboard. The website looks normal, but a person can be blocked from an essential service." |
| 0:20–0:40 | EqualFlow fixture dashboard. Select unreachable selector and start real investigation. | "EqualFlow measures accessibility as a task, not just a list of rules. It runs the same journey in independent browser sessions, with mouse and keyboard interaction." |
| 0:40–1:05 | Browser evidence, failed step and focus trace. | "Both journeys have independent assertions. Here the mouse succeeds, but the keyboard cannot reach the programme selector. We can identify the exact failing step and inspect the recorded focus trace." |
| 1:05–1:30 | Verified source transformation and replay. | "EqualFlow proposes a constrained correction, replays both paths and checks whether the original expected result is reached. This is evidence of the tested task, not a claim that the entire website is accessible." |
| 1:30–1:55 | Journey Studio, then captured adaptive model evidence. | "Developers can define their own tasks, or use local AI to select observed controls across pages. The model cannot change the expected results. The keyboard path replays the same selected actions." |
| 1:55–2:25 | Measured judge showcase. Show 32 fixtures and 23 seeded barriers; custom-app rejected case. | "Our CI detected all 23 seeded barriers in 32 controlled cases. In six additional synthetic custom-app cases, it detected four barriers, verified two runtime probes, rejected one ineffective candidate and identified one unsupported repair. We preserve the failures, not just the successes." |
| 2:25–2:45 | Upstream experiment record, repository and evidence viewer. | "We also evaluated two tasks on an unmodified upstream TodoMVC application. Both input methods completed those tasks, although the static audit found one rule violation. These complementary signals help developers prioritize actual task barriers." |
| 2:45–2:55 | EqualFlow title and verified links. | "Every journey matters. EqualFlow turns accessibility testing into observable, repeatable evidence." |

## Recording checklist

- Use a fresh disposable fixture; do not show personal data, credentials or local secrets.
- Record the actual successful browser run and repair evidence.
- If using the static showcase, say explicitly that the evidence was recorded in CI.
- Show the rejected candidate and explain why it remains rejected.
- Keep the model experiment label and measured sample size visible.
- Verify the public showcase URL before including it on screen.
- Upload the actual recording through the user's chosen video account; do not claim a video has been created before recording.
