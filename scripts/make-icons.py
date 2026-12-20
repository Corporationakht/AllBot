#!/usr/bin/env python3
"""Render AllBot app + bot icons from the owner-supplied master artwork.

Masters (committed in brand/):
  brand/allbot-logo.png      app logo (gradient bubble, star eyes, black bg)
  brand/bot-icons-sheet.png  4x2 sheet: Chief, Research, Konten, Server /
                             Coding, Penulis, Data, Custom (labels below icons)

Outputs: public/icons/*, public/bots/*, public/favicon.ico,
public/apple-touch-icon.png, brand/bots/*, Android launcher foreground and
bot drawables. The black tile is kept (rounded) so the white star eyes stay
readable on light themes; only the corners outside the tile are transparent.

Dev-only helper (needs Pillow):  python3 scripts/make-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BOT_NAMES = ["chief", "research", "konten", "server",
             "coding", "penulis", "data", "custom"]
BLACK = (0, 0, 0, 255)

def content_bbox(img, threshold=35):
    gray = img.convert("L").point(lambda v: 255 if v > threshold else 0)
    box = gray.getbbox()
    if not box:
        raise ValueError("no content found in master artwork")
    return box

def square_tile(mark, size, mark_fraction=0.78, radius_fraction=0.22, background=BLACK):
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inset = 0 if background else round(size * 0.14)
    side = size - 2 * inset
    mask = Image.new("L", (side, side), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, side - 1, side - 1], radius=round(side * radius_fraction), fill=255)
    base = Image.new("RGBA", (side, side), BLACK)
    target = round(side * mark_fraction)
    fitted = mark.copy()
    fitted.thumbnail((target, target), Image.LANCZOS)
    base.alpha_composite(fitted, ((side - fitted.width) // 2,
                                  (side - fitted.height) // 2))
    tile.paste(base, (inset, inset), mask)
    return tile

def logo_mark():
    img = Image.open(ROOT / "brand" / "allbot-logo.png").convert("RGBA")
    return img.crop(content_bbox(img))

def bot_marks():
    sheet = Image.open(ROOT / "brand" / "bot-icons-sheet.png").convert("RGBA")
    w, h = sheet.size
    marks = {}
    for i, name in enumerate(BOT_NAMES):
        col, row = i % 4, i // 4
        # Icon bands exclude the name labels printed under each icon.
        top, bottom = [(0, int(h * 0.382)), (h // 2, int(h * 0.818))][row]
        cell = sheet.crop((col * w // 4 + 4, top,
                           (col + 1) * w // 4 - 4, bottom))
        marks[name] = cell.crop(content_bbox(cell))
    return marks

def main():
    mark = logo_mark()
    icons = ROOT / "public" / "icons"
    icons.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 64, 128, 192, 256, 512):
        square_tile(mark, size).save(icons / f"icon-{size}.png")
    square_tile(mark, 512, mark_fraction=0.62, radius_fraction=0).save(
        icons / "icon-maskable-512.png")
    square_tile(mark, 180, radius_fraction=0).save(
        ROOT / "public" / "apple-touch-icon.png")
    square_tile(mark, 256).save(ROOT / "public" / "favicon.ico",
                                sizes=[(16, 16), (32, 32), (48, 48)])
    fg = ROOT / "android/app/src/main/res/drawable-nodpi"
    fg.mkdir(parents=True, exist_ok=True)
    square_tile(mark, 432, background=None).save(fg / "ic_launcher_foreground.png")
    brand_bots = ROOT / "brand" / "bots"
    public_bots = ROOT / "public" / "bots"
    brand_bots.mkdir(parents=True, exist_ok=True)
    public_bots.mkdir(parents=True, exist_ok=True)
    for name, bot_mark in bot_marks().items():
        square_tile(bot_mark, 512).save(brand_bots / f"{name}.png")
        square_tile(bot_mark, 256).save(public_bots / f"{name}.png")
        square_tile(bot_mark, 192).save(fg / f"bot_{name}.png")
    print("icons written:", icons, public_bots, fg)

if __name__ == "__main__":
    main()
