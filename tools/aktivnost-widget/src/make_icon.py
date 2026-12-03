# Generise app.ico (zaobljeni kvadrat sa stupcima aktivnosti)
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
S = 256
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([8, 8, S - 8, S - 8], radius=56, fill=(32, 34, 40, 255))
bars = [0.35, 0.6, 0.45, 0.85]
bw, gap, base, top = 34, 14, 200, 64
x = (S - (len(bars) * bw + (len(bars) - 1) * gap)) // 2
for h in bars:
    y = base - int((base - top) * h)
    d.rounded_rectangle([x, y, x + bw, base], radius=8, fill=(61, 220, 132, 255))
    x += bw + gap
img.save(out, sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64), (128, 128), (256, 256)])
