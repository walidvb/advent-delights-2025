import { listedCalendars } from '@/lib/listed-calendars';
import { CalendarsList } from './CalendarsList';
import { Landing } from './Landing';

// Read per request: the list changes as Calendars fill.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const calendars = await listedCalendars();
  return (
    <Landing hasCalendars={calendars.length > 0}>
      {calendars.length > 0 && (
        <CalendarsList calendars={calendars} serverToday={new Date().setHours(0, 0, 0, 0)} />
      )}
    </Landing>
  );
}
