"""從記憶庫的額度小工具圖示產生 PWA 圖示（192、512、maskable 512）。
用法：python tools/make_icons.py
"""
import os
import sys

from PIL import Image

sys.path.insert(0, r"D:\agent\core\tools")
from make_quota_icon import BG, draw  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
os.makedirs(OUT, exist_ok=True)

im = draw()
im.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, "icon-192.png"))
im.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "icon-512.png"))

# maskable：滿版底色，圖案縮到中間 80% 安全區
m = Image.new("RGBA", (512, 512), BG)
inner = im.resize((400, 400), Image.LANCZOS)
m.alpha_composite(inner, (56, 56))
m.save(os.path.join(OUT, "maskable-512.png"))
print(OUT)
