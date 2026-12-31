import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import {
  closeOwnLocation,
  createOwnLocation,
  requireJson,
  type StaffApi,
  versionedSchema,
  waitForFlags,
} from '@api/features/organisation/own-location';

// The records behind the dashboard's figures, at a location only one test uses: members, a class today, a check-in,
// money taken and staff who work there. The app has no page for most of this, so it goes through the staff API.
// Payment and sale records stay: the app has no route that deletes them.

const MEMBER_PATH = '/api/v1/member/admin';
const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const CLASS_PATH = '/api/v1/timetable/admin/class';
const SESSION_PATH = '/api/v1/timetable/admin/session';
const ROLL_CALL_PATH = '/api/v1/attendance/admin/roll-call';
const SALE_PATH = '/api/v1/pos/admin/sale';
const STAFF_PATH = '/api/v1/staff/admin/login';
const FIGURE_PATH = '/api/v1/dashboard/admin/figure';
const ORGANISATION_PATH = '/api/v1/organisation/admin';

const TIME_ZONE = 'Europe/Dublin';
const CURRENCY = 'EUR';
const TOKEN_LENGTH = 12;
const TRIAL_DAYS = 14;
const MONTHLY_PRICE = 4700;
const DROP_IN_PRICE = 1500;
const CLASS_MINUTES = 60;
const CLASS_CAPACITY = 20;
const LATE_MS = 300_000;
const ISO_SUNDAY = 7;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
/** The switches the dashboard's own figures need. */
const DASHBOARD_FLAGS = ['Gym', 'Attendance', 'Dashboard'] as const;

const idSchema = z.looseObject({ id: z.string().min(1) });
const sessionsSchema = z.array(
  z.looseObject({
    id: z.string(),
    classId: z.string(),
    state: z.string(),
    version: z.number(),
    startsAt: z.string(),
  }),
);
const membershipsSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string(), version: z.number(), state: z.string() })),
});
const checkInsSchema = z.array(z.looseObject({ outcome: z.string(), reason: z.string().nullish() }));
const yearEndSchema = z.looseObject({ financialYearEnd: z.object({ month: z.number(), day: z.number() }) });
const figureSchema = z.looseObject({ total: z.number().nullish() });

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];
type Cleanup = () => Promise<void>;
type StaffRole = 'MANAGER' | 'COACH' | 'FRONT_DESK';
type PlanTerms = Readonly<{ kind: string; amount: number; trialDays?: number; period?: string }>;

const FREE: PlanTerms = { kind: 'free', amount: 0 };
const MONTHLY: PlanTerms = { kind: 'recurring', amount: MONTHLY_PRICE, period: 'month' };
const MONTHLY_WITH_TRIAL: PlanTerms = { ...MONTHLY, trialDays: TRIAL_DAYS };
const DROP_IN: PlanTerms = { kind: 'dropIn', amount: DROP_IN_PRICE };

export type GymMember = Readonly<{ id: string; name: string }>;
/** `startsAt` is the session's own start, as an instant. */
export type GymClass = Readonly<{ name: string; sessionId: string; startsAt: Date }>;
/** `startsAt` is a time on the location's clock. */
export type ClassTerms = Readonly<{ startsAt?: string; capacity?: number }>;
/** Amounts are in cents. */
export type PlanPayments = Readonly<{ planName: string; total: number; count: number }>;

/** Creates records at one location and removes them, newest first, with `remove`. */
export class InsightsGym {
  private readonly cleanups: Cleanup[] = [];

  constructor(
    private readonly api: StaffApi,
    readonly locationId: string,
    readonly name: string,
  ) {}

  /** An active member, on a free plan. */
  addActiveMember(): Promise<GymMember> {
    return this.addMemberOn(FREE);
  }

  /** A member whose trial starts today. */
  addTrialMember(): Promise<GymMember> {
    return this.addMemberOn(MONTHLY_WITH_TRIAL);
  }

  /** A member on a monthly plan that renews every month. Returns its price in cents. */
  async addRenewingMember(): Promise<number> {
    await this.addMemberOn(MONTHLY);
    return MONTHLY_PRICE;
  }

  /** A class with a session today, on the location's calendar. */
  async addClassToday({ startsAt = '10:00', capacity = CLASS_CAPACITY }: ClassTerms = {}): Promise<GymClass> {
    const today = locationDate(new Date());
    const body = {
      name: `PW class ${newToken()}`,
      locationId: this.locationId,
      discipline: 'gi',
      weekday: isoWeekday(today),
      startsAt,
      durationMinutes: CLASS_MINUTES,
      capacity,
      booking: 'off',
      active: true,
    };
    const { id, version } = expectSchema(versionedSchema, await this.post(CLASS_PATH, body));
    this.cleanups.push(() => this.put(`${CLASS_PATH}/${id}`, { ...body, active: false, version }));
    const sessions = await this.sessionsFrom(today);
    this.cleanups.push(() => this.cancelSessions(id, today));
    const session = sessions.find(item => item.classId === id && locationDate(new Date(item.startsAt)) === today);
    if (!session) throw new Error(`class ${id} has no session today`);
    return { name: body.name, sessionId: session.id, startsAt: new Date(session.startsAt) };
  }

  /** Marks the member present on the class's roll. Throws unless it is accepted. */
  async checkIn(member: GymMember, gymClass: GymClass, at = new Date()): Promise<void> {
    const results = expectSchema(
      checkInsSchema,
      await this.post(ROLL_CALL_PATH, {
        sessionId: gymClass.sessionId,
        memberIds: [member.id],
        opId: randomUUID(),
        at: at.toISOString(),
      }),
    );
    if (results[0]?.outcome !== 'allowed') throw new Error(`roll call was not accepted: ${JSON.stringify(results)}`);
  }

  /**
   * Checks in that many new members, five minutes after the class starts. A check-in cannot be in the future, so this
   * needs a class that has already begun.
   */
  async fillClass(gymClass: GymClass, count: number): Promise<void> {
    const at = new Date(gymClass.startsAt.getTime() + LATE_MS);
    if (at > new Date()) throw new Error(`the class at ${gymClass.startsAt.toISOString()} has not begun yet`);
    for (let index = 0; index < count; index += 1) await this.checkIn(await this.addActiveMember(), gymClass, at);
  }

  /** Throws unless the organisation's financial year ends on that day. It is one shared setting, so it is only read. */
  async confirmFinancialYearEnd(expected: Readonly<{ month: number; day: number }>): Promise<void> {
    const response = await this.api.staff.get(ORGANISATION_PATH, { headers: this.api.staffHeaders });
    const { financialYearEnd } = expectSchema(yearEndSchema, await requireJson(response, `GET ${ORGANISATION_PATH}`));
    if (financialYearEnd.month !== expected.month || financialYearEnd.day !== expected.day) {
      throw new Error(
        `the financial year ends on ${JSON.stringify(financialYearEnd)}. Set it back at /admin/forecast.`,
      );
    }
  }

  /** Records cash by hand for new members on one monthly plan. Only while Billing is off here. */
  async recordCashPayments(count = 1): Promise<PlanPayments> {
    const plan = await this.addPlan(MONTHLY);
    for (let index = 0; index < count; index += 1) await this.recordCash(plan.id);
    return { planName: plan.name, total: MONTHLY_PRICE * count, count };
  }

  private async recordCash(planId: string): Promise<void> {
    const member = await this.createMember();
    const membershipId = await this.join(member, planId);
    await this.post(`${MEMBER_PATH}/${member.id}/payment`, {
      membershipId,
      amount: MONTHLY_PRICE,
      paidOn: locationDate(new Date()),
      method: 'cash',
    });
  }

  /** Sells a drop-in for cash at the till, and checks that the owner's revenue here is that sale. Returns cents. */
  async takeRevenue(): Promise<number> {
    const member = await this.createMember();
    const { id: planId } = await this.addPlan(DROP_IN);
    const sale = expectSchema(
      idSchema,
      await this.post(SALE_PATH, {
        locationId: this.locationId,
        memberId: member.id,
        lines: [{ kind: DROP_IN.kind, refId: planId, quantity: 1 }],
      }),
    );
    await this.post(`${SALE_PATH}/${sale.id}/cash`);
    const response = await this.api.staff.get(`${FIGURE_PATH}/revenue`, {
      headers: this.api.staffHeaders,
      params: { locationId: this.locationId, currency: CURRENCY },
    });
    const { total } = expectSchema(figureSchema, await requireJson(response, `GET ${FIGURE_PATH}/revenue`));
    if (total !== DROP_IN_PRICE) throw new Error(`revenue here is ${String(total)}, expected ${DROP_IN_PRICE}`);
    return DROP_IN_PRICE;
  }

  /** A new login that works only at this location. Returns its email. */
  async addStaff(role: StaffRole): Promise<string> {
    const token = newToken();
    const email = `pw-staff-${token}@example.test`;
    const login = await this.post(STAFF_PATH, {
      email,
      displayName: `PW staff ${token}`,
      role,
      locationIds: [this.locationId],
    });
    const { id } = expectSchema(idSchema, login);
    this.cleanups.push(async () => {
      const path = `${STAFF_PATH}/${id}`;
      const response = await this.api.staff.delete(path, { headers: this.api.staffHeaders });
      if (!response.ok() && response.status() !== HTTP_NOT_FOUND) {
        throw new Error(`DELETE ${path} → ${response.status()}\n${await response.text()}`);
      }
    });
    return email;
  }

  /** Every step runs even if an earlier one failed. */
  async remove(): Promise<void> {
    const problems: unknown[] = [];
    for (const cleanup of this.cleanups.splice(0).reverse()) {
      try {
        await cleanup();
      } catch (error) {
        problems.push(error);
      }
    }
    if (problems.length > 0) {
      throw new AggregateError(problems, `insights-gym teardown failed\n${problems.map(String).join('\n')}`);
    }
  }

  private async addMemberOn(terms: PlanTerms): Promise<GymMember> {
    const member = await this.createMember();
    await this.join(member, (await this.addPlan(terms)).id);
    return member;
  }

  private async createMember(): Promise<GymMember> {
    const token = newToken();
    const name = `PW ${token}`;
    const body = { name, email: `pw-${token}@example.test`, homeLocationId: this.locationId };
    const { id } = expectSchema(idSchema, await this.post(MEMBER_PATH, body));
    this.cleanups.push(async () => {
      await this.cancelMemberships(id);
      await this.post(`${MEMBER_PATH}/${id}/erase`);
    });
    return { id, name };
  }

  private async addPlan({
    kind,
    amount,
    trialDays = 0,
    period,
  }: PlanTerms): Promise<Readonly<{ id: string; name: string }>> {
    const body = {
      name: `PW plan ${newToken()}`,
      kind,
      locationIds: [this.locationId],
      prices: [{ locationId: this.locationId, amount, currency: CURRENCY }],
      trialDays,
      anyOpenHours: true,
      active: true,
      ...(period ? { period } : {}),
    };
    const { id, version } = expectSchema(versionedSchema, await this.post(PLAN_PATH, body));
    this.cleanups.push(() => this.put(`${PLAN_PATH}/${id}`, { ...body, active: false, version }));
    return { id, name: body.name };
  }

  private async join(member: GymMember, planId: string): Promise<string> {
    const body = { memberId: member.id, planId, soldAtLocationId: this.locationId };
    return expectSchema(idSchema, await this.post(MEMBERSHIP_PATH, body)).id;
  }

  private async cancelMemberships(memberId: string): Promise<void> {
    const response = await this.api.staff.get(MEMBERSHIP_PATH, {
      headers: this.api.staffHeaders,
      params: { memberId },
    });
    const { data } = expectSchema(membershipsSchema, await requireJson(response, `GET ${MEMBERSHIP_PATH}`));
    for (const { id, version, state } of data) {
      if (state === 'trial' || state === 'active') await this.post(`${MEMBERSHIP_PATH}/${id}/cancel`, { version });
    }
  }

  private async sessionsFrom(from: string): Promise<z.infer<typeof sessionsSchema>> {
    const response = await this.api.staff.get(SESSION_PATH, {
      headers: this.api.staffHeaders,
      params: { locationId: this.locationId, from },
    });
    return expectSchema(sessionsSchema, await requireJson(response, `GET ${SESSION_PATH}`));
  }

  /** The week from `from`. Later sessions go with the location, which closes. */
  private async cancelSessions(classId: string, from: string): Promise<void> {
    for (const { id, version, ...session } of await this.sessionsFrom(from)) {
      if (session.classId !== classId || session.state !== 'scheduled') continue;
      const path = `${SESSION_PATH}/${id}/cancel`;
      const response = await this.api.staff.post(path, { headers: this.api.staffHeaders, data: { version } });
      if (!response.ok() && response.status() !== HTTP_CONFLICT) {
        throw new Error(`POST ${path} → ${response.status()}\n${await response.text()}`);
      }
    }
  }

  private async post(path: string, data: object = {}): Promise<unknown> {
    const response = await this.api.staff.post(path, { headers: this.api.staffHeaders, data });
    if (!response.ok()) return requireJson(response, `POST ${path}`);
    const text = await response.text();
    return text === '' ? undefined : (JSON.parse(text) as unknown);
  }

  private async put(path: string, data: object): Promise<void> {
    await requireJson(await this.api.staff.put(path, { headers: this.api.staffHeaders, data }), `PUT ${path}`);
  }
}

/** Runs `use` with a new location of its own, then removes what was made there and closes it. */
export async function withInsightsGym(
  playwright: PlaywrightApi,
  use: (gym: InsightsGym) => Promise<void>,
): Promise<void> {
  const staff = await newLocalApiContext(playwright);
  try {
    const api: StaffApi = { staff, staffHeaders: (await signInLocalOrganiser(staff)).authHeaders };
    const name = `PW ${newToken()}`;
    const location = await createOwnLocation(api, name);
    const gym = new InsightsGym(api, location.id, name);
    try {
      await waitForFlags(staff, location.id, DASHBOARD_FLAGS);
      await use(gym);
    } finally {
      try {
        await gym.remove();
      } finally {
        await closeOwnLocation(api, location);
      }
    }
  } finally {
    await staff.dispose();
  }
}

/** True when the location's date changes within `marginMs`. */
export function isNearLocationMidnight(marginMs: number): boolean {
  return locationDate(new Date(Date.now() + marginMs)) !== locationDate(new Date());
}

function newToken(): string {
  return faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
}

/** Today at the location, `YYYY-MM-DD`. */
export function locationToday(): string {
  return locationDate(new Date());
}

function locationDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(at);
}

/** ISO weekday of a calendar date, Monday first. */
function isoWeekday(date: string): number {
  const sundayBased = new Date(`${date}T12:00:00Z`).getUTCDay();
  return sundayBased === 0 ? ISO_SUNDAY : sundayBased;
}
