"""The playable page's pictures, cut from the app's own (path of the app's repo as first argument)."""
import os, subprocess, sys
from PIL import Image
APP = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../Zipstache/play")
R = APP + "/app/src/main/res/drawable-nodpi/"
def save(im, name, q=82):
    im.save("/tmp/_a.png"); out = f"{OUT}/art/{name}"
    subprocess.run(["cwebp", "-quiet", "-q", str(q), "-alpha_filter", "best", "-m", "6", "/tmp/_a.png", "-o", out], check=True)
    print(name, im.size, os.path.getsize(out) // 1024, "KB")
def rs(im, w, h): return im.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
def cell(name, cols, i):
    sh = Image.open(R + name + ".webp").convert("RGBA"); s = sh.width // cols
    return sh.crop((i % cols * s, i // cols * s, (i % cols + 1) * s, (i // cols + 1) * s))
# Pistache's faces on the board, one row: calm, half shut, shut, a glance, oops, happy.
F = 176
faces = [("pistache_idle_bust_sheet", 9, 0), ("pistache_idle_bust_sheet", 9, 12), ("pistache_idle_bust_sheet", 9, 14), ("pistache_idle_bust_sheet", 9, 40), ("pistache_oops_bust_sheet", 6, 4), ("pistache_victory_bust_sheet", 6, 12)]
row = Image.new("RGBA", (F * len(faces), F))
for k, f in enumerate(faces): row.alpha_composite(rs(cell(*f), F, F), (k * F, 0))
save(row, "faces.webp")
for n in ("tidy", "messy"): save(rs(Image.open(R + f"prop_yarn_{n}.webp").convert("RGBA"), 128, 128), f"yarn_{n}.webp")
save(Image.open(R + "pistache_share.webp").convert("RGBA"), "pistache.webp", 84)
# The victory: three poses of one jump (art/victory/pack_jump.py), one scale, the feet on the cell's floor.
src = Image.open(APP + "/art/victory/src/pistache_jump_3d.png").convert("RGBA"); P = 440
# Each pose is one island of pixels: cut by thirds, the first one's tail lands in the second.
import numpy as np
from scipy import ndimage
px = np.array(src); lab, n = ndimage.label(px[..., 3] > 10, np.ones((3, 3))); size = ndimage.sum(lab > 0, lab, range(1, n + 1))
ps = []
for i in sorted(np.argsort(size)[-3:] + 1, key=lambda i: ndimage.center_of_mass(lab == i)[1]):
    one = px.copy(); one[ndimage.binary_dilation(lab == i, iterations=2) == 0] = 0; one = Image.fromarray(one); ps.append(one.crop(one.getbbox()))
k = P * .9 / ps[2].height
row = Image.new("RGBA", (P * 3, P))
for i, p in enumerate(ps):
    p = rs(p, round(p.width * k), round(p.height * k)); row.alpha_composite(p, (i * P + (P - p.width) // 2, P - p.height - round(P * .02)))
save(row, "jump.webp", 80)
# The keys' pictures, the app's own; the icon for the home screen; four places of the app (its store picture, below the title).
for n in ("undo", "restart", "hint"): save(rs(Image.open(R + f"ic2d_{n}.webp").convert("RGBA"), 132, 132), f"{n}.webp")
icon = Image.open(APP + "/art/icon/src/gen_2026-11-11_gapless.png").convert("RGB")
for k in (192, 512): icon.resize((k, k), Image.LANCZOS).quantize(256, dither=1).save(f"{OUT}/art/icon-{k}.png", optimize=True)
if len(sys.argv) > 2: save(Image.open(sys.argv[2]).convert("RGB").crop((0, 424, 1080, 1832)).resize((690, 900), Image.LANCZOS), "places.webp", 80)
from fontTools import subset
for f in ("fredoka_semibold", "nunito_medium", "nunito_extrabold"):
    a = f"{APP}/shared/src/androidMain/res/font/{f}.ttf"; b = f"{OUT}/fonts/{f}.woff2"
    subset.main([a, "--flavor=woff2", "--unicodes=U+0020-007E,U+00A0-00FF,U+0152,U+0153,U+2013,U+2014,U+2018-201D,U+2026,U+202F,U+00D7,U+2022", "--layout-features=*", f"--output-file={b}"]); print(f, os.path.getsize(b) // 1024, "KB")
