import { devices, type PlaywrightTestOptions, type PlaywrightWorkerOptions, type Project } from '@playwright/test';
import { env } from '@shared/config/env';
import { readEnvFlag } from '@shared/config/process-env';
import { isRemoteProfile } from '@shared/config/profile-defaults';
import { BILLING_OFF_TAG, COMMON_GREP_INVERT, DESKTOP_VIEWPORT, STRIPE_PAID_TAG } from '@shared/config/playwright';

export const STORAGE_STATE_PATH = 'playwright/.auth/ui-user.json';

const UI_SETUP_TEST_MATCH = /.*\/auth\.setup\.ts$/;
const UI_TEST_MATCH = /.*\.ui\.acceptance\.spec\.ts$/;
const SNAPSHOT_TEST_MATCH = /.*\.snapshot\.acceptance\.spec\.ts$/;
const A11Y_TEST_MATCH = /.*\.a11y\.acceptance\.spec\.ts$/;
const AGENT_SEED_TEST_MATCH = /.*\/agents\/(seed|explore)\.spec\.ts$/;
const PERF_TEST_MATCH = /.*\.perf\.acceptance\.spec\.ts$/;
const SMOKE_TAG = /@smoke/;
const WIDE_TAGS_GREP = /@layout|@wide/;
const MOBILE_TAGS_GREP = /@smoke|@mobile/;
const MOBILE_TAG = /@mobile/;
const THEME_TAG = /@theme/;
/**
 * Desktop tests that sign in staff locally. The staff refresh cookie is always `Secure`, and WebKit does not keep a
 * `Secure` cookie from `http://localhost`, so they can only fail there. The local sign-in exists on no HTTPS environment.
 */
const DESKTOP_LOCAL_SIGN_IN = /(?=.*@desktop)(?=.*@local-sign-in)/;
/** The admin's phone tests sign in staff too. A phone test that signs in an account or a member keeps no such cookie and stays. */
const MOBILE_STAFF_SIGN_IN = /(?=.*@admin)(?=.*@mobile)(?=.*@local-sign-in)/;

export const STRIPE_PAID_UI_PROJECT = 'chromium-desktop-stripe';
export const BILLING_OFF_UI_PROJECT = 'chromium-desktop-billing-off';

const WIDE_VIEWPORT = { width: 1728, height: 1117 };

const CHROMIUM_LAUNCH_OPTIONS = { args: ['--disable-dev-shm-usage'] };
const CHROMIUM_DESKTOP_DEVICE = { ...devices['Desktop Chrome'], launchOptions: CHROMIUM_LAUNCH_OPTIONS };
const CHROMIUM_GALAXY_DEVICE = { ...devices['Galaxy S24'], launchOptions: CHROMIUM_LAUNCH_OPTIONS };

type UiUse = NonNullable<Project<PlaywrightTestOptions, PlaywrightWorkerOptions>['use']>;

/**
 * A project's `grepInvert` REPLACES the config-level one rather than adding to
 * it — verified by dropping `QUARANTINE_TAG` from one project, which promptly
 * ran a `@quarantine` test. So every project that filters has to restate the
 * common exclusions (quarantine, the BJJ Éire competitions set the environment cannot run), and this helper is the only way to write it.
 *
 * Projects with no `grepInvert` of their own (snapshots, a11y, mobile) inherit
 * the config-level filter and stay quarantine-free without it.
 */
function excluding(...tags: RegExp[]): RegExp[] {
  return [...tags, ...COMMON_GREP_INVERT];
}

type AuthContext = {
  readonly configured: boolean;
  readonly dependencies: string[];
  readonly use: UiUse;
};

function resolveAuthContext(): AuthContext {
  const reusePath = env.uiTestUser.storageStatePath;
  if (reusePath) {
    return { configured: false, dependencies: [], use: { storageState: reusePath } };
  }
  const configured = env.uiTestUser.entraEnabled && !!env.uiTestUser.username && !!env.uiTestUser.password;
  return {
    configured,
    dependencies: configured ? ['setup'] : [],
    use: configured ? { storageState: STORAGE_STATE_PATH } : {},
  };
}

function desktopUse(ctx: AuthContext, device: UiUse, overrides: UiUse = {}): UiUse {
  return { ...device, viewport: DESKTOP_VIEWPORT, ...overrides, ...ctx.use };
}

function mobileUse(ctx: AuthContext, device: UiUse): UiUse {
  return { ...device, ...ctx.use };
}

function desktopProjects(ctx: AuthContext): Project[] {
  return [
    {
      name: 'chromium-desktop',
      testMatch: UI_TEST_MATCH,
      grepInvert: excluding(MOBILE_TAG, STRIPE_PAID_TAG),
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
    {
      // The API allows three unpaid orders per client address and every worker shares one, so the tests that start an
      // order (`@stripe-paid`) run here, one at a time, and nowhere else.
      name: STRIPE_PAID_UI_PROJECT,
      testMatch: UI_TEST_MATCH,
      grep: STRIPE_PAID_TAG,
      grepInvert: excluding(MOBILE_TAG),
      workers: 1,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
    {
      name: 'snapshots',
      testMatch: SNAPSHOT_TEST_MATCH,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
    {
      name: 'a11y',
      testMatch: A11Y_TEST_MATCH,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
    {
      name: 'firefox-desktop',
      testMatch: UI_TEST_MATCH,
      grep: SMOKE_TAG,
      grepInvert: excluding(MOBILE_TAG),
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, devices['Desktop Firefox']),
    },
    {
      name: 'webkit-desktop',
      testMatch: UI_TEST_MATCH,
      grep: SMOKE_TAG,
      grepInvert: excluding(MOBILE_TAG, DESKTOP_LOCAL_SIGN_IN),
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, devices['Desktop Safari']),
    },
    {
      name: 'chromium-wide',
      testMatch: UI_TEST_MATCH,
      grep: WIDE_TAGS_GREP,
      grepInvert: excluding(MOBILE_TAG),
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE, { viewport: WIDE_VIEWPORT }),
    },
  ];
}

function lightProjects(ctx: AuthContext): Project[] {
  return [
    {
      name: 'chromium-desktop-light',
      testMatch: UI_TEST_MATCH,
      grep: SMOKE_TAG,
      grepInvert: excluding(MOBILE_TAG, THEME_TAG),
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE, { colorScheme: 'light' }),
    },
    {
      name: 'a11y-light',
      testMatch: A11Y_TEST_MATCH,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE, { colorScheme: 'light' }),
    },
  ];
}

function mobileProjects(ctx: AuthContext): Project[] {
  return [
    {
      name: 'mobile-iphone',
      testMatch: UI_TEST_MATCH,
      grep: MOBILE_TAGS_GREP,
      grepInvert: excluding(DESKTOP_LOCAL_SIGN_IN, MOBILE_STAFF_SIGN_IN),
      dependencies: ctx.dependencies,
      use: mobileUse(ctx, devices['iPhone 16']),
    },
    {
      name: 'mobile-galaxy',
      testMatch: UI_TEST_MATCH,
      grep: MOBILE_TAGS_GREP,
      dependencies: ctx.dependencies,
      use: mobileUse(ctx, CHROMIUM_GALAXY_DEVICE),
    },
  ];
}

/**
 * The seed the Playwright test agents (planner, generator, healer) start every
 * browser session from. It exists only when the `playwright-test` MCP server
 * sets `PW_AGENT_SEED` (see `.mcp.json`), so suite and CI runs never see it.
 */
function agentSeedProjects(ctx: AuthContext): Project[] {
  if (!readEnvFlag('PW_AGENT_SEED', false)) return [];
  return [
    {
      name: 'agent-seed',
      testMatch: AGENT_SEED_TEST_MATCH,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
  ];
}

/**
 * Boot-performance budgets (`*.perf.acceptance.spec.ts`). Opt-in with `PW_PERF` and run with
 * one worker (`npm run test:perf`): timings measured under parallel load are noise.
 */
function perfProjects(ctx: AuthContext): Project[] {
  if (!readEnvFlag('PW_PERF', false)) return [];
  return [
    {
      name: 'perf',
      testMatch: PERF_TEST_MATCH,
      fullyParallel: false,
      retries: 0,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
  ];
}

/** True when only the Billing-off tests may run. */
export function isBillingOffRun(): boolean {
  return readEnvFlag('PW_BILLING_OFF', false);
}

/**
 * Tests that narrow the organisation's Billing switch (`@billing-off`). Opt-in with `PW_BILLING_OFF`, one worker, and
 * nothing else may run against the stack meanwhile (`npm run test:billing-off`). Never a shared remote environment.
 * While the variable is set, `createUiProjects` and the acceptance config leave every other test project out.
 */
function billingOffProjects(ctx: AuthContext): Project[] {
  if (isRemoteProfile(env.profile)) {
    throw new Error(
      `PW_BILLING_OFF changes the organisation's Billing switch, so it never runs against APP_ENV=${env.profile}.`,
    );
  }
  return [
    {
      name: BILLING_OFF_UI_PROJECT,
      testMatch: UI_TEST_MATCH,
      grep: BILLING_OFF_TAG,
      grepInvert: excluding(MOBILE_TAG).filter(tag => tag !== BILLING_OFF_TAG),
      fullyParallel: false,
      workers: 1,
      retries: 0,
      dependencies: ctx.dependencies,
      use: desktopUse(ctx, CHROMIUM_DESKTOP_DEVICE),
    },
  ];
}

export function createUiProjects(): Project[] {
  const ctx = resolveAuthContext();
  const setup: Project[] = ctx.configured ? [{ name: 'setup', testMatch: UI_SETUP_TEST_MATCH }] : [];
  if (isBillingOffRun()) return [...setup, ...billingOffProjects(ctx)];
  return [
    ...setup,
    ...desktopProjects(ctx),
    ...lightProjects(ctx),
    ...mobileProjects(ctx),
    ...agentSeedProjects(ctx),
    ...perfProjects(ctx),
  ];
}
