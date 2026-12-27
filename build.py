# Makes the gallery and one page per model from models.json.
# New model: put scene.json and cover.jpg in a folder named after its slug, add it to the TOP of models.json, run: py build.py
import json, html, os
import hashlib
BASE = 'https://nickb926.github.io/sb2-floor-models/'
os.chdir(os.path.dirname(os.path.abspath(__file__)))
M = json.load(open('models.json', encoding='utf8')); e = html.escape
FOOT = 'Original floors by the Swordburst 2 developers. The revamps are fan-made and not in the game.'
def head(title, about, url, img, up):
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>{e(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{e(about)}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(about)}">
<meta property="og:type" content="website"><meta property="og:url" content="{url}"><meta property="og:image" content="{img}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#ffc872">
<link href="https://fonts.googleapis.com/css2?family=Marcellus&family=Nunito+Sans:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}style.css"></head>'''
for m in M:
    V = hashlib.sha1(open('viewer.js', 'rb').read() + open(m['slug'] + '/scene.json', 'rb').read()).hexdigest()[:8]  # new address whenever they change, so browsers don't mix old and new
    cfg = json.dumps(m, separators=(',', ':')).replace('<', '\\u003c')
    mode = f'<div class="set" id="mode"><button id="m-after" aria-pressed="true">{e(m["compare"][0])}</button><button id="m-before" aria-pressed="false">{e(m["compare"][1])}</button></div>' if m.get('compare') else ''
    open(m['slug'] + '/index.html', 'w', encoding='utf8', newline='\n').write(head(m['title'], f"{m['where']}. Spin it around in 3D. {m['about']}", BASE + m['slug'] + '/', BASE + m['slug'] + '/cover.jpg', '../') + f'''<body class="viewer">
<canvas id="view" aria-label="3D model of {e(m['title'])}"></canvas>
<header><a href="../">All models</a><h1>{e(m['title'])}</h1><p>{e(m['where'])}. Drag to spin, scroll or pinch to zoom, right-drag or two fingers to move.</p></header>
<div id="wait" role="status">Loading the floor…</div>
<nav>{mode}<div class="set" id="views"></div><small>{e(FOOT)}</small></nav>
<script>const MODEL={cfg}, VERSION='{V}';</script>
<script src="../lib/three.min.js"></script><script src="../lib/OrbitControls.js"></script><script src="../viewer.js?v={V}"></script>
</body></html>
''')
cards = ''.join(f'<a class="card" href="{m["slug"]}/"><img src="{m["slug"]}/cover.jpg" alt="" width="1600" height="900"><span><b>{e(m["title"])}</b><i>{e(m["where"])}</i>{e(m["about"])}</span></a>\n' for m in M)
cards += '<a class="card" href="weapon-grips/"><img src="weapon-grips/cover.jpg" alt="" width="1600" height="900"><span><b>Weapons that are held wrong</b><i>Swordburst 2, all floors</i>887 weapons checked in the hand and put away, with pictures of the odd ones.</span></a>\n'
open('index.html', 'w', encoding='utf8', newline='\n').write(head('Swordburst 2 floors in 3D', 'Fan-made floor revamps you can spin around in your browser.', BASE, BASE + M[0]['slug'] + '/cover.jpg', '') + f'''<body class="home">
<main><h1>Swordburst 2 floors in 3D</h1><p>Fan-made floor revamps. Open one and spin it around, on a computer or a phone.</p>
<div class="cards">
{cards}</div><small>{e(FOOT)}</small></main></body></html>
''')
print(len(M), 'model(s) built')
