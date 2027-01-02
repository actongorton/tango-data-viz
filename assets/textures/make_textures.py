# Builds the tileable kitchen textures in this folder from the December 2016
# photos of Bevier Kitchen (not in this repo). Colors come from the photos,
# white-balanced on the stainless steel; the layout (6 in quarry tile, 8 x 16 in
# running-bond block) is drawn to match what they show.
# Usage: python3 make_textures.py <photo folder> <output folder>
import sys, numpy as np
from PIL import Image, ImageFilter
P, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)
def load(n): return np.asarray(Image.open(f'{P}/{n}').convert('RGB')).astype(np.float32)/255
dish = load('2016-12_dish-area-cook_item12.jpg')
prep = load('2016-12_prep-table-utensil-rack_item7.jpg')

def wb(img, steel_box):
    """Gain that makes the photo's stainless steel neutral grey."""
    x0,y0,x1,y1 = steel_box; m = img[y0:y1,x0:x1].reshape(-1,3).mean(0)
    return (m.mean()/m) ** 0.5     # half-strength: the reference is lit unevenly
def windows(img, box, k=6):
    """Means of k x k windows inside box."""
    x0,y0,x1,y1 = box; a = img[y0:y1,x0:x1]
    h, w = (a.shape[0]//k)*k, (a.shape[1]//k)*k
    return a[:h,:w].reshape(h//k,k,w//k,k,3).mean((1,3)).reshape(-1,3)
def split(ws):
    """Separate face windows from joint windows by luminance."""
    L = ws @ [0.3,0.59,0.11]; lo, hi, top = np.percentile(L,[8,60,95])
    f = ws[(L >= hi) & (L <= top)]; med = np.median(f,0)
    return med + 0.35*(f-med), ws[L <= lo]
def grain(shape, amp):
    n = rng.normal(0,1,shape+(1,)).astype(np.float32)
    n = np.asarray(Image.fromarray(((n[...,0]*40)+128).clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)[...,None]
    return 1 + (n-128)/40*amp
def save(a, name):
    Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f'{OUT}/{name}', quality=90)
    print(name, a.shape[:2], (a.reshape(-1,3).mean(0)*255).round())

g_dish = wb(dish, (20,260,240,420))          # steam-table box, left of the photo
g_prep = wb(prep, (5,380,90,460))            # walk-in door panel

# --- Floor: red quarry tile, 4 x 4 tiles per texture (one texture = 2 ft) ---
faces, joints = split(windows(dish*g_dish, (960,560,1140,940)))
grout = np.median(joints,0)
S, N, G = 512, 4, 8; t = S//N
floor = np.empty((S,S,3),np.float32)
for i in range(N):
    for j in range(N):
        c = faces[rng.integers(len(faces))]
        floor[i*t:(i+1)*t, j*t:(j+1)*t] = c
floor *= grain((S,S), 0.035)
for k in range(N+1):
    a = k*t
    floor[max(a-G//2,0):a+G//2, :] = grout; floor[:, max(a-G//2,0):a+G//2] = grout
save(floor, 'floor-quarry-tile.jpg')

# --- Walls: cream glazed block, 8 x 16 in, running bond, 4 courses (32 x 32 in) ---
wfaces, wjoints = split(windows(dish*g_dish, (170,0,420,110)))
wgrout = np.median(wjoints,0)
W = 512; bh, bw, G = W//4, W//2, 6
wall = np.empty((W,W,3),np.float32)
for r in range(4):
    off = 0 if r%2==0 else bw//2
    y0 = r*bh
    for c in range(-1,3):
        x0 = c*bw + off; col = wfaces[rng.integers(len(wfaces))]
        xs, xe = max(x0,0), min(x0+bw, W)
        if xe > xs:
            blk = np.broadcast_to(col,(bh,xe-xs,3)).copy()
            yy = np.linspace(-1,1,bh)[:,None,None]            # soft glaze sheen
            blk *= 1 + 0.05*(1-yy**2) - 0.03*(yy>0.9)
            wall[y0:y0+bh, xs:xe] = blk
        for xx in (x0,):
            if 0 <= xx <= W: wall[y0:y0+bh, max(xx-G//2,0):min(xx+G//2,W)] = wgrout
    wall[y0:y0+G//2] = wgrout; wall[y0+bh-G//2:y0+bh] = wgrout
wall *= grain((W,W), 0.015)
save(wall, 'wall-glazed-block.jpg')

# --- Walk-in cooler exterior: brushed stainless ---
lum = prep[380:460,5:90].reshape(-1,3).mean(0) @ [0.3,0.59,0.11]
steel_rgb = lum * 2.6 * np.array([0.98,1.0,1.03])   # stainless is neutral; the photo is underexposed
cols = rng.normal(1,0.05,(1,512,1)); cols = np.asarray(Image.fromarray(((cols[0,:,0]-1)*500+128).clip(0,255).astype(np.uint8)[None,:].repeat(8,0)).resize((512,512))).astype(np.float32)[...,None]
steel = (1 + (cols-128)/900) * grain((512,512),0.02) * steel_rgb
save(steel, 'walkin-stainless.jpg')
print('gains', g_dish.round(2), g_prep.round(2))
