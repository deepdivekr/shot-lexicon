"""Find owner-prompt sentences that name a dictionary term, scoped by prompt section.
usage: python3 match.py <vocab.json> <pairs.json> <hits.json>"""
import json,re,sys,collections,os
sys.path.insert(0,os.path.dirname(__file__)); from syn import SYN
D={d['id']:d for d in json.load(open(sys.argv[1]))}; P=json.load(open(sys.argv[2]))
FILM={'cam','size','angle','lens','comp','stage','light','color','fx','tr'}
SEC={'CAMERA':{'cam','lens','size','angle','comp'},'OPTICS':{'lens','comp','cam'},'FORMAT MODE':{'cam'},
 'FRAME':{'size','angle','comp','stage','lens'},'SCENE CONTEXT':{'size','angle','comp','stage'},'SHOT':{'size','angle','comp','stage','cam'},
 'ACTION':{'stage','fx','tr'},'ACTING':{'stage'},'END':{'tr','stage'},'LIGHT':{'light'},'LIGHTING':{'light'},
 'COLOR GRADE':{'color'},'STYLE':{'color','fx'},'RAIN':{'fx'}}
NOAUTO={'cu','ws','ms','exit-past-camera','lateral-staging'}
pats={i:([] if i in NOAUTO else [re.compile(r'\b'+re.escape(d['en'].lower())+r'\b',re.I)])+[re.compile(p,re.I) for p in SYN.get(i,[])]
      for i,d in D.items() if d['src']!='mp' and d['cat'] in FILM}
def sections(t):
  cur=None
  for line in t.splitlines():
    h=re.sub(r'\s*\(.*\)$','',line.strip()); h=re.sub(r'\s*\d.*$','',h)
    if re.fullmatch(r'[A-Z][A-Z ,]{2,30}',h): cur=h.split(',')[0].strip(); continue
    if cur in SEC and line.strip():
      for s in re.split(r'(?<=[.!?;])\s+',line.strip()): yield cur,s
# boilerplate: sentences in more than 20% of prompts
cnt=collections.Counter()
docs={p['prompt']:list(sections(open(p['prompt'],errors='ignore').read())) for p in P}
for v in docs.values(): cnt.update(set(s for _,s in v))
boiler={s for s,c in cnt.items() if c>len(P)*0.2}
NEG=re.compile(r"\b(no|not|never|without|nothing|n't)\b",re.I)
hits=collections.defaultdict(list)
for p in P:
  for i,ps in pats.items():
    for sec,s in docs[p['prompt']]:
      if D[i]['cat'] not in SEC[sec] or s in boiler: continue
      if any(x.search(s) for x in ps) and not NEG.search(s):
        hits[i].append({**p,'sec':sec,'sent':s[:240]}); break
json.dump(hits,open(sys.argv[3],'w'),indent=1)
cats=collections.Counter(d['cat'] for i,d in D.items() if i in pats); got=collections.Counter(D[i]['cat'] for i in hits)
print('terms:',len(hits),'/',len(pats),{c:f'{got[c]}/{cats[c]}' for c in cats})
