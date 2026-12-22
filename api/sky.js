// GET /api/sky?k=<name>  ->  one ready-made picture. Drawn the first time it is needed, then kept by Vercel and reused.
import { wallpaper } from '../src/node.js';
import { read } from '../src/states.js';

export async function GET(request) {
  const args = read(new URL(request.url).searchParams.get('k'));
  if (!args) return new Response('No such picture. Use /api/wallpaper instead.\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  const image = await (await wallpaper(args)).encode('jpeg', 91);
  return new Response(image, { headers: { 'content-type': 'image/jpeg', 'content-disposition': 'inline; filename="wallpaper.jpg"', 'cache-control': 'public, max-age=86400, s-maxage=31536000, immutable' } });
}
