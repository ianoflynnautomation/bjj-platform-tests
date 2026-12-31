import type { Page } from '@playwright/test';

const TEST_FLAG_OVERRIDES_GLOBAL = '__BJJEIRE_TEST_FLAG_OVERRIDES__';

// Flag names are the backend's wire contract (`/api/v1/featureflag`) and the
// app's `FeatureFlagName` union; renaming them here would stop them matching.
export type FeatureFlagOverrides = {
  /** Unset keeps the server's value, or the app's default when the switch list fails. `{}` overrides nothing. */
  Competitions?: boolean;
  Merch?: boolean;
  /** Unset keeps the server's value. A gym spec that mocks the trial page pins it so the page mounts. */
  Booking?: boolean;
  /** Unset keeps the server's value. A spec that lists the account's sections pins it off with `Booking`. */
  MemberApp?: boolean;
};

/**
 * Both features on: the only state in which the site has its navigation, Competitions and Shop. With both off every
 * address lands on `/unavailable` (app spec 007, platform `#9140`); a spec that needs a flag off sets it in its own
 * `featureFlagOverrides`. The browser pin does not switch the API: `@competitions-on` and `@merch-on` specs still need
 * the environment's flags on. The directory's flags (`Gyms`, `BjjEvents`, `Stores`) are retired (app spec 006).
 */
export const ALL_FEATURES_ENABLED: FeatureFlagOverrides &
  Required<Pick<FeatureFlagOverrides, 'Competitions' | 'Merch'>> = {
  Competitions: true,
  Merch: true,
};

export async function stubFeatureFlags(page: Page, flags: FeatureFlagOverrides = ALL_FEATURES_ENABLED): Promise<void> {
  // addInitScript runs before any page script on every navigation, so the
  // global is in place before `bootstrap()` reads it.
  await page.addInitScript(
    ({ key, value }: { key: string; value: FeatureFlagOverrides }) => {
      (window as unknown as Record<string, unknown>)[key] = value;
    },
    { key: TEST_FLAG_OVERRIDES_GLOBAL, value: flags },
  );
}
