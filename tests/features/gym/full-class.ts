import { createHash } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { APIRequestContext, APIResponse, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import {
  expectSchema,
  newLocalApiContext,
  removeLocalAccount,
  signInLocalAccount,
  signInLocalOrganiser,
  type LocalSession,
} from '@api/support';
import { SEEDED_GYM_LOCATION } from './seeded';

const CLASS_ADMIN_PATH = '/api/v1/timetable/admin/class';
const SESSION_ADMIN_PATH = '/api/v1/timetable/admin/session';
const MEMBER_ADMIN_PATH = '/api/v1/member/admin';
const MY_BOOKING_PATH = '/api/v1/me/booking';

const DUBLIN = 'Europe/Dublin';
const ACCOUNT_SUBJECT_PREFIX = 'local-account:';
const DISCIPLINE_GI = 'gi';
const BOOKING_REQUIRED = 'required';
const CLASS_STARTS_AT = '10:00';
const SESSION_SCHEDULED = 'scheduled';
const BOOKED = 'booked';
const WAITLISTED = 'waitlisted';
const OPEN_BOOKING = new Set([BOOKED, WAITLISTED]);

const TOKEN_LENGTH = 12;
const CLASS_MINUTES = 60;
const DAYS_IN_WEEK = 7;
const ISO_SUNDAY = 7;
const SESSION_WEEKS = 8;
const NOON_UTC_HOUR = 12;
const ISO_DATE_LENGTH = 10;
const RELEASE_PASSES = 2;

const classSchema = z.object({ id: z.string().min(1), version: z.number() });
const memberSchema = z.object({ id: z.string().min(1) });
const sessionSchema = z.object({
  id: z.string(),
  classId: z.string(),
  state: z.string(),
  version: z.number(),
  startsAt: z.string(),
});
const bookingSchema = z.object({ id: z.string(), state: z.string() });
const sessionListSchema = z.array(sessionSchema);
const bookingListSchema = z.array(bookingSchema);

type SessionRow = z.infer<typeof sessionSchema>;
type ClassCommand = Readonly<{
  name: string;
  locationId: string;
  discipline: string;
  weekday: number;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  booking: string;
  active: boolean;
}>;
type OwnedMember = { id: string; email: string; session: LocalSession };
type Contexts = { staff: APIRequestContext; accounts: APIRequestContext };
type StaffApi = Contexts & { staffHeaders: Readonly<Record<string, string>> };
type PartialClass = {
  className: string;
  staffHeaders?: Readonly<Record<string, string>>;
  classId?: string;
  version?: number;
  body?: ClassCommand;
  members: OwnedMember[];
};

/** The class this test created, and the two members who use it. */
export type FullClass = Readonly<{
  className: string;
  first: LocalSession;
  second: LocalSession;
}>;

export type FullClassHandle = Readonly<{
  fullClass: FullClass;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** A class with one place at BJJ Éire, plus the two members. Removed again with `remove`, including on setup failure. */
export async function createFullClass(playwright: PlaywrightApi): Promise<FullClassHandle> {
  const staff = await newLocalApiContext(playwright);
  let accounts: APIRequestContext;
  try {
    accounts = await newLocalApiContext(playwright);
  } catch (error) {
    await staff.dispose();
    throw error;
  }
  const contexts: Contexts = { staff, accounts };
  const draft: PartialClass = { className: '', members: [] };
  try {
    await provision(contexts, draft);
    return {
      fullClass: {
        className: draft.className,
        first: requiredMember(draft.members, 0).session,
        second: requiredMember(draft.members, 1).session,
      },
      remove: () => closeOut(contexts, draft),
    };
  } catch (error) {
    try {
      await closeOut(contexts, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'gym class setup failed');
    }
    throw error;
  }
}

async function provision(contexts: Contexts, draft: PartialClass): Promise<void> {
  const organiser = await signInLocalOrganiser(contexts.staff);
  const api: StaffApi = { ...contexts, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  draft.className = `PW ${token}`;
  const body = classCommand(draft.className, dublinTomorrowWeekday());
  draft.body = body;
  await ownMember(api, draft, token, 'a');
  await ownMember(api, draft, token, 'b');
  const created = await createClass(api, body);
  draft.classId = created.id;
  draft.version = created.version;
  await ensureUpcoming(api, created.id, draft.className);
}

function classCommand(name: string, weekday: number): ClassCommand {
  return {
    name,
    locationId: SEEDED_GYM_LOCATION.id,
    discipline: DISCIPLINE_GI,
    weekday,
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: 1,
    booking: BOOKING_REQUIRED,
    active: true,
  };
}

async function ownMember(api: StaffApi, draft: PartialClass, token: string, suffix: string): Promise<void> {
  const email = `pw-${token}-${suffix}@example.test`;
  const session = await signInLocalAccount(api.accounts, email);
  const owned: OwnedMember = { id: '', email, session };
  draft.members.push(owned);
  const member = await createMember(api, `PW ${token} ${suffix}`, email);
  owned.id = member.id;
}

async function createMember(api: StaffApi, name: string, email: string): Promise<{ id: string }> {
  const response = await api.staff.post(MEMBER_ADMIN_PATH, {
    headers: api.staffHeaders,
    data: { name, email, homeLocationId: SEEDED_GYM_LOCATION.id, athleteId: athleteIdFor(email) },
  });
  return expectSchema(memberSchema, await requireJson(response, `POST ${MEMBER_ADMIN_PATH}`));
}

function athleteIdFor(email: string): string {
  const hex = createHash('sha256').update(email.toLowerCase()).digest('hex');
  return `${ACCOUNT_SUBJECT_PREFIX}${hex}`;
}

async function createClass(api: StaffApi, body: ClassCommand): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(CLASS_ADMIN_PATH, { headers: api.staffHeaders, data: body });
  return expectSchema(classSchema, await requireJson(response, `POST ${CLASS_ADMIN_PATH}`));
}

async function ensureUpcoming(api: StaffApi, classId: string, className: string): Promise<void> {
  const sessions = await listSessions(api, dublinToday());
  const upcoming = sessions.filter(
    session =>
      session.classId === classId && session.state === SESSION_SCHEDULED && Date.parse(session.startsAt) > Date.now(),
  );
  if (upcoming.length === 0) throw new Error(`${className} has no upcoming session in the bookable week`);
}

async function closeOut(contexts: Contexts, draft: PartialClass): Promise<void> {
  const problems: unknown[] = [];
  try {
    await attempt(() => releaseBookings(contexts.accounts, draft.members), problems);
    await attempt(() => retireStaffRecords(contexts, draft), problems);
    await attempt(() => removeAccounts(contexts.accounts, draft.members), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'gym class teardown failed');
  } finally {
    await contexts.staff.dispose();
    await contexts.accounts.dispose();
  }
}

async function retireStaffRecords(contexts: Contexts, draft: PartialClass): Promise<void> {
  const headers = draft.staffHeaders;
  if (!headers) return;
  const api: StaffApi = { ...contexts, staffHeaders: headers };
  const { classId, body, version } = draft;
  if (classId && body && version !== undefined) {
    await deactivateClass(api, classId, body, version);
    await cancelClassSessions(api, classId);
  }
  await eraseMembers(api, draft.members);
}

async function deactivateClass(api: StaffApi, classId: string, body: ClassCommand, version: number): Promise<void> {
  const response = await api.staff.put(`${CLASS_ADMIN_PATH}/${classId}`, {
    headers: api.staffHeaders,
    data: { ...body, active: false, version },
  });
  await requireJson(response, `PUT ${CLASS_ADMIN_PATH}/${classId}`);
}

async function cancelClassSessions(api: StaffApi, classId: string): Promise<void> {
  let from = dublinToday();
  for (let week = 0; week < SESSION_WEEKS; week += 1) {
    const sessions = await listSessions(api, from);
    for (const session of sessions) {
      if (session.classId !== classId || session.state !== SESSION_SCHEDULED) continue;
      await cancelSession(api, session);
    }
    from = plusDays(from, DAYS_IN_WEEK);
  }
}

async function listSessions(api: StaffApi, from: string): Promise<SessionRow[]> {
  const params = new URLSearchParams({ locationId: SEEDED_GYM_LOCATION.id, from });
  const response = await api.staff.get(`${SESSION_ADMIN_PATH}?${params.toString()}`, { headers: api.staffHeaders });
  return expectSchema(sessionListSchema, await requireJson(response, `GET ${SESSION_ADMIN_PATH}`));
}

async function cancelSession(api: StaffApi, session: SessionRow): Promise<void> {
  const response = await api.staff.post(`${SESSION_ADMIN_PATH}/${session.id}/cancel`, {
    headers: api.staffHeaders,
    data: { version: session.version },
  });
  if (response.ok() || response.status() === 404 || response.status() === 409) return;
  throw new Error(`POST cancel ${session.id} → ${response.status()}\n${await response.text()}`);
}

async function eraseMembers(api: StaffApi, members: readonly OwnedMember[]): Promise<void> {
  for (const member of members) {
    if (!member.id) continue;
    const response = await api.staff.post(`${MEMBER_ADMIN_PATH}/${member.id}/erase`, { headers: api.staffHeaders });
    if (response.ok() || response.status() === 404) continue;
    throw new Error(`POST erase ${member.id} → ${response.status()}\n${await response.text()}`);
  }
}

async function releaseBookings(accounts: APIRequestContext, members: readonly OwnedMember[]): Promise<void> {
  for (const member of members) await releaseMemberBookings(accounts, member);
}

async function releaseMemberBookings(accounts: APIRequestContext, member: OwnedMember): Promise<void> {
  for (let pass = 0; pass < RELEASE_PASSES; pass += 1) {
    const open = await openBookings(accounts, member);
    if (open.length === 0) return;
    const waiting = open.filter(row => row.state === WAITLISTED);
    const holding = open.filter(row => row.state === BOOKED);
    for (const row of [...waiting, ...holding]) await cancelBooking(accounts, member, row.id);
  }
  const left = await openBookings(accounts, member);
  if (left.length > 0) {
    throw new Error(`bookings still open for ${member.email}: ${left.map(row => row.id).join(', ')}`);
  }
}

async function openBookings(
  accounts: APIRequestContext,
  member: OwnedMember,
): Promise<{ id: string; state: string }[]> {
  const response = await accounts.get(MY_BOOKING_PATH, { headers: bearer(member.session.accessToken) });
  const rows = expectSchema(bookingListSchema, await requireJson(response, `GET ${MY_BOOKING_PATH}`));
  return rows.filter(row => OPEN_BOOKING.has(row.state));
}

async function cancelBooking(accounts: APIRequestContext, member: OwnedMember, bookingId: string): Promise<void> {
  const response = await accounts.delete(`${MY_BOOKING_PATH}/${bookingId}`, {
    headers: bearer(member.session.accessToken),
  });
  if (response.ok() || response.status() === 404 || response.status() === 409) return;
  throw new Error(`DELETE ${MY_BOOKING_PATH}/${bookingId} → ${response.status()}\n${await response.text()}`);
}

async function removeAccounts(accounts: APIRequestContext, members: readonly OwnedMember[]): Promise<void> {
  for (const member of members) {
    await removeLocalAccount(accounts, { email: member.email, token: member.session.accessToken });
  }
}

function bearer(token: string): { authorization: string } {
  return { authorization: `Bearer ${token}` };
}

async function requireJson(response: APIResponse, label: string): Promise<unknown> {
  if (!response.ok()) throw new Error(`${label} → ${response.status()}\n${await response.text()}`);
  return response.json() as unknown;
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}

function requiredMember(members: readonly OwnedMember[], index: number): OwnedMember {
  const member = members[index];
  if (!member) throw new Error(`gym class is missing member ${index + 1}`);
  return member;
}

export function dublinTomorrowWeekday(): number {
  const today = dublinCalendar(new Date());
  const tomorrowNoon = new Date(Date.UTC(today.year, today.month - 1, today.day + 1, NOON_UTC_HOUR));
  const sundayBased = tomorrowNoon.getUTCDay();
  return sundayBased === 0 ? ISO_SUNDAY : sundayBased;
}

export function dublinToday(): string {
  const today = dublinCalendar(new Date());
  return isoDate(today.year, today.month, today.day);
}

function dublinCalendar(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DUBLIN,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return { year: datePart(parts, 'year'), month: datePart(parts, 'month'), day: datePart(parts, 'day') };
}

function datePart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  const value = parts.find(item => item.type === type)?.value;
  if (!value) throw new Error(`Dublin date has no ${type}`);
  return Number(value);
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function plusDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(item => Number(item));
  if (year === undefined || month === undefined || day === undefined || Number.isNaN(year)) {
    throw new Error(`bad date ${iso}`);
  }
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, ISO_DATE_LENGTH);
}
