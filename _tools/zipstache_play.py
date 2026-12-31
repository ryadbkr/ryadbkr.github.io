#!/usr/bin/env python3
"""The playable page, EN / FR / PT-BR: python3 _tools/zipstache_play.py   (words: play_texts.py; the grids: Zipstache/play/daily,
cut by the app's engine with tools/web_play/dump.sh in the app's repo; then node _tools/play_test.mjs)."""
import html, json, os
from play_texts import P
from zipstache_pages import APPLE, FLOOR, PLAY, ROOT, SITE, num
APPLE_LIVE = False      # the App Store button: only once the page answers there
e = lambda s: html.escape(s, quote=True)
BOWL = ["#3FC25E;--d:#2D8C44", "#3FA0F0;--d:#2D73AD", "#9B6BF5;--d:#704DB0", "#FDBE3E;--d:#B6892D"]
ICON = {
    "undo": '<path d="M9 5 4 10l5 5"/><path d="M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>',
    "restart": '<path d="M20 11a8 8 0 1 0-2.3 6.6"/><path d="M20.5 4.5V11H14"/>',
    "hint": '<path d="M9 18h6M10 21.3h4"/><path d="M8.6 15c-1.8-1.2-2.9-3-2.9-5.2a6.3 6.3 0 0 1 12.6 0c0 2.2-1.1 4-2.9 5.2Z"/>',
}
svg = lambda p: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
tile = lambda x, y, c: f'<rect x="{x}" y="{y}" width="23" height="23" rx="5" fill="{c}"/>'
IDEA = {
    "walls": tile(2, 2, "#EADFC9") + tile(27, 2, "#EADFC9") + tile(2, 27, "#EADFC9") + tile(27, 27, "#EADFC9") + '<path d="M26 5v18" stroke="#5A4636" stroke-width="6" stroke-linecap="round"/>',
    "rooms": tile(2, 2, "#FF9A7E") + tile(27, 2, "#7CC4F5") + tile(2, 27, "#FF9A7E") + tile(27, 27, "#7CC4F5"),
    "tube": '<circle cx="26" cy="28" r="21" fill="#8A6238"/><circle cx="26" cy="26" r="21" fill="#C89C6D"/><circle cx="26" cy="26" r="17.5" fill="none" stroke="#2FC0B4" stroke-width="4.5"/><circle cx="26" cy="26" r="13" fill="#4A3222"/>',
}
PLANT = '<svg class="deco plant" viewBox="0 0 92 226" aria-hidden="true"><path d="M46 0v122" stroke="#CDB395" stroke-width="2.5"/><g fill="none" stroke="#7FB766" stroke-width="3" stroke-linecap="round"><path d="M32 150q-14 24-13 48M40 152q-3 30-4 62M58 150q6 20 1 36M66 148q13 20 12 52"/></g><g fill="#74AB5C"><ellipse cx="17" cy="172" rx="8" ry="5.5"/><ellipse cx="22" cy="200" rx="8" ry="5.5"/><ellipse cx="34" cy="216" rx="8" ry="5.5"/><ellipse cx="60" cy="190" rx="8" ry="5.5"/><ellipse cx="80" cy="192" rx="8" ry="5.5"/></g><g fill="#8CC26A"><ellipse cx="42" cy="186" rx="8" ry="5.5"/><ellipse cx="68" cy="174" rx="8" ry="5.5"/><ellipse cx="74" cy="208" rx="8" ry="5.5"/></g><path d="M18 122h56l-7 32H25z" fill="#E09A70"/><rect x="13" y="116" width="66" height="13" rx="4" fill="#EBB08A"/></svg>'
PHOTO = '<svg class="deco photo" viewBox="0 0 74 82" aria-hidden="true"><rect width="74" height="82" rx="7" fill="#D3AB77"/><rect x="8" y="8" width="58" height="66" rx="3" fill="#FFFBF1"/><g fill="#F6BC86"><ellipse cx="37" cy="50" rx="13" ry="11"/><ellipse cx="22" cy="38" rx="5" ry="6.5"/><ellipse cx="32" cy="30" rx="5" ry="6.5"/><ellipse cx="43" cy="30" rx="5" ry="6.5"/><ellipse cx="53" cy="38" rx="5" ry="6.5"/></g></svg>'


def page(lang):
    t = P[lang]; floor = num(FLOOR, lang)
    f = lambda s: e(s.replace("{floor}", floor))
    up = "../" * t["path"].count("/")                      # to /Zipstache/
    art = f"{up}play/"; url = f"{SITE}/Zipstache/{t['path']}"
    store = f"{PLAY}&hl={t['hl']}&referrer=utm_source%3Dsite%26utm_medium%3Dplay_page%26utm_campaign%3D{lang}"
    words = {k: v.replace("{floor}", floor) for k, v in t["T"].items()}
    data = json.dumps({"T": words, "lang": lang, "art": art, "store": store, "url": url}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    crumbs = [("Zipstache", f"{SITE}/Zipstache/{t['home']}"), (t["h1"], url)]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": ["VideoGame", "WebApplication"], "@id": url + "#game", "name": "Zipstache", "alternateName": t["h1"], "url": url, "description": t["desc"], "inLanguage": lang,
         "image": f"{SITE}/Zipstache/play/og-{lang}.jpg", "genre": ["Puzzle", "Logic"], "gamePlatform": "Web browser", "applicationCategory": "GameApplication", "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
         "playMode": "SinglePlayer", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}, "isRelatedTo": {"@id": f"{SITE}/Zipstache/#app"},
         "author": {"@type": "Organization", "name": "Ink Learning Studios", "url": f"{SITE}/"}},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(crumbs)]},
        {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": lang, "mainEntity": [{"@type": "Question", "name": q.replace("{floor}", floor), "acceptedAnswer": {"@type": "Answer", "text": a.replace("{floor}", floor)}} for q, a in t["qa"]]}]}
    alts = "\n".join(f'<link rel="alternate" hreflang="{k}" href="{SITE}/Zipstache/{x["path"]}">' for k, x in P.items())
    cur = lambda k: ' aria-current="page"' if k == lang else ""
    langs = "".join(f'<a href="{up}{x["path"]}" hreflang="{k}" lang="{k}" aria-label="{x["label"]}"{cur(k)}>{x["short"]}</a>' for k, x in sorted(P.items()))
    learn = "".join(f'<button type="button" class="n" data-id="{i + 1}" aria-label="{e(words["learnTitle"].replace("{n}", str(i + 1)))}" style="--c:{BOWL[i]}"><i>{i + 1}</i></button>' for i in range(3))
    tool = lambda k, c: f'<button type="button" class="tool" id="{k}" style="--c:{c}"><i>{svg(ICON[k])}</i>{f(t[k])}</button>'
    how = "\n".join(f'<li style="--c:{BOWL[i]}">{f(x)}</li>' for i, x in enumerate(t["how"]))
    ideas = "\n".join(f'<li><svg viewBox="0 0 52 52" aria-hidden="true">{IDEA[k]}</svg><span><b>{f(a)}</b><br>{f(b[0].upper() + b[1:])}</span></li>' for k, a, b in t["ideas"])
    tips = "\n".join(f"<li><b>{f(a)}</b> {f(b)}</li>" for a, b in t["tips"])
    apple = f' <a class="btn quiet" href="{APPLE}">{f(t["get_ios"])}</a>' if APPLE_LIVE else ""
    faq = "\n".join(f"<h3>{f(q)}</h3>\n<p>{f(a)}</p>" for q, a in t["qa"])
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
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#F8F1DE">
<link rel="icon" type="image/png" sizes="96x96" href="{up}icon-96.png">
<link rel="apple-touch-icon" href="{up}icon-180.png">
<meta property="og:site_name" content="Zipstache">
<meta property="og:type" content="website">
<meta property="og:locale" content="{t["og"]}">
<meta property="og:title" content="{f(t["title"])}">
<meta property="og:description" content="{f(t["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/Zipstache/play/og-{lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{f(t["shot"])}">
<meta name="twitter:card" content="summary_large_image">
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
<nav class="langs" aria-label="Language">{langs}</nav>
</header>
<main class="stage" id="game">
<div class="say">
<h1>{f(t["h1"])}</h1>
<p>{f(t["lead"])}</p>
</div>
<div class="pick" role="group" aria-label="{f(t["h1"])}"><span>{f(t["learn"])}</span>{learn}<button type="button" class="day" data-id="today">{f(t["today"])} <small id="date"></small></button></div>
<div class="game">
<div class="frame"><canvas id="board" tabindex="0" role="application" aria-label="{f(t["board"])}" aria-describedby="word"></canvas></div>
<p class="word"><i aria-hidden="true"></i><span id="word" role="status">{f(t["lead"])}</span></p>
<span class="sr" id="where" aria-live="polite"></span>
<div class="tools">{tool("undo", "#8EC7E8;--d:#5E9BBE")}{tool("restart", "#8CC26A;--d:#5F9343")}{tool("hint", "#F5C451;--d:#CB9A2E")}<div class="tool t"><i id="clock">0:00</i>{f(t["time"])}</div></div>
<div class="more"><button type="button" class="btn quiet" id="solution" hidden>{f(words["solution"])}</button><button type="button" class="btn" id="retry" hidden>{f(words["retry"])}</button></div>
<noscript><p class="word">{f(t["noscript"])}</p></noscript>
</div>
</main>
</div>
<section class="lineup">
<h2>{f(t["past_h"])}</h2>
<p>{f(t["past_p"])}</p>
<ul class="past" id="past"></ul>
</section>
<div class="paper">
<section>
<h2>{f(t["how_h"])}</h2>
<ol class="how">
{how}
</ol>
<p>{f(t["how_p"])}</p>
</section>
<section>
<h2>{f(t["ideas_h"])}</h2>
<ul class="ideas">
{ideas}
</ul>
</section>
<section>
<h2>{f(t["tips_h"])}</h2>
<ul class="tips">
{tips}
</ul>
</section>
<section class="app">
<img src="{up}board.webp" alt="{f(t["shot"])}" width="1200" height="628" loading="lazy">
<div>
<h2>{f(t["app_h"])}</h2>
<p>{f(t["app_p"])}</p>
<ul>
{"".join(f"<li>{f(x)}</li>" for x in t["app"])}
</ul>
<a class="btn" href="{e(store)}">{f(t["get"])}</a>{apple}
<p class="free">{f(t["free"])}</p>
</div>
</section>
<section class="faq" id="faq">
<h2>{f(t["faq_h"])}</h2>
{faq}
</section>
<footer><a href="{up}{t["home"]}">{f(t["about"])}</a><a href="{up}privacy.html">{f(t["privacy"])}</a><span>© 2026 Ink Learning Studios</span></footer>
</div>
<dialog id="won" aria-labelledby="won-title">
<div class="night">
<div id="confetti" aria-hidden="true"></div>
<button type="button" id="won-close" aria-label="{f(words["close"])}">{svg('<path d="M5 5l14 14M19 5 5 19"/>')}</button>
<div class="jump" aria-hidden="true"><i></i></div>
<h2 id="won-title" tabindex="-1" autofocus></h2>
<p id="won-line"></p>
<div class="acts">
<button type="button" class="btn" id="won-next"></button>
<div id="won-app"><p class="app-line">{f(words["more"])}</p><br><a class="btn" href="{e(store)}">{f(t["get"])}</a></div>
<button type="button" class="btn quiet" id="won-share">{f(words["share"])}</button>
</div>
<p id="won-wait"></p>
</div>
</dialog>
</body>
</html>
'''
    p = os.path.join(ROOT, "Zipstache", t["path"], "index.html"); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8").write(out); print(t["path"], len(out) // 1024, "KB")


if __name__ == "__main__":
    for k in P: page(k)
