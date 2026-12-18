"""Draws the home-screen icons into web/public/icons/. Run once after changing the design:
python web/scripts/make_icons.py"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WEB = Path(__file__).resolve().parents[1]
INK, PAPER, ORANGE = "#14213D", "#F6F3EC", "#C2620E"
FONT = WEB / "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff"


def icon(size: int, maskable: bool) -> Image.Image:
    img = Image.new("RGB", (size, size), INK)
    d = ImageDraw.Draw(img)
    # Maskable icons get cropped to a circle by Android: keep the mark inside the middle 60%.
    scale = 0.6 if maskable else 0.78
    font = ImageFont.truetype(str(FONT), int(size * 0.42 * scale / 0.78))
    box = d.textbbox((0, 0), "RR", font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    x, y = (size - w) / 2 - box[0], (size - h) / 2 - box[1] - size * 0.03
    d.text((x, y), "RR", font=font, fill=PAPER)
    # one short orange rule under the letters: the "rising cost" accent
    bar_w, bar_h = w * 0.5, max(2, size * 0.035)
    top = y + box[3] + size * 0.06
    d.rounded_rectangle([(size - bar_w) / 2, top, (size + bar_w) / 2, top + bar_h], radius=bar_h / 2, fill=ORANGE)
    return img


out = WEB / "public/icons"
out.mkdir(parents=True, exist_ok=True)
for size in (192, 512):
    icon(size, False).save(out / f"icon-{size}.png", optimize=True)
    icon(size, True).save(out / f"maskable-{size}.png", optimize=True)
icon(180, False).save(out / "apple-touch-icon.png", optimize=True)
print("icons written to", out)
