"""Paints the full moon as seen from the northern hemisphere (north up); the renderer adds the phase.
Run from the repo root: python3 tools/make_moon.py"""
import cv2, numpy as np
N = 640; rng = np.random.default_rng(5)
v, u = (np.mgrid[0:N, 0:N].astype(np.float32) - N / 2 + .5) / (N / 2 - 4)
def noise(cells, octaves=3):
    out = np.zeros((N, N), np.float32); amp = 1.
    for o in range(octaves):
        k = cells * 2 ** o; out += amp * (cv2.resize(rng.random((k + 3, k + 3)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) - .5); amp *= .5
    return out
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
U, V = u + noise(6) * .16 + noise(22, 2) * .05, v + noise(6) * .16 + noise(22, 2) * .05
# the real dark "seas": x, y, width, height, strength
SEAS = [(-.30,-.48,.29,.26,1), (.25,-.43,.18,.17,1), (.42,-.13,.23,.19,1), (.73,-.29,.09,.13,1), (.67,.12,.12,.20,.85), (.49,.27,.09,.10,.8), (-.64,-.12,.21,.42,.95),
        (-.20,.33,.20,.17,.85), (-.55,.42,.12,.12,.95), (-.36,.13,.17,.12,.8), (0,-.83,.42,.05,.55), (.05,-.21,.10,.07,.6), (-.33,-.08,.17,.10,.55)]
f = np.zeros((N, N), np.float32)
for x, y, a, b, k in SEAS: f = np.maximum(f, k * (1 - sm(.72, 1.12, np.sqrt(((U - x) / a) ** 2 + ((V - y) / b) ** 2))))
f = cv2.GaussianBlur(f, (0, 0), 2); tone = .62 * sm(.25, .42, f) + .38 * sm(.62, .80, f + noise(14) * .45)       # two brush tones
bright = np.zeros((N, N), np.float32)                                                                           # young craters with rays
for x, y, r, rays, k in [(-.10,.69,.045,13,.9), (-.32,-.16,.040,9,.75), (-.60,-.13,.024,7,.6), (-.67,-.40,.026,5,.7), (.62,-.44,.02,5,.5)]:
    d = np.hypot(U - x, V - y); th = np.arctan2(v - y, u - x)
    bright = np.maximum(bright, k * (1 - sm(r * .8, r * 1.35, d)))
    bright = np.maximum(bright, k * .55 * sm(.55, .95, np.cos(th * rays + x * 40) * .5 + .5) * (1 - sm(r * 2, r * 9, d)))
base = np.dstack([np.full((N, N), c, np.float32) for c in (222, 246, 254)]) + (noise(9) * 13)[..., None]
sea = np.array([176, 184, 188], np.float32); img = base * (1 - tone[..., None] * .82) + sea * tone[..., None] * .82
img = img * (1 - bright[..., None] * .8) + np.array([238, 253, 255], np.float32) * bright[..., None] * .8
for _ in range(46):                                                                                             # small craters: lit rim, shaded side
    a, q = rng.uniform(0, 6.28), np.sqrt(rng.uniform(0, .86)); x, y, r = q * np.cos(a), q * np.sin(a), rng.uniform(.012, .034)
    if f[int((y + 1) * N / 2) % N, int((x + 1) * N / 2) % N] > .4: continue
    d = np.hypot(u - x, v - y) / r; ring = np.exp(-((d - 1) / .32) ** 2); side = ((u - x) * -.6 + (v - y) * -.8) / r
    img += (ring * np.clip(-side, -1, 1) * 15 - (d < .85) * 7)[..., None]
rr = np.hypot(u, v); limb = sm(.72, 1.0, rr); img = img * (1 - limb[..., None] * np.array([.17, .11, .07]))
alpha = np.clip((1 - rr) * (N / 2 - 4) + .5, 0, 1)
cv2.imwrite('assets/moon.webp', np.dstack([np.clip(img, 0, 255), alpha * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
