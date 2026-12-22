// Loads the artwork from disk and renders a PNG.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFile, readdir } from 'node:fs/promises';
import { render } from './render.js';
import { skyState } from './sky.js';

const dir = new URL('../assets/', import.meta.url);
let ready;
const load = () => ready ??= (async () => {
  const names = (await readdir(dir)).filter(n => n.endsWith('.webp'));
  const assets = Object.fromEntries(await Promise.all(names.map(async n => [n.slice(0, -5), await loadImage(await readFile(new URL(n, dir)))])));
  return { assets, scene: JSON.parse(await readFile(new URL('scene.json', dir), 'utf8')) };
})();

const HOUR = 3600e3;
export async function wallpaper({ date, lat, lon, width = 1179, height = 2556, weather, state }) {
  const local = +date + lon / 15 * HOUR;                     // rough local time, good enough to tell days apart
  const seed = Math.floor((local - 12 * HOUR) / (24 * HOUR)); // stars stay put for a whole night
  const cloudSeed = Math.floor(local / (3 * HOUR));           // clouds rearrange every three hours
  return render({ createCanvas, ...await load(), width, height, weather, seed, cloudSeed, state: { ...skyState(date, lat, lon), ...state } });
}
