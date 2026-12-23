// The weather, turned into what the painter needs. Phones can send their own (from Apple's Weather);
// Open-Meteo (free for non-commercial use, no key) is the backup when they don't.
const RAIN = { 51: .15, 53: .25, 55: .35, 56: .2, 57: .3, 61: .4, 63: .65, 65: 1, 66: .45, 67: .9, 80: .45, 81: .7, 82: 1, 95: .85, 96: .9, 99: 1 };
const SNOW = { 71: .35, 73: .6, 75: 1, 77: .3, 85: .5, 86: .9 };
const FOG = { 45: .8, 48: .9 };

export const PRESETS = {
  clear: { cloud: .05 }, partly: { cloud: .45 }, cloudy: { cloud: .68 }, overcast: { cloud: .95 }, drizzle: { cloud: .8, rain: .25 },
  rain: { cloud: .9, rain: .7 }, storm: { cloud: 1, rain: .9, thunder: true }, snow: { cloud: .8, snow: .7, snowCover: 1 }, fog: { cloud: .4, fog: .85 },
  haze: { cloud: .2, fog: .42 },
  snowy: { cloud: .35, snowCover: 1 },                        // dry, with snow on the ground
};

export function fromOpenMeteo(c) {
  const code = c.weather_code ?? 0, rain = RAIN[code] ?? 0, snow = SNOW[code] ?? 0, wet = rain || snow;
  return {
    cloud: Math.max((c.cloud_cover ?? 0) / 100, wet ? .75 : 0), rain, snow, fog: FOG[code] ?? 0, thunder: code >= 95,
    snowCover: Math.min(1, Math.max(0, ((c.snow_depth ?? 0) - .01) / .05)),        // metres of snow lying on the ground
  };
}

// The ready-made weather that comes closest.
export function preset(w) {
  if (w.thunder) return 'storm';
  if (w.snow) return 'snow';
  if (w.rain) return w.rain < .4 ? 'drizzle' : 'rain';
  if (w.fog) return w.fog < .6 ? 'haze' : 'fog';
  if (w.snowCover > .4 && w.cloud < .85) return 'snowy';
  return w.cloud > .85 ? 'overcast' : w.cloud > .55 ? 'cloudy' : w.cloud > .2 ? 'partly' : 'clear';
}

// Apple's names for the weather, such as "Mostly Cloudy" or "Heavy Rain". First match wins.
const NAMES = [
  [/thunder|storm|hurricane|tropical|tornado/, 'storm'], [/snow|flurr|blizzard|wintry/, 'snow'],
  [/drizzle|sun ?shower|light rain/, 'drizzle'], [/rain|shower|sleet|hail/, 'rain'],
  [/haz[ey]|smok|dust|sand/, 'haze'], [/fog|mist/, 'fog'],
  [/mostly cloudy/, 'cloudy'], [/partly|mostly (clear|sunny)|breezy|windy/, 'partly'], [/overcast|cloudy/, 'overcast'], [/clear|sunny|fair|hot|frigid/, 'clear'],
];
// null when the words aren't known, for example on a phone in another language.
export function fromWords(text) {
  const words = text.toLowerCase().replace(/[+_-]+/g, ' ').trim();
  return NAMES.find(([pattern]) => pattern.test(words))?.[1] ?? null;
}

// Phones close to each other share one lookup for ten minutes.
const recent = new Map();
export async function liveWeather(lat, lon) {
  const key = `${lat},${lon}`, old = recent.get(key); if (old && Date.now() - old.at < 600e3) return old.weather;
  const weather = await lookUp(lat, lon);
  if (recent.size > 2000) recent.clear(); recent.set(key, { at: Date.now(), weather });
  return weather;
}

async function lookUp(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,cloud_cover,snow_depth`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`weather service answered ${res.status}`);
  const { current } = await res.json();
  if (!current) throw new Error('weather service sent no current weather');
  return fromOpenMeteo(current);
}

export function describe(w) {
  if (w.thunder) return 'Thunderstorm';
  if (w.snow) return 'Snow';
  if (w.rain) return w.rain < .4 ? 'Drizzle' : 'Rain';
  if (w.fog) return w.fog < .6 ? 'Haze' : 'Fog';
  if (w.snowCover) return 'Snow on the ground';
  return w.cloud > .85 ? 'Overcast' : w.cloud > .6 ? 'Cloudy' : w.cloud > .2 ? 'Partly cloudy' : 'Clear';
}
