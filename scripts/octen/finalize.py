"""Turn reviewed picks into site data.
in : octen-raw/candidates.json, octen-raw/review/picks_*.json, octen-raw/review/defs_*.json, octen-raw/web/*.json
out: examples/image/<id>.jpg, examples/images.json, examples/sources.json, examples/def-check.json
Commons files are kept only under a free licence read from the Commons API; Unsplash/Pexels/Pixabay use their site licences.
"""
import json, glob, re, pathlib, subprocess, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parents[2]; R = ROOT / 'octen-raw'
UA = {'User-Agent': 'ShotLexicon/1.0 (https://github.com/deepdivekr/shot-lexicon)'}
FREE = re.compile(r'^(mit|fal|no restrictions|apache|lgpl|cc0|public domain|pd|cc[ -]by(-sa)?( \d\.\d)?|cc by(-sa)? \d\.\d.*)', re.I)
SITE = {'unsplash.com': 'Unsplash License', 'pexels.com': 'Pexels License', 'pixabay.com': 'Pixabay Content License'}

def get(url):
    time.sleep(4)  # Commons answers 429 to bursts
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

def commons(page):
    title = urllib.parse.unquote(page.split('/wiki/', 1)[1]).replace(' ', '_')
    q = urllib.parse.urlencode({'action': 'query', 'titles': title, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata',
                                'iiurlwidth': 960, 'format': 'json'})
    p = next(iter(json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))['query']['pages'].values()))
    ii = p['imageinfo'][0]; md = ii['extmetadata']
    lic = md.get('LicenseShortName', {}).get('value', '')
    artist = re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', '')).strip()[:80]
    return ii.get('thumburl') or ii['url'], lic, artist

def one(item):
    tid, c, look = item
    page = c['source_page']; host = page.split('/')[2].replace('www.', '')
    try:
        if 'commons.wikimedia.org' in host:
            url, lic, artist = commons(page)
            if not FREE.match(lic): return tid, None, f'licence {lic!r}'
            credit = f'{artist or "Wikimedia Commons contributor"}, {lic}, via Wikimedia Commons'
        else:
            site = next(k for k in SITE if host.endswith(k)); url, lic = c['url'], SITE[site]
            credit = f'{lic}, via {site.split(".")[0].capitalize()}'
        raw = R / 'full' / tid; raw.parent.mkdir(exist_ok=True); raw.write_bytes(get(url))
        out = ROOT / 'examples/image' / f'{tid}.jpg'; out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['magick', str(raw) + '[0]', '-auto-orient', '-background', 'white', '-flatten', '-resize', '960x960>', '-strip', '-quality', '82', str(out)], check=True)
        w, h = map(int, subprocess.run(['magick', 'identify', '-format', '%w %h', str(out)], capture_output=True, text=True).stdout.split())
        return tid, {'kind': 'image', 'src': f'examples/image/{tid}.jpg', 'w': w, 'h': h, 'look': look,
                     'credit': credit, 'license': lic, 'source': page}, None
    except Exception as e:
        return tid, None, repr(e)[:120]

if __name__ == '__main__':
    items = []  # pass 1 searched the term name, pass 2 the definition sentence
    for cfile, pglob in (('candidates.json', 'picks_*.json'), ('candidates2.json', 'picks2_*.json')):
        if not (R / cfile).exists(): continue
        cand = json.load(open(R / cfile)); picks = {}
        for f in sorted(glob.glob(str(R / 'review' / pglob))): picks.update(json.load(open(f)))
        items += [(t, cand[t][p['pick']], p.get('look', '')) for t, p in picks.items()
                  if p.get('pick') is not None and t in cand and p['pick'] < len(cand[t])]
    out = ROOT / 'examples/images.json'
    imgs = json.load(open(out)) if out.exists() else {}
    # film stocks stay text cards (owner, 12-12): a photo cannot prove which stock shot it
    items = [i for i in items if not i[0].startswith('kodak-')]
    items = [i for i in items if i[0] not in imgs]; fails = {}
    with ThreadPoolExecutor(1) as ex:
        for tid, entry, err in ex.map(one, items):
            if entry: imgs[tid] = entry
            else: fails[tid] = err
    json.dump(dict(sorted(imgs.items())), open(ROOT / 'examples/images.json', 'w'), ensure_ascii=False, indent=1)
    # definition check: best source per term + flagged definitions (not applied; owner decides)
    defs = {}
    for f in sorted(glob.glob(str(R / 'review/defs_*.json'))): defs.update(json.load(open(f)))
    src, check = {}, {}
    for tid, d in defs.items():
        res = [x for x in json.load(open(R / 'web' / f'{tid}.json'))['response']['data']['results'] if 'translate.google' not in x['url']]
        if d.get('src') is not None and d['src'] < len(res):
            src[tid] = {'url': res[d['src']]['url'], 'title': res[d['src']]['title']}
        if d['v'] != 'ok': check[tid] = d
    json.dump(dict(sorted(src.items())), open(ROOT / 'examples/sources.json', 'w'), ensure_ascii=False, indent=1)
    json.dump(dict(sorted(check.items())), open(ROOT / 'examples/def-check.json', 'w'), ensure_ascii=False, indent=1)
    print('images', len(imgs), 'failed', len(fails), fails, '\nsources', len(src), 'flagged defs', len(check))
