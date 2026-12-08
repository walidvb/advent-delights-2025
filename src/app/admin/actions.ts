'use server';

import { redirect } from 'next/navigation';
import { deleteCalendar, refreshCalendar } from '@/lib/admin';

/** Admin checks live inside `deleteCalendar` / `refreshCalendar`, not here. */
export async function deleteCalendarAction(id: string) {
  await deleteCalendar(id);
  redirect('/admin');
}

export async function refreshCalendarAction(id: string) {
  await refreshCalendar(id);
  redirect('/admin');
}
