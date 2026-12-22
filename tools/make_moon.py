"""Paints the full moon in warm gouache, as seen from the northern hemisphere (north up). The renderer adds the phase.
Seas and big craters sit where they do on the real moon. Run from the repo root: python3 tools/make_moon.py"""
import cv2, numpy as np
N = 640; R = N / 2 - 4; rng = np.random.default_rng(12)
v, u = (np.mgrid[0:N, 0:N].astype(np.float32) - N / 2 + .5) / R
def noise(cells, octaves=3):
    out = np.zeros((N, N), np.float32); amp = 1.
    for o in range(octaves):
        k = cells * 2 ** o; out += amp * (cv2.resize(rng.random((k + 3, k + 3)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) - .5); amp *= .5
    return out
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t[..., None]) + np.array(b[::-1], np.float32) * t[..., None]          # colours given as RGB
U, V = u + noise(5) * .18 + noise(18, 2) * .06, v + noise(5) * .18 + noise(18, 2) * .06
SEAS = [(-.30,-.48,.29,.26,1), (.25,-.43,.18,.17,1), (.42,-.13,.23,.19,1), (.73,-.29,.09,.13,1), (.67,.12,.12,.20,.85), (.49,.27,.09,.10,.8), (-.64,-.12,.21,.42,.95),
        (-.20,.33,.20,.17,.85), (-.55,.42,.12,.12,.95), (-.36,.13,.17,.12,.8), (-.33,-.08,.17,.10,.55)]
f = np.zeros((N, N), np.float32)
for x, y, a, b, k in SEAS: f = np.maximum(f, k * (1 - sm(.55, 1.2, np.sqrt(((U - x) / a) ** 2 + ((V - y) / b) ** 2))))
f = cv2.GaussianBlur(f, (0, 0), 6)
# underpainting: cream and gold, seas in soft ochre and peach
img = np.zeros((N, N, 3), np.float32) + np.array([176, 236, 255], np.float32)
img = mix(img, (250, 214, 122), sm(-.25, .35, noise(4))); img = mix(img, (255, 248, 208), sm(.1, .5, noise(5)) * .8)
img = mix(img, (228, 184, 112), sm(.2, .85, f) * .66); img = mix(img, (236, 176, 128), sm(.35, .9, f) * sm(-.1, .3, noise(6)) * .42)
# craters: x, y, size, rays
CR = [(-.10,.66,.085,15), (-.32,-.16,.085,12), (-.62,-.14,.055,8), (.16,.46,.075,0), (.30,.62,.055,0), (-.42,.70,.05,0), (.02,.16,.06,0), (.60,-.52,.05,6), (-.06,-.70,.06,0), (.42,.48,.05,0), (.80,.02,.045,0), (-.68,-.46,.05,0), (.06,-.08,.04,0), (-.78,.24,.045,0), (.56,.70,.04,0), (.10,.80,.045,0)]
th0 = noise(26, 1) * .9
for x, y, r, rays in CR:
    r *= 1.22
    d = np.hypot(u - x, v - y) / r + noise(20, 1) * .10; th = np.arctan2(v - y, u - x)
    if rays: img = mix(img, (255, 250, 214), sm(.35, .95, np.cos(th * rays + th0) * .5 + .5) * sm(1.0, 1.5, d) * (1 - sm(2.0, 5.2, d)) * .8)
    side = ((u - x) * .7 + (v - y) * -.7) / r                                                            # + towards upper right
    img = mix(img, (222, 180, 104), (1 - sm(.70, .95, d)) * .75); img = mix(img, (172, 124, 78), (1 - sm(.72, .92, d)) * sm(.05, .75, side) * .7)
    ring = np.exp(-((d - 1.02) / .20) ** 2); img = mix(img, (255, 252, 222), ring * (.5 + .5 * sm(-.3, .8, -side))); img = mix(img, (182, 132, 80), np.exp(-((d - 1.34) / .16) ** 2) * sm(.2, .9, side) * .45)
# brush strokes that follow the round form
src = cv2.GaussianBlur(img, (0, 0), 3); ang = noise(3, 2) * 2.2; order = rng.permutation(5200)
for i in order:
    a, q = rng.uniform(0, 6.283), np.sqrt(rng.random()); x, y = q * np.cos(a), q * np.sin(a); px, py = int(x * R + N / 2), int(y * R + N / 2)
    t = np.arctan2(y, x) + 1.2 + ang[min(py, N - 1), min(px, N - 1)]; L = rng.uniform(5, 15); w = int(rng.integers(2, 6)); c = src[min(py, N - 1), min(px, N - 1)] + rng.normal(0, 7) + rng.normal(0, 3, 3)
    x0, x1, y0, y1 = max(px - 22, 0), min(px + 22, N), max(py - 22, 0), min(py + 22, N); p = img[y0:y1, x0:x1]; m = np.zeros(p.shape[:2], np.uint8)
    if not m.size: continue
    cv2.line(m, (int(px - x0 - np.cos(t) * L), int(py - y0 - np.sin(t) * L)), (int(px - x0 + np.cos(t) * L), int(py - y0 + np.sin(t) * L)), 255, w, cv2.LINE_AA)
    k = (m / 255. * .34)[..., None]; p[:] = p * (1 - k) + c * k
rr = np.hypot(u, v); img = mix(img, (214, 164, 88), sm(.62, 1.0, rr) * .42); img = mix(img, (196, 212, 214), sm(.96, .995, rr) * .6)   # rounder form, cool thin edge
alpha = np.clip((1 - rr) * R + .5, 0, 1)
cv2.imwrite('assets/moon.webp', np.dstack([np.clip(img, 0, 255), alpha * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
