# EqualFlow — Accessibility Evidence Lab

GenHacks 2026 entry, V2. EqualFlow compares a mouse journey with a keyboard-only journey, locates the first observed task barrier, applies a controlled fixture repair, and replays both paths to verify the outcome. It is an experimental accessibility regression tool, not a WCAG certification service.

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

Select the AI planning checkbox to request model-based planning; an invalid or unavailable model response falls back to the trusted reference plan and is labelled. Without Ollama, all browser testing and repair verification still work. Model explanations are advisory and not used to determine test outcomes. No paid API is required.

## Real verification

```sh
npm test
npm run benchmark
```

The test suite executes Chromium against 26 controlled fixtures spanning scholarship, clinic, checkout, public service, and career forms; five related variants per domain plus a shared application-failure control. The benchmark writes measured results and raw evidence to `results/`. GitHub Actions is configured to run these commands and upload the evidence. Results are not pre-populated or claimed before execution.

## Scope

- Independent browser contexts for mouse and keyboard journeys.
- Actual task-state assertions, first failure localization, focus traces and screenshots.
- axe-core WCAG-tagged automated audit.
- Evidence-selected runtime patches for custom button keyboard semantics; known fixture replacement for unsupported repairs. Both paths are replayed.
- Optional local LLM planning from live DOM controls, validated against observed controls and independent assertions; optional evidence explanation.
- Local-only server, controlled fixtures only; arbitrary external sites and automated source patches are intentionally not supported yet.

The runtime repair is a deterministic constrained candidate, not AI-generated source code. Reference fixture repairs are explicitly labelled. The 26 related synthetic fixtures are not a statistically representative benchmark. A wrong but valid model-selected control can fail the independent assertion. If both journeys fail, the result is inconclusive, not an isolated keyboard barrier. The planner cannot modify the oracle or execute arbitrary code. A passing task does not prove full accessibility. The static baseline counts any axe violation, so its comparison with task barriers is exploratory rather than a category-matched evaluation.

## Development roadmap

1. Expand to independent multi-page holdout journeys.
2. Add source-code patch proposals with human approval.
3. Develop independent regression checks and holdout scenarios.
4. Publish reproducible benchmark results, demo and deployment instructions.

## AI and third-party disclosure

This project is being developed with ChatGPT-assisted coding. It uses Express, Playwright, axe-core and optionally Ollama with a user-selected model. Model outputs, when enabled, are not ground truth. Preserve the actual execution evidence for the competition submission.

## Container deployment (optional)

`docker build -t equalflow .` then `docker run --rm -p 127.0.0.1:3000:3000 equalflow`.
This exposes the fixture-only app locally; public hosting should add rate limits and resource isolation. The Docker image is not yet verified in CI.
