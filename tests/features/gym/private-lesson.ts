import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import {
  expectSchema,
  newLocalApiContext,
  removeLocalAccount,
  signInLocalAccount,
  type LocalSession,
} from '@api/support';
import type { BillingOffLocation } from '@api/features/organisation/billing-off-location';
import { requireJson } from './class-sessions';
import { dublinToday } from './full-class';
import { athleteIdFor } from './met-stripe';
import { createCoach, removeCoach } from './same-rank';

// A private-lesson time a new coach offers at a location with Billing off, and a new member who can book it. The time
// has a price, so the lesson is one there is something to pay for. It starts two weeks ahead at a fixed time of day.
// The booking is cancelled, which voids any invoice, and the time removed before the member and the coach are.
//
// The member pays for themself. The app invoices a lesson only for a member with a payer, so without one the lesson
// would read "to pay" whether Billing were on or off. No payment method is saved, so nothing is ever charged. The API
// has no way to remove a payer, so each run leaves one.

const MEMBER_PATH = '/api/v1/member/admin';
const PAYER_PATH = '/api/v1/member/admin/payer';
const SLOT_PATH = '/api/v1/booking/admin/private-slot';
const BOOKING_CANCEL_PATH = '/api/v1/booking/admin';
const MY_BOOKING_PATH = '/api/v1/me/booking';

const DUBLIN = 'Europe/Dublin';
const DAYS_AHEAD = 14;
const DAY_MS = 86_400_000;
const ISO_DATE_LENGTH = 'YYYY-MM-DD'.length;
const STARTS_AT_UTC = '12:00:00';
const LESSON_MINUTES = 60;
const LESSON_PRICE = 4000;
const BOOKING_BOOKED = 'booked';
const PAYMENT_INVOICED = 'invoiced';
const TOKEN_LENGTH = 12;

const idSchema = z.object({ id: z.string().min(1) });
const myBookingsSchema = z.array(
  z.looseObject({ id: z.string(), privateSlotId: z.string().nullish(), state: z.string() }),
);
const cancelledSchema = z.looseObject({ payment: z.string().nullish() });
const memberSchema = z.looseObject({
  id: z.string().min(1),
  payerId: z.string().nullish(),
  athleteId: z.string().nullish(),
  version: z.number(),
});

type Draft = {
  memberName: string;
  memberEmail: string;
  coachName: string;
  coachEmail: string;
  startsAt: Date;
  session?: LocalSession;
  memberId?: string;
  coachId?: string;
  slotId?: string;
};

export type PrivateLesson = Readonly<{
  memberName: string;
  memberEmail: string;
  coachName: string;
  coachEmail: string;
  /** The offered start as My bookings writes it: "13 January 2027, 12:00". */
  shownStart: string;
  /** The offered start as booking's mail writes it: "Wednesday 13 January at 12:00". */
  mailedStart: string;
  /** Creates the coach and their time, and the member with a local account. Gives back the member's session. */
  offerTime: () => Promise<LocalSession>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** The records are removed with `location`, after Billing is back on. */
export async function createPrivateLesson(
  playwright: PlaywrightApi,
  location: BillingOffLocation,
): Promise<PrivateLesson> {
  const accounts = await newLocalApiContext(playwright);
  const draft = blankDraft();
  location.afterRestore(() => removeLesson(accounts, location, draft));
  return {
    memberName: draft.memberName,
    memberEmail: draft.memberEmail,
    coachName: draft.coachName,
    coachEmail: draft.coachEmail,
    shownStart: shownStart(draft.startsAt),
    mailedStart: mailedStart(draft.startsAt),
    offerTime: () => offerTime(accounts, location, draft),
  };
}

function blankDraft(): Draft {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  const day = new Date(Date.parse(`${dublinToday()}T00:00:00Z`) + DAYS_AHEAD * DAY_MS)
    .toISOString()
    .slice(0, ISO_DATE_LENGTH);
  return {
    memberName: `PW ${token}`,
    memberEmail: `pw-${token}@example.test`,
    coachName: `PW coach ${token}`,
    coachEmail: `pw-coach-${token}@example.test`,
    startsAt: new Date(`${day}T${STARTS_AT_UTC}Z`),
  };
}

function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const format = new Intl.DateTimeFormat('en-IE', { ...options, timeZone: DUBLIN, hourCycle: 'h23' });
  return Object.fromEntries(format.formatToParts(date).map(part => [part.type, part.value]));
}

function shownStart(date: Date): string {
  const { day, month, year, hour, minute } = parts(date, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day} ${month} ${year}, ${hour}:${minute}`;
}

function mailedStart(date: Date): string {
  const { weekday, day, month, hour, minute } = parts(date, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${weekday} ${day} ${month} at ${hour}:${minute}`;
}

async function offerTime(
  accounts: APIRequestContext,
  location: BillingOffLocation,
  draft: Draft,
): Promise<LocalSession> {
  const { api, locationId } = location;
  const coach = await createCoach(api, draft, locationId);
  draft.coachId = coach.id;
  const session = await signInLocalAccount(accounts, draft.memberEmail);
  draft.session = session;
  await addMemberWhoPays(location, draft);
  const slot = await api.staff.post(SLOT_PATH, {
    headers: api.staffHeaders,
    data: {
      locationId,
      coachId: coach.id,
      startsAt: draft.startsAt.toISOString(),
      durationMinutes: LESSON_MINUTES,
      price: LESSON_PRICE,
    },
  });
  draft.slotId = expectSchema(idSchema, await requireJson(slot, `POST ${SLOT_PATH}`)).id;
  return session;
}

/** A new payer is not linked to anyone until the member is saved with its id, so that is read back. */
async function addMemberWhoPays({ api, locationId }: BillingOffLocation, draft: Draft): Promise<void> {
  const command = {
    name: draft.memberName,
    email: draft.memberEmail,
    homeLocationId: locationId,
    athleteId: athleteIdFor(draft.memberEmail),
  };
  const created = await api.staff.post(MEMBER_PATH, { headers: api.staffHeaders, data: command });
  const member = expectSchema(memberSchema, await requireJson(created, `POST ${MEMBER_PATH}`));
  draft.memberId = member.id;
  const payer = await api.staff.post(PAYER_PATH, {
    headers: api.staffHeaders,
    data: { memberId: member.id, name: draft.memberName, email: draft.memberEmail, memberIds: [member.id] },
  });
  const payerId = expectSchema(idSchema, await requireJson(payer, `POST ${PAYER_PATH}`)).id;
  const path = `${MEMBER_PATH}/${member.id}`;
  const linked = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: { ...command, payerId, version: member.version },
  });
  await requireJson(linked, `PUT ${path}`);
  const read = await api.staff.get(path, { headers: api.staffHeaders });
  const stored = expectSchema(memberSchema, await requireJson(read, `GET ${path}`));
  if (stored.payerId !== payerId || stored.athleteId !== command.athleteId) {
    throw new Error(`member ${member.id} is not linked to payer ${payerId} and their account`);
  }
}

/** Each step runs even if an earlier one failed. */
async function removeLesson(accounts: APIRequestContext, location: BillingOffLocation, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  const steps = [
    () => cancelBooking(accounts, location, draft),
    () => removeSlot(location, draft),
    () => eraseMember(location, draft),
    () => removeCoach(location.api, draft.coachId),
    () => removeAccount(accounts, draft),
  ];
  try {
    for (const step of steps) {
      try {
        await step();
      } catch (error) {
        problems.push(error);
      }
    }
    if (problems.length > 0) {
      throw new AggregateError(problems, `private-lesson teardown failed\n${problems.map(String).join('\n')}`);
    }
  } finally {
    await accounts.dispose();
  }
}

/** A booked time cannot be removed, so the booking is cancelled first. Staff cancelling is never late. */
async function cancelBooking(
  accounts: APIRequestContext,
  { api }: BillingOffLocation,
  { session, slotId }: Draft,
): Promise<void> {
  if (!session || !slotId) return;
  const listed = await accounts.get(MY_BOOKING_PATH, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  const bookings = expectSchema(myBookingsSchema, await requireJson(listed, `GET ${MY_BOOKING_PATH}`));
  for (const booking of bookings.filter(item => item.privateSlotId === slotId && item.state === BOOKING_BOOKED)) {
    const path = `${BOOKING_CANCEL_PATH}/${booking.id}/cancel`;
    const response = await api.staff.post(path, { headers: api.staffHeaders });
    const cancelled = expectSchema(cancelledSchema, await requireJson(response, `POST ${path}`));
    if (cancelled.payment === PAYMENT_INVOICED) throw new Error(`booking ${booking.id} still has a live invoice`);
  }
}

async function removeSlot({ api }: BillingOffLocation, { slotId }: Draft): Promise<void> {
  if (!slotId) return;
  const path = `${SLOT_PATH}/${slotId}`;
  const response = await api.staff.delete(path, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`DELETE ${path} → ${response.status()}\n${await response.text()}`);
}

async function eraseMember({ api }: BillingOffLocation, { memberId }: Draft): Promise<void> {
  if (!memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}

async function removeAccount(accounts: APIRequestContext, { session, memberEmail }: Draft): Promise<void> {
  if (!session) return;
  await removeLocalAccount(accounts, { email: memberEmail, token: session.accessToken });
}
