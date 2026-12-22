"""Paints the cloud shapes. Each cloud is two alpha masks (body, sunlit part) that the renderer tints.
Run from the repo root: python3 tools/make_clouds.py"""
import cv2, numpy as np
rng = np.random.default_rng(11)
def noise(h, w, scale, octaves=4, sx=1.0):
    out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        s = scale / 2 ** o; gh, gw = int(h / s) + 4, int(w / (s * sx)) + 4
        big = cv2.resize(rng.random((gh, gw)).astype(np.float32), (int(gw * s * sx), int(gh * s)), interpolation=cv2.INTER_CUBIC)
        out += amp * big[:h, :w]; tot += amp; amp *= .5
    return out / tot
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def cumulus(w, h, humps, name):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n1, n2 = noise(h, w, 60) - .5, noise(h, w, 60) - .5; n3, n4 = noise(h, w, 13, 2) - .5, noise(h, w, 13, 2) - .5
    X, Y = xx + n1 * 42 + n3 * 11, yy + n2 * 42 + n4 * 11
    base = h * .80; puffs = []
    prof = lambda u: max((a * np.exp(-((u - c) / s) ** 2) for c, s, a in humps), default=0)
    for _ in range(150):
        u = rng.uniform(.07, .93); top = prof(u) * h * .70
        if top < 12: continue
        r = np.clip(rng.uniform(.16, .40) * top, 11, 92); y = base - rng.uniform(.05, 1) * max(top - r, 4)
        puffs.append((u * w, y, r))
    z = np.full((h, w), -1e3, np.float32); L = np.zeros((h, w), np.float32); lx, ly, lz = -.42, -.74, .52
    for cx, cy, r in sorted(puffs, key=lambda p: p[1]):       # lower puffs overlap upper ones
        dx, dy = (X - cx) / r, (Y - cy) / r; d2 = dx * dx + dy * dy; inside = d2 < 1
        nz = np.sqrt(np.clip(1 - d2, 0, 1)); zz = nz * r + cy * .55
        up = inside & (zz > z); z[up] = zz[up]; L[up] = (dx * lx + dy * ly + nz * lz)[up]
    A = (z > -500).astype(np.float32); A = cv2.GaussianBlur(cv2.medianBlur((A * 255).astype(np.uint8), 7), (0, 0), 1.3) / 255.
    L = cv2.GaussianBlur(cv2.medianBlur((np.clip(L, 0, 1) * 255).astype(np.uint8), 9), (0, 0), 2.2) / 255.
    L = L * .8 + .42 * (1 - sm(h * .16, base, yy)) - .08 + (noise(h, w, 24, 3) - .5) * .34
    tone = .42 * sm(.30, .40, L) + .33 * sm(.52, .60, L) + .25 * sm(.72, .80, L)      # three brush tones
    fade = 1 - sm(base - h * .16, base + h * .06, yy + (noise(h, w, 80, 3, 2.5) - .5) * h * .30)
    A = A * fade; save(name, A, A * cv2.GaussianBlur(tone, (0, 0), 1.0))

def wisp(w, h, name):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u, v = xx / w - .5, yy / h - .5
    n = noise(h, w, 46, 4, 7); env = np.exp(-(u / .27) ** 2 - ((v + .25 * np.sin(u * 3)) / .24) ** 2)
    A = sm(.34, .72, n * env ** .5) * sm(0, .25, env) * .95; save(name, A, A * sm(.45, .75, n + (-v) * .4))

def sheet(w, h, name):
    n = noise(h, w, 210, 5, 2.1); m = noise(h, w, 90, 4, 2.4); yy = np.mgrid[0:h, 0:w][0] / h
    A = sm(.30, .52, n) * .85 + .15; L = sm(.44, .50, m) * .5 + sm(.55, .60, m) * .5
    e = 1 - sm(.80, 1, yy); save(name, A * e, A * L * e)

def save(name, body, lit):
    out = np.zeros((*body.shape, 4), np.uint8)
    for tag, a in (('body', body), ('lit', lit)):
        out[..., :3] = 255; out[..., 3] = np.clip(a, 0, 1) * 255
        cv2.imwrite(f'assets/cloud-{name}-{tag}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 88])
    prev.append((body, lit))
prev = []
cumulus(1000, 520, [(.38, .13, 1), (.60, .12, .72), (.22, .10, .45), (.80, .09, .35)], 'c0')
cumulus(1000, 460, [(.58, .15, 1), (.34, .12, .6), (.80, .10, .45), (.16, .07, .28)], 'c1')
cumulus(820, 330, [(.45, .16, .95), (.70, .13, .62), (.22, .1, .4)], 'c2')
cumulus(640, 240, [(.5, .18, .95), (.25, .12, .5), (.76, .1, .4)], 'c3')
wisp(1100, 240, 'w0'); wisp(1000, 200, 'w1'); sheet(1300, 1100, 's0')
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        W = 2100; can = np.zeros((1750, W, 3), np.float32) + np.array([205, 150, 90.]); x = y = 0; rh = 0
        for b, l in prev:
            h, w = b.shape
            if x + w > W: x = 0; y += rh; rh = 0
            r = can[y:y + h, x:x + w]; b = b[:r.shape[0], :r.shape[1], None]; l = l[:r.shape[0], :r.shape[1], None]
            r[:] = r * (1 - b) + np.array([215, 185, 165.]) * b; r[:] = r * (1 - l) + 252 * l; x += w; rh = max(rh, h)
        cv2.imwrite(sys.argv[1] + 'clouds.png', cv2.resize(can, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
