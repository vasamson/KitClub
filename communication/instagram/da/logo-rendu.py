# Carrousel « présentation du logo » : python3 logo-rendu.py  ->  logo-1.jpg … logo-4.jpg (2160x2700)
import re,subprocess,os,tempfile
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__)); R=os.path.abspath(D+'/../../..')
P=re.findall(r' d="([^"]+)"',open(R+'/Graphisme/01_Logo/1_Principal/SVG/kitclub-principal-duo.svg').read())
assert len(P)==8
POINT=P[2]; CREUX='M'+P[7].rsplit('M',1)[1]   # les deux triangles de lecture
def logo(box,c,t1=None,t2=None,style='',n=8):
    o=''.join(f'<path fill="{t1 if (i==2 and t1) else c}" fill-rule="evenodd" d="{p}"/>' for i,p in enumerate(P[:n]))
    if t2: o+=f'<path fill="{t2}" d="{CREUX}"/>'
    return f'<svg viewBox="{box}" style="{style}">{o}</svg>'
B,BC,N,CR='#2443CB','#3B9BFF','#161616','#F6F4EE'
full='left:0;top:0;width:1080px;height:1350px'
S=[
 (B,'#fff',logo('0 -7 773.27 432','#fff',style='left:130px;top:270px;width:820px'),'Ce logo cache<br>un bouton lecture','Tu l’as trouvé ?'),
 (CR,N,logo('186 -28 300 375',N,t1=BC,style=full,n=4),'Le point du i',''),
 (N,'#fff',logo('600 232 207.7 259.6','#fff',t2=BC,style=full),'Et le creux du b',''),
 (B,'#fff',f'<svg viewBox="290 -8 94 96" style="left:330px;top:210px;width:460px"><path fill="#fff" d="{POINT}"/></svg>','Le 1er janvier,<br>on appuie dessus','kitclub.fr'),
]
Chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
with tempfile.TemporaryDirectory() as T:
    for i,(bg,fg,art,t,s) in enumerate(S,1):
        h=f'''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="file://{R}/fonts/titres.css"><style>
*{{margin:0;box-sizing:border-box}} body{{position:relative;width:1080px;height:1350px;overflow:hidden;background:{bg};color:{fg}}}
svg{{position:absolute;display:block}} .t{{position:absolute;left:84px;right:84px;bottom:84px}}
h1{{font:400 118px/1.08 Anton;text-transform:uppercase;letter-spacing:-.005em}} p{{margin-top:22px;font:600 46px/1.2 "Barlow Condensed";}}</style>
{art}<div class="t"><h1>{t}</h1>{f"<p>{s}</p>" if s else ""}</div>'''
        open(f'{T}/{i}.html','w').write(h)
        subprocess.run([Chrome,'--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files','--force-device-scale-factor=2','--window-size=1080,1350','--virtual-time-budget=4000',f'--screenshot={T}/{i}.png',f'file://{T}/{i}.html'],check=True,stderr=subprocess.DEVNULL)
        im=Image.open(f'{T}/{i}.png').convert('RGB'); assert im.size==(2160,2700),im.size
        im.save(f'{D}/logo-{i}.jpg',quality=95,subsampling=2)
