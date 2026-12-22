"""Cuts landscapes/9b into the layers the renderer needs. Run from the repo root.
Needs: pip install opencv-python-headless numpy. Output: assets/*.webp, assets/scene.json"""
import cv2, json, numpy as np

SRC = 'landscapes/9b-seaside-town-straight-lamp.png'
TOP, BOTTOM, HORIZON = 1480, 2690, 1574   # rows kept; bottom 30px is bare paper
im = cv2.imread(SRC); H, W = im.shape[:2]
f = im.astype(np.float32)
sky = np.median(f[1300:1500].reshape(-1, 3), 0)
soft = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)

# --- sky cut-out: flood from the top, soft edge, remove grey spill
d = np.linalg.norm(f - sky, axis=2)
bg = (np.linalg.norm(cv2.GaussianBlur(f, (0, 0), .7) - sky, axis=2) < 16).astype(np.uint8); bg[1640:] = 0
_, lab = cv2.connectedComponents(bg, connectivity=4)
skym = (lab == lab[5, 5]).astype(np.uint8)
near = cv2.dilate(skym, np.ones((5, 5), np.uint8))
alpha = np.where(near > 0, np.clip((d - 10) / 75, 0, 1), 1.0)
alpha[(skym > 0) & (d < 14)] = 0
alpha[HORIZON + 6:] = 1
a3 = np.maximum(alpha, .15)[..., None]
rgb = np.where((alpha < 1)[..., None], np.clip((f - (1 - a3) * sky) / a3, 0, 255), f)

# --- sea: everything blue below the horizon, holes filled, island and town left out
hsv = cv2.cvtColor(cv2.GaussianBlur(im, (5, 5), 0), cv2.COLOR_BGR2HSV)
h, s, v = [hsv[..., i].astype(int) for i in range(3)]
sea = ((h >= 89) & (h <= 118) & (s > 55)).astype(np.uint8)
sea[HORIZON:1665, 1080:] = 1
sea[:HORIZON - 4] = 0; sea[1890:] = 0; sea[skym > 0] = 0
isl = np.zeros_like(sea); cv2.fillPoly(isl, [np.array([[880,1588],[905,1578],[915,1565],[935,1558],[980,1545],[1020,1538],[1060,1545],[1100,1552],[1130,1552],[1160,1570],[1192,1586],[1180,1590],[890,1590]])], 1)
cv2.ellipse(isl, (1213, 1586), (13, 4), 0, 0, 360, 1, -1)
sea[isl > 0] = 0
sea = cv2.morphologyEx(sea, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(sea)
sea = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 20000]).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(1 - sea)   # fill small holes (wave marks)
for i in range(1, n):
    if st[i, 4] < 1500 and st[i, 1] > HORIZON and not isl[lab == i].any(): sea[lab == i] = 1
seaA = np.clip(soft(sea, .9), 0, 1) * alpha

# --- windows: (centre x, y, width, height); the dark glass inside each box is the mask
WIN = [(121,1790,9,16),(135,1788,9,16),(266,1752,9,14),(298,1750,9,14),(374,1774,9,18),(430,1824,14,36),(464,1815,14,24),(498,1814,13,26),
(250,1848,10,14),(308,1841,10,14),(277,1891,14,22),(305,1888,14,24),(331,1884,14,24),(222,1926,20,36),(281,2063,24,46),(453,2061,20,37),(573,2019,24,42),
(512,1705,9,28),(545,1705,11,28),(618,1844,12,22),(683,1846,11,16),(722,1839,11,16),(759,1834,10,16),(599,1876,11,20),(637,1885,12,24),(678,1888,14,26),
(702,1884,13,26),(726,1880,12,26),(678,1926,14,24),(700,1923,9,18),(923,1888,10,18),(941,1891,10,18),(961,1893,10,20),(979,1896,10,18),(995,1896,6,15),
(895,1988,12,24),(920,1985,12,24),(944,1978,12,24),(1021,1863,8,14),(1027,1916,11,15),(1063,1921,11,15),(1101,1925,11,15),(1151,1924,11,20),
(1021,1955,15,24),(1046,1958,14,24),(1071,1961,15,24),(1098,1965,15,26),(1046,1992,14,20),(1189,1959,16,22),(1166,1997,16,28),(1215,2003,16,28),
(1260,2002,11,24),(1278,1992,11,24),(1296,1983,10,22),(1279,1955,10,22),(1336,1904,12,16),(1318,1932,12,16),(1395,1933,10,18),(1410,1926,9,16),
(1211,1894,10,12),(1229,1895,9,12),(1457,1933,10,18),(1477,1934,10,16),(1128,2063,9,13),(337,2181,34,60),(449,2179,34,66),(527,2149,34,66),
(599,2123,32,60),(599,2235,32,62),(669,2128,20,34),(906,2069,20,34),(882,2136,15,34),(965,2135,20,30),(948,2213,28,48),(1006,2228,28,46),(1143,2210,28,46)]
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
win = np.zeros((H, W), np.float32); boxes = []
for x, y, w, hh in WIN:
    x0, y0, x1, y1 = x - w // 2 - 1, y - hh // 2 - 1, x + w // 2 + 2, y + hh // 2 + 2
    p = g[y0:y1, x0:x1]; t, _ = cv2.threshold(p.astype(np.uint8), 0, 255, cv2.THRESH_OTSU)
    warm = rgb[y0:y1, x0:x1, 2] - rgb[y0:y1, x0:x1, 0]           # skip brown frames and roof
    m = ((p < t + 6) & (warm < 32)).astype(np.uint8)
    if hh > 32:                                   # big panes: outer shape of the dark glass, minus the pale cross-bars
        core = cv2.morphologyEx((p < t).astype(np.uint8), cv2.MORPH_OPEN, np.ones((4, 4), np.uint8))
        n, l, st, ce = cv2.connectedComponentsWithStats(core)
        ok = [i for i in range(1, n) if st[i, 4] >= .02 * m.size and abs(ce[i, 0] - p.shape[1] / 2) < w * .42 and abs(ce[i, 1] - p.shape[0] / 2) < hh * .42]
        pts = np.argwhere(np.isin(l, ok))[:, ::-1].astype(np.int32); hull = np.zeros_like(m)
        if len(pts): cv2.fillConvexPoly(hull, cv2.convexHull(pts), 1)
        keep = hull * (p < t + 22)
    else:
        n, l, st, _ = cv2.connectedComponentsWithStats(m)
        keep = np.isin(l, [i for i in range(1, n) if st[i, 4] >= 6])
    win[y0:y1, x0:x1] = np.maximum(win[y0:y1, x0:x1], keep); boxes.append([x0, y0 - TOP, x1 - x0, y1 - y0])
win = np.clip(soft(win, .7) * 1.15, 0, 1)

# --- lamp glass, clock faces
lamp = np.zeros((H, W), np.uint8)
for q in ([[752,1888],[789,1890],[785,1938],[764,1935]], [[793,1890],[813,1884],[800,1934],[789,1938]]): cv2.fillPoly(lamp, [np.array(q)], 1)
clock = np.zeros((H, W), np.uint8)
cv2.ellipse(clock, (544, 1648), (12, 14), 0, 0, 360, 1, -1); cv2.ellipse(clock, (512, 1648), (6, 13), 0, 0, 360, 1, -1)

# --- snow: white paint on roofs, leaves, grass and path, keeping the drawn detail
S_, V_ = s, v; lum = soft(g, .8)
roof = ((h <= 12) | (h >= 168)) & (S_ > 75) & (V_ > 85)
green = (h >= 22) & (h <= 88) & (S_ > 55)
rows = np.arange(H)[:, None]; ground = np.clip((rows - 2290) / 45, 0, 1)
lit = np.clip((lum - 75) / 75, 0, 1)
wt = np.where(roof, .88, 0) + np.where(green & ~roof, .25 + .7 * lit, 0)
wt = np.maximum(wt, ground * (.35 + .6 * lit))
wt[(rows < 1620)[:, 0]] *= .7
snow = np.clip(soft(wt, 1.6), 0, 1) * alpha * (1 - seaA) * (1 - np.clip(soft(win, 1), 0, 1))
pole = np.zeros((H, W), np.uint8); cv2.fillPoly(pole, [np.array([[736,1890],[768,1850],[795,1850],[822,1890],[803,1945],[822,1975],[822,1988],[787,1992],[790,2250],[800,2400],[752,2400],[766,2250],[768,1992],[734,1985],[734,1972],[752,1940]])], 1)
pole = pole * (cv2.dilate(((g < 100) & (np.abs(h - 60) > 25) | (V_ < 62)).astype(np.uint8), np.ones((3, 3), np.uint8)))
pole = np.maximum(pole, cv2.dilate(lamp, np.ones((9, 9), np.uint8)))
snow *= 1 - np.clip(soft(pole, .8), 0, 1)
detail = np.clip(lum / np.maximum(soft(g, 14), 30), .55, 1.25)
snowRGB = np.clip(np.array([252., 246, 240]) * (.62 + .36 * detail)[..., None], 0, 255)

def save(name, bgr, a, q=92):
    out = np.dstack([np.clip(bgr, 0, 255), np.clip(a, 0, 1) * 255])[TOP:BOTTOM].astype(np.uint8)
    cv2.imwrite(f'assets/{name}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, q])
white = np.full_like(f, 255)
save('land', rgb, alpha * (1 - seaA), 94); save('sea', rgb, np.clip(soft(cv2.dilate(sea, np.ones((3, 3))), .6), 0, 1) * alpha, 94)
save('windows', white, win); save('lamp', white, soft(lamp, .8)); save('clock', white, soft(clock, .8)); save('snow', snowRGB, snow, 90)
# paper grain from the empty sky, centred on mid grey, tiled by mirroring
p = f[300:812, 500:1012].mean(2); p = p - soft(p, 20); p = np.clip(128 + p * 5, 0, 255)
p = np.block([[p, p[:, ::-1]], [p[::-1], p[::-1, ::-1]]]).astype(np.uint8)
cv2.imwrite('assets/paper.webp', p, [cv2.IMWRITE_WEBP_QUALITY, 85])
json.dump(dict(width=W, height=BOTTOM, top=TOP, horizon=HORIZON, lamp=[783, 1912], windows=boxes), open('assets/scene.json', 'w'))

if __name__ == '__main__':   # check sheet
    import sys
    if len(sys.argv) > 1:
        o = np.full_like(f, (200, 60, 200)); A = alpha[..., None]; o = o * (1 - A) + rgb * A
        o = o * (1 - .6 * seaA[..., None]) + np.array([0, 200, 255.]) * .6 * seaA[..., None]
        L = np.maximum(win, np.maximum(lamp, clock))[..., None]; o = o * (1 - L) + np.array([0, 255, 255.]) * L
        sn = f * (1 - snow[..., None]) + snowRGB * snow[..., None]
        cv2.imwrite(sys.argv[1] + 'chk1.png', o[1480:2280, 130:1400]); cv2.imwrite(sys.argv[1] + 'chk2.png', sn[1480:2690, 130:1400])
