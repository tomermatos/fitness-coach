"""יוצר את אייקוני האפליקציה. הרצה: python3 tools/make_icons.py"""
from PIL import Image, ImageDraw
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
def icon(size, path):
    s = size
    img = Image.new('RGB', (s, s), (17, 24, 39))
    d = ImageDraw.Draw(img)
    g = (52, 211, 153)
    # משקולת: מוט + שתי צלחות
    bar_h = s*0.07
    d.rounded_rectangle([s*0.2, s/2-bar_h/2, s*0.8, s/2+bar_h/2], radius=bar_h/2, fill=g)
    for x in (0.24, 0.66):
        d.rounded_rectangle([s*x, s*0.3, s*(x+0.1), s*0.7], radius=s*0.03, fill=g)
    for x in (0.15, 0.79):
        d.rounded_rectangle([s*x, s*0.38, s*(x+0.06), s*0.62], radius=s*0.02, fill=g)
    img.save(path)
icon(192, root/'icons/icon-192.png'); icon(512, root/'icons/icon-512.png'); icon(180, root/'icons/apple-touch-icon.png')
