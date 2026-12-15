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
