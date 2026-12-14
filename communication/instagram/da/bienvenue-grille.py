import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W = im.shape[:2]; s = W/656
# 1) tableau : on garde papier, carte, punaises, « 1 » néon et traînées ; tout le reste est lissé puis re-texturé
R, B = im[...,0], im[...,2]
from scipy.spatial import ConvexHull
def biggest(m):
    lab, n = nd.label(m); sz = nd.sum(m, lab, range(1, n+1)); return lab == (1 + int(np.argmax(sz)))
def hull(m, grow=2):
    ys, xs = np.nonzero(m); pts = np.c_[xs, ys]; h = ConvexHull(pts)
    P = Image.new('L', (W, H), 0); ImageDraw.Draw(P).polygon([tuple(map(float, pts[i])) for i in h.vertices], fill=255)
    return nd.binary_dilation(np.asarray(P) > 0, iterations=grow)
G = im[...,1]
card = hull(biggest(nd.binary_opening((G > 60) & (B > 160), structure=np.ones((25,25)))))
paper = biggest(nd.binary_opening(R > 110, structure=np.ones((15,15))))
paper = nd.binary_dilation(nd.binary_fill_holes(paper), iterations=2)
pins = nd.binary_dilation(nd.binary_opening((R > 120) & (B < 100), structure=np.ones((9,9))), iterations=4)
yy, xx = np.mgrid[0:H, 0:W]
streakzone = ((xx < 0.2*W) & (yy < 0.45*H)) | ((xx > 0.82*W) & (yy > 0.38*H))
streak = streakzone & ((R > 200) | ((R > 150) & (G > 120) & (B < 160)))
streak = nd.binary_dilation(streak, iterations=3)
bright = paper | pins | streak
box = np.zeros((H,W), bool); box[int(590*s):int(770*s), int(30*s):int(140*s)] = True
excl = nd.binary_dilation(biggest(nd.binary_closing(box & ((R > 45) | (B > 190)), iterations=3)), iterations=6)
board = ~(card | bright | excl)
bf = board.astype(np.float32)
fill = np.stack([nd.gaussian_filter(im[...,c]*bf, 10) for c in range(3)], -1) / (nd.gaussian_filter(bf, 10)[...,None] + 1e-4)
tmp = np.where(board[...,None], im, fill)
op = np.stack([nd.grey_opening(tmp[...,c], size=(17,17)) for c in range(3)], -1)
sm = np.stack([nd.gaussian_filter(op[...,c], 5) for c in range(3)], -1)
mf = nd.gaussian_filter(bf, 1.2)[...,None]
clean = im*(1-mf) + sm*mf
boardish = board
# 2) texture : grain fin + petites fibres, sur le tableau seulement
rng = np.random.default_rng(7)
fine = rng.normal(0, 1, (H,W))
fib = nd.gaussian_filter(rng.normal(0,1,(H,W)), (0.6,3.0))  # fibres légèrement allongées
fib /= fib.std()
blot = nd.gaussian_filter(rng.normal(0,1,(H,W)), 90); blot /= blot.std()
lum = clean.mean(-1, keepdims=True)
boardm = nd.gaussian_filter((boardish & ~excl).astype(np.float32), 2)[...,None]
tex = (fine*4.5 + fib*5 + blot*2.5)[...,None] * (0.4 + lum/160)
clean = clean + tex*boardm
# 3) grille droite : horizontales pente 0.165, verticales dx/dy -0.24, pas régulier
L = Image.new('L', (W*2, H*2), 0); d = ImageDraw.Draw(L); k = 2*s
for y0 in [-13, 177, 367, 557, 747, 937]:
    d.line([(-50*k, (y0 - .165*50)*k), (720*k, (y0 + .165*720)*k)], fill=255, width=int(2.2*k))
for x0 in [120, 325, 530, 735]:
    d.line([((x0 + .24*50)*k, -50*k), ((x0 - .24*900)*k, 900*k)], fill=255, width=int(2.2*k))
L = L.resize((W, H), Image.LANCZOS)
ln = np.asarray(L).astype(np.float32)/255
glow = np.asarray(L.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)/255
where = nd.gaussian_filter(((clean[...,2] < 175) & (clean[...,0] < 80) & ~excl).astype(np.float32), 1)
a = (ln*0.75 + glow*0.5) * where
lumf = np.clip(clean.mean(-1)/60, 0.25, 1.2)   # plus discret dans les ombres
a = (a*lumf)[...,None]
col = np.array([120, 175, 255], np.float32)
res = clean*(1-a*0.6) + col*a*0.6 + a*clean*0.4
Image.fromarray(np.clip(res,0,255).astype(np.uint8)).save(out)
