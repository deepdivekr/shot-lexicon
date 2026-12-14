"""Cut a 2-second clip per picked term from the owner's takes into examples/video/<id>.mp4 and write examples/examples.json.
picks.json: id -> [take, English look line, start seconds, optional file-suffix variant of the take]
usage: python3 cut.py <pairs.json>"""
import json,subprocess,sys,os,re
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P={p['take']:p for p in json.load(open(sys.argv[1]))}
picks=json.load(open(os.path.join(R,'scripts/examples/picks.json')))
ex={}
for tid,pk in picks.items():
  take,look,start=pk[:3]; src=P[take]['video']
  if len(pk)>3: src=re.sub(r'_take\d\d\.mp4$',pk[3]+'.mp4',src)
  out=f'examples/video/{tid}.mp4'
  subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(start),'-i',src,'-t','2','-an',
    '-vf',"scale='if(gt(iw,ih),640,-2)':'if(gt(iw,ih),-2,640)',fps=24",
    '-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-movflags','+faststart',os.path.join(R,out)],check=True)
  ex[tid]=[{'kind':'video','src':out,'look':look,'credit':'Shot Lexicon original footage (AI-generated)'}]
json.dump(ex,open(os.path.join(R,'examples/examples.json'),'w'),indent=1,ensure_ascii=False)
print(len(ex))
