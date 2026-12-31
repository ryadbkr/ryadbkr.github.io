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
h1 { font-size: 92px; line-height: 1; } p { font: 800 32px/1.25 Nunito; margin: 18px 0 0; }
.k { position: absolute; left: 22px; bottom: 34px; width: 300px; height: 300px; background: url(art/jump.webp) 50% 0 / 300% 100%; } .c { position: absolute; left: 304px; bottom: 116px; width: 262px; padding: 18px 22px; border-radius: 28px; background: var(--gold); font: 800 30px/1.2 Nunito; text-align: center; text-wrap: balance; }
.c::before { content: ""; position: absolute; left: -21px; top: 40%; border: solid transparent; border-width: 13px 23px 13px 0; border-right-color: var(--gold); }
.s { position: absolute; left: 78px; bottom: 14px; width: 190px; height: 18px; background: radial-gradient(50% 50%, rgba(90,58,40,.25), transparent); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
    for k, t in P.items():
        pg.goto(f"http://127.0.0.1:{srv.server_port}/Zipstache/privacy.html")
        pg.set_content(f"""<base href="/Zipstache/play/"><link rel=stylesheet href=play.css><style>{CSS}</style><div class=room><div class=t><h1>{t['big']}</h1><p>{t['small']}</p></div>
<div class=s></div><div class=k></div><div class=c>{t['chip']}</div><div class=frame><canvas id=board></canvas></div></div>
<script type=module>import {{Level, Walk}} from './engine.js'; import {{Board}} from './board.js';
const all = await (await fetch('daily/2026-12.json')).json(), l = new Level('x', all['2026-12-31']); let w = Walk.start(l); const b = new Board(document.querySelector('#board'), 'art/', {{press() {{}}, drag() {{}}, release() {{}}}});
while (w.path.length < 25) w = w.step(l.solution[w.path.length])[0]; b.open(w); await document.fonts.load('600 20px Fredoka'); b.wake();</script>""")
        pg.wait_for_timeout(1800)
        im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").resize((1200, 630), Image.LANCZOS)
        out = f"{ROOT}/Zipstache/play/og-{k}.jpg"; im.save(out, quality=84, optimize=True, progressive=True); print(k, os.path.getsize(out) // 1024, "KB")
    # The worked example of "What is Zip?": the first learning grid, solved.
    pg.goto(f"http://127.0.0.1:{srv.server_port}/Zipstache/privacy.html"); pg.set_viewport_size({"width": 400, "height": 400})
    pg.set_content("""<base href="/Zipstache/play/"><link rel=stylesheet href=play.css><style>html, body { background: transparent; } .frame { width: 340px; margin: 14px; }</style><div class=frame><canvas id=board></canvas></div>
<script type=module>import {Level, Walk} from './engine.js'; import {Board} from './board.js';
const l = new Level('1', (await (await fetch('learn.json')).json())[1]); let w = Walk.start(l); const b = new Board(document.querySelector('#board'), 'art/', {press() {}, drag() {}, release() {}});
while (!w.solved) w = w.step(l.solution[w.path.length])[0]; b.open(w); await document.fonts.load('600 20px Fredoka'); b.wake();</script>""")
    pg.wait_for_timeout(1800); pg.screenshot(path="/tmp/_ex.png", clip={"x": 0, "y": 0, "width": 368, "height": 380}, omit_background=True)
    Image.open("/tmp/_ex.png").resize((680, 702), Image.LANCZOS).save(f"{ROOT}/Zipstache/play/art/example.webp", quality=84, method=6)
    b.close()
