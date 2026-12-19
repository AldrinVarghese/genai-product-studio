"""
generators.py
-------------
The "image generator" part of the pipeline.

Key idea: the pipeline talks to ONE simple interface -> generate(prompt, size).
Behind that interface we can plug in different "providers":

  * MockGenerator   - draws a fake product photo with Pillow. Free, offline, instant.
                      Used for demos and tests, so the whole pipeline can run anywhere.
  * OpenAIGenerator - calls a real text-to-image API (optional, needs an API key).

Swapping providers without touching the rest of the code is called the
"adapter" / "strategy" pattern. At Amazon this is how you'd evaluate a new
foundation model: add a new provider class, run the same batch, compare quality.
"""

import base64
import io
import json
import os
import random
import urllib.request

from PIL import Image, ImageDraw, ImageFilter


class MockGenerator:
    """Draws a simple, deterministic 'product shot' so the pipeline can be demoed without AI."""

    name = "mock"

    def generate(self, prompt, size=1024, color="#2E86AB"):
        rng = random.Random(prompt.seed)          # same seed -> same picture every run
        white_bg = prompt.rules.get("white_background", False)

        # 1) Background. Sometimes the "model" makes a mistake (off-white),
        #    so the quality checks have something real to catch.
        if white_bg:
            bg = (255, 255, 255) if rng.random() > 0.25 else (236, 232, 226)
        else:
            bg = (rng.randint(150, 230), rng.randint(140, 210), rng.randint(110, 190))
        img = Image.new("RGB", (size, size), bg)
        draw = ImageDraw.Draw(img)

        # 2) Product size. Sometimes too small -> fails the "fill" rule.
        fill = rng.choice([0.45, 0.7, 0.75, 0.8]) if white_bg else rng.uniform(0.35, 0.6)
        w = int(size * fill * 0.75)
        h = int(size * fill)
        x0 = (size - w) // 2 + rng.randint(-20, 20)
        y0 = (size - h) // 2 + rng.randint(-20, 20)

        # 3) Soft shadow under the product.
        shadow = Image.new("L", (size, size), 0)
        ImageDraw.Draw(shadow).ellipse([x0, y0 + h - 30, x0 + w, y0 + h + 30], fill=90)
        shadow = shadow.filter(ImageFilter.GaussianBlur(25))
        img.paste((90, 90, 90), (0, 0), shadow)

        # 4) The "product": a rounded block in the product color with a label.
        draw = ImageDraw.Draw(img)
        draw.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=int(w * 0.18), fill=color)
        draw.rounded_rectangle([x0 + w * 0.15, y0 + h * 0.35, x0 + w * 0.85, y0 + h * 0.6],
                               radius=12, fill=(245, 245, 245))
        draw.text((x0 + w * 0.2, y0 + h * 0.45), prompt.product[:18], fill=(30, 30, 30))

        # 5) Sometimes the image comes out blurry -> fails the "sharpness" check.
        if rng.random() < 0.15:
            img = img.filter(ImageFilter.GaussianBlur(6))
        return img


class OpenAIGenerator:
    """
    Optional real provider. Only used when you run with  --provider openai
    and the OPENAI_API_KEY environment variable is set.
    (Never put API keys in code or in GitHub.)
    """

    name = "openai"
    url = "https://api.openai.com/v1/images/generations"

    def __init__(self, model="gpt-image-1"):
        self.key = os.environ.get("OPENAI_API_KEY")
        if not self.key:
            raise RuntimeError("Set OPENAI_API_KEY to use the openai provider.")
        self.model = model

    def generate(self, prompt, size=1024, color=None):
        # This API has no separate negative prompt, so we add it as "Avoid: ..."
        text = f"{prompt.positive}. Avoid: {prompt.negative}."
        body = json.dumps({"model": self.model, "prompt": text,
                           "size": f"{size}x{size}", "n": 1}).encode()
        req = urllib.request.Request(self.url, data=body, headers={
            "Authorization": f"Bearer {self.key}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.load(resp)
        raw = base64.b64decode(data["data"][0]["b64_json"])
        return Image.open(io.BytesIO(raw)).convert("RGB")


def get_generator(name):
    """Factory: turn a provider name into a generator object."""
    if name == "mock":
        return MockGenerator()
    if name == "openai":
        return OpenAIGenerator()
    raise ValueError(f"Unknown provider: {name}")
