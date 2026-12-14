"""Pair each owner take video with the prompt that made it. Output: pairs.json (argv[1])."""
import os,json,glob,sys,re
S=os.environ.get('STUDIO_DELIVERABLES','../studio/deliverables')
out=[]
# VARKAS: take_files is the record of which file was used
H=S+'/cinema-clip/hannibal'; C=json.load(open(H+'/cuts.json'))
tf=dict(C['take_files']); tf.update(C.get('take_files_hannibal_1209') or {})
for tk,f in tf.items():
  p=H+f'/prompts/{tk}_video.txt'
  if os.path.exists(p) and os.path.exists(H+'/'+f): out.append({'src':'varkas','take':tk,'video':H+'/'+f,'prompt':p})
# samguk highlight60: out/<take>_q4_540.mp4
for p in glob.glob(S+'/samguk/highlight60/takes/prompts/*.txt'):
  st=os.path.basename(p)[:-4]; v=S+f'/samguk/highlight60/takes/out/{st}_q4_540.mp4'
  if os.path.exists(v): out.append({'src':'samguk-h60','take':st,'video':v,'prompt':p})
# samguk remake scenes: newest takes_v* wins, prompt from prompts/
for sc in glob.glob(S+'/samguk/remake_1202/video_s*'):
  for p in glob.glob(sc+'/prompts/*.txt'):
    st=os.path.basename(p)[:-4]
    vs=sorted(glob.glob(sc+f'/takes*/{st}.mp4')+glob.glob(sc+f'/takes*/{st}_*.mp4'),key=os.path.getmtime)
    if vs: out.append({'src':'samguk-'+os.path.basename(sc),'take':st,'video':vs[-1],'prompt':p})
# Sino series: takes/prompts/T<shot>.txt -> newest takes/SHOT_<shot>_takeNN.mp4 (case-insensitive)
SN=os.environ.get('SINO_EPISODES','../Sino/영국')
for sc in glob.glob(SN+'/S*'):
  vids=glob.glob(sc+'/takes/SHOT_*_take[0-9][0-9].mp4')
  for p in glob.glob(sc+'/takes/prompts/T*.txt'):
    st=os.path.basename(p)[1:-4]
    if st.endswith('.images'): continue
    m=re.match(r'(.+?)_take(\d\d)$',st); base,tk=(m.group(1),m.group(2)) if m else (st,None)
    vs=sorted(v for v in vids if re.fullmatch(r'SHOT_'+re.escape(base)+r'_take'+(tk or r'\d\d')+r'\.mp4',os.path.basename(v),re.I))
    if vs: out.append({'src':'sino','take':'S'+st,'video':vs[-1],'prompt':p})
json.dump(out,open(sys.argv[1],'w'),indent=1)
import collections;print(len(out),collections.Counter(o['src'] for o in out))
