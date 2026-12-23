// Turns "this phone, this place, this moment" into one of a fixed set of ready-made pictures.
// Phones under a similar sky get the same name, so each picture is drawn once and then reused.
//   6-1320x2868-n-12-60-clear-m14-n-v2 : version, size, day/night, step, height bucket, weather, moon, hemisphere, variation
import { PRESETS, preset } from './weather.js';

const VERSION = 6, STEPS = 96, RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// One master for every iPhone with Face ID: they share a shape, and the phone scales it down. The others differ.
const SIZES = [[1320, 2868], [1398, 2034], [1878, 2670], [750, 1334]];
// Everyone shares one sun path: highest sun of the day, lowest sun of the night, in degrees. Each place's own sunrise
// and sunset still decide how far along it is.
const HEIGHTS = { d: [55], n: [60] };
const DARK = new Set(['overcast', 'drizzle', 'rain', 'heavyrain', 'storm', 'snow', 'heavysnow']);   // the moon is only a glow, so bright or dim will do
const nearest = (list, x) => list.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);

// The sky changes fastest near sunrise and sunset: about 7 minutes a step there, 15 by day, 30 deep in the night.
const snap = (progress, night) => { const p = clamp(progress, 0, 1) * STEPS, every = p <= 12 || p >= 84 ? 1 : night ? 4 : 2; return Math.round(p / every) * every; };

const sizeFor = (w, h) => {
  const shape = h / w, same = SIZES.filter(([a, b]) => Math.abs(b / a - shape) < .06);
  const pool = same.length ? same : [SIZES.reduce((a, b) => Math.abs(b[1] / b[0] - shape) < Math.abs(a[1] / a[0] - shape) ? b : a)];
  return pool.find(([a]) => a >= w * .97) ?? pool.at(-1);
};

// How far along the shared path this sky is. Near sunrise and sunset the real height of the sun decides, so the colours
// are right even where dusk is long; further away it's simply how much of the day or night has passed.
function along(sky) {
  const peak = HEIGHTS[sky.isDay ? 'd' : 'n'][0], h = clamp(Math.abs(sky.altitude), 0, peak);
  const byHeight = Math.asin(Math.sin(h * RAD) / Math.sin(peak * RAD)) / Math.PI, late = sky.progress > .5;
  const t = clamp((h - 6) / 9, 0, 1), blend = t * t * (3 - 2 * t), half = late ? 1 - sky.progress : sky.progress, p = byHeight + (half - byHeight) * blend;
  return late ? 1 - p : p;
}

export function pick({ sky, weather, width, height, day }) {
  const part = sky.isDay ? 'd' : 'n', name = preset(weather), dull = DARK.has(name);
  const moon = sky.isDay ? 0 : dull ? (sky.moon.fraction > .5 ? 14 : 0) : Math.round(sky.moon.phase * 28) % 28;
  return [VERSION, sizeFor(width, height).join('x'), part, snap(along(sky), !sky.isDay), nearest(HEIGHTS[part], Math.abs(sky.isDay ? sky.noonAltitude : sky.midnightAltitude)),
    name, `m${moon}`, !sky.isDay && sky.south && !dull ? 's' : 'n', `v${((day % 4) + 4) % 4}`].join('-');
}

// While a new version goes out, the other version may ask for a size or weather this one doesn't have. Use the closest.
function translate(key) {
  const m = /^(\d{1,3})-(\d{3,4})x(\d{3,4})-([dn])-(\d{1,2})-(\d{1,2})-([a-z]{3,12})-m(\d{1,2})-([ns])-v([0-3])$/.exec(key ?? ''); if (!m || +m[1] === VERSION) return key;
  const [, , w, h, part, step, bucket, asked, moon, hemi, v] = m, night = part === 'n', name = Object.hasOwn(PRESETS, asked) ? asked : 'partly', dull = DARK.has(name);
  return [m[1], sizeFor(+w, +h).join('x'), part, snap(step / STEPS, night), nearest(HEIGHTS[part], +bucket), name, `m${!night ? 0 : dull ? (+moon > 7 && +moon < 21 ? 14 : 0) : moon % 28}`, night && !dull ? hemi : 'n', `v${v}`].join('-');
}

// Reads a name back. Anything that pick() could not have made is refused.
export function read(asked) {
  const key = translate(asked);
  const m = /^(\d{1,3})-(\d+x\d+)-([dn])-(\d+)-(\d+)-([a-z]+)-m(\d+)-([ns])-v([0-3])$/.exec(key ?? ''); if (!m) return null;
  const [, version, size, part, step, bucket, name, moon, hemi, v] = m, night = part === 'n', p = +step / STEPS;
  if (!SIZES.some(s => s.join('x') === size) || +step > STEPS || snap(p, night) !== +step || !HEIGHTS[part].includes(+bucket) || !Object.hasOwn(PRESETS, name) || +moon > 27) return null;
  if (night ? DARK.has(name) && (![0, 14].includes(+moon) || hemi === 's') : +moon || hemi === 's') return null;
  const [width, height] = size.split('x').map(Number), phase = +moon / 28, hour = ((night ? 18 : 6) + 12 * p) % 24;
  return { current: +version === VERSION, width, height, name, weather: PRESETS[name], seed: 20 + +v * 17, cloudSeed: 50 + +v * 13 + (night ? 7 : 0), drift: p,
    state: { isDay: !night, progress: p, solarHour: hour, morning: night ? p > .5 : p < .5, south: hemi === 's', noonAltitude: night ? 45 : +bucket,
      altitude: Math.asin(Math.sin(bucket * RAD) * Math.sin(Math.PI * p)) / RAD * (night ? -1 : 1), moon: { phase, fraction: (1 - Math.cos(phase * 2 * Math.PI)) / 2 } } };
}
