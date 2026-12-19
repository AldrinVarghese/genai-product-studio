"""
quality.py
----------
Automatic quality checks for generated product images.

Why? A GenAI model can make 1,000 images in minutes, but a human can't
carefully review 1,000 images. So we let code reject the obvious failures first,
and humans only review the images that pass (the React review app).

Each check returns:  {"name": ..., "passed": True/False, "value": number, "detail": "..."}

Checks (based on common marketplace main-image rules):
  1. resolution       - at least 1000 px on the shortest side (so customers can zoom)
  2. aspect_ratio     - close to square
  3. brightness       - not too dark and not washed out
  4. sharpness        - not blurry (edge strength)
  5. white_background - (main images only) the border is pure white
  6. product_fill     - (main images only) product takes up enough of the frame
"""

from PIL import Image, ImageChops, ImageStat

MIN_SIDE = 1000
SHARPNESS_MIN = 40           # blurry images: ~5-25, sharp images: ~80-220
WHITE_LEVEL = 250            # a pixel counts as "white" if R, G and B are all >= 250
WHITE_SHARE_MIN = 0.95       # 95% of border pixels must be white


def check(name, passed, value, detail):
    return {"name": name, "passed": bool(passed), "value": round(float(value), 3), "detail": detail}


def resolution(img):
    side = min(img.size)
    return check("resolution", side >= MIN_SIDE, side, f"shortest side {side}px (need {MIN_SIDE}+)")


def aspect_ratio(img):
    w, h = img.size
    ratio = w / h
    return check("aspect_ratio", 0.9 <= ratio <= 1.1, ratio, f"width/height = {ratio:.2f} (need ~1.0)")


def brightness(img):
    mean = ImageStat.Stat(img.convert("L")).mean[0]      # 0 = black, 255 = white
    return check("brightness", 60 <= mean <= 245, mean, f"average brightness {mean:.0f} (need 60-245)")


def sharpness(img, top_pixels=400):
    """
    A sharp edge = a big brightness jump between two neighbouring pixels.
    A blurry edge = the same jump spread over many pixels, so each step is small.

    We compare every pixel with its right-hand neighbour, then look at the
    400 strongest jumps. If even those are small, the image is blurry.
    """
    gray = img.convert("L")
    w, h = gray.size
    jumps = ImageChops.difference(gray.crop((0, 0, w - 1, h)), gray.crop((1, 0, w, h)))
    histogram = jumps.histogram()            # how many pixels have jump 0, 1, 2 ... 255
    counted = 0
    strength = 0
    for value in range(255, -1, -1):         # walk down from the biggest jump
        counted += histogram[value]
        if counted >= top_pixels:
            strength = value
            break
    return check("sharpness", strength >= SHARPNESS_MIN, strength,
                 f"strongest edges jump {strength} levels (need {SHARPNESS_MIN}+)")


def border_pixels(img, band=10):
    """Yield the RGB pixels in a thin band around the edge of the image."""
    small = img.resize((200, 200))
    px = small.load()
    w, h = small.size
    for x in range(w):
        for y in range(h):
            if x < band or y < band or x >= w - band or y >= h - band:
                yield px[x, y]


def white_background(img):
    pixels = list(border_pixels(img))
    white = sum(1 for r, g, b in pixels if min(r, g, b) >= WHITE_LEVEL)
    share = white / len(pixels)
    return check("white_background", share >= WHITE_SHARE_MIN, share,
                 f"{share:.0%} of border is pure white (need {WHITE_SHARE_MIN:.0%}+)")


def product_fill(img, min_fill):
    """
    How much of the frame the product uses.
    We find the bounding box of all 'non-white' pixels and compare its longest side
    with the image size. (Works for white-background images.)
    """
    gray = img.convert("L").resize((256, 256))
    mask = gray.point(lambda v: 255 if v < 240 else 0)   # product = not near-white
    box = mask.getbbox()
    if not box:
        return check("product_fill", False, 0, "no product found")
    longest = max(box[2] - box[0], box[3] - box[1]) / 256
    return check("product_fill", longest >= min_fill, longest,
                 f"product uses {longest:.0%} of frame (need {min_fill:.0%}+)")


def run_checks(img, rules):
    """Run every check that applies to this template's rules and return a summary."""
    results = [resolution(img), aspect_ratio(img), brightness(img), sharpness(img)]
    if rules.get("white_background"):
        results.append(white_background(img))
        results.append(product_fill(img, rules.get("min_fill", 0.6)))

    passed = sum(r["passed"] for r in results)
    return {
        "checks": results,
        "score": round(passed / len(results), 2),                # 1.0 = every check passed
        "status": "pass" if passed == len(results) else "fail",
        "failed": [r["name"] for r in results if not r["passed"]],
    }


if __name__ == "__main__":
    # Quick manual check on any image:  python pipeline/quality.py path/to/image.png
    import json
    import sys
    image = Image.open(sys.argv[1]).convert("RGB")
    print(json.dumps(run_checks(image, {"white_background": True, "min_fill": 0.6}), indent=2))
