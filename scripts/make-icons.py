#!/usr/bin/env python3
"""Render AllBot icon PNGs/favicon from the geometry in brand/allbot-icon.svg.

Dev-only helper (needs Pillow). The committed PNGs are the deliverable;
re-run this only when the logo changes:  python3 scripts/make-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SS = 4  # supersample factor
VIOLET, BLUE, TEAL, AMBER, WHITE = (109, 74, 255), (59, 91, 255), (0, 179, 164), (255, 176, 32), (255, 255, 255)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size)
            px[x, y] = lerp(VIOLET, BLUE, t * 2) if t < 0.5 else lerp(BLUE, TEAL, (t - 0.5) * 2)
    return img


def draw(size, tile=True, pad=0.0):
    """Draw the logo at `size` px. pad = fraction of safe-zone padding (maskable)."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    if tile:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=s * 116 / 512, fill=255)
        img.paste(gradient(s).convert("RGBA"), (0, 0), mask)
        sheen = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        sp = sheen.load()
        for y in range(s):
            a = max(0, int(71 * (1 - y / (s * 0.45)))) if y < s * 0.45 else 0
            for x in range(s):
                sp[x, y] = (255, 255, 255, a)
        img.alpha_composite(Image.composite(sheen, Image.new("RGBA", (s, s), (0, 0, 0, 0)), mask))
    d = ImageDraw.Draw(img)
    k = s / 512 * (1 - 2 * pad)
    o = s * pad

    def X(v):
        return o + v * k

    # chat bubble + tail
    d.rounded_rectangle([X(100), X(101), X(412), X(333)], radius=75 * k, fill=WHITE)
    d.polygon([(X(140), X(310)), (X(214), X(333)), (X(152), X(398)), (X(126), X(392))], fill=WHITE)
    for cx, color in [(176, VIOLET), (256, TEAL), (336, AMBER)]:
        d.ellipse([X(cx - 34), X(183), X(cx + 34), X(251)], fill=color)
        d.ellipse([X(cx - 22), X(195), X(cx - 2), X(215)], fill=(255, 255, 255, 230))
    return img.resize((size, size), Image.LANCZOS)


def main():
    icons = ROOT / "public" / "icons"
    icons.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 64, 128, 192, 256, 512):
        draw(size).save(icons / f"icon-{size}.png")
    draw(512, pad=0.10).save(icons / "icon-maskable-512.png")
    draw(180).save(ROOT / "public" / "apple-touch-icon.png")
    draw(256).save(ROOT / "public" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    # Android adaptive-icon foreground (transparent, safe-zone padded)
    fg = ROOT / "android/app/src/main/res/drawable-nodpi"
    fg.mkdir(parents=True, exist_ok=True)
    draw(432, tile=False, pad=0.16).save(fg / "ic_launcher_foreground.png")
    print("icons written to", icons)


if __name__ == "__main__":
    main()
