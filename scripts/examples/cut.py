"""Encode picked owner takes into examples/video/<id>.mp4 and write examples/examples.json.
usage: python3 cut.py <pairs.json>"""
import json,subprocess,sys,os
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P={p['take']:p for p in json.load(open(sys.argv[1]))}
picks=json.load(open(os.path.join(R,'scripts/examples/picks.json')))
ex={}
for tid,(take,look) in picks.items():
  src=P[take]['video']; out=f'examples/video/{tid}.mp4'
  subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-t','12','-an','-vf','scale=640:-2,fps=24',
    '-c:v','libx264','-preset','slow','-crf','28','-pix_fmt','yuv420p','-movflags','+faststart',os.path.join(R,out)],check=True)
  ex[tid]=[{'kind':'video','src':out,'look':look,'credit':'Shot Lexicon original footage (AI-generated)'}]
json.dump(ex,open(os.path.join(R,'examples/examples.json'),'w'),indent=1,ensure_ascii=False)
print(len(ex))
