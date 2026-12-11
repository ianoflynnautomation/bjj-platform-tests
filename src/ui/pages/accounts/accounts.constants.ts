/** App routes for the account (`bjjeire-app/src/config/paths.ts`). */
export const ACCOUNT_ROUTES = {
  home: '/',
  competitions: '/competitions',
  profile: '/account/profile',
  orders: '/account/orders',
  signUps: '/account/signups',
  order: (id: string): string => `/account/orders/${encodeURIComponent(id)}`,
} as const;

export const ACCOUNT_SIGN_IN_TEST_IDS = {
  root: 'competitor-sign-in',
  button: 'competitor-sign-in-button',
} as const;

/** The app's copy for the signed-out account page (accounts User Story 1). */
export const ACCOUNT_SIGN_IN_COPY = {
  heading: 'Sign in to your account',
  button: 'Sign in or create an account',
  emailLabel: 'Email (local sign-in)',
} as const;

/** The signed-in account page's root; absent while signed out. */
export const ACCOUNT_DETAILS_TEST_IDS = { root: 'competitor-profile-page' } as const;

/** The medal history on Details (test-id values unchanged until the app's T064). */
export const ACCOUNT_MEDAL_HISTORY_TEST_IDS = {
  gold: 'competitor-history-gold',
  silver: 'competitor-history-silver',
  bronze: 'competitor-history-bronze',
  empty: 'competitor-history-empty',
  row: 'competitor-history-row',
} as const;

/** The Details form's test ids (values unchanged until the app's T064). */
export const ACCOUNT_DETAILS_FORM_TEST_IDS = {
  email: 'competitor-profile-email',
  submit: 'competitor-profile-submit',
  formNotice: 'competitor-profile-form-notice',
  signOut: 'competitor-sign-out',
  form: 'competitor-profile-form',
  competitorDetailsLater: 'account-competitor-details-later',
  incomplete: 'competitor-profile-incomplete',
  delete: 'competitor-delete-account',
  deleteConfirm: 'competitor-delete-account-confirm',
  exportData: 'account-export-data',
} as const;

/** The file "Download my data" saves (`ACCOUNT_DATA_FILE_NAME` in the app's `account-api.ts`). */
export const ACCOUNT_DATA_FILE_NAME = 'bjjeire-account-data.json';

/** The account's own record call (`/api/v1/account/me`), with or without a query. */
export const OWN_ACCOUNT_API_ROUTE = /\/api\/v[12]\/account\/me(?:\?|$)/i;

/** The app's copy on Details (`config/content/account.ts`). */
export const ACCOUNT_DETAILS_COPY = {
  heading: 'My details',
  createHeading: 'Create your account',
  firstName: 'First name',
  lastName: 'Last name',
  saved: 'Saved.',
  emailLabel: 'Signed in as',
  academyTyped: 'I train at an academy',
  academyName: 'Academy name',
  academyNone: 'No academy',
  belt: 'Belt',
  dateOfBirth: 'Date of birth',
  gender: 'Gender',
  nationality: 'Nationality',
  affiliation: 'Affiliation (optional)',
  incomplete:
    'Your competitor details are missing something a competition sign-up needs: nationality, gender and belt.',
  competitorHeading: 'Competitor details',
  competitorDetailsLater: 'You will be asked for your competitor details when you first sign up for a competition.',
  historyEmpty: 'You have not entered a competition yet. Your medals will appear here.',
} as const;

/** The navigation that holds the account's section tabs. */
export const ACCOUNT_TABS_LABEL = 'My account';

/** The tabs shown on every account page. */
export const ACCOUNT_TAB_TEST_IDS = { signUps: 'account-tab-sign-ups' } as const;

export const ACCOUNT_SIGN_UPS_TEST_IDS = {
  root: 'my-sign-ups-page',
  empty: 'my-sign-ups-empty',
  row: 'my-sign-ups-row',
} as const;

/** The app's copy on Sign-ups (`config/content/account.ts`). */
export const ACCOUNT_SIGN_UPS_COPY = {
  heading: 'My sign-ups',
  empty: 'You have not signed up for a competition yet.',
} as const;

/** The account's own sign-ups call (`GET /api/v1/registration/me`), with or without a query. */
export const OWN_SIGN_UPS_API_ROUTE = /\/api\/v[12]\/registration\/me(?:\?|$)/i;

/** The sign-up page (`SignUpPageTestIds`) and the competitor-details step the first sign-up shows in place of the divisions (`#7004`). */
export const ACCOUNT_SIGN_UP_STEP_TEST_IDS = {
  signUpRoot: 'sign-up-page',
  detailsStep: 'competitor-details-step',
  divisionOption: 'sign-up-page-division-option',
} as const;

export const ACCOUNT_SIGN_UP_STEP_COPY = {
  heading: 'Your competitor details',
  submit: 'Save and continue',
} as const;

/** A sign-up route, `/competitions/<slug>/signup` (`config/paths.ts`). */
export const accountSignUpRoute = (slug: string): string => `/competitions/${encodeURIComponent(slug)}/signup`;

/** The merch product page, where an in-stock size goes in the basket (`/shop/products/<slug>`). */
export const ACCOUNT_PRODUCT_ROUTE = (slug: string): string => `/shop/products/${slug}`;

export const ACCOUNT_PRODUCT_TEST_IDS = {
  root: 'product-page',
  sizes: 'product-page-sizes',
  size: 'product-page-size',
  addToBasket: 'product-add-to-basket',
  basketCount: 'basket-badge-count',
} as const;

/** The checkout page (`/shop/checkout`) a signed-in account holder reaches with a basket. */
export const ACCOUNT_CHECKOUT_ROUTE = '/shop/checkout';

export const ACCOUNT_CHECKOUT_TEST_IDS = {
  root: 'checkout-page',
  signedIn: 'checkout-signed-in',
  submit: 'checkout-submit',
} as const;

/** The app's checkout copy (`config/content/merch.ts`, `merch.checkout`). */
export const ACCOUNT_CHECKOUT_COPY = {
  name: 'Full name',
  email: 'Email',
  keptInAccount: 'You are signed in, so this order will be kept in your account.',
  line1: 'Address line 1',
  town: 'Town or city',
  county: 'County',
  terms: 'I accept the terms of sale, including the right to cancel within 14 days.',
} as const;

/** The delivery address a test types at checkout (Republic of Ireland is the form's default country). */
export const ACCOUNT_CHECKOUT_DELIVERY = { line1: '1 Main Street', town: 'Dublin', county: 'Dublin' } as const;

/** The orders list (`AccountOrdersTestIds` in the app's `accountDataTestIds.ts`). */
export const ACCOUNT_ORDERS_TEST_IDS = {
  root: 'account-orders-page',
  row: 'account-orders-row',
  empty: 'account-orders-empty',
  status: 'account-orders-row-status',
  resume: 'account-orders-row-resume',
} as const;

/** One order's page (`OrderPageTestIds` in the app's `merchDataTestIds.ts`). */
export const ACCOUNT_ORDER_TEST_IDS = {
  root: 'order-page',
  number: 'order-number',
  notFound: 'order-not-found',
  status: 'order-status',
  message: 'order-message',
  resume: 'order-resume',
  line: 'order-line',
  items: 'order-items-total',
  delivery: 'order-delivery',
  total: 'order-total',
  address: 'order-address',
} as const;

/** The app's copy for an order the account cannot see (`bjjeire-java/specs/features/accounts.md`, line ~128). */
export const ACCOUNT_ORDER_NOT_FOUND_COPY = {
  message: 'This order is not in this account.',
  otherEmail: 'Sign in with another email',
} as const;

/** The line on a paid order's page that names the email the order was placed with (`merch.order.emailLabel`). */
export const ACCOUNT_ORDER_BUYER_LABEL = 'Receipt sent to';

/** The app's copy on the orders list (`config/content/merch.ts`, `merch.order`). */
export const ACCOUNT_ORDER_RESUME_LABEL = 'Return to payment';

export const ACCOUNT_ORDERS_COPY = { resume: 'Return to payment' } as const;

/** Where Stripe returns the shopper (`paths.checkoutComplete`); the session id is the only thing in the address. */
export const ACCOUNT_CHECKOUT_COMPLETE_ROUTE = (session: string): string =>
  `/shop/checkout/complete?session_id=${encodeURIComponent(session)}`;

export const ACCOUNT_CHECKOUT_COMPLETE_TEST_IDS = {
  notFound: 'checkout-complete-not-found',
  number: 'checkout-complete-number',
  state: 'checkout-complete-state',
} as const;

/** The return page's not-found copy (`config/content/merch.ts`, `merch.checkoutComplete`). */
export const ACCOUNT_CHECKOUT_COMPLETE_COPY = {
  notFound: 'We could not find this checkout. If you paid, a receipt is on its way to your email.',
  confirmed: 'Your payment is confirmed and a receipt is on its way to your email.',
} as const;

/**
 * What an order's details look like in text: an order number (`Order BJE-…`, the page's own wording, or the number
 * itself), a euro amount, an address line with a postcode, or a line item with its size and quantity.
 */
export const ACCOUNT_ORDER_DETAILS_PATTERN =
  /\bOrder\b|BJE-\d|€\s?\d|\d\s?€|\bEircode\b|\bD\d{2}\s?[A-Z0-9]{4}\b|Size\s+\w+\s*×|×\s*\d/;

/** The organiser's account tools, the admin area's Accounts tab (accounts User Story 7). */
export const ACCOUNT_ADMIN_ROUTE = '/admin/accounts';

/** The admin area's overview and its Accounts tab (`adminDataTestIds.ts`); the tab is how the organiser reaches the tools. */
export const ACCOUNT_ADMIN_OVERVIEW_ROUTE = '/admin';
export const ACCOUNT_ADMIN_TAB_IDS = { tabs: 'admin-tabs', accountsTab: 'admin-tab-accounts' } as const;

/** Test ids of the organiser's account tools (`bjjeire-app/src/constants/accountDataTestIds.ts`). */
export const ACCOUNT_ADMIN_TEST_IDS = {
  root: 'account-admin-page',
  search: 'account-admin-search',
  searchSubmit: 'account-admin-search-submit',
  notFound: 'account-admin-not-found',
  account: 'account-admin-account',
  orderRow: 'account-admin-order-row',
  delete: 'account-admin-delete',
  deleted: 'account-admin-deleted',
} as const;

/** The app's copy for the organiser's account tools (`config/content/account-admin.ts`). */
export const ACCOUNT_ADMIN_COPY = {
  searchLabel: 'Email address',
  notFound: 'No account has this email address. Check the whole address: a part of one finds nothing.',
  deleted: 'The account is deleted. Its orders are kept for accounting.',
  confirmDelete: 'Delete the account',
  deleteButton: 'Delete account',
  noCompetitorDetails: 'No competitor details given.',
} as const;
