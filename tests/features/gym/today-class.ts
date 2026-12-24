import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { cancelClassSessions, findSessionOn, requireJson, type StaffApi } from './class-sessions';
import { SEEDED_GYM_LOCATION } from './seeded';

// A class at BJJ Éire with a session today, on the location's calendar. A check-in attaches to the session it names,
// at any hour of that day, so the start time is only what the lists show.

const CLASS_PATH = '/api/v1/timetable/admin/class';
const APP_CHECK_IN_PATH = '/api/v1/me/check-in';
const ROLL_CALL_PATH = '/api/v1/attendance/admin/roll-call';

const LOCATION_TIME_ZONE = 'Europe/Dublin';
const DISCIPLINE_GI = 'gi';
const BOOKING_OFF = 'off';
const CLASS_STARTS_AT = '10:00';
const CLASS_MINUTES = 60;
const CLASS_CAPACITY = 20;
const ALLOWED = 'allowed';
const TOKEN_LENGTH = 12;
const ISO_SUNDAY = 7;
/** Longer than the test takes from creating the class to its second check-in. */
export const MIDNIGHT_MARGIN_MS = 180_000;
const DATE_POLL_MS = 1_000;

const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const checkInSchema = z.object({
  outcome: z.string(),
  reason: z.string().nullish(),
  attendanceId: z.string().nullish(),
});

export type TodayClass = Readonly<{
  className: string;
  /** The member's own app checks them in for this class with the code it shows. Throws unless it is accepted. */
  checkInByApp: (accountHeaders: Readonly<Record<string, string>>, code: string) => Promise<void>;
  /** Staff mark the member present on the roll. No page offers the roll. Throws unless it is accepted. */
  markOnRoll: (memberId: string) => Promise<void>;
}>;

export type TodayClassHandle = Readonly<{
  todayClass: TodayClass;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** True when the location's date changes within `MIDNIGHT_MARGIN_MS`. */
export function isNearLocationMidnight(): boolean {
  return locationDate(new Date(Date.now() + MIDNIGHT_MARGIN_MS)) !== locationDate(new Date());
}

/**
 * A new class with no booking, on today's weekday. The tablet lists only today's sessions, so near midnight this first
 * waits for the new day. Retired, with its sessions cancelled, by `remove`.
 */
export async function createTodayClass(playwright: PlaywrightApi): Promise<TodayClassHandle> {
  await expect
    .poll(isNearLocationMidnight, {
      message: 'the date at the location did not change',
      intervals: [DATE_POLL_MS],
      timeout: MIDNIGHT_MARGIN_MS + DATE_POLL_MS,
    })
    .toBe(false);
  const staff = await newLocalApiContext(playwright);
  try {
    return await provision(staff);
  } catch (error) {
    await staff.dispose();
    throw error;
  }
}

async function provision(staff: APIRequestContext): Promise<TodayClassHandle> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  const today = locationDate(new Date());
  const body = {
    name: `PW class ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}`,
    locationId: SEEDED_GYM_LOCATION.id,
    discipline: DISCIPLINE_GI,
    weekday: isoWeekday(today),
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: CLASS_CAPACITY,
    booking: BOOKING_OFF,
    active: true,
  };
  const response = await staff.post(CLASS_PATH, { headers: api.staffHeaders, data: body });
  const saved = expectSchema(versionedSchema, await requireJson(response, `POST ${CLASS_PATH}`));
  const remove = async (): Promise<void> => {
    const retire = async (): Promise<void> => {
      const retired = await staff.put(`${CLASS_PATH}/${saved.id}`, {
        headers: api.staffHeaders,
        data: { ...body, active: false, version: saved.version },
      });
      await requireJson(retired, `PUT ${CLASS_PATH}/${saved.id}`);
    };
    try {
      const problems: unknown[] = [];
      await attempt(retire, problems);
      await attempt(() => cancelClassSessions(api, saved.id), problems);
      if (problems.length > 0) throw new AggregateError(problems, 'today-class teardown failed');
    } finally {
      await staff.dispose();
    }
  };
  try {
    const sessionId = await findSessionOn(api, saved.id, { date: today, timeZone: LOCATION_TIME_ZONE });
    if (!sessionId) throw new Error(`class ${saved.id} has no session today`);
    return {
      todayClass: {
        className: body.name,
        checkInByApp: (accountHeaders, code) => checkInByApp(staff, { accountHeaders, code, sessionId }),
        markOnRoll: memberId => markOnRoll(api, { memberId, sessionId }),
      },
      remove,
    };
  } catch (error) {
    try {
      await remove();
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'today-class setup failed');
    }
    throw error;
  }
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}

async function checkInByApp(
  request: APIRequestContext,
  attempt: Readonly<{ accountHeaders: Readonly<Record<string, string>>; code: string; sessionId: string }>,
): Promise<void> {
  const response = await request.post(APP_CHECK_IN_PATH, {
    headers: attempt.accountHeaders,
    data: { code: attempt.code, sessionId: attempt.sessionId, opId: randomUUID(), at: new Date().toISOString() },
  });
  const result = expectSchema(checkInSchema, await requireJson(response, `POST ${APP_CHECK_IN_PATH}`));
  if (result.outcome !== ALLOWED || !result.attendanceId) {
    throw new Error(`app check-in was ${result.outcome}: ${result.reason ?? 'no attendance'}`);
  }
}

async function markOnRoll(
  { staff, staffHeaders }: StaffApi,
  roll: Readonly<{ memberId: string; sessionId: string }>,
): Promise<void> {
  const response = await staff.post(ROLL_CALL_PATH, {
    headers: staffHeaders,
    data: {
      sessionId: roll.sessionId,
      memberIds: [roll.memberId],
      opId: randomUUID(),
      at: new Date().toISOString(),
    },
  });
  const [result] = expectSchema(z.array(checkInSchema), await requireJson(response, `POST ${ROLL_CALL_PATH}`));
  if (result?.outcome !== ALLOWED || !result.attendanceId) {
    throw new Error(`roll call was ${result?.outcome ?? 'empty'}: ${result?.reason ?? 'no attendance'}`);
  }
}

function locationDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: LOCATION_TIME_ZONE }).format(at);
}

/** ISO weekday of a calendar date, Monday first. */
function isoWeekday(date: string): number {
  const sundayBased = new Date(`${date}T12:00:00Z`).getUTCDay();
  return sundayBased === 0 ? ISO_SUNDAY : sundayBased;
}
