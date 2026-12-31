"""The shared link's picture, 1200 x 630, one per language: the page's own board, drawn by its own code, in its own room.
python3 _tools/play_og.py   (needs Playwright and Chrome)"""
import functools, http.server, io, os, threading
from PIL import Image
from playwright.sync_api import sync_playwright
from play_texts import P
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
H = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=ROOT)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
CSS = """:root { --cut: 392px; } body { width: 1200px; height: 630px; overflow: hidden; } .room { height: 630px; }
.frame { position: absolute; right: 56px; top: 38px; width: 546px; } .t { position: absolute; left: 64px; top: 58px; width: 520px; }
h1 { font-size: 78px; line-height: 1.02; } p { font: 800 32px/1.25 Nunito; margin: 18px 0 0; }
.k { position: absolute; left: 60px; bottom: 28px; height: 300px; } .c { position: absolute; left: 276px; bottom: 100px; width: 270px; padding: 18px 22px; border-radius: 28px; background: var(--gold); font: 800 30px/1.2 Nunito; text-align: center; text-wrap: balance; }
.s { position: absolute; left: 60px; bottom: 20px; width: 200px; height: 18px; background: radial-gradient(50% 50%, rgba(90,58,40,.25), transparent); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
    for k, t in P.items():
        pg.goto(f"http://127.0.0.1:{srv.server_port}/Zipstache/privacy.html")
        pg.set_content(f"""<base href="/Zipstache/play/"><link rel=stylesheet href=play.css><style>{CSS}</style><div class=room><div class=t><h1>{t['big']}</h1><p>{t['small']}</p></div>
<div class=s></div><img class=k src=art/pistache.webp><div class=c>{t['chip']}</div><div class=frame><canvas id=board></canvas></div></div>
<script type=module>import {{Level, Walk}} from './engine.js'; import {{Board}} from './board.js';
const all = await (await fetch('daily/2026-12.json')).json(), l = new Level('x', all['2026-12-31']); let w = Walk.start(l); const b = new Board(document.querySelector('#board'), 'art/', {{press() {{}}, drag() {{}}, release() {{}}}});
while (w.path.length < 25) w = w.step(l.solution[w.path.length])[0]; b.open(w); await document.fonts.load('600 20px Fredoka'); b.wake();</script>""")
        pg.wait_for_timeout(1800)
        im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").resize((1200, 630), Image.LANCZOS)
        out = f"{ROOT}/Zipstache/play/og-{k}.jpg"; im.save(out, quality=84, optimize=True, progressive=True); print(k, os.path.getsize(out) // 1024, "KB")
    b.close()
