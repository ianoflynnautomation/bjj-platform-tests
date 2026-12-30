import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import type { MemberProgress } from '@ui/pages/gym/progress.page';
import { cancelClassSessions, findSessionOn, requireJson, type StaffApi } from './class-sessions';
import { dublinToday, dublinTomorrowWeekday, plusDays } from './full-class';
import { closeLocation, LOCATION_ADDRESS, waitUntilBookingOn } from './late-cancel';
import { CLASS_STARTS_AT as ATTENDED_CLASS_STARTS_AT, createMetStripe, type MetStripeHandle } from './met-stripe';
import { isNearLocationMidnight, MIDNIGHT_MARGIN_MS } from './today-class';

// Everything one member sees in the phone app, at a new location, so the timetable there lists only these classes.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const CLASS_PATH = '/api/v1/timetable/admin/class';
const MY_BOOKING_PATH = '/api/v1/me/booking';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const DISCIPLINE_GI = 'gi';
const BOOKING_REQUIRED = 'required';
/** Another time of day than the attendance class, so the two sessions never read alike. */
const CLASS_STARTS_AT = '14:00';
const CLASS_MINUTES = 60;
const CLASS_CAPACITY = 5;
const CLASSES_FOR_NEXT_STRIPE = 3;
const CLASSES_ATTENDED = 1;
const TOKEN_LENGTH = 12;
const DATE_POLL_MS = 1_000;

const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const bookingSchema = z.object({ state: z.literal('booked') });

type Versioned = z.infer<typeof versionedSchema>;
type ClassCommand = Readonly<Record<string, string | number | boolean>>;
type Draft = {
  name: string;
  staffHeaders?: Readonly<Record<string, string>>;
  location?: Versioned;
  records?: MetStripeHandle;
  bookedClass?: Versioned & { body: ClassCommand };
};
type AccountIdentity = Readonly<{ email: string; authHeaders: Readonly<Record<string, string>> }>;

/** What the member's phone app should show, from the records this creates. */
export type MemberGym = Readonly<{
  planName: string;
  /**
   * Every session the timetable lists at the member's location, in order: today's and tomorrow's. The app reads the
   * seven days from today, so next week's occurrences are outside it.
   */
  timetable: readonly string[];
  /** The booked class and its start, as the app's home words the next booking. */
  nextBooking: string;
  progress: MemberProgress;
}>;

export type MemberGymHandle = Readonly<{
  memberGym: MemberGym;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/**
 * A new location with `account` as its member: a membership, an attended class today, a booked class tomorrow, a rank and
 * a class requirement. Not a seeded record. Removed with `remove`, also after a failed setup.
 */
export async function createMemberGym(playwright: PlaywrightApi, account: AccountIdentity): Promise<MemberGymHandle> {
  // The timetable is this week's, so the date must not change between creating today's class and reading the list.
  await expect
    .poll(isNearLocationMidnight, {
      message: 'the date at the location did not change',
      intervals: [DATE_POLL_MS],
      timeout: MIDNIGHT_MARGIN_MS + DATE_POLL_MS,
    })
    .toBe(false);
  const staff = await newLocalApiContext(playwright);
  const draft: Draft = { name: `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}` };
  try {
    const memberGym = await provision(playwright, { staff, draft, account });
    return { memberGym, remove: () => closeOut(staff, draft) };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'member-gym setup failed');
    }
    throw error;
  }
}

async function provision(
  playwright: PlaywrightApi,
  { staff, draft, account }: Readonly<{ staff: APIRequestContext; draft: Draft; account: AccountIdentity }>,
): Promise<MemberGym> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const location = await staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name: draft.name, address: LOCATION_ADDRESS, timeZone: DUBLIN, currency: CURRENCY_EUR },
  });
  draft.location = expectSchema(versionedSchema, await requireJson(location, `POST ${LOCATION_PATH}`));
  const locationId = draft.location.id;
  await waitUntilBookingOn(staff, locationId);

  draft.records = await createMetStripe(playwright, {
    locationId,
    memberEmail: account.email,
    classesRequired: CLASSES_FOR_NEXT_STRIPE,
    attendances: CLASSES_ATTENDED,
  });
  const { metStripe } = draft.records;
  await metStripe.setClassRequirement();
  await metStripe.recordAttendancesSincePromotion();

  const today = dublinToday();
  const attended = await findSessionOn(api, metStripe.classId, { date: today, timeZone: DUBLIN, locationId });
  if (!attended) throw new Error('the attendance class has no session today');
  await bookTomorrow(api, draft, account);
  const booked = shownTime(plusDays(today, 1), CLASS_STARTS_AT);

  return {
    // `createMetStripe` names the plan after the member.
    planName: metStripe.member.memberName,
    timetable: [shownTime(today, ATTENDED_CLASS_STARTS_AT), booked],
    nextBooking: `${draft.name}. ${booked}`,
    progress: metStripe.progress,
  };
}

/** A class tomorrow that takes bookings, booked by the member as their own app would. */
async function bookTomorrow(api: StaffApi, draft: Draft, account: AccountIdentity): Promise<void> {
  const locationId = draft.location?.id;
  if (!locationId) throw new Error('the location was not created');
  const body: ClassCommand = {
    name: draft.name,
    locationId,
    discipline: DISCIPLINE_GI,
    weekday: dublinTomorrowWeekday(),
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: CLASS_CAPACITY,
    booking: BOOKING_REQUIRED,
    active: true,
  };
  const created = await api.staff.post(CLASS_PATH, { headers: api.staffHeaders, data: body });
  draft.bookedClass = { ...expectSchema(versionedSchema, await requireJson(created, `POST ${CLASS_PATH}`)), body };

  const sessionId = await findSessionOn(api, draft.bookedClass.id, {
    date: plusDays(dublinToday(), 1),
    timeZone: DUBLIN,
    locationId,
  });
  if (!sessionId) throw new Error('the booked class has no session tomorrow');
  const booking = await api.staff.post(MY_BOOKING_PATH, {
    headers: { ...account.authHeaders },
    data: { sessionId },
  });
  expectSchema(bookingSchema, await requireJson(booking, `POST ${MY_BOOKING_PATH}`));
}

/** A `YYYY-MM-DD` day and a time on the location's clock, as the phone app writes them: "1 June 2026, 10:00". */
function shownTime(day: string, time: string): string {
  const date = new Intl.DateTimeFormat('en-IE', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${day}T00:00:00Z`));
  return `${date}, ${time}`;
}

/** Cancelling the booked class's sessions also cancels the booking. The member's records go before the location. */
async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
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
      const api: StaffApi = { staff, staffHeaders: draft.staffHeaders };
      await attempt(() => retireBookedClass(api, draft));
      await attempt(async () => draft.records?.remove());
      await attempt(() => closeLocation(api, draft.location));
    }
    if (problems.length > 0) throw new AggregateError(problems, 'member-gym teardown failed');
  } finally {
    await staff.dispose();
  }
}

async function retireBookedClass(api: StaffApi, draft: Draft): Promise<void> {
  const { bookedClass, location } = draft;
  if (!bookedClass || !location) return;
  const path = `${CLASS_PATH}/${bookedClass.id}`;
  const response = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: { ...bookedClass.body, active: false, version: bookedClass.version },
  });
  await requireJson(response, `PUT ${path}`);
  await cancelClassSessions(api, bookedClass.id, location.id);
}
