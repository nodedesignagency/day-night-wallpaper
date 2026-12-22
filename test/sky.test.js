import test from 'node:test';
import assert from 'node:assert/strict';
import { skyState, moonName } from '../src/sky.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('London equinox: sun is highest near 12:07 UTC and half way through the day', () => {
  const s = skyState(new Date('2026-03-20T12:07:00Z'), 51.5, 0);
  assert.equal(s.isDay, true); near(s.progress, .5, .01, 'progress'); near(s.altitude, 38.5, .7, 'altitude');
});
test('Dhaka: just before and after sunset (about 17:15 local on 22 Dec)', () => {
  assert.equal(skyState(new Date('2026-12-22T11:05:00Z'), 23.8, 90.4).isDay, true);
  const s = skyState(new Date('2026-12-22T11:30:00Z'), 23.8, 90.4);
  assert.equal(s.isDay, false); assert.ok(s.progress < .05);
});
test('Moon phases on known dates', () => {
  // Total lunar eclipse 3 Mar 2026 11:34 UTC = full; total solar eclipse 12 Aug 2026 17:46 UTC = new
  near(skyState(new Date('2026-03-03T11:34:00Z'), 0, 0).moon.phase, .5, .01, 'full');
  const n = skyState(new Date('2026-08-12T17:46:00Z'), 0, 0).moon; assert.ok(n.fraction < .01);
  assert.equal(moonName(.5), 'Full moon'); assert.equal(moonName(.99), 'New moon');
});
test('Polar day and polar night give usable values', () => {
  for (const d of ['2026-06-21T00:00:00Z', '2026-12-21T12:00:00Z', '2026-06-21T12:00:00Z']) {
    const s = skyState(new Date(d), 78.2, 15.6);
    assert.ok(s.progress >= 0 && s.progress <= 1); assert.equal(s.isDay, d.includes('-06-'));
  }
});
test('Progress stays in range through a year, everywhere', () => {
  for (let i = 0; i < 1500; i++) {
    const s = skyState(new Date(Date.UTC(2026, 0, 1) + i * 5.9 * 3600e3), (i * 37) % 180 - 90, (i * 71) % 360 - 180);
    assert.ok(s.progress >= 0 && s.progress <= 1, JSON.stringify(s)); assert.ok(Number.isFinite(s.altitude));
  }
});
