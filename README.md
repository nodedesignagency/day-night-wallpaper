# Day and night wallpaper

An iPhone wallpaper of a seaside town that follows the real sky: sun height, sunrise and sunset, moon phase and live weather for where you are.

**Setting it up on your phone: see [SETUP.md](SETUP.md).**

## The link

`/api/wallpaper?lat=23.8&lon=90.4` sends the phone to a ready-made JPEG that fits the sky there now.

Pictures come from a fixed set of states (time of day, sun height, weather, moon phase, screen size; see `src/states.js`). Each is drawn the first time someone needs it, kept by Vercel, and reused for everyone under a similar sky. **If you change the artwork, raise `VERSION` in `src/states.js`.**

| Option | Meaning |
|---|---|
| `lat`, `lon` | Location. If missing, the connection's rough location is used (Vercel only) |
| `w`, `h` | Only for an iPhone SE or iPhone Duo. Every Face ID iPhone shares one master size |
| `weather` | The phone's own weather in Apple's words, such as `Mostly Cloudy`. Empty or unknown: looked up from Open-Meteo |
| `at` | A time to draw instead of now, such as `2026-12-24T17:30:00Z` |
| `moon` | Moon phase from 0 (new) to 0.5 (full) to 1 |

## Working on it

`npm install`, then `npm run dev` for http://localhost:3000, `npm test` for the tests, and `npm run preview` to draw the sample set.

- `src/sky.js`: where the sun and moon are. `src/weather.js`: live weather. `src/states.js`: picks the ready-made picture. `src/render.js`: the painting.
- `tools/prepare_assets.py`, `tools/make_clouds.py` and `tools/make_moon.py` make the layers in `assets/` (needs numpy and opencv).

## Good to know

- The location is rounded to about 10 km before it is used or sent to the weather service. The full web address, with the location the phone sent, can appear in your own Vercel logs.
- The moon's phase is real. Its position is not: it crosses the sky every night, so you can see it whenever it is lit. At new moon there is nothing to see, as in real life.
- The moon is made from NASA's map of its surface ([CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), NASA's Scientific Visualization Studio).
- Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), free for non-commercial use.
