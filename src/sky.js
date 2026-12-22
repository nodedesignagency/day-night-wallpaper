// Where the sun and moon are, for a moment and a place. No drawing in here.
import { getPosition, getTimes, getMoonIllumination } from 'suncalc';

const HOUR = 3600e3, DAY = 24 * HOUR;

export function skyState(date, lat, lon) {
  const altitude = getPosition(date, lat, lon).altitude;
  // Yesterday, today and tomorrow, so any moment falls between a known sunrise and sunset.
  const days = [-1, 0, 1].map(d => getTimes(new Date(+date + d * DAY), lat, lon));
  const events = days
    .flatMap(t => [['rise', t.sunrise], ['set', t.sunset]])
    .filter(([, t]) => t && !isNaN(t)).sort((a, b) => a[1] - b[1]);
  const prev = events.filter(e => e[1] <= date).at(-1), next = events.find(e => e[1] > date);
  const noon = days.map(t => t.solarNoon).reduce((a, b) => Math.abs(b - date) < Math.abs(a - date) ? b : a);
  const solarHour = (((12 + (date - noon) / HOUR) % 24) + 24) % 24;

  let isDay, progress;
  if (prev && next && prev[0] !== next[0] && next[1] - prev[1] < DAY) {
    isDay = prev[0] === 'rise';
    progress = (date - prev[1]) / (next[1] - prev[1]);
  } else {                                   // polar day or polar night: no sunrise to measure from
    isDay = altitude > -0.8;
    progress = isDay ? solarHour / 24 : ((solarHour + 12) % 24) / 24;
  }
  const moon = getMoonIllumination(date);
  return {
    altitude, isDay, progress, solarHour,
    noonAltitude: getPosition(noon, lat, lon).altitude,
    midnightAltitude: getPosition(new Date(+noon + (date < noon ? -12 : 12) * HOUR), lat, lon).altitude,
    morning: solarHour < 12,
    south: lat < 0,
    moon: { phase: moon.phase, fraction: moon.fraction },   // phase: 0 new, .25 first quarter, .5 full
  };
}

export function moonName(phase) {
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
    'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return names[Math.round(phase * 8) % 8];
}
