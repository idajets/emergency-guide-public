#!/usr/bin/env python3
"""Phone-size renders of the live app (412x915 CSS px at 2x) with headless Chrome via Playwright.
Usage: /tmp/qa-venv/bin/python scripts/render_v05.py [outdir]   (needs playwright + Pillow; uses /usr/bin/google-chrome)
Sample data (Medical ID, log, GPS fix, compass heading) is injected into the page only; nothing touches the network."""
import sys, json, time, os
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

APP = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'app')) + '/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/workspace'
now = datetime.now(timezone.utc)
iso = lambda m: (now - timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
MEDID = {"v": 1, "updated": iso(60 * 24 * 20), "name": "Alex Muster", "born": "1988-04-12", "lang": "German, English", "blood": "A+",
         "allergies": "Penicillin (rash, breathing problems)\nWasp stings", "conditions": "Asthma", "medicines": "Salbutamol inhaler as needed",
         "devices": "", "pregnant": False, "organDonor": "yes", "notes": "",
         "contacts": [{"name": "Sam Muster", "relation": "Partner", "phone": "+49 151 2345678"}, {"name": "Dr. Weber", "relation": "GP", "phone": "+49 30 1234567"}]}
LOG = {"v": 1, "started": iso(16), "entries": [
    {"t": iso(16), "type": "responsive", "text": ""}, {"t": iso(15), "type": "tourniquet", "text": "Left thigh"},
    {"t": iso(14), "type": "note", "text": "Bleeding stopped after tourniquet"}, {"t": iso(6), "type": "unresponsive", "text": ""},
    {"t": iso(5), "type": "breathing", "text": ""}]}
BASE = {'ea.settings': json.dumps({"lang": "en", "theme": "light", "textSize": 1, "lowPower": False}), 'ea.country': '"DE"', 'ea.cached': '1'}

def shots(b):
    out = []
    def shot(name, url, theme='light', store=None, js=None, wait=700):
        ctx = b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, color_scheme=theme)
        st = dict(BASE); st['ea.settings'] = json.dumps({"lang": "en", "theme": theme, "textSize": 1, "lowPower": False}); st.update(store or {})
        ctx.add_init_script('(function(s){for(var k in s)localStorage.setItem(k,s[k]);})(' + json.dumps(st) + ')')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(APP + url); pg.wait_for_timeout(400)
        if js: pg.evaluate(js); pg.wait_for_timeout(wait)
        pg.add_style_tag(content='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}')
        pg.wait_for_timeout(150)
        path = f'{OUT}/ea-v05-{name}.png'; pg.screenshot(path=path); ctx.close()
        if errs: print('JS errors on', name, errs)
        out.append((name, path))
    fix = "EANative._emit('location',{lat:52.520008,lon:13.404954,accuracy:8,altitude:41,time:Date.now()-12000,provider:'gps'});"
    shot('home-light', 'index.html#/')
    shot('home-dark', 'index.html#/', theme='dark')
    shot('guide-step', 'aid/index.html#/flow/bleeding/press')
    shot('compass', 'index.html#/tool/compass', js="EANative._emit('compass',{heading:247,accuracy:3});" + fix)
    shot('cpr', 'aid/index.html#/cpr/adult', js="document.getElementById('cpr-go').click();", wait=2600)
    shot('fall-countdown', 'index.html#/', js="EAFall.show({});", wait=3200)
    shot('medid', 'index.html#/medid', store={'ea.medid': json.dumps(MEDID)})
    shot('log', 'index.html#/log', store={'ea.log': json.dumps(LOG)})
    return out

def gallery(items):
    W, H, pad, cap = 412, 915, 28, 34
    cols = 5; rows = (len(items) + cols - 1) // cols
    g = Image.new('RGB', (pad + cols * (W + pad), pad + 56 + rows * (H + cap + pad)), (201, 209, 218))
    d = ImageDraw.Draw(g)
    try: f1 = ImageFont.truetype(os.path.join(os.path.dirname(APP[7:-1]), 'app/design/fonts/Inter-Variable.ttf'), 28); f2 = ImageFont.truetype(os.path.join(os.path.dirname(APP[7:-1]), 'app/design/fonts/Inter-Variable.ttf'), 20)
    except Exception: f1 = f2 = ImageFont.load_default()
    d.text((pad, pad), 'Emergency Guide 0.5 · live app on design system v1', fill=(14, 23, 34), font=f1)
    for i, (name, path) in enumerate(items):
        x = pad + (i % cols) * (W + pad); y = pad + 56 + (i // cols) * (H + cap + pad)
        d.text((x, y), name, fill=(14, 23, 34), font=f2)
        im = Image.open(path).resize((W, H), Image.LANCZOS); g.paste(im, (x, y + cap))
    p = f'{OUT}/ea-v05-gallery.png'; g.save(p); return p

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    items = shots(b); b.close()
for n, path in items: print(path)
print(gallery(items))
