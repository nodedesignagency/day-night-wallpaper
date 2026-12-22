// GET /api/wallpaper?lat=23.8&lon=90.4&w=1179&h=2556  ->  a JPEG of the sky there, right now.
// Optional, for previews: at=<ISO time>  weather=<preset>  moon=<0..1>
import { wallpaper } from '../src/node.js';
import { moonName, skyState } from '../src/sky.js';
import { describe, liveWeather, PRESETS } from '../src/weather.js';

const reply = (status, text) => new Response(text + '\n', { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
// Shortcuts writes numbers the way the phone does, so "23,8" has to work as well as "23.8".
const number = s => s == null || !s.trim() ? NaN : Number(s.trim().replace(',', '.'));
const near = x => Math.round(x * 10) / 10;                    // about 10 km: plenty for the sky, kinder to privacy

export async function GET(request) {
  const q = new URL(request.url).searchParams, head = request.headers;
  let lat = number(q.get('lat')), lon = number(q.get('lon')), place = 'phone';
  if (Number.isNaN(lat) || Number.isNaN(lon)) {              // e.g. the phone was locked: fall back to the connection's rough location
    lat = number(head.get('x-vercel-ip-latitude')); lon = number(head.get('x-vercel-ip-longitude')); place = 'network';
  }
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return reply(400, 'Add your location, for example ?lat=23.8&lon=90.4');
  lat = near(lat); lon = near(lon);

  const width = Math.round(number(q.get('w') ?? '1179')), height = Math.round(number(q.get('h') ?? '2556'));
  if (!(width >= 200 && width <= 2000 && height >= 400 && height <= 3200 && height / width > 1.35 && height / width < 2.4)) return reply(400, 'w and h must be a phone screen size in pixels, for example w=1179&h=2556');
  const date = q.get('at') ? new Date(q.get('at')) : new Date();
  if (Number.isNaN(+date)) return reply(400, 'at must be a time like 2026-12-24T17:30:00Z');

  const wanted = q.get('weather') ?? 'live'; let weather, source = wanted;
  if (wanted !== 'live') { if (!Object.hasOwn(PRESETS, wanted)) return reply(400, `weather must be live, ${Object.keys(PRESETS).join(', ')}`); weather = PRESETS[wanted]; }
  else try { weather = await liveWeather(lat, lon); } catch (e) { console.warn('No live weather, drawing a clear sky:', e.message); weather = PRESETS.clear; source = 'unavailable'; }

  const state = {}, phase = number(q.get('moon'));
  if (phase >= 0 && phase <= 1) state.moon = { phase, fraction: (1 - Math.cos(phase * 2 * Math.PI)) / 2 };
  const canvas = await wallpaper({ date, lat, lon, width, height, weather, state });
  const sky = { ...skyState(date, lat, lon), ...state };
  return new Response(await canvas.encode('jpeg', 93), { headers: {
    'content-type': 'image/jpeg', 'cache-control': 'no-store',
    'content-disposition': 'inline; filename="wallpaper.jpg"',
    'x-sky': `${sky.isDay ? 'Day' : 'Night'}, sun ${Math.round(sky.altitude)} deg, ${moonName(sky.moon.phase)}`,
    'x-weather': describe(weather), 'x-weather-source': source, 'x-location-source': place } });
}
