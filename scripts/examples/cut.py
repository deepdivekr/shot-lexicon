"""Cut one clip (2 s, or less where the finished film used less) per picked term into examples/video/<id>.mp4
and write examples/examples.json. Footage comes only from the take versions in the owner's finished films (finals.py).
picks.json: id -> [take, English look line, start seconds, length seconds]
usage: python3 cut.py <used.json>"""
import json,subprocess,sys,os
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P={p['take']:p for p in json.load(open(sys.argv[1]))}
picks=json.load(open(os.path.join(R,'scripts/examples/picks.json')))
ex={}
for tid,pk in picks.items():
  take,look,start,dur=pk; src=P[take]['video']
  assert any(a-0.05<=start and start+dur<=b+0.05 for a,b in P[take]['used']),(tid,'outside the final cut')
  out=f'examples/video/{tid}.mp4'
  subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(start),'-i',src,'-t',str(dur),'-an',
    '-vf',"scale='if(gt(iw,ih),640,-2)':'if(gt(iw,ih),-2,640)',fps=24",
    '-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-movflags','+faststart',os.path.join(R,out)],check=True)
  ex[tid]=[{'kind':'video','src':out,'look':look,'credit':'Shot Lexicon original footage (AI-generated)'}]
json.dump(ex,open(os.path.join(R,'examples/examples.json'),'w'),indent=1,ensure_ascii=False)
print(len(ex))
