# Local AI model selection protocol

## Why compare models?

The initial Qwen2.5 1.5B semantic experiment contained an evaluator-scope bug. Its original raw choices were independently rescored as 18/24. The corrected evaluator's [rerun](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49508620953) scored 20/24 with no fallbacks. The subsequent context-aware planner [run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49508833627) scored 18/24 with no fallbacks. These are separate executions, not evidence of a reliable improvement. Both had the same lexical baseline (11/24) and first-control baseline (2/24).

The [strict upstream evaluation](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49508893846) completed zero of two journeys with the correct controls and successful mouse and keyboard states. Both runs stopped at the individual-item completion step. The earlier state-only success is not equivalent to strict control-selection success.

## Comparison

Run the `Local model scale comparison` GitHub Actions workflow. Each model runs on its own standard CPU runner and uses the same checkout, 24 semantic cases and two pinned TodoMVC journeys. The matrix includes Qwen2.5 1.5B, Qwen3 4B and Qwen3 8B. Temperature 0, seed 42, context 4096 and output cap 64 are fixed. Qwen3 thinking is disabled for this bounded structured-output comparison. A fixed seed does not guarantee reproducibility across runtime or hardware versions.

Record:
- Genuine AI control selection correctness, paired-order consistency and fallback count.
- Strict and state-only upstream journey completion, reference identity mismatches, and incomplete journeys.
- Per-request inference timings and token counts, wall-clock duration, sampled container memory and CPU utilization.
- Model tag, digest, quantization metadata, Ollama image digest and runner resource metadata.

Every failed or unsupported experiment remains visible. Missing artifacts or service failures are not zero-cost successful inference. Container memory samples are approximate, not an exact peak or model-only RAM measurement. Model scale and architecture generation differ, so do not attribute differences solely to parameter count.

Choose the smallest model that provides reliable task results. Prioritize strict upstream completion and semantic correctness; use latency and memory as practical tie-breakers. Do not hard-code these benchmark answers or tune on a purported held-out test. Before claiming improved generalization, evaluate newly authored tasks and independent applications separately.

These experiments use only project-related workloads and standard CPU runners; no paid model API is required. Larger models are optional. The deterministic engine remains usable without an LLM.

## Measured comparison result

[Original model scale run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185): Qwen2.5 1.5B 18/24, Qwen3 4B 12/24, Qwen3 8B 24/24; strict upstream completion 0/2, 0/2, 2/2 respectively. All three completed the semantic suite without fallback. Total semantic benchmark wall time was 48.375, 82.664 and 142.563 seconds on separate CPU runners. Qwen3 8B correctly selected 7/7 targets across the two related upstream journeys without fallback. These results reflect one run and the same small authored evaluation set; they are not universal accuracy. Recommended optional high-accuracy model: `qwen3:8b`. Use the deterministic path if model resources are unavailable. A separate newly authored challenge suite is in `ai-challenge-benchmark.mjs`; report its results separately, including failures.

## Subsequent validation and safety guard

After richer native role and item context discovery, Qwen2.5 1.5B achieved 2/2 strict upstream journeys and 7/7 exact targets, zero fallback ([run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511087338)), but a separate semantic run fell to 14/24 ([run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49510957571)). On five newly authored challenge flows, Qwen3 8B achieved 3/5 and 4/6 exact targets ([run](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49511577125)); incorrect targets included an instruction-like page label. Do not claim injection immunity or general 100% accuracy. The newer guard blocks invalid or unknown target identity before the action and skips replay. Its updated challenge run must be evaluated separately, not substituted for the earlier failure. Activation selection excludes ordinary text fields; use a declared text step with commitKey Enter when intended.

### Revalidation after fail-closed target guard

The repeated five-flow suite at [run 49512770381](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49512770381) passed 5/5 with 6/6 exact model-selected targets, zero fallback, and one verified runtime repair. The previous 3/5 result remains in the record. The suite was already known during the changes; this is a regression result, not independent generalization or proof of resistance to arbitrary prompt injection. The [full browser verification](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49512770359) passed 19/19 tests, including blocking wrong-target actions before execution or replay.

## Measured resource use (original scale comparison)

The downloaded artifacts of run 49509686185 provide the model digest, Q4_K_M quantization, and actual sampled Docker container memory. These are sampled maxima, not guaranteed peaks or total machine RAM. Per-case duration includes target selection and scoring overhead; wall time includes browser setup and all 24 semantic cases.

| Model | Downloaded model bytes | Max sampled container GiB | Median case seconds | Total semantic seconds |
|---|---:|---:|---:|---:|
| Qwen2.5 1.5B | 986061892 | 1.338 | 1.800 | 48.375 |
| Qwen3 4B | 2497293931 | 3.833 | 3.133 | 82.664 |
| Qwen3 8B | 5225388164 | 6.217 | 5.439 | 142.563 |

[1.5B raw artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185/artifacts/16863882510) · [4B raw artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185/artifacts/16863732421) · [8B raw artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49509686185/artifacts/16863004964). No GPU was explicitly requested by the workflow; the 4B service reported a nonzero `size_vram` field, so this is not a controlled identical-hardware latency study. 8B and 1.5B reported zero VRAM. Model tags can change; retain the original digest and environment metadata. The final fixture planner uses exact-target validation with transparent fallback; a later six-fixture run accepted 6/6 1.5B plans without fallback ([run 49515824306](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515824306)); the separate semantic evaluation was 14/24.

## Full model regression with per-replay reference validation

[Run 49515466020](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020), exact revision `f5b3e27c9dbd93b8efdee798bb00646c4eb5e498`: Qwen3 8B scored 23/24 semantic targets (11/12 paired intents correct in both orders), 2/2 strict TodoMVC journeys with 7/7 exact target matches, and 4/5 challenge flows with 5/6 exact targets. No fallbacks. One incorrect semantic selection was recorded in the appointment intent. In the challenge suite, the model attempted to select the security-alert control when asked to disable advertising while retaining security alerts. The independent reference guard classified this as `inconclusive-planning-target` and blocked the action before execution. Inspection of the downloaded [raw artifact](https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49515466020/artifacts/16867266092) confirmed an empty mouse trace, a skipped keyboard replay, empty keyboard trace and `invalid-plan` repair status. These are repeated development cases, not new blind holdouts. The earlier 24/24 and 5/5 runs remain historical observations, not a claim of deterministic perfect model performance.
