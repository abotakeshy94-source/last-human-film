"""Make transparent, feet-cropped cut-outs from sticker images on a white/light background.
usage: python3 cutout.py in_dir out_dir   (flood fill from the border; inner white areas such as faces stay white)"""
import sys, glob, os
from collections import deque
import numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, '*.png')) + glob.glob(os.path.join(src, '*.jpg'))):
    a = np.array(Image.open(p).convert('RGBA')).astype(int); h, w = a.shape[:2]; rgb = a[..., :3]
    light = (rgb.min(-1) > 175) & ((rgb.max(-1) - rgb.min(-1)) < 40) | (a[..., 3] < 20)
    bg = np.zeros((h, w), bool); q = deque()
    for y in range(h):
        for x in (0, w - 1):
            if light[y, x] and not bg[y, x]: bg[y, x] = 1; q.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            if light[y, x] and not bg[y, x]: bg[y, x] = 1; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
            if 0 <= ny < h and 0 <= nx < w and light[ny, nx] and not bg[ny, nx]: bg[ny, nx] = 1; q.append((ny, nx))
    a[..., 3] = np.where(bg, 0, a[..., 3])
    o = Image.fromarray(a.astype('uint8')); o = o.crop(o.getbbox())
    o.save(os.path.join(dst, os.path.splitext(os.path.basename(p))[0] + '.png'))
