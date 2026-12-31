#!/usr/bin/env python3
"""The three Zipstache pages (EN, FR, PT-BR) and the sitemap: one source, so no page says an old number.

When the game grows, change REGIONS / DOORS / UPDATED here and run:  python3 _tools/zipstache_pages.py
The counts come from the app repo: app/src/main/assets/levels/*.json and levels/places/*.json.
The privacy and delete pages are not built here (Google holds their URLs): edit them by hand.
"""
import html, json, os
from texts import L
from play_texts import P
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://ryadboubaker.com"
UPDATED = "2026-12-31"
PLAY = "https://play.google.com/store/apps/details?id=com.inktalelearning.zipstache"
APPLE = "https://apps.apple.com/app/id6846068224"
# house, farm, cities, neighbourhood, sports park, airport, ski resort
REGIONS = [185, 250, 200, 600, 200, 150, 150]
DOORS = 38
TOTAL = sum(REGIONS)
FLOOR = TOTAL // 100 * 100          # "1,700+": what titles say, true until the next hundred


def num(n, lang):
    s = f"{n:,}"
    return {"en": s, "fr": s.replace(",", "\u202f"), "pt-BR": s.replace(",", ".")}[lang]


def page(lang):
    t = L[lang]
    v = dict(total=num(TOTAL, lang), floor=num(FLOOR, lang), house=REGIONS[0], doors=DOORS)
    f = lambda s: s.format(**v)
    e = lambda s: html.escape(f(s), quote=True)
    up = "" if lang == "en" else "../"
    url = f"{SITE}/Zipstache/{t['path']}"
    alternates = "\n".join(f'<link rel="alternate" hreflang="{k}" href="{SITE}/Zipstache/{x["path"]}">' for k, x in L.items())
    data = {"@context": "https://schema.org", "@graph": [
        {"@type": ["MobileApplication", "VideoGame"], "@id": f"{SITE}/Zipstache/#app", "name": "Zipstache", "url": url, "description": f(t["desc"]),
         "image": f"{SITE}/Zipstache/og.jpg", "applicationCategory": "GameApplication", "genre": ["Puzzle", "Logic"], "operatingSystem": "Android, iOS",
         "playMode": ["SinglePlayer", "MultiPlayer"], "inLanguage": ["en", "fr", "pt-BR"], "sameAs": [PLAY, APPLE],
         "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
         "author": {"@type": "Organization", "name": "Ink Learning Studios", "url": f"{SITE}/"}},
        {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": lang, "mainEntity": [{"@type": "Question", "name": f(q), "acceptedAnswer": {"@type": "Answer", "text": f(a)}} for q, a in t["qa"]]},
    ]}
    colon = "\u202f:" if lang == "fr" else ":"
    li = lambda xs: "\n".join(f"  <li><b>{e(a)}</b>{colon} {e(b)}</li>" for a, b in xs)
    play = f"{PLAY}&hl={t['hl']}&referrer=utm_source%3Dsite%26utm_medium%3Dweb%26utm_campaign%3D{lang}"
    buttons = f'<p class="get"><a class="btn" href="{html.escape(play)}">{e(t["play"])}</a> <a class="btn alt" href="{APPLE}">{e(t["apple"])}</a></p>'
    cur = lambda k: ' aria-current="page"' if k == lang else ""
    langs = "\n".join(f'  <a href="/Zipstache/{x["path"]}" hreflang="{k}" lang="{k}"{cur(k)}>{x["label"]}</a>' for k, x in L.items())
    rows = "\n".join(f"<tr><td><b>{e(a)}</b><span>{e(b)}</span></td><td>{num(n, lang)}</td></tr>" for (a, b), n in zip(t["regions"], REGIONS))
    ld = json.dumps(data, ensure_ascii=False, indent=1).replace("</", "<\\/")
    rules = "\n".join(f"  <li>{e(r)}</li>" for r in t["rules"])
    faq = "\n".join(f"<h3>{e(q)}</h3>\n<p>{e(a)}</p>" for q, a in t["qa"])
    out = f'''<!doctype html>
<!-- Built by _tools/zipstache_pages.py: change the text there, not here. -->
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t["title"])}</title>
<meta name="description" content="{e(t["desc"])}">
<link rel="canonical" href="{url}">
{alternates}
<link rel="alternate" hreflang="x-default" href="{SITE}/Zipstache/">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="apple-itunes-app" content="app-id=6846068224">
<meta name="theme-color" content="#FBFAF6">
<link rel="icon" type="image/png" sizes="96x96" href="{up}icon-96.png">
<link rel="apple-touch-icon" href="{up}icon-180.png">
<meta property="og:site_name" content="Zipstache">
<meta property="og:type" content="website">
<meta property="og:locale" content="{t["og"]}">
<meta property="og:title" content="{e(t["title"])}">
<meta property="og:description" content="{e(t["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/Zipstache/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="628">
<meta property="og:image:alt" content="{e(t["alt_board"])}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&amp;family=Nunito:wght@400;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}site.css">
<link rel="stylesheet" href="{up}page.css">
<script type="application/ld+json">
{ld}
</script>
</head>
<body>
<main>
<nav class="lang" aria-label="Language">
{langs}
</nav>

<header class="hero">
  <div>
    <h1>{e(t["h1"])}</h1>
    <p class="tag">{e(t["tag"])}</p>
    {buttons}
    <p class="free">{e(t["free"])}</p>
    <p class="try"><a class="btn alt" href="{up}{P[lang]["path"]}">{e(P[lang]["try"])}</a></p>
  </div>
  <img src="{up}pistache.webp" alt="{e(t["alt_hero"])}" width="463" height="720">
</header>

<img class="shot" src="{up}board.webp" alt="{e(t["alt_board"])}" width="1200" height="628">

<section>
<h2>{e(t["how"])}</h2>
<p>{e(t["how_p"])}</p>
<ol>
{rules}
</ol>
<p>{e(t["how_end"])}</p>
</section>

<section>
<h2>{e(t["count"])}</h2>
<p>{e(t["count_p"])}</p>
<table>
<thead><tr><th scope="col">{e(t["th"][0])}</th><th scope="col">{e(t["th"][1])}</th></tr></thead>
<tbody>
{rows}
</tbody>
<tfoot><tr><td><b>Total</b></td><td>{num(TOTAL, lang)}</td></tr></tfoot>
</table>
<p>{e(t["doors"])}</p>
</section>

<section>
<h2>{e(t["ideas"])}</h2>
<p>{e(t["ideas_p"])}</p>
<ul>
{li(t["idea"])}
</ul>
</section>

<img class="shot" src="{up}wall.webp" alt="{e(t["alt_wall"])}" width="1200" height="628" loading="lazy">

<section>
<h2>{e(t["more"])}</h2>
<ul>
{li(t["feats"])}
</ul>
</section>

<section class="faq" id="faq">
<h2>{e(t["faq"])}</h2>
{faq}
</section>

<section class="card end">
<h2>{e(t["end"])}</h2>
{buttons}
</section>

<footer>
  <a href="{up}privacy.html">{e(t["privacy"])}</a>
  <a href="/">Ink Learning Studios</a>
  <p>© 2026 Ink Learning Studios</p>
  <a href="https://pixelpicked.com/game/7ma2WzmXAtv/zipstache-cozy-cat-puzzle" target="_blank" rel="noopener"><img src="https://api.pixelpicked.com/api/badges/7ma2WzmXAtv/live.png?theme=dark" width="250" height="54" alt="Approved on PixelPicked" loading="lazy"></a>
</footer>
</main>
</body>
</html>
'''
    with open(os.path.join(ROOT, "Zipstache", t["path"], "index.html"), "w", encoding="utf-8") as fh:
        fh.write(out)
    print(lang, len(f(t["title"])), "title |", len(f(t["desc"])), "description")


def sitemap():
    alts = "".join(f'    <xhtml:link rel="alternate" hreflang="{k}" href="{SITE}/Zipstache/{x["path"]}"/>\n' for k, x in L.items())
    alts += f'    <xhtml:link rel="alternate" hreflang="x-default" href="{SITE}/Zipstache/"/>\n'
    urls = [f"  <url>\n    <loc>{SITE}/</loc>\n    <lastmod>{UPDATED}</lastmod>\n  </url>\n"]
    urls += [f'  <url>\n    <loc>{SITE}/Zipstache/{x["path"]}</loc>\n    <lastmod>{UPDATED}</lastmod>\n{alts}  </url>\n' for x in L.values()]
    play = "".join(f'    <xhtml:link rel="alternate" hreflang="{k}" href="{SITE}/Zipstache/{x["path"]}"/>\n' for k, x in P.items())
    play += f'    <xhtml:link rel="alternate" hreflang="x-default" href="{SITE}/Zipstache/play/"/>\n'
    play += f'    <xhtml:link rel="alternate" hreflang="pt" href="{SITE}/Zipstache/{P["pt-BR"]["path"]}"/>\n'
    urls += [f'  <url>\n    <loc>{SITE}/Zipstache/{x["path"]}</loc>\n    <lastmod>{UPDATED}</lastmod>\n{play}    <image:image><image:loc>{SITE}/Zipstache/play/og-{k}.jpg</image:loc></image:image>\n  </url>\n' for k, x in P.items()]
    urls += [f"  <url>\n    <loc>{SITE}/{p}</loc>\n  </url>\n" for p in ("flags-ink/", "DominoChain/", "lockstep/")]
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + "".join(urls) + "</urlset>\n")


if __name__ == "__main__":
    for k in L:
        page(k)
    sitemap()
    print("levels", TOTAL)
