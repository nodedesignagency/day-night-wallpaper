import test, { afterEach } from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { loadImage } from '@napi-rs/canvas';
import { GET } from '../api/wallpaper.js';
import { GET as SKY } from '../api/sky.js';
import { pick, read } from '../src/states.js';
import { skyState } from '../src/sky.js';
import { fromOpenMeteo, fromWords, describe, preset, PRESETS } from '../src/weather.js';

const realFetch = globalThis.fetch; afterEach(() => { globalThis.fetch = realFetch; });
let asked; const weather = current => { globalThis.fetch = async url => { asked = String(url); return Response.json({ current }); }; };
const get = (q, headers) => GET(new Request('https://x.test/api/wallpaper?' + q, { headers }));
const small = 'w=300&h=650';
// Follow the redirect the way the Shortcut does.
const follow = async r => { assert.equal(r.status, 307); const p = await SKY(new Request(new URL(r.headers.get('location'), 'https://x.test'))); assert.equal(p.status, 200); return p; };

test('sends the phone to a JPEG that fits its screen, with live weather', async () => {
  weather({ weather_code: 63, cloud_cover: 40, snow_depth: 0 });
  const r = await get('lat=23.8103&lon=90.4125&w=1179&h=2556'), p = await follow(r), b = Buffer.from(await p.arrayBuffer()), img = await loadImage(b);
  assert.equal(p.headers.get('content-type'), 'image/jpeg'); assert.match(p.headers.get('cache-control'), /s-maxage=31536000/); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.deepEqual([img.width, img.height], [1320, 2868]);
  assert.equal(r.headers.get('x-weather'), 'Rain'); assert.ok(b.length < 4.5e6, 'fits Vercel limit');
  assert.match(asked, /latitude=23\.8&longitude=90\.4&/);      // only the rounded location leaves the server
});
test('accepts decimal commas and signs', async () => {
  weather({ weather_code: 0, cloud_cover: 0 });
  assert.equal((await get(`lat=-33,87&lon=151,2&${small}`)).status, 307); assert.match(asked, /latitude=-33\.9&longitude=151\.2&/);
});
test('still draws when the weather service is down', async () => {
  for (const f of [async () => { throw new Error('offline'); }, async () => new Response('no', { status: 503 }), async () => Response.json({})]) {
    globalThis.fetch = f; const r = await get(`lat=1&lon=1&${small}`); assert.match(r.headers.get('location'), /-clear-/); assert.equal(r.headers.get('x-weather-source'), 'unavailable'); }
});
test('uses the network location when the phone sends none', async () => {
  weather({ weather_code: 0, cloud_cover: 0 });
  const r = await get(`lat=&lon=&${small}`, { 'x-vercel-ip-latitude': '51.5', 'x-vercel-ip-longitude': '-0.1' });
  assert.equal(r.status, 307); assert.equal(r.headers.get('x-location-source'), 'network'); assert.match(asked, /latitude=51\.5&longitude=-0\.1&/);
});
test('refuses bad input with a readable message', async () => {
  for (const q of ['', 'lat=abc&lon=2', 'lat=95&lon=0', 'lat=1&lon=1&w=99999&h=99999', 'lat=1&lon=1&w=1000&h=1000', 'lat=1&lon=1&at=banana']) assert.equal((await get(q)).status, 400, q);
});
test('every iPhone size in the page menu works', async () => {
  const page = await readFile(new URL('../public/index.html', import.meta.url), 'utf8'), sizes = [...page.matchAll(/value="(\d+)x(\d+)"/g)];
  assert.equal(sizes.length, 4);
  const seen = new Set();
  for (const [, w, h] of sizes) {
    const r = await get(`lat=24&lon=90&weather=storm&w=${w}&h=${h}`), key = r.headers.get('location').split('k=')[1], s = read(key);
    assert.ok(Math.abs(s.height / s.width - h / w) < .02 && s.width >= w * .97, `${w}x${h} -> ${key}`);
    if (seen.has(key)) continue; seen.add(key); const b = Buffer.from(await (await follow(r)).arrayBuffer()), i = await loadImage(b); assert.ok(b.length < 4.5e6); assert.deepEqual([i.width, i.height], [s.width, s.height]);
  }
  assert.equal(seen.size, 4);
  for (const s of ['w=1206&h=2622', 'w=1179&h=2556', 'w=1170&h=2532', 'w=1290&h=2796', 'w=828&h=1792', '']) assert.match((await get(`lat=24&lon=90&weather=storm&${s}`)).headers.get('location'), /-1320x2868-/, s);   // old links share the master
});
test("uses the phone's own weather without asking anyone else", async () => {
  globalThis.fetch = async () => { throw new Error('should not be called'); };
  for (const [words, name] of [['Partly%20Cloudy', 'partly'], ['Mostly+Cloudy', 'cloudy'], ['Cloudy', 'overcast'], ['Heavy%20Rain', 'heavyrain'], ['Mostly%20Sunny', 'fewclouds'], ['Haze', 'haze']]) {
    const r = await get(`lat=22&lon=72&${small}&weather=${words}`); assert.equal(r.headers.get('x-weather-source'), 'phone', words); assert.match(r.headers.get('location'), new RegExp(`-${name}-`)); }
});
test('forgives small typing mistakes around the weather', async () => {
  globalThis.fetch = async () => { throw new Error('should not be called'); };
  for (const end of ['&weather=Snow', '&Weather=Snow', '&weather%20=%20Snow', '&weather%20Snow', '&weatherSnow', '&weather:Snow', '&%20weather=Snow', '%0A&weather=Snow%0A', 'weather=Snow', '&weather=%22Snow%22', '&weather==Snow']) {
    const r = await get(`${small}&lat=22&lon=72.9${end}`); assert.match(r.headers.get('location') ?? '', /-snow-/, end); assert.equal(r.headers.get('x-location-source'), 'phone', end); }
  assert.match((await get(`${small}&lat=22&lon=72&weather=Mostly%20Cloudy`)).headers.get('location'), /-cloudy-/);
});
test('looks the weather up when the phone sends nothing useful', async () => {
  for (const words of ['', 'live', 'lava', 'constructor', 'Mostly', 'Bew%C3%B6lkt', '%E0%A4%AC']) { asked = null; weather({ weather_code: 61, cloud_cover: 90 }); const r = await get(`lat=${Math.random() * 60}&lon=2&${small}&weather=${words}`); assert.equal(r.headers.get('x-weather-source'), 'live', words); assert.ok(asked); }
});
test("knows all of Apple's weather names", () => {
  const all = { clear: 'Clear|Sunny|Hot|Frigid', fewclouds: 'Mostly Clear|Mostly Sunny', partly: 'Partly Cloudy|Breezy|Windy', cloudy: 'Mostly Cloudy', overcast: 'Cloudy|Overcast', fog: 'Foggy|Fog', haze: 'Haze|Smoky|Blowing Dust', drizzle: 'Drizzle|Freezing Drizzle|Sun Showers',
    rain: 'Rain|Freezing Rain|Sleet|Hail', heavyrain: 'Heavy Rain', snow: 'Snow|Flurries|Sun Flurries|Wintry Mix', heavysnow: 'Heavy Snow|Blizzard|Blowing Snow', storm: 'Thunderstorms|Isolated Thunderstorms|Scattered Thunderstorms|Strong Storms|Tropical Storm|Hurricane' };
  for (const [name, list] of Object.entries(all)) for (const w of list.split('|')) assert.equal(fromWords(w), name, w);
});
test('weather codes', () => {
  for (const [k, w] of Object.entries(PRESETS)) assert.equal(preset(w), k);
  assert.equal(describe(fromOpenMeteo({ weather_code: 95, cloud_cover: 100 })), 'Thunderstorm'); assert.equal(describe(fromOpenMeteo({ weather_code: 45, cloud_cover: 100 })), 'Fog');
  assert.equal(describe(fromOpenMeteo({ weather_code: 0, cloud_cover: 5 })), 'Clear'); assert.equal(fromOpenMeteo({ weather_code: 3, cloud_cover: 100, snow_depth: .2 }).snowCover, 1);
  assert.equal(describe(fromOpenMeteo({ weather_code: 71, cloud_cover: 20 })), 'Snow');
});
test('draws at every hour, everywhere, in all weather', async () => {
  const names = Object.keys(PRESETS);
  await Promise.all(Array.from({ length: 40 }, async (_, i) => { const at = new Date(Date.UTC(2026, i % 12, 5, (i * 5) % 24)).toISOString(); await follow(await get(`lat=${[-78, -34, 0, 24, 52, 78][i % 6]}&lon=${(i * 47) % 360 - 180}&at=${at}&weather=${names[i % names.length]}&w=750&h=1334`)); }));
});
test('every picture name that can be picked can be read back, and sits close to the real sky', () => {
  const names = Object.keys(PRESETS); let near = 0, total = 0;
  for (let i = 0; i < 20000; i++) {
    const sky = skyState(new Date(Date.UTC(2026, 0, 1) + i * .4381 * 3600e3), (i * 37.7) % 110 - 50, (i * 71.3) % 360 - 180);
    const key = pick({ sky, weather: PRESETS[names[i % names.length]], width: 1206, height: 2622, day: i }), s = read(key);
    assert.ok(s, key); assert.equal(s.state.isDay, sky.isDay); assert.equal(s.name, names[i % names.length]);
    if (Math.abs(sky.altitude) < 10) { near++; total += Math.abs(s.state.altitude - sky.altitude); }
  }
  assert.ok(total / near < 1.2, `mean error ${total / near} degrees`);
});
test('a name from another version still gets a picture, but it is not kept', async () => {
  const r = await SKY(new Request('https://x.test/api/sky?k=999-750x1334-d-48-48-clear-m0-n-v0')); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal(r.headers.get('cache-control'), 'no-store');
  for (const k of ['4-1206x2622-d-60-48-fewclouds-m0-n-v1', '6-1500x3200-n-13-55-hailstorm-m9-s-v3', '3-750x1334-n-24-62-rain-m9-s-v0']) { const s = read(k); assert.ok(s, k); assert.equal(s.current, false); }
});
test('made-up picture names are refused, so nobody can fill the store', async () => {
  const good = '5-1320x2868-n-12-62-clear-m14-n-v2'; assert.ok(read(good));
  for (const k of ['', 'x', good.replace('1320', '1321'), good.replace('-12-', '-97-'), good.replace('-12-', '-13-'), good.replace('62', '61'), good.replace('clear', 'constructor'), good.replace('m14', 'm28'), good.replace('v2', 'v9'), good.replace('clear-m14', 'rain-m13'), good + '-x', 'x' + good.slice(1)])
    assert.equal((await SKY(new Request('https://x.test/api/sky?k=' + k))).status, 404, k);
});
