// GET /api/wallpaper?lat=23.8&lon=90.4  ->  sends the phone to the ready-made picture that fits its sky now.
// Optional: w and h, only for screens with another shape (iPhone SE, iPhone Duo).
// Optional: weather=<Apple's words from the phone, such as Mostly Cloudy>. Without it the weather is looked up.
// For the preview page: at=<ISO time>  weather=<our own name>  moon=<0..1>  info=1 (answer with JSON instead)
import { pick } from '../src/states.js';
import { moonName, skyState } from '../src/sky.js';
import { describe, fromWords, liveWeather, PRESETS } from '../src/weather.js';

const reply = (status, text) => new Response(text + '\n', { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
// Shortcuts writes numbers the way the phone does, so "23,8" has to work as well as "23.8".
const number = s => { const m = /^\s*([-+]?\d+(?:[.,]\d+)?)/.exec(s ?? ''); return m ? Number(m[1].replace(',', '.')) : NaN; };
// Links are typed by hand on a phone, so forgive capitals, stray spaces, line breaks and a missing "=" or "&" around weather.
const tidy = url => {
  const q = new URLSearchParams();
  for (const [k, v] of new URL(url).searchParams) q.set(k.trim().toLowerCase(), v);
  const said = /weather[\s=:]*([^&]*)/i.exec([...q].map(([k, v]) => `${k}=${v}`).join('&')); if (said) q.set('weather', said[1].replace(/^[\s"'=]+|[\s"'=]+$/g, ''));
  return q;
};
const near = x => Math.round(x * 10) / 10;                    // about 10 km: plenty for the sky, kinder to privacy

export async function GET(request) {
  const answer = await handle(request);
  if (answer.status === 400) console.warn('refused', (await answer.clone().text()).trim());
  return answer;
}

async function handle(request) {
  const q = tidy(request.url), head = request.headers;
  let lat = number(q.get('lat')), lon = number(q.get('lon')), place = 'phone';
  if (Number.isNaN(lat) || Number.isNaN(lon)) {              // e.g. the phone was locked: fall back to the connection's rough location
    lat = number(head.get('x-vercel-ip-latitude')); lon = number(head.get('x-vercel-ip-longitude')); place = 'network';
  }
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return reply(400, 'Add your location, for example ?lat=23.8&lon=90.4');
  lat = near(lat); lon = near(lon);

  const width = Math.round(number(q.get('w') ?? '1320')), height = Math.round(number(q.get('h') ?? '2868'));
  if (!(width >= 200 && width <= 2000 && height >= 400 && height <= 3200 && height / width > 1.35 && height / width < 2.4)) return reply(400, 'w and h must be a phone screen size in pixels, for example w=1179&h=2556');
  const date = q.get('at') ? new Date(q.get('at')) : new Date();
  if (Number.isNaN(+date)) return reply(400, 'at must be a time like 2026-12-24T17:30:00Z');

  // One of our own names (preview page), else Apple's words from the phone, else look it up.
  const asked = (q.get('weather') ?? '').slice(0, 60), own = Object.hasOwn(PRESETS, asked), name = own ? asked : fromWords(asked);
  let weather, source = own ? 'chosen' : 'phone';
  if (name) weather = PRESETS[name];
  else try { weather = await liveWeather(lat, lon); source = 'live'; } catch (e) { console.warn('No live weather, drawing a clear sky:', e.message); weather = PRESETS.clear; source = 'unavailable'; }

  const sky = skyState(date, lat, lon), phase = number(q.get('moon'));
  if (phase >= 0 && phase <= 1) sky.moon = { phase, fraction: (1 - Math.cos(phase * 2 * Math.PI)) / 2 };
  const day = Math.floor((+date / 3600e3 + lon / 15 - 12) / 24);   // changes at local midday, so a night keeps its stars
  const url = `/api/sky?k=${pick({ sky, weather, width, height, day })}`;
  // For finding problems. Never log the location.
  console.log('asked', JSON.stringify({ weather: asked, used: name ?? describe(weather), source, place, size: `${width}x${height}`, page: !!q.get('info'), app: (head.get('user-agent') ?? '').slice(0, 90) }));
  if (q.get('info')) return Response.json({ url, moon: moonName(sky.moon.phase), weather: describe(weather), weatherSource: source, locationSource: place }, { headers: { 'cache-control': 'no-store' } });
  return new Response(null, { status: 307, headers: { location: url, 'cache-control': 'no-store', 'x-weather': describe(weather), 'x-weather-source': source, 'x-location-source': place } });
}
