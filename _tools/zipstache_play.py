#!/usr/bin/env python3
"""The playable page, EN / FR / PT-BR: python3 _tools/zipstache_play.py   (words: play_texts.py; the grids: Zipstache/play/daily,
cut by the app's engine with tools/web_play/dump.sh in the app's repo; then node _tools/play_test.mjs)."""
import html, io, json, os
import segno
from play_texts import P
from zipstache_pages import APPLE, FLOOR, PLAY, ROOT, SITE, UPDATED, num
APPLE_LIVE = False      # the App Store button: only once the page answers there
e = lambda s: html.escape(s, quote=True)
BOWL = ["#3FC25E;--d:#2D8C44", "#3FA0F0;--d:#2D73AD", "#9B6BF5;--d:#704DB0", "#FDBE3E;--d:#B6892D"]
svg = lambda p: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
tile = lambda x, y, c: f'<rect x="{x}" y="{y}" width="23" height="23" rx="5" fill="{c}"/>'
IDEA = {
    "walls": tile(2, 2, "#EADFC9") + tile(27, 2, "#EADFC9") + tile(2, 27, "#EADFC9") + tile(27, 27, "#EADFC9") + '<path d="M26 5v18" stroke="#5A4636" stroke-width="6" stroke-linecap="round"/>',
    "rooms": tile(2, 2, "#FF9A7E") + tile(27, 2, "#7CC4F5") + tile(2, 27, "#FF9A7E") + tile(27, 27, "#7CC4F5"),
    "tube": '<circle cx="26" cy="28" r="21" fill="#8A6238"/><circle cx="26" cy="26" r="21" fill="#C89C6D"/><circle cx="26" cy="26" r="17.5" fill="none" stroke="#2FC0B4" stroke-width="4.5"/><circle cx="26" cy="26" r="13" fill="#4A3222"/>',
}
KINDS = [("e", "easy"), ("m", "medium"), ("h", "hard")]
# The three levels: a small board each, its thread longer and less straight.
LEVELS = [("#BFE59A;--d:#8DBB62", 3, [6, 3, 0, 1, 4, 7, 8, 5, 2]), ("#FFD98A;--d:#D3A546", 4, [0, 4, 5, 1, 2, 3, 7, 6, 10, 11, 15, 14, 13, 9, 8, 12]), ("#FFB59E;--d:#D9806A", 5, [10, 5, 0, 1, 6, 7, 2, 3, 4, 9, 8, 13, 14, 19, 24, 23, 18, 17, 12, 11, 16, 15, 20, 21, 22])]
def mini(n, way):
    c = 46 / n; at = lambda k: f"{k % n * c + c / 2:.1f} {k // n * c + c / 2:.1f}"; line = "M" + "L".join(at(k) for k in way); w = c * .3
    return '<svg viewBox="0 0 46 46" aria-hidden="true">' + "".join(f'<rect x="{i % n * c + .8:.1f}" y="{i // n * c + .8:.1f}" width="{c - 1.6:.1f}" height="{c - 1.6:.1f}" rx="{c * .2:.1f}" fill="#fff" opacity=".8"/>' for i in range(n * n)) + f'<path d="{line}" fill="none" stroke="#A32241" stroke-width="{w:.1f}" stroke-linecap="round" stroke-linejoin="round"/><path d="{line}" fill="none" stroke="#CC3C5E" stroke-width="{w * .62:.1f}" stroke-linecap="round" stroke-linejoin="round"/></svg>'
DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.6c0-1 1.1-1.6 2-1.1l12.6 8.2c.8.6.8 1.9 0 2.5L8 21.5c-.9.5-2-.1-2-1.1z" fill="currentColor"/></svg>'
PLANT = '<svg class="deco plant" viewBox="0 0 92 226" aria-hidden="true"><path d="M46 0v122" stroke="#CDB395" stroke-width="2.5"/><g fill="none" stroke="#7FB766" stroke-width="3" stroke-linecap="round"><path d="M32 150q-14 24-13 48M40 152q-3 30-4 62M58 150q6 20 1 36M66 148q13 20 12 52"/></g><g fill="#74AB5C"><ellipse cx="17" cy="172" rx="8" ry="5.5"/><ellipse cx="22" cy="200" rx="8" ry="5.5"/><ellipse cx="34" cy="216" rx="8" ry="5.5"/><ellipse cx="60" cy="190" rx="8" ry="5.5"/><ellipse cx="80" cy="192" rx="8" ry="5.5"/></g><g fill="#8CC26A"><ellipse cx="42" cy="186" rx="8" ry="5.5"/><ellipse cx="68" cy="174" rx="8" ry="5.5"/><ellipse cx="74" cy="208" rx="8" ry="5.5"/></g><path d="M18 122h56l-7 32H25z" fill="#E09A70"/><rect x="13" y="116" width="66" height="13" rx="4" fill="#EBB08A"/></svg>'
PHOTO = '<svg class="deco photo" viewBox="0 0 74 82" aria-hidden="true"><rect width="74" height="82" rx="7" fill="#D3AB77"/><rect x="8" y="8" width="58" height="66" rx="3" fill="#FFFBF1"/><g fill="#F6BC86"><ellipse cx="37" cy="50" rx="13" ry="11"/><ellipse cx="22" cy="38" rx="5" ry="6.5"/><ellipse cx="32" cy="30" rx="5" ry="6.5"/><ellipse cx="43" cy="30" rx="5" ry="6.5"/><ellipse cx="53" cy="38" rx="5" ry="6.5"/></g></svg>'


def page(lang):
    t = P[lang]; floor = num(FLOOR, lang)
    f = lambda s: e(s.replace("{floor}", floor))
    up = "../" * t["path"].count("/")                      # to /Zipstache/
    art = f"{up}play/"; url = f"{SITE}/Zipstache/{t['path']}"
    # One campaign a button: Play Console says which one brings players.
    store = lambda where: f"{PLAY}&hl={t['hl']}&referrer=utm_source%3Dsite%26utm_medium%3Dplay_page%26utm_campaign%3D{lang}_{where}"
    code = io.BytesIO(); segno.make(store("qr"), error="l").save(code, kind="svg", xmldecl=False, svgns=True, omitsize=True, border=0, dark="#5A3A28", svgclass=None, lineclass=None); qr = code.getvalue().decode().strip()
    words = {k: v.replace("{floor}", floor) for k, v in t["T"].items()}
    data = json.dumps({"T": words, "lang": lang, "art": art, "store": True, "url": url}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    crumbs = [("Zipstache", f"{SITE}/Zipstache/{t['home']}"), (t["h1"], url)]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": ["VideoGame", "WebApplication"], "@id": url + "#game", "name": "Zipstache", "url": url, "description": t["desc"], "inLanguage": lang,
         "image": f"{SITE}/Zipstache/play/og-{lang}.jpg", "genre": ["Puzzle", "Logic"], "gamePlatform": "Web browser", "applicationCategory": "GameApplication", "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
         "playMode": "https://schema.org/SinglePlayer", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
         "author": {"@type": "Organization", "name": "Ink Learning Studios", "url": f"{SITE}/"}},
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"].split(" | ")[0], "description": t["desc"], "inLanguage": lang, "datePublished": "2026-12-31", "dateModified": UPDATED,
         "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/Zipstache/play/og-{lang}.jpg", "width": 1200, "height": 630}, "mainEntity": {"@id": url + "#game"}, "breadcrumb": {"@id": url + "#path"}, "isPartOf": {"@type": "WebSite", "name": "Ink Learning Studios", "url": f"{SITE}/"}},
        {"@type": "BreadcrumbList", "@id": url + "#path", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(crumbs)]},
        {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": lang, "mainEntity": [{"@type": "Question", "name": q.replace("{floor}", floor), "acceptedAnswer": {"@type": "Answer", "text": a.replace("{floor}", floor)}} for q, a in t["qa"]]}]}
    alts = "\n".join(f'<link rel="alternate" hreflang="{k}" href="{SITE}/Zipstache/{x["path"]}">' for k, x in P.items())
    cur = lambda k: ' aria-current="page"' if k == lang else ""
    alts += f'\n<link rel="alternate" hreflang="pt" href="{SITE}/Zipstache/{P["pt-BR"]["path"]}">'
    others = "\n".join(f'<meta property="og:locale:alternate" content="{x["og"]}">' for k, x in P.items() if k != lang)
    langs = "".join(f'<a href="{up}{x["path"]}" hreflang="{k}" lang="{k}" aria-label="{x["label"]}"{cur(k)}>{x["short"]}</a>' for k, x in sorted(P.items()))
    tool = lambda k, c: f'<button type="button" class="tool" id="{k}" style="--c:{c}"><i><img src="{art}art/{k}.webp" alt="" width="42" height="42"></i>{f(t[k])}</button>'
    tabs = f'<button type="button" data-id="today">{f(t["today"])} <small id="date"></small></button>' + "".join(f'<button type="button" data-id="{k}">{f(words[w])}</button>' for k, w in KINDS)
    levels = "".join(f'<button type="button" data-id="{k}" style="--c:{c}">{mini(n, line)}{f(words[w])}<small id="n-{k}"></small></button>' for (k, w), (c, n, line) in zip(KINDS, LEVELS))
    how = "\n".join(f'<li style="--c:{BOWL[i]}">{f(x)}</li>' for i, x in enumerate(t["how"]))
    ideas = "\n".join(f'<li><svg viewBox="0 0 52 52" aria-hidden="true">{IDEA[k]}</svg><span><b>{f(a)}</b><br>{f(b[0].upper() + b[1:])}</span></li>' for k, a, b in t["ideas"])
    tips = "\n".join(f"<li><b>{f(a)}</b> {f(b)}</li>" for a, b in t["tips"])
    ios = f'<a class="btn quiet" href="{APPLE}">{f(t["get_ios"])}</a>' if APPLE_LIVE else f'<span class="soon">{f(t["soon"])}</span>'
    faq = "\n".join(f"<div><h3>{f(q)}</h3>\n<p>{f(a)}</p></div>" for q, a in t["qa"])
    out = f'''<!doctype html>
<!-- Built by _tools/zipstache_play.py: change the words in play_texts.py, not here. -->
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{f(t["title"])}</title>
<meta name="description" content="{f(t["desc"])}">
<link rel="canonical" href="{url}">
{alts}
<link rel="alternate" hreflang="x-default" href="{SITE}/Zipstache/play/">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="keywords" content="{f(t["keys"])}">
<meta name="author" content="Ink Learning Studios">
<meta name="application-name" content="Zipstache">
<meta name="apple-mobile-web-app-title" content="Zipstache">
<meta name="theme-color" content="#F8F1DE">
<link rel="icon" type="image/png" sizes="96x96" href="{up}icon-96.png">
<link rel="apple-touch-icon" href="{up}icon-180.png">
<link rel="manifest" href="{art}{lang}.webmanifest">
<meta property="og:site_name" content="Zipstache">
<meta property="og:type" content="website">
<meta property="og:locale" content="{t["og"]}">
{others}
<meta property="og:title" content="{f(t["title"])}">
<meta property="og:description" content="{f(t["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/Zipstache/play/og-{lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{f(t["shot"])}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{f(t["title"])}">
<meta name="twitter:description" content="{f(t["desc"])}">
<meta name="twitter:image" content="{SITE}/Zipstache/play/og-{lang}.jpg">
<link rel="preload" href="{art}fonts/fredoka_semibold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{art}art/faces.webp" as="image">
<link rel="modulepreload" href="{art}engine.js">
<link rel="modulepreload" href="{art}board.js">
<link rel="stylesheet" href="{art}play.css">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace("</", chr(60) + chr(92) + "/")}</script>
<script type="application/json" id="data">{data}</script>
<script type="module" src="{art}play.js"></script>
</head>
<body>
<div class="room">
{PLANT}{PHOTO}
<header class="top">
<a class="mark" href="{up}{t["home"]}"><img src="{up}icon-96.png" alt="" width="30" height="30">Zipstache</a>
<nav class="langs" aria-label="{f(t["tongue"])}">{langs}</nav>
<a class="btn head" data-store href="{e(store("head"))}" aria-label="{f(t["install_long"])} – Google Play">{DOWN}<span class="s">{f(t["install"])}</span><span class="l">{f(t["install_long"])}</span></a>
</header>
<main class="stage" id="game">
<div class="say">
<h1>{f(t["h1"])}</h1>
<p>{f(t["lead"])}</p>
</div>
<div class="pick" role="group" aria-label="{f(t["more_h"])}">{tabs}</div>
<div class="game">
<div class="frame"><span class="tag" id="tag" hidden></span><canvas id="board" tabindex="0" role="application" aria-label="{f(t["board"])}" aria-describedby="desc"></canvas></div>
<p class="sr" id="desc"></p>
<p class="word"><i aria-hidden="true"></i><span id="word" role="status">{f(t["lead"])}</span></p>
<span class="sr" id="where" aria-live="assertive"></span>
<div class="tools">{tool("undo", "#8CC4F2;--d:#5C93C2;--o:#D6E3E6;--p:#C6CFCD")}{tool("restart", "#AEDF78;--d:#7DAD4B;--o:#DFECC4;--p:#CBD5AE")}{tool("hint", "#C9BAEE;--d:#9684C9;--o:#E6DEEA;--p:#D1C8D4")}<div class="tool t"><i id="clock">0:00</i>{f(t["time"])}</div></div>
<div class="more"><button type="button" class="btn" id="retry" hidden>{f(words["retry"])}</button><button type="button" class="pill" id="solution" hidden>{f(words["solution"])}</button></div>
<aside class="getit" aria-label="{f(t["card_h"])}"><img src="{up}icon-96.png" alt="" width="52" height="52"><p><b>{f(t["card_h"])}</b>{f(t["card_p"])}</p><div class="shops"><a class="btn" data-store href="{e(store("top"))}" aria-label="{f(t["get"])}">{DOWN}Google Play</a>{ios}</div></aside>
<div class="more start"><button type="button" class="pill" id="first" data-id="1" hidden>{f(t["first"])}</button></div>
<noscript><p class="word">{f(t["noscript"])}</p></noscript>
</div>
</main>
</div>
<div class="below">
<section>
<h2>{f(t["past_h"])}</h2>
<p>{f(t["past_p"])}</p>
<ul class="past" id="past"></ul>
<button type="button" class="link" id="all">{f(t["past_all"])}</button>
</section>
<section>
<h2>{f(t["more_h"])}</h2>
<p>{f(t["more_p"])}</p>
<div class="levels">{levels}</div>
<div class="nums" id="nums" role="group" aria-label="{f(t["more_h"])}" hidden></div>
</section>
<section class="card what">
<div>
<h2>{f(t["what_h"])}</h2>
<p>{f(t["what"])}</p>
<h2>{f(t["how_h"])}</h2>
<ol class="how">
{how}
</ol>
<p>{f(t["how_p"])}</p>
</div>
<figure><img src="{art}art/example.webp" alt="{f(t["solved_alt"])}" width="680" height="702" loading="lazy"><figcaption>{f(t["what_cap"])}</figcaption></figure>
</section>
<section class="card">
<h2>{f(t["ideas_h"])}</h2>
<ul class="ideas">
{ideas}
</ul>
</section>
<section class="card">
<h2>{f(t["tips_h"])}</h2>
<ul class="tips">
{tips}
</ul>
</section>
<section class="card app" id="app">
<img src="{art}art/places.webp" alt="{f(t["places"])}" width="760" height="940" loading="lazy">
<div>
<h2>{f(t["app_h"])}</h2>
<p>{f(t["app_p"])}</p>
<ul>
{"".join(f"<li>{f(x)}</li>" for x in t["app"])}
</ul>
<div class="shops"><a class="btn" data-store href="{e(store("section"))}">{DOWN}{f(t["get"])}</a>{ios}</div>
<p class="free">{f(t["free"])}</p>
<div class="qr" data-store>{qr}<p>{f(t["qr"])}</p></div>
</div>
</section>
<section class="faq" id="faq">
<h2>{f(t["faq_h"])}</h2>
{faq}
</section>
<footer><a href="{up}{t["home"]}">{f(t["about"])}</a><a href="{up}privacy.html">{f(t["privacy"])}</a><span>© 2026 Ink Learning Studios</span></footer>
</div>
<dialog id="won" aria-labelledby="won-title">
<div id="confetti" aria-hidden="true"></div>
<button type="button" id="won-close" aria-label="{f(words["close"])}">{svg('<path d="M5 5l14 14M19 5 5 19"/>')}</button>
<div class="night">
<div class="sky" aria-hidden="true"><div class="rays"></div></div>
<div class="scene" aria-hidden="true"><div class="floor"></div><div class="ring"></div><div class="pist"><i></i></div><canvas id="won-photo"></canvas></div>
<div class="told">
<h2 id="won-title" tabindex="-1" autofocus></h2>
<div class="chips"><span id="won-time"></span><span id="won-extra"></span></div>
<div class="acts">
<div id="won-app"><p class="app-line">{f(words["more"])}</p><a class="btn" href="{e(store("win"))}" data-win="{e(store("win"))}" data-level="{e(store("level"))}">{f(t["get"])}</a></div>
<button type="button" class="btn" id="won-next"></button>
<button type="button" class="btn quiet" id="won-share">{f(words["share"])}</button>
</div>
<p id="won-wait"></p>
</div>
</div>
</dialog>
</body>
</html>
'''
    # A shortcut on the phone's home screen opens today's grid.
    sheet = {"name": t["h1"], "short_name": "Zipstache", "lang": lang, "start_url": f"/Zipstache/{t['path']}", "scope": "/Zipstache/", "display": "standalone", "background_color": "#F8F1DE", "theme_color": "#F8F1DE",
             "icons": [{"src": f"art/icon-{k}.png", "sizes": f"{k}x{k}", "type": "image/png"} for k in (192, 512)]}
    json.dump(sheet, open(os.path.join(ROOT, "Zipstache/play", f"{lang}.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    p = os.path.join(ROOT, "Zipstache", t["path"], "index.html"); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8").write(out); print(t["path"], len(out) // 1024, "KB")


if __name__ == "__main__":
    for k in P: page(k)
