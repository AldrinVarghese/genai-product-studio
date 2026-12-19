"""
run_pipeline.py
---------------
The main batch script. One command runs the whole workflow:

    products.csv + templates.json
        -> build prompts            (prompt_builder.py)
        -> generate N variations    (generators.py)
        -> automatic quality checks (quality.py)
        -> save images + manifest.json  (read by the React review app)

Usage:
    python pipeline/run_pipeline.py                     # mock provider, 4 variations each
    python pipeline/run_pipeline.py --variations 6
    python pipeline/run_pipeline.py --provider openai   # real model (needs OPENAI_API_KEY)
"""

import argparse
import csv
import json
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from generators import get_generator
from prompt_builder import build_prompt, load_templates
from quality import run_checks

ROOT = Path(__file__).resolve().parent.parent


def read_products(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def process_one(job, generator, out_dir, size):
    """Generate ONE image, check its quality and return its manifest entry."""
    prompt, color = job
    started = time.time()
    try:
        img = generator.generate(prompt, size=size, color=color)
    except Exception as err:                         # one failure must not stop the batch
        return {"id": f"{prompt.sku}-s{prompt.seed}", "sku": prompt.sku, "status": "error",
                "error": str(err), "prompt": prompt.to_dict()}

    file_name = f"{prompt.sku}-s{prompt.seed}.png"
    img.save(out_dir / file_name)
    qc = run_checks(img, prompt.rules)
    return {
        "id": f"{prompt.sku}-s{prompt.seed}",
        "sku": prompt.sku,
        "product": prompt.product,
        "template": prompt.template,
        "file": f"outputs/{file_name}",
        "prompt": prompt.to_dict(),
        "quality": qc,
        "status": qc["status"],                      # pass / fail (reviewer decides later)
        "review": "pending",
        "seconds": round(time.time() - started, 2),
    }


def main():
    parser = argparse.ArgumentParser(description="Batch-generate and quality-check product images.")
    parser.add_argument("--products", default=ROOT / "data" / "products.csv")
    parser.add_argument("--templates", default=ROOT / "data" / "templates.json")
    parser.add_argument("--out", default=ROOT / "review-app" / "public")
    parser.add_argument("--provider", default="mock", choices=["mock", "openai"])
    parser.add_argument("--variations", type=int, default=4, help="images per product")
    parser.add_argument("--size", type=int, default=1024)
    parser.add_argument("--workers", type=int, default=4, help="images generated in parallel")
    args = parser.parse_args()

    out_root = Path(args.out)
    img_dir = out_root / "outputs"
    img_dir.mkdir(parents=True, exist_ok=True)

    templates = load_templates(args.templates)
    products = read_products(args.products)
    generator = get_generator(args.provider)

    # 1) Build every prompt first (cheap), so we know the full batch up front.
    jobs = []
    for row in products:
        for v in range(args.variations):
            seed = 1000 + v * 7 + int(row["sku"].split("-")[1])
            jobs.append((build_prompt(row, templates, seed), row.get("color", "#2E86AB")))
    print(f"Batch: {len(products)} products x {args.variations} variations = {len(jobs)} images "
          f"(provider: {generator.name})")

    # 2) Generate + check in parallel (real APIs are slow, so we run several at once).
    started = time.time()
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        items = list(pool.map(lambda j: process_one(j, generator, img_dir, args.size), jobs))

    # 3) Write the manifest = the single source of truth the review app reads.
    summary = {
        "total": len(items),
        "passed": sum(i["status"] == "pass" for i in items),
        "failed": sum(i["status"] == "fail" for i in items),
        "errors": sum(i["status"] == "error" for i in items),
    }
    manifest = {
        "created": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "provider": generator.name,
        "template_version": templates["version"],
        "summary": summary,
        "items": items,
    }
    (out_root / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    took = time.time() - started
    print(f"Done in {took:.1f}s -> {summary['passed']} passed, {summary['failed']} failed QC, "
          f"{summary['errors']} errors")
    print(f"Manifest: {out_root / 'manifest.json'}")


if __name__ == "__main__":
    main()
