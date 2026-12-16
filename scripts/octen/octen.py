"""Octen Web Search + Image Search for every dictionary term.

  python3 scripts/octen/octen.py web  [ids...]   # definition check sources
  python3 scripts/octen/octen.py img  [ids...]   # openly licensed still candidates
  python3 scripts/octen/octen.py img2 [ids...]   # second pass, query = the definition sentence
Key: $OCTEN_API_KEY or ~/.config/octen/key. Raw responses go to octen-raw/ (gitignored).
"""
import json, os, sys, time, pathlib, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[2]
TERMS = {t['id']: t for t in json.load(open(ROOT / 'scripts/octen/terms.json'))}
RAW = ROOT / 'octen-raw'
KEY = os.environ.get('OCTEN_API_KEY') or (pathlib.Path.home() / '.config/octen/key').read_text().strip()

# where a word means something to a filmmaker vs a motion designer vs a web designer
FIELD = {'mg': 'motion graphics', 'web': 'web UI design', 'tr': 'video editing transition',
         'style': 'film director style', 'scene': 'film camera shot'}
# image search only looks where reuse is allowed; Commons licence is read per file later
OPEN = ['commons.wikimedia.org', 'unsplash.com', 'pexels.com', 'pixabay.com']

def post(path, body):
    req = urllib.request.Request('https://api.octen.ai' + path, json.dumps(body).encode(),
                                 {'Content-Type': 'application/json', 'x-api-key': KEY})
    for a in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500) and a < 3:
                time.sleep(2 ** a); continue
            return {'code': e.code, 'msg': e.read().decode()[:300]}

def web_q(t):
    return f'"{t["en"]}" {FIELD.get(t["cat"], "cinematography")} definition'

def img_q(t):
    return f'{t["en"]} {FIELD.get(t["cat"], "cinematography")} example'

def run(kind, tid):
    t = TERMS[tid]; out = RAW / kind / f'{tid}.json'
    if out.exists(): return tid, 'cached'
    if kind == 'web':
        body = {'query': web_q(t), 'count': 5, 'highlight': {'enable': True, 'max_tokens': 300}}
        res = post('/search', body)
    else:  # img2: describe the picture instead of naming the term
        q = img_q(t) if kind == 'img' else t['me']
        body = {'inputs': [{'type': 'text', 'data': q}], 'count': 10, 'include_domains': OPEN}
        res = post('/image-search', body)
    out.parent.mkdir(parents=True, exist_ok=True)
    json.dump({'request': body, 'response': res}, open(out, 'w'), ensure_ascii=False, indent=1)
    return tid, res.get('code')

if __name__ == '__main__':
    kind, ids = sys.argv[1], sys.argv[2:] or list(TERMS)
    with ThreadPoolExecutor(6) as ex:
        for tid, st in ex.map(lambda i: run(kind, i), ids):
            if st not in (0, 'cached', None): print(tid, st)
    print('done', kind, len(ids))
