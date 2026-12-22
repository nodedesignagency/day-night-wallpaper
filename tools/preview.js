// node tools/preview.js <out folder> : renders the sample set.
import { mkdir, writeFile } from 'node:fs/promises';
import { getTimes } from 'suncalc';
import { wallpaper } from '../src/node.js';

const out = process.argv[2] ?? 'previews', only = process.argv[3]; await mkdir(out, { recursive: true });
const lat = 23.8, lon = 90.4, day = new Date('2026-12-24T06:00:00Z'), t = getTimes(day, lat, lon), H = 3600e3;   // Dhaka, full moon night
const at = (base, h) => new Date(+base + h * H), moon = phase => ({ moon: { phase, fraction: (1 - Math.cos(phase * 2 * Math.PI)) / 2 } });
const eve = at(t.sunset, 3), noon = t.solarNoon, part = { cloud: .45 };
const shots = {
  'time-1-dawn': [at(t.sunrise, -.35), part], 'time-2-morning': [at(t.sunrise, 1.6), part], 'time-3-noon': [noon, part], 'time-4-golden': [at(t.sunset, -.75), part],
  'time-5-sunset': [at(t.sunset, -.12), part], 'time-6-dusk': [at(t.sunset, .42), part], 'time-7-night': [at(t.sunset, 3.2), { cloud: .1 }], 'time-8-late-night': [at(t.sunset, 8.3), { cloud: .05 }],
  'moon-1-new': [eve, {}, moon(.01)], 'moon-2-crescent': [eve, {}, moon(.13)], 'moon-3-first-quarter': [eve, {}, moon(.25)], 'moon-4-gibbous': [eve, {}, moon(.38)], 'moon-5-full': [eve, {}, moon(.5)], 'moon-6-last-quarter': [eve, {}, moon(.75)],
  'weather-1-overcast': [at(noon, 1), { cloud: .95 }], 'weather-2-rain': [at(noon, 1), { cloud: .9, rain: .7 }], 'weather-3-storm': [at(t.sunset, .5), { cloud: 1, rain: .9, thunder: true }],
  'weather-4-snow': [at(noon, 1.5), { cloud: .8, snow: .8 }], 'weather-5-snow-night': [eve, { cloud: .55, snow: .55 }], 'weather-6-fog': [at(t.sunrise, 1), { cloud: .5, fog: .9 }],
};
for (const [name, [date, weather, state]] of Object.entries(shots)) {
  if (only && !name.includes(only)) continue;
  const t0 = performance.now(), c = await wallpaper({ date, lat, lon, weather, state });
  await writeFile(`${out}/${name}.png`, c.toBuffer('image/png')); console.log(name, Math.round(performance.now() - t0) + 'ms');
}
