import { recordEvent, type IncomingEvent } from '@/lib/analytics';
import { getCurator } from '@/lib/auth';

/**
 * Where the page sends its analytics events (see `track`). Always answers 204,
 * whatever happened, so a viewer never sees an analytics failure.
 */
export async function POST(request: Request) {
  try {
    await recordEvent(JSON.parse(await request.text()) as IncomingEvent, request, await getCurator());
  } catch (error) {
    console.error('analytics event dropped', error);
  }
  return new Response(null, { status: 204 });
}
