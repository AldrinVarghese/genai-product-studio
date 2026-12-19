"""
prompt_builder.py
-----------------
Turns one product row + one template into a full image-generation prompt.

Why a template "framework"?
  If every artist writes prompts by hand, results are inconsistent.
  A template fixes the parts that must always be the same (background, lighting,
  camera, negative prompt) and only swaps in the product details.
  Same structure every time -> consistent images at scale.

Prompt structure we use (in this order):
  subject  ->  style  ->  background  ->  lighting  ->  camera
  + a separate NEGATIVE prompt (things the model must avoid).
"""

import json
from dataclasses import dataclass, asdict
from pathlib import Path


@dataclass
class Prompt:
    """Everything the generator needs for one image request."""
    sku: str
    product: str
    template: str
    template_version: str
    positive: str     # what we WANT in the image
    negative: str     # what we do NOT want
    seed: int         # same seed + same prompt = same image (reproducible)
    rules: dict       # quality rules for this template (used later by quality.py)

    def to_dict(self):
        return asdict(self)


def load_templates(path):
    """Read templates.json and return it as a Python dict."""
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def build_prompt(row, templates, seed):
    """
    row       = one product from products.csv, e.g. {"sku": "SKU-001", "product": "Steel Water Bottle", ...}
    templates = the dict loaded from templates.json
    seed      = a number; changing it gives a different variation of the same prompt
    """
    name = row["template"]
    if name not in templates["templates"]:
        raise ValueError(f"Unknown template '{name}' for {row['sku']}")
    t = templates["templates"][name]

    subject = f"a {row['product'].lower()} ({row['category']} product)"
    parts = [subject, t["style"], t["background"], t["lighting"], t["camera"]]
    positive = ", ".join(parts)

    return Prompt(
        sku=row["sku"],
        product=row["product"],
        template=name,
        template_version=templates["version"],
        positive=positive,
        negative=templates["negative_prompt"],
        seed=seed,
        rules=t["rules"],
    )


if __name__ == "__main__":
    # Quick manual check:  python pipeline/prompt_builder.py
    root = Path(__file__).resolve().parent.parent
    tpl = load_templates(root / "data" / "templates.json")
    demo = {"sku": "SKU-001", "product": "Steel Water Bottle", "category": "kitchen",
            "color": "#2E86AB", "template": "main_image_white"}
    p = build_prompt(demo, tpl, seed=42)
    print("POSITIVE:", p.positive)
    print("NEGATIVE:", p.negative)
