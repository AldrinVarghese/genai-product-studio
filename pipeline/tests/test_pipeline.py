"""
Unit tests. Run from the project folder:
    python -m unittest discover -s pipeline/tests -v

A test = a tiny program that checks one piece of your code gives the expected answer.
If someone changes the code and breaks something, the test fails and tells you.
"""

import sys
import unittest
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))   # so we can import pipeline modules

from prompt_builder import build_prompt, load_templates            # noqa: E402
from quality import product_fill, run_checks, sharpness, white_background  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def product_on(bg, fill=0.8, size=1024):
    """Make a test image: a dark rectangle (the 'product') on a background colour."""
    img = Image.new("RGB", (size, size), bg)
    side = int(size * fill)
    start = (size - side) // 2
    ImageDraw.Draw(img).rectangle([start, start, start + side, start + side], fill=(40, 80, 160))
    return img


class PromptTests(unittest.TestCase):
    def test_prompt_contains_product_and_template_parts(self):
        tpl = load_templates(ROOT / "data" / "templates.json")
        row = {"sku": "SKU-9", "product": "Blue Mug", "category": "kitchen", "template": "main_image_white"}
        p = build_prompt(row, tpl, seed=1)
        self.assertIn("blue mug", p.positive)
        self.assertIn("white", p.positive)
        self.assertIn("watermark", p.negative)

    def test_unknown_template_raises_error(self):
        tpl = load_templates(ROOT / "data" / "templates.json")
        row = {"sku": "SKU-9", "product": "Mug", "category": "kitchen", "template": "nope"}
        with self.assertRaises(ValueError):
            build_prompt(row, tpl, seed=1)


class QualityTests(unittest.TestCase):
    def test_white_background_passes(self):
        self.assertTrue(white_background(product_on((255, 255, 255)))["passed"])

    def test_off_white_background_fails(self):
        self.assertFalse(white_background(product_on((236, 232, 226)))["passed"])

    def test_small_product_fails_fill_rule(self):
        self.assertFalse(product_fill(product_on((255, 255, 255), fill=0.4), 0.6)["passed"])

    def test_blurry_image_fails_sharpness(self):
        blurry = product_on((255, 255, 255)).filter(ImageFilter.GaussianBlur(12))
        self.assertFalse(sharpness(blurry)["passed"])

    def test_good_main_image_passes_everything(self):
        result = run_checks(product_on((255, 255, 255)), {"white_background": True, "min_fill": 0.6})
        self.assertEqual(result["status"], "pass", result["failed"])


if __name__ == "__main__":
    unittest.main()
