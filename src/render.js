// Paints one wallpaper. Uses only standard canvas calls, so it runs on a server or in a browser.
// All coordinates are in "scene" units: the pixels of the original 1530 x 2690 painting.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).join(',')},${clamp(a)})`;
const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Colours by sun height in degrees. sky: top to horizon. lit/body: clouds. land: light falling on the town.
const KEYS = [
  { at: -18, sky: ['#0b1636', '#132650', '#21406f', '#3a5f8f'], lit: '#46598c', body: '#22325c', land: '#4a62a0' },
  { at: -12, sky: ['#101f47', '#1c3565', '#37568c', '#6480ab'], lit: '#5a6c9e', body: '#2c3f6e', land: '#5569a8' },
  { at: -6, sky: ['#22356f', '#46539a', '#9a74aa', '#ec9f8d'], lit: '#c48aa6', body: '#565a92', land: '#8781b4' },
  { at: -2, sky: ['#365a9c', '#7f7eb6', '#e4949a', '#ffb673'], lit: '#ffa68a', body: '#80709f', land: '#c79cb0' },
  { at: 1, sky: ['#4579ba', '#96a4c9', '#f6b48c', '#ffd27c'], lit: '#ffcb92', body: '#ad869f', land: '#f5bd98' },
  { at: 6, sky: ['#4590d4', '#84bae2', '#ecdab8', '#ffe7aa'], lit: '#fff3d6', body: '#a596ba', land: '#ffe0b4' },
  { at: 15, sky: ['#3488d8', '#66afe8', '#a6d6f0', '#dff1ec'], lit: '#fffdf4', body: '#b6c6df', land: '#fff5e2' },
  { at: 45, sky: ['#1f73cf', '#469be5', '#8accf2', '#d0ecf4'], lit: '#ffffff', body: '#b4c6e2', land: '#ffffff' },
].map(k => ({ at: k.at, colours: [...k.sky, k.lit, k.body, k.land].map(hex) }));
// Mornings are cooler and pinker than evenings.
const DAWN = { '-6': ['#23407c', '#5068a8', '#a796c6', '#f2b9b4'], '-2': ['#3f6cae', '#8ea3d2', '#ecb9c2', '#ffd2a6'], 1: ['#5492d0', '#a2c2e0', '#f8cfc4', '#ffe4ac'] };

function palette(alt, morning) {
  let i = KEYS.findIndex(k => k.at >= alt); if (i < 0) i = KEYS.length - 1;
  const b = KEYS[i], a = KEYS[Math.max(0, i - 1)], t = a === b ? 0 : clamp((alt - a.at) / (b.at - a.at));
  const get = k => morning && DAWN[k.at] ? [...DAWN[k.at].map(hex), ...k.colours.slice(4)] : k.colours;
  const A = get(a), B = get(b), c = A.map((v, j) => mix(v, B[j], t));
  return { sky: c.slice(0, 4), lit: c[4], body: c[5], land: c[6] };
}

export const CLEAR = { cloud: .05, rain: 0, snow: 0, fog: 0, thunder: false, snowCover: 0 };

export function render({ createCanvas, assets, scene, width, height, state, weather, seed = 7, cloudSeed = seed, drift = .5, hour = state.solarHour }) {
  const w = { ...CLEAR, ...weather };
  // Tall phones show the full height. Wider screens (iPhone Duo, SE) show more of the town and less sky.
  const scale = Math.max(width / 1450, height / scene.height), vw = width / scale, vh = height / scale;
  const vx = clamp(765 - vw / 2, 0, scene.width - vw), vy = scene.height - vh, HZ = scene.horizon;
  const layer = () => { const c = createCanvas(width, height), g = c.getContext('2d'); g.setTransform(scale, 0, 0, scale, -vx * scale, -vy * scale); return [c, g]; };
  const fill = (g, style, op = 'source-over', a = 1) => { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = style; g.fillRect(vx - 2, vy - 2, vw + 4, vh + 4); g.restore(); };
  const stamp = (g, c, op = 'source-over', a = 1) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = op; g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore(); };
  const glow = (g, x, y, r, c, a, op = 'screen') => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, css(c, a)); q.addColorStop(.25, css(c, a * .55)); q.addColorStop(.55, css(c, a * .18)); q.addColorStop(1, css(c, 0)); g.save(); g.globalCompositeOperation = op; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  const art = (g, img, a = 1) => { g.globalAlpha = a; g.drawImage(img, 0, scene.top, scene.width, scene.height - scene.top); g.globalAlpha = 1; };

  const alt = state.altitude, p = palette(alt, state.morning);
  const wet = Math.max(w.rain, w.thunder ? .9 : 0), grey = Math.max(smooth(.55, 1, w.cloud), wet * .95, w.snow * .8, w.fog * .75);
  const night = smooth(-3, -11, alt), low = smooth(14, 2, alt) * smooth(-9, -2, alt);

  // --- weather drains colour from the light and darkens it
  const dull = (c, k, dark) => { const l = lum(c); return mix(c, [l * .93, l * .985, l * 1.05], k).map(v => v * dark); };
  const dark = lerp(1, w.thunder ? .52 : w.rain ? lerp(.86, .60, w.rain) : w.snow > .85 ? .78 : .86, grey);
  p.sky = p.sky.map((c, i) => dull(c, grey * .88, lerp(dark, 1, i / 3 * .35)));
  if (w.snow) p.sky = p.sky.map(c => mix(c, mix([232, 236, 243], [88, 104, 146], night), w.snow * .45));
  p.lit = dull(p.lit, grey * .75, lerp(1, dark, .75)); p.body = dull(p.body, grey * .75, dark);
  p.land = dull(p.land, grey * .6, lerp(1, w.thunder ? .60 : w.rain ? lerp(.88, .64, w.rain) : .88, grey));

  const [canvas, g] = layer();

  // --- sky
  const sg = g.createLinearGradient(0, vy, 0, HZ);
  [0, .38, .74, 1].forEach((s, i) => sg.addColorStop(s, css(p.sky[i]))); fill(g, sg);

  // --- sun and moon positions: rise left, set right, peak below the lock-screen clock
  const X = q => vx + vw * (.09 + .82 * q);
  const top = vy + vh * .30, peak = Math.max(top, lerp(1080, 830, clamp(state.noonAltitude / 85)));
  const sun = { x: X(state.isDay ? state.progress : state.progress < .5 ? 1 + state.progress * .25 : -(1 - state.progress) * .25),
    y: alt > 0 ? HZ - (HZ - peak) * clamp(Math.sin(alt * Math.PI / 180) / Math.max(.05, Math.sin(Math.max(state.noonAltitude, 1) * Math.PI / 180))) : HZ - alt * 26 };
  const mq = state.isDay ? (state.progress < .5 ? 1 : 0) : state.progress;
  const moon = { x: X(mq), y: HZ + 70 - (HZ + 70 - Math.max(top, 900)) * Math.pow(Math.sin(Math.PI * mq), .75), a: state.isDay ? 0 : smooth(-1, -6, alt) };

  // --- stars
  const r = random(seed), stars = smooth(-6, -14, alt) * (1 - smooth(.15, .8, Math.max(w.cloud, grey))) * (1 - .35 * state.moon.fraction);
  if (stars > .01) {
    const mw = assets['cloud-w0-body'];                       // faint milky way
    g.save(); g.translate(vx + vw * .55, vy + 760); g.rotate(-.95); g.globalCompositeOperation = 'screen';
    for (const [a, sx, sy] of [[.17, 1900, 760], [.15, 1500, 400]]) { g.globalAlpha = a * stars; g.drawImage(tint(createCanvas, mw, [150, 175, 235]), -sx / 2, -sy / 2, sx, sy); } g.restore();
    for (let i = 0; i < 620; i++) {
      const x = vx + r() * vw, y = vy + Math.pow(r(), 1.25) * (HZ - vy - 20), m = Math.pow(r(), 5), s = .9 + m * 3.6, c = mix([255, 255, 255], r() < .5 ? [190, 212, 255] : [255, 232, 196], .6);
      const a = stars * (.35 + .65 * r()) * (1 - .85 * smooth(HZ - 420, HZ, y)) * smooth(75, 170, Math.hypot(x - moon.x, y - moon.y));
      g.fillStyle = css(c, a); g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); if (m > .45) glow(g, x, y, s * 7, c, a * .5);
    }
  }

  // --- sun
  const veil = 1 - grey, sunOn = smooth(-5, 0, alt), hot = mix([255, 176, 92], [255, 246, 214], smooth(0, 22, alt));
  if (alt > -9) {
    glow(g, sun.x, Math.min(sun.y, HZ + 60), lerp(1150, 700, smooth(0, 25, alt)), hot, (.2 + .55 * low) * smooth(-9, 0, alt) * lerp(.35, 1, veil));
    glow(g, sun.x, sun.y, 330, mix(hot, [255, 255, 240], .4), .66 * sunOn * lerp(.8, 1, veil));
    if (veil > .02) {
      // Crisp disc, shaded like one brush stroke: lighter at the top, deeper at the bottom when low.
      const R = lerp(76, 62, smooth(0, 25, alt)), at = (lo, mid, hi) => mix(mix(lo, mid, smooth(-1, 9, alt)), hi, smooth(8, 22, alt));
      const halo = g.createRadialGradient(sun.x, sun.y, R * .9, sun.x, sun.y, R * 2.1); halo.addColorStop(0, css(at([255, 232, 170], [255, 244, 200], [255, 255, 240]), .55)); halo.addColorStop(1, css([255, 240, 190], 0));
      const disc = g.createLinearGradient(0, sun.y - R, 0, sun.y + R); disc.addColorStop(0, css(at([255, 172, 84], [255, 222, 126], [255, 255, 250]))); disc.addColorStop(.55, css(at([255, 124, 66], [255, 202, 96], [255, 253, 232]))); disc.addColorStop(1, css(at([246, 88, 62], [255, 180, 78], [255, 243, 196])));
      g.globalAlpha = veil * smooth(-4, -1, alt); g.fillStyle = halo; g.beginPath(); g.arc(sun.x, sun.y, R * 2.1, 0, 7); g.fill();
      g.fillStyle = disc; g.beginPath(); g.arc(sun.x, sun.y, R, 0, 7); g.fill();
      g.strokeStyle = css([255, 255, 255], .8 * smooth(12, 24, alt)); g.lineWidth = 2.2; g.beginPath(); g.arc(sun.x, sun.y, R - 1.1, 0, 7); g.stroke(); g.globalAlpha = 1;
    }
  }

  // --- moon
  if (moon.a > .01) {
    const f = state.moon.fraction, mv = moon.a * lerp(.12, 1, veil), tilt = ((mq - .5) * .5 + (state.moon.phase < .5 ? .62 : -.62) * smooth(1, .35, f)) * (state.south ? -1 : 1);   // a crescent leans over
    // Only the sunlit part shows; the rest is just sky. The glow comes from the lit side and fades out at new moon.
    const side = (state.moon.phase < .5 ? 1 : -1) * (state.south ? -1 : 1) * 86 * .8 * (1 - f), gx = moon.x + Math.cos(tilt) * side, gy = moon.y + Math.sin(tilt) * side, shine = smooth(0, .12, f) * moon.a * lerp(.7, 1, veil);
    glow(g, gx, gy, 640, [140, 178, 236], (.06 + .28 * f) * shine); glow(g, gx, gy, lerp(130, 185, f), [222, 234, 255], (.10 + .50 * f) * shine);
    drawMoon(createCanvas, assets.moon, scale, g, moon.x, moon.y, 86, state.moon.phase, tilt, state.south, mv);
  }

  // --- clouds
  const seaside = r2 => { const list = [], c = w.cloud;
    const add = (id, x, y, s, a = 1, flip = false) => list.push({ id, x, y, s, a, flip });
    add('w0', .70, 1130, .95, .8); add('w1', .22, 1330, .8, .75); if (c > .1) add('w1', .5, 700, 1.1, .6, true);
    const far = smooth(.08, .3, c), mid = smooth(.25, .5, c), top = smooth(.5, .75, c);
    if (far) { add('c3', .83, 1545, .72, far); add('c2', .10, 1552, .78, far, true); add('c3', .47, 1556, .55, far, true); }
    if (mid) { add('c0', .80, 1520, 1.12, mid); add('c1', .06, 1430, .92, mid); add('c3', .52, 1235, .72, mid); }
    if (top) { add('c1', .62, 1130, 1.15, top, true); add('c0', .12, 1010, 1.15, top); add('c2', .92, 900, 1.2, top); add('c2', .42, 720, 1.2, top, true); }
    // Clouds make room for the sun or moon, unless it's properly overcast.
    const orb = alt > -2 ? sun : moon.a > .2 ? moon : null, ox = orb && (orb.x - vx) / vw;
    const mirror = r2() < .5;
    return list.map(k => {
      if (mirror) k = { ...k, x: 1 - k.x, flip: !k.flip };
      const x = k.x + (r2() - .5) * .22 + (drift - .5) * .34, b = assets[`cloud-${k.id}-body`]; if (!orb || c > .7) return { ...k, x };
      const puffy = k.id[0] === 'c', half = b.width * k.s * (puffy ? .43 : .34) / vw + 75 / vw, up = b.height * k.s * (puffy ? .8 : .4) + 85;
      if (orb.y < k.y - up || orb.y > k.y + 110 || Math.abs(x - ox) > half) return { ...k, x };
      const [near, other] = x < ox ? [ox - half, ox + half] : [ox + half, ox - half];
      return { ...k, x: near < -.18 || near > 1.18 ? other : near };
    });
  };
  const [cc, cg] = layer();
  const cover = smooth(.6, .92, Math.max(w.cloud, wet, w.snow * .9)), put = (id, x, y, s, a, flip) => {
    const b = assets[`cloud-${id}-body`], l = assets[`cloud-${id}-lit`], W = b.width * s, H = b.height * s, warm = low * veil * smooth(900, 100, Math.hypot(x - sun.x, y - sun.y)) * .4;
    cg.save(); cg.translate(x, y); if (flip) cg.scale(-1, 1); cg.globalAlpha = a;
    cg.drawImage(tint(createCanvas, b, mix(p.body, hot, warm * .3)), -W / 2, -H * (id[0] === 'c' ? .82 : .5), W, H);
    cg.drawImage(tint(createCanvas, l, mix(p.lit, hot, warm)), -W / 2, -H * (id[0] === 'c' ? .82 : .5), W, H); cg.restore(); };
  if (cover > .01) { const H = HZ - vy + 40, W = H * 1.3; put('s0', vx + vw * (.5 + (drift - .5) * .1), vy + H / 2, H / 1100, cover * .95, cloudSeed % 2 === 0); }
  for (const c of seaside(random(cloudSeed + 99))) put(c.id, vx + vw * c.x, c.y, c.s, c.a * (c.id[0] === 'c' ? lerp(1, .8, cover) : 1 - cover), c.flip);
  stamp(g, cc, 'source-over', lerp(1, .62, w.fog));
  if (low * veil > .02) glow(g, sun.x, Math.min(sun.y, HZ + 40), 620, hot, .16 * low * veil);
  const murk = Math.max(cover, w.fog * .9);
  if (murk > .3 && alt > -1) glow(g, sun.x, sun.y, 420, mix(p.lit, [255, 255, 250], .7), .55 * murk * (w.thunder ? .15 : w.rain ? .45 : 1));
  if (murk > .3 && moon.a) glow(g, moon.x, moon.y, 320, [190, 205, 240], .42 * murk * state.moon.fraction * moon.a * (w.thunder ? .3 : 1));

  // --- lightning
  let boltX = 0;
  if (w.thunder) {
    const q = random(cloudSeed + 5), bx = vx + vw * (.2 + .6 * q()), by = 1010; boltX = bx; glow(g, bx, by + 60, 900, [206, 214, 255], .75); glow(g, bx + 30, by, 340, [236, 238, 255], .45);
    const bolt = (x, y, y1, s, lw) => { const pts = [[x, y]]; while (y < y1) { y += 26 + q() * 46; x += (q() - .5) * 78 + s; pts.push([x, y]); if (lw > 3 && q() < .22) bolt(x, y, y + 90 + q() * 190, (q() - .5) * 60, lw * .45); }
      for (const [k, a] of [[4.5, .14], [2.2, .4], [1, 1]]) { g.strokeStyle = css(k === 1 ? [255, 255, 255] : [186, 200, 255], a); g.lineWidth = lw * k; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a1, b1], i) => i ? g.lineTo(a1, b1) : g.moveTo(a1, b1)); g.stroke(); } };
    bolt(bx, by, HZ - 6, 4, 6.5);
  }

  // --- paper grain, so the new sky matches the painting
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; for (let y = vy; y < HZ + 10; y += 1024) for (let x = vx; x < vx + vw; x += 1024) g.drawImage(assets.paper, x, y, 1024, 1024); g.restore();

  // --- sea: painted water, relit, with the sky and a path of light on it
  const [sc, s] = layer(); art(s, assets.sea);
  fill(s, css(mix(p.land, p.sky[1], .25)), 'multiply'); const rg = s.createLinearGradient(0, HZ, 0, HZ + 320); rg.addColorStop(0, css(p.sky[3], .62)); rg.addColorStop(.35, css(p.sky[2], .34)); rg.addColorStop(1, css(p.sky[1], .16)); fill(s, rg);
  const path = (x, c, a, spread, op) => { const q = random(seed + 31); glow(s, x, HZ, 420, c, a * .5, op); for (let i = 0; i < 230; i++) { const t = Math.pow(q(), 1.3), y = HZ + 3 + t * 300, half = (18 + t * 110) * spread, cx = x + (q() + q() - 1) * half, len = (8 + 34 * q()) * (.5 + t); s.save(); s.globalCompositeOperation = op; s.fillStyle = css(c, a * (1 - t * .55) * (.35 + .65 * q())); s.beginPath(); s.ellipse(cx, y, len, 1.1 + 2.3 * t, 0, 0, 7); s.fill(); s.restore(); } };
  if (alt > -1.5 && veil > .05) path(sun.x, mix(hot, [255, 232, 170], .45), lerp(.34, .8, low) * veil * smooth(-1.5, 1, alt), lerp(1.5, 1, low), 'source-over');
  if (moon.a * veil > .05) path(moon.x, [226, 234, 250], .66 * state.moon.fraction * moon.a * veil * lerp(.15, 1, night) * smooth(HZ + 60, HZ - 60, moon.y), 1, 'source-over');
  if (w.thunder) glow(s, boltX, HZ, 420, [210, 218, 255], .55);
  const [mc, m] = layer(); art(m, assets.sea); stamp(s, mc, 'destination-in'); stamp(g, sc);

  // --- town: painted land, snow, then the light of the hour
  const [lc, l] = layer(); art(l, assets.land); const lying = Math.max(w.snowCover, w.snow && clamp(.35 + w.snow * .8)); if (lying) art(l, assets.snow, lying);
  if (grey > .05) fill(l, css([128, 128, 128]), 'saturation', grey * (lying ? .25 : .32));
  fill(l, css(p.land), 'multiply');
  if (low * veil > .02) glow(l, sun.x, HZ + 40, 1250, hot, .55 * low * veil, 'soft-light');
  if (moon.a * veil > .05) glow(l, moon.x, moon.y, 1500, [150, 180, 255], .42 * state.moon.fraction * moon.a * veil, 'soft-light');
  if (w.thunder) glow(l, boltX, HZ, 900, [200, 212, 255], .30, 'soft-light');
  const [kc, k] = layer(); art(k, assets.land); stamp(l, kc, 'destination-in'); stamp(g, lc);

  // --- fog and rain haze, thickest far away
  const haze = Math.max(w.fog, w.rain * .38 + Math.max(0, w.rain - .9) * 1.6, w.snow * .42 + Math.max(0, w.snow - .85) * 1.9, grey * .12);
  if (haze > .02) {
    const fc = mix(mix(p.sky[3], p.sky[2], .3), mix([226, 231, 236], [84, 100, 138], night), .45), fg = g.createLinearGradient(0, HZ - 520, 0, scene.height);
    fg.addColorStop(0, css(fc, 0)); fg.addColorStop(.28, css(fc, .9 * haze)); fg.addColorStop(.42, css(fc, .84 * haze)); fg.addColorStop(.66, css(fc, .52 * haze)); fg.addColorStop(1, css(fc, .16 * haze)); fill(g, fg);
    if (w.fog) { const b = tint(createCanvas, assets['cloud-w0-body'], mix(fc, [255, 255, 255], lerp(.35, .06, night))); [[.2, 1700, 2.6, .8], [.8, 1830, 2.4, .75], [.35, 2010, 2.8, .7], [.9, 2170, 2.4, .5]].forEach(([x, y, q, a]) => { g.globalAlpha = a * w.fog; g.drawImage(b, vx + vw * x - b.width * q / 2, y - b.height * q / 2, b.width * q, b.height * q); }); g.globalAlpha = 1; }
  }

  // --- lights come on at dusk, or when a storm makes it dark; most windows go out late at night
  const on = Math.max(smooth(2.5, -3, alt), w.thunder ? .75 : 0);
  if (on > .01) {
    const h = ((hour % 24) + 24) % 24, late = h >= 12 ? lerp(.9, .45, smooth(21.5, 23.8, h)) : h < 4 ? lerp(.45, .16, smooth(0, 1.5, h)) : lerp(.16, .7, smooth(4, 6.5, h));
    const q = random(4242), fogGlow = 1 + w.fog * .8 + w.rain * .3;
    const [wc, wg] = layer(); const lit = [];
    for (const [x, y, ww, hh] of scene.windows) { const chance = q(), warm = q(), b = .8 + .2 * q(); if (chance > late) continue; lit.push([x + ww / 2, y + scene.top + hh / 2, ww, hh, mix([255, 190, 92], [255, 226, 150], warm), b]); wg.globalAlpha = b; wg.drawImage(assets.windows, x, y, ww, hh, x, y + scene.top, ww, hh); }
    wg.globalAlpha = 1; art(wg, assets.clock, .85);
    const tone = wg.createLinearGradient(0, 1640, 0, 2280); tone.addColorStop(0, '#ffe3a0'); tone.addColorStop(1, '#ffc766'); fill(wg, tone, 'source-in'); stamp(g, wc, 'source-over', on * .94);
    for (const [x, y, ww, hh, c, b] of lit) { glow(g, x, y, (ww + hh) * 1.35 * fogGlow, mix(c, [255, 160, 70], .45), .42 * b * on); if (hh > 40) glow(g, x, y + hh * .6, hh * 3, c, .16 * b * on); }
    glow(g, 541, 1648, 60 * fogGlow, [255, 226, 160], .5 * on);
    const [ac, a] = layer(); art(a, assets.lamp); const [lx, ly] = scene.lamp, lampG = a.createRadialGradient(lx, ly + 8, 2, lx, ly, 48); lampG.addColorStop(0, '#fffdf0'); lampG.addColorStop(.5, '#ffeeb4'); lampG.addColorStop(1, '#ffcb6a'); fill(a, lampG, 'source-in'); stamp(g, ac, 'source-over', on);
    glow(g, lx, ly, 430 * fogGlow, [255, 180, 88], .52 * on); glow(g, lx, ly, 130, [255, 236, 178], .6 * on);
    g.save(); g.translate(lx + 30, 2440); g.scale(1, .36); glow(g, 0, 0, 640, [255, 190, 100], .50 * on, 'soft-light'); glow(g, 0, 0, 560, [255, 176, 84], .26 * on); g.restore();
  }

  // --- rain and snow in front of everything
  const pr = random(seed + 77);
  if (w.rain) for (let i = 0; i < 200 + 900 * w.rain + 2600 * Math.max(0, w.rain - .9) * 5; i++) { const d = pr(), x = vx - 150 + pr() * (vw + 300), y = vy + pr() * vh, len = lerp(26, 105, d * d) * (.7 + .5 * w.rain); g.strokeStyle = css(mix([222, 232, 246], [150, 170, 214], night), lerp(.22, .52, d * d)); g.lineWidth = lerp(1, 2.7, d * d); g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * .2, y + len); g.stroke(); }
  if (w.snow) for (let i = 0; i < 260 + 620 * w.snow + 1400 * Math.max(0, w.snow - .85) * 6; i++) { const d = Math.pow(pr(), 2.6), x = vx + pr() * vw, y = vy + pr() * vh, R = lerp(1.8, 11, d); if (R > 6) { glow(g, x, y, R * 1.7, [255, 255, 255], .85, 'source-over'); continue; } g.fillStyle = css(mix([255, 255, 255], [206, 218, 248], night), lerp(.9, .75, d)); g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
  return canvas;
}

const cache = new WeakMap();
function tint(createCanvas, img, colour) {                    // recolour a white mask
  const key = css(colour); let m = cache.get(img); if (!m) cache.set(img, m = new Map()); if (m.has(key)) return m.get(key);
  const c = createCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = key; g.fillRect(0, 0, c.width, c.height);
  if (m.size > 12) m.clear(); m.set(key, c); return c;
}

function drawMoon(createCanvas, art, scale, g, x, y, R, phase, tilt, south, alpha) {
  g.save(); g.translate(x, y); g.rotate(tilt + (south ? Math.PI : 0));
  if (1 - Math.cos(phase * 2 * Math.PI) < .02) return g.restore();                 // new moon: nothing to see
  // Light the painted globe from the sun's direction, pixel by pixel: soft shading towards the dark side, long thin horns.
  const size = Math.ceil(R * 2 * scale) + 4, c = createCanvas(size, size), m = c.getContext('2d'), mid = size / 2, r = R * scale;
  m.imageSmoothingQuality = 'high'; m.drawImage(art, mid - r, mid - r, 2 * r, 2 * r);
  const px = m.getImageData(0, 0, size, size), d = px.data, sx = Math.sin(phase * 2 * Math.PI), sz = -Math.cos(phase * 2 * Math.PI), gain = sz < 0 ? Math.max(.22, Math.abs(sx)) : 1;   // thin crescents stay bright
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
    if (!d[i + 3]) continue;
    const nx = (k + .5 - mid) / r, ny = (j + .5 - mid) / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), rough = (d[i + 1] - 205) / 255 * .22;
    const sun = nx * sx + nz * sz + rough * (1 - Math.abs(sz)), lit = smooth(0, .075 * gain, sun), tone = .66 + .34 * smooth(.02, .42 * gain, sun);
    d[i] *= tone; d[i + 1] *= tone + (1 - tone) * .05; d[i + 2] *= tone + (1 - tone) * .16; d[i + 3] *= lit;
  }
  m.putImageData(px, 0, 0);
  g.globalAlpha = alpha; g.drawImage(c, -size / 2 / scale, -size / 2 / scale, size / scale, size / scale); g.restore();
}
