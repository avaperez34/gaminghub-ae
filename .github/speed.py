#!/usr/bin/env python3
"""Deploy-time speed pass for gaminghub.ae (run from the decoded site root)."""
import glob, html, os, re, shutil, sys
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
os.chdir(ROOT)

def minify_css(c):
    c = re.sub(r"/\*.*?\*/", "", c, flags=re.S)
    c = re.sub(r"\s+", " ", c)
    c = re.sub(r"\s*([{};,])\s*", r"\1", c)
    c = c.replace(";}", "}")
    return c.strip()

def minify_html(h):
    parts = re.split(r"(<style>.*?</style>|<script[^>]*>.*?<\/script>|<textarea\b.*?</textarea>|<pre\b.*?</pre>)", h, flags=re.S)
    res = []
    for i, part in enumerate(parts):
        if i % 2 == 1:
            res.append(part)
            continue
        part = re.sub(r"<!--.*?-->", "", part, flags=re.S)
        part = re.sub(r">\s+<", "> <", part)
        part = re.sub(r"\n\s*", " ", part)
        res.append(part)
    h = "".join(res)
    blocks = "html|head|body|header|nav|main|section|footer|div|ul|ol|li|dialog|aside|form|figure|h1|h2|h3|p"
    h = re.sub(r"(</?(?:" + blocks + r")(?:\s[^>]*)?>) (?=<)", r"\1", h)
    h = re.sub(r"> (</?(?:" + blocks + r")(?:\s[^>]*)?>)", r">\1", h)
    return h.strip() + "\n"

base = open("assets/css/site.css", encoding="utf-8").read()
extra = open("assets/css/gaminghub.css", encoding="utf-8").read()
base = base.replace('font-weight:400 700;font-stretch:50% 125%;', 'font-weight:400 700;')
CSS = minify_css(base + "\n" + extra)


# Forms paused (spam, 2026-12-31): strip any Web3Forms form at deploy time so a
# regenerated page can never reintroduce submissions or an access key.
PAUSED_EN = '<div class="full" role="status"><strong>Forms paused.</strong> Submissions are temporarily closed to stop spam. This page does not collect or send your details.</div>'
PAUSED_AR = '<div class="full" role="status"><strong>النماذج متوقفة مؤقتًا.</strong> الإرسال مغلق مؤقتًا لوقف الرسائل المزعجة. هذه الصفحة لا تجمع بياناتك ولا ترسلها.</div>'
def strip_forms(h, ar):
    return re.sub(r'<form\b[^>]*web3forms[^>]*>.*?</form>', PAUSED_AR if ar else PAUSED_EN, h, flags=re.S|re.I)

pages = sorted(glob.glob("*.html") + glob.glob("ar/*.html"))
for f in pages:
    h = open(f, encoding="utf-8").read()
    ar = f.startswith("ar/")
    stripped = strip_forms(h, ar)
    if stripped != h:
        h = stripped
        open(f, "w", encoding="utf-8").write(h)
    if "<style>" in h and 'class="flat"' in h:
        continue
    root404 = f.endswith("404.html")
    p = "/" if root404 else ("../" if ar else "./")
    h = re.sub(r'<html lang="(\w+)" dir="(\w+)">', r'<html lang="\1" dir="\2" class="flat">', h, count=1)
    h = re.sub(r'\n?<script type="importmap">.*?<\/script>', '', h, flags=re.S)
    h = re.sub(r'\n?<link rel="modulepreload"[^>]*>', '', h)
    h = re.sub(r'\n?<canvas id="pad"[^>]*></canvas>', '', h)
    h = re.sub(r'\n?<svg class="pointer".*?</svg>', '', h, flags=re.S)
    if ar:
        h = re.sub(r'<link rel="preload" href="[^"]*saira-latin\.woff2"[^>]*>\n?', '', h)
    css = CSS.replace("url(../", "url(" + p + "assets/")
    h = re.sub(r'<link rel="stylesheet" href="[^"]*assets/css/site\.css">\n<link rel="stylesheet" href="[^"]*assets/css/gaminghub\.css">', lambda m: "<style>" + css + "</style>", h)
    h = h.replace('<script type="module" src=', '<script defer src=')
    h = h.replace('width="188" height="330"', 'width="125" height="220"')
    h = re.sub(r'(<div class="slot"[^>]*><img [^>]*?)(/?>)', lambda m: m.group(1) + ' decoding="async"' + m.group(2) if 'decoding=' not in m.group(1) else m.group(0), h)
    open(f, "w", encoding="utf-8").write(minify_html(h))

img = "assets/img"
for f in sorted(os.listdir(img)):
    path = os.path.join(img, f)
    b, ext = os.path.splitext(f)
    if b == "mark-mask":
        os.remove(path); continue
    im = Image.open(path)
    if b.startswith("still") or b in ("hero-bg", "hero-bg-phone", "tower"):
        im.save(path, "WEBP", quality=60, method=6)
    elif b == "share":
        im.convert("RGB").save(path, "JPEG", quality=80, optimize=True, progressive=True)
    elif b in ("logo-mark", "logo-word", "icon"):
        hgt = {"logo-mark": 220, "logo-word": 60, "icon": 180}[b]
        im = im.convert("RGBA")
        if im.height <= hgt and os.path.getsize(path) < 10000:
            continue  # already compressed
        w = round(im.width * hgt / im.height)
        im2 = im if hgt == im.height else im.resize((w, hgt), Image.LANCZOS)
        im2.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
chars = set(chr(c) for c in range(32, 127))
for f in pages + ["assets/js/site.js"]:
    t = open(f, encoding="utf-8").read()
    chars |= set(html.unescape(t) if f.endswith(".html") else t)
latin = "".join(sorted(c for c in chars if ord(c) < 0x0600 or 0x1E00 <= ord(c) < 0x2070))
arabic = "".join(sorted(c for c in chars if 0x0600 <= ord(c) <= 0x06FF or 0x0750 <= ord(c) <= 0x077F or 0xFB50 <= ord(c) <= 0xFEFC))

def sub(src, text, dst):
    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.flavor = "woff2"
    font = subset.load_font(src, opts)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    subset.save_font(font, dst, opts)

saira = "assets/fonts/saira-latin.woff2"
inst = instancer.instantiateVariableFont(TTFont(saira), {"wdth": 112, "wght": (400, 700)})
inst.flavor = None
inst.save("assets/fonts/_saira.ttf")
sub("assets/fonts/_saira.ttf", latin, saira)
os.remove("assets/fonts/_saira.ttf")
sub("assets/fonts/readex-pro-latin.woff2", latin, "assets/fonts/_rl.woff2")
os.replace("assets/fonts/_rl.woff2", "assets/fonts/readex-pro-latin.woff2")
sub("assets/fonts/readex-pro-arabic.woff2", arabic, "assets/fonts/_ra.woff2")
os.replace("assets/fonts/_ra.woff2", "assets/fonts/readex-pro-arabic.woff2")

for d in ("assets/vendor", "assets/models", "assets/css"):
    shutil.rmtree(d, ignore_errors=True)
for f in ("assets/js/pad.js", "assets/js/stage.js", "assets/js/skyline.js", "assets/js/config.js"):
    if os.path.exists(f):
        os.remove(f)
print("speed pass done")
