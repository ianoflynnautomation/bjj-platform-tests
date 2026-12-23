import type { Browser, BrowserContext, PlaywrightWorkerArgs } from '@playwright/test';
import { newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { type FeatureFlagOverrides, stubFeatureFlags } from '@ui/fixtures/feature-flags.fixture';
import { GymAccessLogPage } from '@ui/pages/gym/access-log.page';
import { GymAttendancePage } from '@ui/pages/gym/attendance.page';
import { GymKioskPage } from '@ui/pages/gym/kiosk.page';
import { GymMemberPage } from '@ui/pages/gym/member.page';
import { createCoachLogin } from './coach-login';
import { SEEDED_GYM_LOCATION } from './seeded';

// The tablet and the owner's desk are their own browsers: neither shares the member's session.

const POINT_PATH = '/api/v1/attendance/admin/point';

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

type Stack = Readonly<{
  browser: Browser;
  playwright: PlaywrightApi;
  flags: FeatureFlagOverrides;
}>;

/** Pairs a new browser as a tablet at BJJ Éire, lends it to `use`, then revokes it. */
export async function useFrontDeskTablet(
  stack: Stack,
  tabletName: string,
  use: (tablet: GymKioskPage) => Promise<void>,
): Promise<void> {
  const context = await stack.browser.newContext();
  let pointId: string | undefined;
  try {
    const tablet = new GymKioskPage(await signedInPage(context, stack.flags));
    await tablet.open();
    pointId = await tablet.pair(SEEDED_GYM_LOCATION.name, tabletName);
    await tablet.waitUntilReady();
    await use(tablet);
  } finally {
    try {
      await context.close();
    } finally {
      if (pointId) await revoke(stack.playwright, pointId);
    }
  }
}

/** A browser the owner is signed in on, to read the access log. */
export async function useOwnerAccessLog(
  stack: Pick<Stack, 'browser' | 'flags'>,
  use: (accessLog: GymAccessLogPage) => Promise<void>,
): Promise<void> {
  const context = await stack.browser.newContext();
  try {
    await use(new GymAccessLogPage(await signedInPage(context, stack.flags)));
  } finally {
    await context.close();
  }
}

/** The class list and a member's profile, on the owner's browser. */
export type OwnerAttendance = Readonly<{ classList: GymAttendancePage; member: GymMemberPage }>;

/** A browser the owner is signed in on, to read attendance. */
export async function useOwnerAttendance(
  stack: Pick<Stack, 'browser' | 'flags'>,
  use: (attendance: OwnerAttendance) => Promise<void>,
): Promise<void> {
  const context = await stack.browser.newContext();
  try {
    const page = await signedInPage(context, stack.flags);
    await use({ classList: new GymAttendancePage(page), member: new GymMemberPage(page) });
  } finally {
    await context.close();
  }
}

/** The class list in another browser, signed in as a new coach at BJJ Éire. The login is removed after `use`. */
export async function useCoachAttendance(
  stack: Stack,
  use: (classList: GymAttendancePage) => Promise<void>,
): Promise<void> {
  const coach = await createCoachLogin(stack.playwright, SEEDED_GYM_LOCATION.id);
  try {
    const context = await stack.browser.newContext();
    try {
      await use(new GymAttendancePage(await signedInPage(context, stack.flags, coach.email)));
    } finally {
      await context.close();
    }
  } finally {
    await coach.remove();
  }
}

/** Signs the browser in as the owner, or as the staff login `email` names. */
async function signedInPage(context: BrowserContext, flags: FeatureFlagOverrides, email?: string) {
  await signInLocalOrganiser(context.request, email);
  const page = await context.newPage();
  await stubFeatureFlags(page, flags);
  return page;
}

async function revoke(playwright: PlaywrightApi, pointId: string): Promise<void> {
  const staff = await newLocalApiContext(playwright);
  try {
    const organiser = await signInLocalOrganiser(staff);
    const response = await staff.post(`${POINT_PATH}/${pointId}/revoke`, { headers: organiser.authHeaders });
    if (response.ok() || response.status() === 404) return;
    throw new Error(`POST revoke ${pointId} → ${response.status()}\n${await response.text()}`);
  } finally {
    await staff.dispose();
  }
}
