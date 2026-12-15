"""Keep only footage that is in the owner's finished films.
Each candidate take file is matched frame by frame against its project's final film; the take seconds whose
pictures appear in the final (normalized correlation > 0.9) become 'used' ranges. Output used.json (argv[1]):
[{src,take,video,prompt,final,used:[[t0,t1],...]}]. Paths come from STUDIO_DELIVERABLES / SINO_EPISODES."""
import os,json,glob,sys,re,subprocess,numpy as np
S=os.environ.get('STUDIO_DELIVERABLES','../studio/deliverables'); SN=os.environ.get('SINO_EPISODES','../Sino/영국')
FPS=12
def frames(v):
  o=subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',v],capture_output=True,text=True).stdout.split(',')[:2]
  if len(o)<2 or not o[1].strip(): return np.zeros((0,1))
  w,h=map(int,o)
  if h>w: crop=f'crop=iw:ih'; size='27:48'
  else: crop=f'crop=iw:iw/2.39'; size='48:20'
  W,H=map(int,size.split(':'))
  r=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',v,'-vf',f'fps={FPS},{crop},scale={size},format=gray','-f','rawvideo','-'],capture_output=True).stdout
  F=np.frombuffer(r,np.uint8).reshape(-1,W*H).astype(float); F-=F.mean(1,keepdims=True)
  return F/(np.linalg.norm(F,axis=1,keepdims=True)+1e-6)
cand=[]  # (src, take, prompt, [video versions], final film)
H=S+'/cinema-clip/hannibal'; C=json.load(open(H+'/cuts.json'))
for tk,f in C['take_files'].items():
  p=H+f'/prompts/{tk}_video.txt'
  if os.path.exists(p): cand.append(('varkas',tk,p,[H+'/'+f],H+'/edit/varkas_v71_60s_nowm.mp4'))
G=S+'/samguk/highlight60'; GF=glob.glob(S+'/uploaded/*관우수엄칠군*v15_1080.mp4')[0]
for p in glob.glob(G+'/takes/prompts/*.txt'):
  st=os.path.basename(p)[:-4]; vs=glob.glob(G+f'/takes/out/{st}_*.mp4')
  if vs: cand.append(('samguk-h60',st,p,vs,GF))
R=S+'/samguk/remake_1202/video_s1'
for p in glob.glob(R+'/prompts/*.txt'):
  st=os.path.basename(p)[:-4]; vs=glob.glob(R+f'/takes*/{st}.mp4')+glob.glob(R+f'/takes*/{st}_*.mp4')
  if vs: cand.append(('samguk-s1',st,p,vs,R+'/씬1_관_최종_1204.mp4'))
for sc,fin in [('S01_seoul_alley','final/S01.mp4'),('S02_esk_battlefield','final/SHOT_2_1.mp4')]:
  d=f'{SN}/{sc}'
  for p in glob.glob(d+'/takes/prompts/T*.txt'):
    st=os.path.basename(p)[1:-4]
    if st.endswith('.images') or re.search(r'_take\d\d$',st): continue
    vs=[v for v in glob.glob(d+'/takes/SHOT_*.mp4')+glob.glob(d+'/final/SHOT_*.mp4')
        if re.fullmatch(r'SHOT_'+re.escape(st)+r'(_.*)?\.mp4',os.path.basename(v),re.I) and 'previz' not in v]
    if st=='2_1': p=d+'/takes/prompts/T2_1_take03.txt'
    if vs: cand.append(('sino','S'+st,p,vs,d+'/'+fin))
FC={}; out=[]
for src,take,p,vs,fin in cand:
  if fin not in FC: FC[fin]=frames(fin)
  Fm=FC[fin]; best=None
  for v in vs:
    T=frames(v)
    if not len(T): continue
    sim=T@Fm.T; m=sim.max(1); used=m>0.9
    runs=[];i=0
    while i<len(used):
      if used[i]:
        j=i
        while j+1<len(used) and (used[j+1] or (j+2<len(used) and used[j+2])): j+=1
        if j-i+1>=FPS//2: runs.append([round(i/FPS,2),round((j+1)/FPS,2)])
        i=j+1
      else: i+=1
    score=sum(b-a for a,b in runs)
    if runs and (best is None or score>best[0]): best=(score,v,runs)
  if best: out.append({'src':src,'take':take,'video':best[1],'prompt':p,'final':fin,'used':best[2]})
json.dump(out,open(sys.argv[1],'w'),indent=1,ensure_ascii=False)
import collections; print(len(out),'of',len(cand),collections.Counter(o['src'] for o in out))
