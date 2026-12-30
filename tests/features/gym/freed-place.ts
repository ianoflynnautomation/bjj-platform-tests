import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import {
  expectSchema,
  newLocalApiContext,
  removeLocalAccount,
  signInLocalAccount,
  signInLocalOrganiser,
  type LocalSession,
} from '@api/support';
import { cancelClassSessions, requireJson, type StaffApi } from './class-sessions';
import { dublinTomorrowWeekday } from './full-class';
import { closeLocation, LOCATION_ADDRESS, waitUntilBookingOn } from './late-cancel';
import { athleteIdFor } from './met-stripe';

// A class with one place at a new location, so the rules that decide whether a cancel is in time and whether the
// waitlist still moves are this test's own. The class is tomorrow at 10:00, at least 9 hours away whenever the test
// runs, which is before both the 1 hour cancellation window and the 2 hour waitlist cut-off.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const RULES_PATH = '/api/v1/booking/admin/rules';
const CLASS_PATH = '/api/v1/timetable/admin/class';
const MEMBER_PATH = '/api/v1/member/admin';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const CANCEL_WINDOW_HOURS = 1;
const WAITLIST_CUT_OFF_HOURS = 2;
const LATE_RULE_NONE = 'none';
const TRIAL_LIMIT = 1;
const DISCIPLINE_GI = 'gi';
const BOOKING_REQUIRED = 'required';
const CLASS_STARTS_AT = '10:00';
const CLASS_MINUTES = 60;
const TOKEN_LENGTH = 12;

const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const idSchema = z.object({ id: z.string().min(1) });
const rulesSchema = z.object({ cancelWindowHours: z.number(), waitlistCutOffHours: z.number(), version: z.number() });

type Versioned = z.infer<typeof versionedSchema>;
type ClassCommand = Readonly<Record<string, string | number | boolean>>;
type OwnedMember = { id: string; email: string; session: LocalSession };
type Contexts = { staff: APIRequestContext; accounts: APIRequestContext };
type Draft = {
  name: string;
  staffHeaders?: Readonly<Record<string, string>>;
  location?: Versioned;
  members: OwnedMember[];
  timetableClass?: Versioned & { body: ClassCommand };
};

/** The class this test created, the member who books its one place and the member who waits for it. */
export type FreedPlace = Readonly<{
  className: string;
  booked: LocalSession;
  waiting: LocalSession;
  /** Only this test's waiting member has this address, so mail to it is about this test. */
  waitingEmail: string;
}>;

export type FreedPlaceHandle = Readonly<{
  freedPlace: FreedPlace;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** A new location, a class tomorrow with one place, and two members. Removed with `remove`, also after a failed setup. */
export async function createFreedPlace(playwright: PlaywrightApi): Promise<FreedPlaceHandle> {
  const staff = await newLocalApiContext(playwright);
  const accounts = await newLocalApiContext(playwright).catch(async (error: unknown) => {
    await staff.dispose();
    throw error;
  });
  const contexts: Contexts = { staff, accounts };
  const draft: Draft = {
    name: `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}`,
    members: [],
  };
  try {
    const freedPlace = await provision(contexts, draft);
    return { freedPlace, remove: () => closeOut(contexts, draft) };
  } catch (error) {
    try {
      await closeOut(contexts, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'freed-place setup failed');
    }
    throw error;
  }
}

async function provision(contexts: Contexts, draft: Draft): Promise<FreedPlace> {
  const organiser = await signInLocalOrganiser(contexts.staff);
  const api: StaffApi = { staff: contexts.staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const location = await post(api, LOCATION_PATH, {
    name: draft.name,
    address: LOCATION_ADDRESS,
    timeZone: DUBLIN,
    currency: CURRENCY_EUR,
  });
  draft.location = expectSchema(versionedSchema, location);
  const locationId = draft.location.id;
  await waitUntilBookingOn(contexts.staff, locationId);
  await saveRules(api, locationId);
  const booked = await ownMember(contexts.accounts, api, draft, 'a');
  const waiting = await ownMember(contexts.accounts, api, draft, 'b');
  await createClass(api, draft, locationId);
  return { className: draft.name, booked: booked.session, waiting: waiting.session, waitingEmail: waiting.email };
}

async function saveRules(api: StaffApi, locationId: string): Promise<void> {
  const path = `${RULES_PATH}/${locationId}`;
  const current = await api.staff.get(path, { headers: api.staffHeaders });
  const { version } = expectSchema(rulesSchema, await requireJson(current, `GET ${path}`));
  const response = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: {
      cancelWindowHours: CANCEL_WINDOW_HOURS,
      lateRule: LATE_RULE_NONE,
      lateFee: 0,
      waitlistCutOffHours: WAITLIST_CUT_OFF_HOURS,
      trialLimit: TRIAL_LIMIT,
      version,
    },
  });
  const saved = expectSchema(rulesSchema, await requireJson(response, `PUT ${path}`));
  if (saved.cancelWindowHours !== CANCEL_WINDOW_HOURS || saved.waitlistCutOffHours !== WAITLIST_CUT_OFF_HOURS) {
    throw new Error(`booking rules at ${locationId} were not stored as set`);
  }
}

async function ownMember(
  accounts: APIRequestContext,
  api: StaffApi,
  draft: Draft,
  suffix: string,
): Promise<OwnedMember> {
  const email = `${draft.name.replace(' ', '-').toLowerCase()}-${suffix}@example.test`;
  const owned: OwnedMember = { id: '', email, session: await signInLocalAccount(accounts, email) };
  draft.members.push(owned);
  const member = await post(api, MEMBER_PATH, {
    name: `${draft.name} ${suffix}`,
    email,
    homeLocationId: draft.location?.id,
    athleteId: athleteIdFor(email),
  });
  owned.id = expectSchema(idSchema, member).id;
  return owned;
}

async function createClass(api: StaffApi, draft: Draft, locationId: string): Promise<void> {
  const body: ClassCommand = {
    name: draft.name,
    locationId,
    discipline: DISCIPLINE_GI,
    weekday: dublinTomorrowWeekday(),
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: 1,
    booking: BOOKING_REQUIRED,
    active: true,
  };
  draft.timetableClass = { ...expectSchema(versionedSchema, await post(api, CLASS_PATH, body)), body };
}

async function post(api: StaffApi, path: string, data: object): Promise<unknown> {
  const response = await api.staff.post(path, { headers: api.staffHeaders, data });
  return requireJson(response, `POST ${path}`);
}

/** Cancelling the sessions also cancels the bookings the test left open. */
async function closeOut(contexts: Contexts, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  const attempt = async (action: () => Promise<void>): Promise<void> => {
    try {
      await action();
    } catch (error) {
      problems.push(error);
    }
  };
  try {
    if (draft.staffHeaders) {
      const api: StaffApi = { staff: contexts.staff, staffHeaders: draft.staffHeaders };
      await attempt(() => retireClass(api, draft));
      for (const member of draft.members) await attempt(() => eraseMember(api, member.id));
      await attempt(() => closeLocation(api, draft.location));
    }
    for (const member of draft.members) {
      await attempt(() =>
        removeLocalAccount(contexts.accounts, { email: member.email, token: member.session.accessToken }),
      );
    }
    if (problems.length > 0) throw new AggregateError(problems, 'freed-place teardown failed');
  } finally {
    await contexts.staff.dispose();
    await contexts.accounts.dispose();
  }
}

async function retireClass(api: StaffApi, draft: Draft): Promise<void> {
  const { timetableClass, location } = draft;
  if (!timetableClass || !location) return;
  const path = `${CLASS_PATH}/${timetableClass.id}`;
  const response = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: { ...timetableClass.body, active: false, version: timetableClass.version },
  });
  await requireJson(response, `PUT ${path}`);
  await cancelClassSessions(api, timetableClass.id, location.id);
}

async function eraseMember(api: StaffApi, memberId: string): Promise<void> {
  if (!memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}
