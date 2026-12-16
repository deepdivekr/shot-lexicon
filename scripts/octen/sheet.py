"""Contact sheet of image candidates per term (single-photo pages only) -> octen-raw/sheet.html"""
import json, glob, re, html, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
T = {t['id']: t for t in json.load(open(ROOT / 'scripts/octen/terms.json'))}
# search/listing pages are not one photo; skip them
SINGLE = re.compile(r'commons\.wikimedia\.org/wiki/File:|unsplash\.com/(\w+/)?(photos|%E5%86%99%E7%9C%9F)/|pexels\.com/(\w+-\w+/)?photo/|pixabay\.com/(photos|illustrations|vectors)/[^/]+-\d+/')
rows = []
for f in sorted(glob.glob(str(ROOT / 'octen-raw/img/*.json'))):
    tid = pathlib.Path(f).stem; t = T[tid]
    res = (json.load(open(f))['response'].get('data') or {}).get('results', [])
    c = [r for r in res if SINGLE.search(r.get('source_page', ''))]
    cells = ''.join(f'<figure><img src="{html.escape(r.get("thumbnail") or r["url"])}" loading=lazy><figcaption>{i}. {html.escape(r.get("title",""))[:60]}<br><a href="{html.escape(r["source_page"])}">{html.escape(r["source_page"].split("/")[2])}</a></figcaption></figure>' for i, r in enumerate(c))
    rows.append(f'<section><h2>{tid} — {html.escape(t["en"])} <small>[{t["cat"]}] {html.escape(t.get("me",""))}</small></h2><div>{cells or "<i>no single-photo candidates</i>"}</div></section>')
(ROOT / 'octen-raw/sheet.html').write_text('<meta charset=utf-8><style>body{font:13px sans-serif;background:#111;color:#ddd}div{display:flex;gap:8px;flex-wrap:wrap}figure{width:200px;margin:0}img{width:200px;height:130px;object-fit:cover}a{color:#8cf}small{color:#999;font-weight:normal}</style>' + ''.join(rows))
print(len(rows))
