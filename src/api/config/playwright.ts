import type { PlaywrightTestOptions, PlaywrightWorkerOptions, Project } from '@playwright/test';
import { cfAccessHeaders, hasCfAccessCredentials } from '@shared/config/cf-access';
import { env } from '@shared/config/env';
import { COMMON_GREP_INVERT, STRIPE_PAID_TAG } from '@shared/config/playwright';

const API_SETUP_TEST_MATCH = /.*\/auth\.api\.setup\.ts$/;
export const STRIPE_PAID_API_PROJECT = 'api-stripe';
const API_TEST_MATCH = /.*\.api\.acceptance\.spec\.ts$/;

function hasEntraAuthBasics(): boolean {
  return !!env.azure.tenantId && !!env.azure.apiScope;
}

function shouldRunApiSetupProject(): boolean {
  return env.apiAuth.required || hasEntraAuthBasics() || env.cfAccess.required || hasCfAccessCredentials();
}

export function createApiProjects(): Project[] {
  const apiSetupRequired = shouldRunApiSetupProject();

  const use: NonNullable<Project<PlaywrightTestOptions, PlaywrightWorkerOptions>['use']> = {
    baseURL: env.apiUrl,
    ignoreHTTPSErrors: env.acceptInvalidCerts,
    extraHTTPHeaders: { accept: 'application/json', ...cfAccessHeaders() },
  };

  return [
    ...(apiSetupRequired ? [{ name: 'api-setup', testMatch: API_SETUP_TEST_MATCH, use }] : []),
    {
      name: 'api',
      testMatch: API_TEST_MATCH,
      // A project's `grepInvert` replaces the config's, so it restates the common exclusions.
      grepInvert: [STRIPE_PAID_TAG, ...COMMON_GREP_INVERT],
      dependencies: apiSetupRequired ? ['api-setup'] : [],
      use,
    },
    {
      // Tests that start an order (`@stripe-paid`) share the API's three-unpaid-orders-per-address limit: one worker.
      name: STRIPE_PAID_API_PROJECT,
      testMatch: API_TEST_MATCH,
      grep: STRIPE_PAID_TAG,
      grepInvert: COMMON_GREP_INVERT,
      workers: 1,
      dependencies: apiSetupRequired ? ['api-setup'] : [],
      use,
    },
  ];
}
