import { getCloudflareContext } from '@opennextjs/cloudflare';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ImageResponse } from 'next/og';
import { edgeCache } from '@/lib/calendar-payload';
import { getSubmitView } from '@/lib/submissions';

/**
 * The link preview image for a Submit slug: a call for selectors, drawn per
 * Calendar so it states that Calendar's year and how many Tracks a Day holds.
 *
 * Both are fixed once a Calendar exists, so the image can be cached as long as
 * a browser or chat app likes. It says nothing about which Days are claimed.
 *
 * `next/og` only draws PNG, and the backdrop's film grain makes that PNG over a
 * megabyte — too big for some chat apps to show. So it goes out as a JPEG,
 * converted by the Cloudflare Images binding.
 *
 * Drawing it is heavy enough to push the Worker past its limits, so the JPEG
 * is drawn once per year, Day count and Track count, and kept in the Worker's
 * cache for 30 days: every Calendar sharing those three gets the same picture.
 */
export const alt = 'Be a selector for this advent calendar';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

const IMAGE_MAX_AGE = 30 * 24 * 60 * 60;

export default async function Image({ params }: { params: Promise<{ submitSlug: string }> }) {
  const view = await getSubmitView((await params).submitSlug);
  if (!view) notFound();
  const tracks = view.variants.length;

  // Not a real URL; nothing ever fetches it. Bump `v1` when the drawing changes.
  const key = `https://submit-share-image.invalid/v1/${view.year}-${view.totalDays}-${tracks}`;
  const cache = edgeCache();
  const cached = await cache?.match(key);
  if (cached) return cached;

  const [script, light, bold, backdrop, disk] = await Promise.all([
    asset('/font/luthon-southard-script.ttf'),
    asset('/og/nunito-sans-300.ttf'),
    asset('/og/nunito-sans-700.ttf'),
    asset('/og/backdrop.jpg'),
    asset('/og/disk.png'),
  ]);

  const png = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#0d2a33',
          color: '#fafafa',
          fontFamily: 'Nunito Sans',
        }}
      >
        <img src={dataUri(backdrop, 'image/jpeg')} width={1200} height={630} style={{ position: 'absolute', inset: 0 }} alt="" />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(90deg, rgba(6,20,26,0.62) 0%, rgba(6,20,26,0.35) 50%, rgba(6,20,26,0) 74%)',
          }}
        />
        <img
          src={dataUri(disk, 'image/png')}
          width={560}
          height={560}
          alt=""
          style={{
            position: 'absolute',
            right: -120,
            top: 35,
            transform: 'rotate(-14deg)',
            borderRadius: 9999,
            boxShadow: '0 30px 50px rgba(0,0,0,0.45)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 60,
            bottom: 60,
            width: 660,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* The logo: the app's title face, slanted as the site's header draws it. */}
          <div
            style={{
              display: 'flex',
              fontFamily: 'Luthon Southard Script',
              fontSize: 54,
              lineHeight: 1,
              textShadow: '0 1px 0 #fafafa, 1px 0 0 #fafafa',
              transform: 'skewX(-12deg)',
              transformOrigin: 'left bottom',
            }}
          >
            Advent Delights
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 100, lineHeight: 1, fontWeight: 700, letterSpacing: -3.5 }}>Be a selector</div>
            <div style={{ fontSize: 46, lineHeight: 1.15, fontWeight: 300, letterSpacing: -0.9 }}>
              {`for ${view.year}’s advent calendar!`}
            </div>
          </div>
          <div style={{ fontSize: 18, fontWeight: 300, color: 'rgba(250,250,250,0.8)' }}>
            {`${view.totalDays} days · ${tracks === 1 ? '1 track' : `${tracks} tracks`} each`}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Luthon Southard Script', data: script, weight: 400, style: 'normal' },
        { name: 'Nunito Sans', data: light, weight: 300, style: 'normal' },
        { name: 'Nunito Sans', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
  const jpeg = await asJpeg(png);
  jpeg.headers.set('cache-control', `public, max-age=${IMAGE_MAX_AGE}, immutable`);
  await cache?.put(key, jpeg.clone());
  return jpeg;
}

/**
 * The drawn PNG re-encoded as a JPEG, with the PNG's caching headers. Should
 * the conversion fail, the PNG goes out instead: a heavy preview beats none.
 */
async function asJpeg(png: Response): Promise<Response> {
  const { env } = await getCloudflareContext({ async: true });
  const bytes = await png.arrayBuffer();
  const headers = new Headers(png.headers);
  try {
    if (!env.IMAGES) throw new Error('No IMAGES binding');
    const jpeg = await env.IMAGES.input(new Response(bytes).body!).output({
      format: 'image/jpeg',
      quality: 82,
    });
    headers.set('content-type', jpeg.contentType());
    return new Response(jpeg.image(), { status: png.status, headers });
  } catch (error) {
    console.error('Share image stayed a PNG: the JPEG conversion failed', error);
    return new Response(bytes, { status: png.status, headers });
  }
}

/**
 * A file from `public/`. Deployed, it comes from the Workers static assets
 * binding — a Worker cannot fetch its own hostname. Under `next dev` that
 * binding has no fresh build behind it, so it comes from the dev server.
 */
async function asset(path: string): Promise<ArrayBuffer> {
  const response =
    process.env.NODE_ENV === 'development'
      ? await fetch(new URL(path, `http://${(await headers()).get('host')}`))
      : await (await getCloudflareContext({ async: true })).env.ASSETS?.fetch(
          new URL(path, 'https://assets.local'),
        );
  if (!response?.ok) throw new Error(`Missing share image asset ${path}: ${response?.status}`);
  return response.arrayBuffer();
}

function dataUri(data: ArrayBuffer, type: string) {
  return `data:${type};base64,${Buffer.from(data).toString('base64')}`;
}
