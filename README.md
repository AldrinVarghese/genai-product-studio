# GenAI Product Studio

A small end-to-end prototype of a **GenAI visual-content workflow for e-commerce product images**:

```
products.csv + prompt templates
        │
        ▼
 Python pipeline  ──►  build prompts  ──►  generate N variations  ──►  automatic quality checks
                                                                          │
                                                                          ▼
                                                                    manifest.json
                                                                          │
                                                                          ▼
                                       React review app  ──►  human approve / reject  ──►  export approved
```

It answers a real production question: **how do you let a team generate hundreds of product images
with AI, keep them consistent, and only spend human review time on images worth reviewing?**

## What it shows

| Area | What's in the code |
|---|---|
| Prompt engineering framework | `data/templates.json` + `pipeline/prompt_builder.py` — versioned templates with a fixed structure (subject · style · background · lighting · camera) and a shared negative prompt, so results stay consistent across products |
| Batch automation | `pipeline/run_pipeline.py` — reads a product list, builds every prompt, generates variations in parallel (thread pool), never lets one failure stop the batch |
| Model/provider abstraction | `pipeline/generators.py` — one `generate()` interface; a free offline `MockGenerator` for demos/tests and an optional real text-to-image provider. Adding a new model = adding one class |
| Automated quality checks | `pipeline/quality.py` — resolution, aspect ratio, brightness, blur detection, pure-white background and product-fill rules for marketplace main images |
| Reproducibility | Every image records its prompt, negative prompt, seed and template version in `manifest.json` |
| Review UI for creators | `review-app/` (React + Vite) — three layouts (Focus: list + 2x inspect + checks · Gallery · Board by stage), plain-language batch verdict, KPI cards that filter, pipeline progress strip, "How this image was made" (template → prompt → seed → score), keyboard review (← → A R U /), undo, decisions saved locally, export of approved images. Glass (light) and Studio (dark) themes and four motion styles, built on my own design-system tokens (DM Sans, status = colour + word, reduced-motion support) |
| Tests | `pipeline/tests/` — unit tests for prompts and each quality check |

## Run it

**1. Python pipeline** (Python 3.10+)

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python pipeline/run_pipeline.py                 # 6 products x 4 variations, mock provider
python -m unittest discover -s pipeline/tests -v
```

Output goes to `review-app/public/outputs/` and `review-app/public/manifest.json`.

Optional real model: `export OPENAI_API_KEY=...` then `python pipeline/run_pipeline.py --provider openai --variations 1`
(keys are read from the environment, never stored in the repo).

**2. Review app** (Node 18+)

```bash
cd review-app
npm install
npm run dev          # open the printed http://localhost:5173 link
```

## Notes and next steps

- The mock generator draws simple placeholder "product shots" and deliberately makes some mistakes
  (off-white background, product too small, blur) so the quality checks have real failures to catch.
- Ideas to extend: perceptual similarity to a reference product photo (to catch wrong colour/shape),
  a "regenerate with tweaked prompt" button that writes back to the pipeline, prompt A/B comparison
  across models, and a cost/latency report per provider.

Built as a learning prototype by Aldrin Varghese (UI/UX Designer), with help from an AI coding assistant.
