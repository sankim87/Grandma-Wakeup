# 낮잠 지도 카드 아이콘 자르기 (26차)
# 사용: python3 tools/cut-stage-icons.py <원본 2048px 시트.jpg> img/stage <16개 이름,쉼표> 256 5:300,7:80,8:80,11:80,12:80:1000,14:80
#  - 흰 배경을 테두리부터 지우고, 덩어리를 4×4 칸에 나눠 256px 투명 WebP로 저장해요.
#  - 마지막 인자: 손잡이·고리·바퀴살 속 흰 구멍을 뚫을 칸 규칙(칸 번호는 0부터). 김·말풍선·계기판처럼 원래 흰 곳은 빼요.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, outdir = sys.argv[1], sys.argv[2]
names = sys.argv[3].split(',')
im = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
H, W, _ = im.shape
mx, mn = im.max(2), im.min(2)
white = (mn > 228) & (mx - mn < 22)
lab, n = nd.label(white)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge))
# 손잡이·자물쇠 고리 속 구멍(테두리에 닿지 않는 흰 덩어리)도 배경으로 뚫어요. 김·말풍선은 그대로 둬요.
# 칸별 규칙 "칸:최소:최대" (픽셀 수, 최대 생략 가능). 예: 12:80:1000 → 12번 칸에서 80~1000px 구멍만 뚫어요(말풍선 속은 남김).
HOLES = {}
for spec in (sys.argv[5].split(',') if len(sys.argv) > 5 and sys.argv[5] else []):
    parts = spec.split(':')
    HOLES[int(parts[0])] = (int(parts[1]) if len(parts) > 1 else 300, int(parts[2]) if len(parts) > 2 else 10**9)
if HOLES:
    sizes = nd.sum(np.ones_like(lab), lab, np.arange(1, n + 1))
    coms = nd.center_of_mass(np.ones_like(lab), lab, np.arange(1, n + 1))
    for i, (sz, (yy, xx)) in enumerate(zip(sizes, coms), 1):
        if i in edge: continue
        k = min(3, int(xx // (W / 4))) + 4 * min(3, int(yy // (H / 4)))
        if k in HOLES and HOLES[k][0] <= sz <= HOLES[k][1]: bg |= lab == i
fg = ~bg
fl, fn = nd.label(fg)
idx = np.arange(1, fn + 1)
cnt = nd.sum(np.ones_like(fl), fl, idx)
cy, cx = zip(*nd.center_of_mass(np.ones_like(fl), fl, idx))
cell = np.full(fn + 1, -1)
for i, (c, y, x) in enumerate(zip(cnt, cy, cx), 1):
    if c >= 40: cell[i] = min(3, int(x // (W / 4))) + 4 * min(3, int(y // (H / 4)))
cellmap = cell[fl]; cellmap[fl == 0] = -1
# 가장자리 띠: 배경 쪽 2px까지 늘려서 흰 배경과 섞인 반투명 픽셀을 살려요
O = np.array([74, 48, 32])
lum = im.mean(2); lumO = O.mean()
grown = cellmap.copy()
for _ in range(2):
    g = nd.grey_dilation(grown + 1, size=3) - 1
    grown = np.where(grown >= 0, grown, g)
band = (grown >= 0) & ((cellmap < 0) | nd.binary_dilation(bg, iterations=1))
alpha = np.where(cellmap >= 0, 1.0, 0.0)
a_band = np.clip((255 - lum) / (255 - lumO), 0, 1)
alpha = np.where(band, np.where(cellmap >= 0, np.maximum(a_band, .55), a_band), alpha)
rgb = np.where(band[..., None], O[None, None, :], im)
rgb = np.where((cellmap >= 0)[..., None] & ~band[..., None], im, rgb)
S = int(sys.argv[4]) if len(sys.argv) > 4 else 256
for k, name in enumerate(names):
    if not name: continue
    m = grown == k
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    a = np.where(m[y0:y1, x0:x1], alpha[y0:y1, x0:x1], 0)
    rgba = np.dstack([rgb[y0:y1, x0:x1], (a * 255).round()]).astype(np.uint8)
    t = Image.fromarray(rgba, 'RGBA')
    pad = 6; sc = (S - 2 * pad) / max(t.size)
    t = t.resize((max(1, round(t.width * sc)), max(1, round(t.height * sc))), Image.LANCZOS)
    c = Image.new('RGBA', (S, S), (0, 0, 0, 0)); c.paste(t, ((S - t.width) // 2, (S - t.height) // 2))
    c.save(f'{outdir}/{name}.webp', 'WEBP', quality=90, method=6)
    if '--png' in sys.argv: c.save(f'{outdir}/{name}.png')
    print(name, t.size)
