import type { Profile } from './profile';

export type FlagState = 'on' | 'off';

/**
 * The organisation an environment serves, as its gitops overlay (dev, staging) or compose file (local, Docker) sets it
 * (`BJJPLATFORM_ORGANISATION_NAME`, `BJJPLATFORM_ORGANISATION_CONTACTEMAIL`). Written out here, not read from the app's
 * `/config.json`, so a platform rename that wrongly rewrites the organisation's values is caught (spec 009, `#9186`).
 */
export type Organisation = Readonly<{ name: string; contactEmail: string }>;

const SERVED_ORGANISATION: Organisation = { name: 'BJJ Éire', contactEmail: 'info@bjjeire.com' };

export type ProfileDefaults = Readonly<{
  baseUrl: string;
  apiUrl: string;
  /**
   * Whether the environment's API serves competitions (`FEATURE_COMPETITIONS`, flag
   * `Competitions`). `undefined` = unknown, so a run selects neither flag-dependent set until
   * `COMPETITIONS_FLAG` says. Local and Docker: on, because the acceptance stacks run with the flag on (a
   * stack started with the compose default, off, needs COMPETITIONS_FLAG=off). Dev and staging: the gitops
   * values never set it, so the API default (off) applies.
   */
  competitions: FlagState | undefined;
  /**
   * Whether the API issues a competitor token to any email through its local sign-in route
   * (`bjj-platform.local-sign-in.enabled`, local profile only). On for local and Docker stacks, off for dev and staging.
   */
  localSignIn: FlagState;
  /**
   * Whether the environment's API serves the BJJ Éire merch shop (`FEATURE_MERCH`, flag `Merch`). `undefined` = unknown,
   * so `@merch-on` specs are skipped until `MERCH_FLAG` says. Local and Docker: on, because both compose files default
   * `FEATURE_MERCH` to true (a stack started with it off needs MERCH_FLAG=off). Dev and staging: off until the shop
   * launches.
   */
  merch: FlagState | undefined;
  /**
   * Whether the environment's gym features beyond the test seed are on: `Booking`, `Billing`, `PointOfSale`, `FacilityAccess` and `MemberApp`, all
   * on for every location, because some specs create their own. The flag endpoint only proves "on somewhere". The seeder switches on only Gym, Attendance, BeltTracking and Dashboard, so an owner has to
   * switch these on. Local: on. Docker: off, because its stacks start from a fresh seed. Dev and staging: off.
   * Override with `GYM_EXTRAS_FLAG`.
   */
  gymExtras: FlagState;
  /** The organisation the environment serves. */
  organisation: Organisation;
}>;

export const PROFILE_DEFAULTS: Readonly<Record<Profile, ProfileDefaults>> = {
  local: {
    baseUrl: 'http://localhost:3000',
    apiUrl: 'http://localhost:5000',
    competitions: 'on',
    localSignIn: 'on',
    merch: 'on',
    gymExtras: 'on',
    organisation: SERVED_ORGANISATION,
  },
  docker: {
    baseUrl: 'http://localhost:3000',
    apiUrl: 'http://localhost:5003',
    competitions: 'on',
    localSignIn: 'on',
    merch: 'on',
    gymExtras: 'off',
    organisation: SERVED_ORGANISATION,
  },
  dev: {
    baseUrl: '',
    apiUrl: '',
    competitions: 'off',
    localSignIn: 'off',
    merch: 'off',
    gymExtras: 'off',
    organisation: SERVED_ORGANISATION,
  },
  staging: {
    baseUrl: '',
    apiUrl: '',
    competitions: 'off',
    localSignIn: 'off',
    merch: 'off',
    gymExtras: 'off',
    organisation: SERVED_ORGANISATION,
  },
};

const REMOTE_PROFILES: readonly Profile[] = ['dev', 'staging'];
const PRODUCTION_HOSTS: readonly string[] = ['bjjeire.com', 'www.bjjeire.com', 'api.bjjeire.com'];

export function isProductionUrl(url: string): boolean {
  return URL.canParse(url) && PRODUCTION_HOSTS.includes(new URL(url).hostname.toLowerCase());
}

export function isRemoteProfile(profile: Profile): boolean {
  return REMOTE_PROFILES.includes(profile);
}
