import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { expectSchema } from '@api/support';
import { dublinToday, plusDays } from './full-class';
import { SEEDED_GYM_LOCATION } from './seeded';

/** The scheduled sessions of a class, at BJJ Éire unless named: finding them, and cancelling them in teardown. */

const SESSION_PATH = '/api/v1/timetable/admin/session';
const SESSION_SCHEDULED = 'scheduled';
const SESSION_WEEKS = 8;
const DAYS_IN_WEEK = 7;
const ISO_SUNDAY = 7;

const sessionSchema = z.object({
  id: z.string(),
  classId: z.string(),
  state: z.string(),
  version: z.number(),
  startsAt: z.string(),
});
const sessionListSchema = z.array(sessionSchema);

type SessionRow = z.infer<typeof sessionSchema>;
export type StaffApi = { staff: APIRequestContext; staffHeaders: Readonly<Record<string, string>> };

/** ISO weekday of a Dublin calendar date. Noon UTC stays that same Dublin day. */
export function dublinWeekday(iso: string): number {
  const sundayBased = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return sundayBased === 0 ? ISO_SUNDAY : sundayBased;
}

export async function requireJson(response: APIResponse, label: string): Promise<unknown> {
  if (!response.ok()) throw new Error(`${label} → ${response.status()}\n${await response.text()}`);
  return response.json() as unknown;
}

export async function collectSessions(
  api: StaffApi,
  classId: string,
  needed: number,
  locationId: string = SEEDED_GYM_LOCATION.id,
): Promise<string[]> {
  const ids: string[] = [];
  let from = dublinToday();
  for (let week = 0; week < SESSION_WEEKS && ids.length < needed; week += 1) {
    const sessions = await listSessions(api, from, locationId);
    for (const session of sessions) {
      if (session.classId === classId && session.state === SESSION_SCHEDULED) ids.push(session.id);
    }
    from = plusDays(from, DAYS_IN_WEEK);
  }
  if (ids.length < needed) throw new Error(`class ${classId} has ${ids.length} scheduled sessions`);
  return ids.slice(0, needed);
}

/** The class's scheduled session on `date`, a calendar date in `timeZone`, if it has one. */
export async function findSessionOn(
  api: StaffApi,
  classId: string,
  day: Readonly<{ date: string; timeZone: string; locationId?: string }>,
): Promise<string | undefined> {
  return (await findSessionRowOn(api, classId, day))?.id;
}

/** As `findSessionOn`, with the session's start as its record says. */
export async function findSessionRowOn(
  api: StaffApi,
  classId: string,
  day: Readonly<{ date: string; timeZone: string; locationId?: string }>,
): Promise<SessionRow | undefined> {
  const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: day.timeZone });
  const sessions = await listSessions(api, day.date, day.locationId);
  return sessions.find(
    session =>
      session.classId === classId &&
      session.state === SESSION_SCHEDULED &&
      calendar.format(new Date(session.startsAt)) === day.date,
  );
}

export async function cancelClassSessions(
  api: StaffApi,
  classId: string,
  locationId: string = SEEDED_GYM_LOCATION.id,
): Promise<void> {
  let from = dublinToday();
  for (let week = 0; week < SESSION_WEEKS; week += 1) {
    const sessions = await listSessions(api, from, locationId);
    for (const session of sessions) {
      if (session.classId !== classId || session.state !== SESSION_SCHEDULED) continue;
      await cancelSession(api, session);
    }
    from = plusDays(from, DAYS_IN_WEEK);
  }
}

async function listSessions(
  api: StaffApi,
  from: string,
  locationId: string = SEEDED_GYM_LOCATION.id,
): Promise<SessionRow[]> {
  const params = new URLSearchParams({ locationId, from });
  const response = await api.staff.get(`${SESSION_PATH}?${params.toString()}`, { headers: api.staffHeaders });
  return expectSchema(sessionListSchema, await requireJson(response, `GET ${SESSION_PATH}`));
}

async function cancelSession(api: StaffApi, session: SessionRow): Promise<void> {
  const response = await api.staff.post(`${SESSION_PATH}/${session.id}/cancel`, {
    headers: api.staffHeaders,
    data: { version: session.version },
  });
  if (response.ok() || response.status() === 404 || response.status() === 409) return;
  throw new Error(`POST cancel ${session.id} → ${response.status()}\n${await response.text()}`);
}
