"""Makes the full moon from NASA's real map of its surface, with a soft painted finish. The renderer lights each phase.
Map: NASA's Scientific Visualization Studio, CGI Moon Kit (svs.gsfc.nasa.gov/4720). Run from the repo root."""
import cv2, numpy as np
N = 560; R = N / 2 - 3
m = cv2.cvtColor(cv2.imread('tools/source/moon-map-nasa.jpg'), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; H, W = m.shape
v, u = (np.mgrid[0:N, 0:N].astype(np.float32) - N / 2 + .5) / R; rr = np.hypot(u, v); q = np.minimum(1, .9995 / np.maximum(rr, 1e-6)); x, y = u * q, v * q; z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
lon, lat = np.arctan2(x, z), np.arcsin(np.clip(-y, -1, 1))                      # middle of the map is the middle of the near side
t = cv2.remap(m, ((lon / (2 * np.pi) + .5) * W - .5).astype(np.float32), ((.5 - lat / np.pi) * H - .5).astype(np.float32), cv2.INTER_CUBIC)
inside = rr < .97; lo, hi = np.percentile(t[inside], [2, 97]); t = np.clip((t - lo) / (hi - lo), 0, 1.15)
g = (np.clip(t, 0, 1) * 255).astype(np.uint8); p = cv2.edgePreservingFilter(cv2.cvtColor(g, cv2.COLOR_GRAY2BGR), flags=1, sigma_s=14, sigma_r=.28)[..., 0].astype(np.float32) / 255
t = .55 * p + .45 * t; t = t + .55 * (t - cv2.GaussianBlur(t, (0, 0), 7)); t = np.clip(t, 0, 1)                                         # painted shapes, crisp detail
stops = [(0, (138, 150, 178)), (.32, (176, 184, 202)), (.62, (232, 230, 222)), (1, (255, 252, 240))]                                   # blue-grey seas to ivory
rgb = np.dstack([np.interp(t, [a for a, _ in stops], [c[i] for _, c in stops]) for i in range(3)])
glow = np.clip((rr - .90) / .1, 0, 1)[..., None] ** 2; rgb = rgb * (1 - glow * .45) + np.array([255, 254, 248]) * glow * .45            # bright thin rim
alpha = np.clip((1 - rr) * R + .5, 0, 1)
cv2.imwrite('assets/moon.webp', np.dstack([rgb[..., ::-1], alpha * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 93])
