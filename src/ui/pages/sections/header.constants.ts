export const HEADER_TEST_IDS = {
  mobileToggle: 'navigation-mobile-toggle',
  mobilePanel: 'navigation-mobile-panel',
  logoLink: 'navigation-logo-link',
  navigation: 'navigation',
  desktopLinks: 'navigation-desktop-links',
  accountLink: 'competitor-account-link',
  basketLink: 'basket-badge',
} as const;

export const Theme = {
  Light: 'light',
  Dark: 'dark',
} as const;
export type Theme = (typeof Theme)[keyof typeof Theme];

/** Where the app saves the visitor's theme choice (`src/bjjeire-app/src/hooks/useTheme.ts`). */
export const THEME_STORAGE_KEY = 'bjjeire-theme';

/** The value an older app version saved for the retired competition mode (ADR-0031). Not a theme any more. */
export const RETIRED_THEME_VALUE = 'competition';

/**
 * The theme toggle switches between light and dark and is labelled with the theme it switches to
 * (`src/bjjeire-app` `uiContent.navigation.switchTo*`).
 */
export const THEME_SWITCH_LABELS = {
  [Theme.Light]: 'Switch to light mode',
  [Theme.Dark]: 'Switch to dark mode',
} as const satisfies Record<Theme, string>;

/** Shop, called Stores until the merch shop's first slice (`#4005`). The one place its name and address are written. */
export const SHOP_NAV_LINK = { name: 'Shop', path: '/shop' } as const;

/** The organiser's Admin entry, shown in the navigation only while the organiser is signed in (`#8002`). */
export const ADMIN_NAV_LINK = { name: 'Admin', path: '/admin' } as const;

/** Where the header's basket link goes (`#9199`). */
export const BASKET_PATH = '/shop/basket';

/** Competitions in the navigation, shown while the `Competitions` flag is on. */
export const COMPETITIONS_NAV_LINK = { name: 'Competitions', path: '/competitions' } as const;

/** The navigation with both features on: Competitions and Shop, nothing else (the directory and About are retired). */
export const HEADER_NAV_LINKS = [COMPETITIONS_NAV_LINK, SHOP_NAV_LINK] as const;

/**
 * The retired name of BJJ Éire competitions (ADR-0015). No header entry may carry it, whatever the flags
 * (merge spec FR-005, `#3015`); the word is fixed here, not read from the app.
 */
export const RETIRED_NAME_ENTRY_PATTERN = /tournament/i;
export const ACCOUNT_ENTRY_PATTERN =
  /sign[ -]?in|sign[ -]?up|log[ -]?in|log[ -]?out|register|registration|account|profile|competitor|my |user menu/i;

/** The retired donation button (platform `#9192`): no header control may be named like it. */
export const SUPPORT_CONTROL_PATTERN = /support|donat|bitcoin/i;

/** The navigation buttons a visitor sees on desktop: the theme toggle alone (Support was retired 2026-12-12, platform `#9192`). */
export const HEADER_BUTTON_NAMES = { themeToggle: /^Switch to \w+ mode$/ } as const;
