"""Rend banniere-source.html et découpe les 3 posts (2160×2700), raccordés après le recadrage 3:4 du profil."""
import subprocess, sys, os
from PIL import Image
d=os.path.dirname(os.path.abspath(__file__)); t=sys.argv[1]
png=os.path.join(t,'banniere.png')
subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless=new','--disable-gpu','--disable-gpu-compositing','--hide-scrollbars',
 '--allow-file-access-from-files','--force-device-scale-factor=2','--window-size=3105,1350','--virtual-time-budget=30000','--run-all-compositor-stages-before-draw','--disable-threaded-animation','--disable-checker-imaging','--disable-low-res-tiling','--disable-partial-raster','--force-gpu-mem-available-mb=8192','--screenshot='+png,'file://'+d+'/banniere-source.html'],check=True,stderr=subprocess.DEVNULL)
im=Image.open(png).convert('RGB'); assert im.size==(6210,2700),im.size
for i in range(3): im.crop((2025*i,0,2025*i+2160,2700)).save(f'{d}/banniere-{i+1}.jpg',quality=93,subsampling='4:2:0')
im.resize((3105,1350),Image.LANCZOS).save(f'{d}/banniere-complete.jpg',quality=93,subsampling='4:2:0')
# aperçu du profil : recadrage 3:4 de chaque fichier final
g=Image.new('RGB',(3*410+4,547),'white')
for i in range(3):
    p=Image.open(f'{d}/banniere-{i+1}.jpg'); g.paste(p.resize((410,547),Image.LANCZOS,box=(67.5,0,2092.5,2700)),(i*412,0))
g.save(os.path.join(t,'grille-profil.png'))
