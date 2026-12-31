/** Test ids of the Shop page's own header. */
export const TEST_IDS = {
  header: 'stores-page-header',
  headerTitle: 'stores-page-header-title',
} as const;

/** The organiser's shop admin (`/admin/shop`), behind the same organiser sign-in gate as the competition admin. */
export const SHOP_ADMIN = {
  route: '/admin/shop',
  signInTestId: 'bjjeire-competition-admin-sign-in',
  signInHeading: 'Staff sign-in',
  signInButton: 'Sign in',
  listTestIds: ['merch-admin-list', 'merch-admin-list-item'],
  controlTestIds: ['merch-admin-product-form', 'merch-admin-product-status'],
  controlButtons: ['Save draft', 'Publish'],
  createHeading: 'Add a product',
  tabsTestId: 'merch-admin-tabs',
  adminTabsTestId: 'admin-tabs',
  ordersTab: 'Orders',
  salesTab: 'Sales',
  shopTab: 'Shop',
  productListTestId: 'merch-admin-list',
  products: {
    route: (id: string): string => `/admin/shop/products/${id}`,
    rowTestId: 'merch-admin-list-item',
    rowStatusTestId: 'merch-admin-list-item-status',
    statusTestId: 'merch-admin-product-status',
    formTestId: 'merch-admin-product-form',
    photoTestId: 'merch-admin-photo',
    photoInputTestId: 'merch-admin-photo-input',
    stockTestId: 'merch-admin-stock',
    manageLink: (name: string): string => `Manage: ${name}`,
    fields: {
      location: 'Location',
      name: 'Name',
      slug: 'Address name',
      kind: 'Kind',
      price: 'Price (€)',
      description: 'Description',
      soldIn: (size: string): string => `Sold in ${size}`,
      stockOf: (size: string): string => `Stock of ${size}`,
    },
    saveDraftButton: 'Save draft',
    publishButton: 'Publish',
    hideButton: 'Hide from sale',
    showAgainButton: 'Show again',
    saveStockButton: 'Save stock',
    stockSaved: 'Stock saved.',
    draft: 'Draft',
    published: 'Published',
    hidden: 'Hidden',
  },
  dashboard: {
    route: '/admin/shop/dashboard',
    apiPath: '/api/v1/order/admin/dashboard',
    periodTestId: 'merch-admin-dashboard-period',
    rangeTestId: 'merch-admin-dashboard-range',
    totalTestId: 'merch-admin-dashboard-total',
    totalValueTestId: 'merch-admin-dashboard-total-value',
    bestSellerRowTestId: 'merch-admin-dashboard-best-seller',
    unitsTestId: 'merch-admin-dashboard-units',
    stockTableTestId: 'merch-admin-dashboard-stock',
    stockRowTestId: 'merch-admin-dashboard-stock-row',
    stockStatusTestId: 'merch-admin-dashboard-stock-status',
    inStock: 'In stock',
    low: 'Low',
    soldOut: 'Sold out',
  },
  orders: {
    statusFilterTestId: 'merch-admin-orders-filter',
    rowTestId: 'merch-admin-order-row',
    rowNumberTestId: 'merch-admin-order-number',
    rowStatusTestId: 'merch-admin-order-status',
    rowRefundTestId: 'merch-admin-order-refund',
    trackingPrefix: /^Tracking: /,
    markDispatchedButton: 'Mark dispatched',
    retryRefundButton: 'Retry refund',
    refundButton: 'Cancel and refund',
    trackingLabel: (number: string): string => `Tracking reference for ${number}`,
    rowShopperTestId: 'merch-admin-order-shopper',
    exportTestId: 'merch-admin-orders-export',
    noticeTestId: 'merch-admin-orders-notice',
    refundFilterTestId: 'merch-admin-orders-refund-filter',
    unsettledRefundsOption: 'Pending or failed',
    paidLateStatus: 'Paid late',
    refundFailedNote: 'Refund pending: Stripe could not complete it',
  },
  overview: {
    route: '/admin',
    testId: 'admin-overview',
    countTestId: 'admin-overview-count',
    countValueTestId: 'admin-overview-count-value',
    unsettledRefundsLabel: 'Refunds pending or failed',
  },
} as const;

/** A product page's address; `/shop/products/<slug>`. */
export const productRoute = (slug: string): string => `/shop/products/${slug}`;

/** The merch section above the directory on Shop (`#6001`); it renders nothing when the catalogue cannot be loaded. */
export const MERCH_SECTION = {
  testId: 'merch-featured',
  selector: '[data-testid="merch-featured"]',
  heading: 'BJJ Éire merch',
} as const;

/** The mark a sold-out merch card carries. */
export const MERCH_OUT_OF_STOCK_COPY = 'Out of stock';

export const MERCH_CARD_TEST_IDS = {
  card: 'merch-featured-card',
  image: 'merch-card-image',
  name: 'merch-card-name',
  kind: 'merch-card-kind',
  outOfStock: 'merch-card-out-of-stock',
  price: 'merch-card-price',
  link: 'merch-card-link',
} as const;

export const PRODUCT_PAGE_TEST_IDS = {
  root: 'product-page',
  photos: 'product-page-photos',
  photo: 'product-page-photo',
  name: 'product-page-name',
  kind: 'product-page-kind',
  price: 'product-page-price',
  description: 'product-page-description',
  sizes: 'product-page-sizes',
  size: 'product-page-size',
  addToBasket: 'product-add-to-basket',
  notFound: 'product-page-not-found',
} as const;

/** What a product page says for a product that is not on sale (`#6002`). */
export const PRODUCT_NOT_FOUND_COPY = { title: 'Product not found', backLink: 'Back to Shop' } as const;

export const BASKET_TEST_IDS = {
  badge: 'basket-badge',
  badgeCount: 'basket-badge-count',
  root: 'basket-page',
  line: 'basket-line',
  lineName: 'basket-line-name',
  lineSize: 'basket-line-size',
  lineQuantity: 'basket-line-quantity',
  linePrice: 'basket-line-price',
  lineTotal: 'basket-line-total',
  lineRemove: 'basket-line-remove',
  lineProblem: 'basket-line-problem',
  itemsTotal: 'basket-items-total',
  empty: 'basket-empty',
  checkout: 'basket-checkout',
  resume: 'basket-resume',
} as const;

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The basket's note for an order this tab left unpaid, and its button back to Stripe (`#6008`). */
export const BASKET_RESUME_BUTTON = 'Return to payment';
/** Just the number-bearing start of the note, for the "names its number" check. */
export const basketResumeNamesOrder = (orderNumber: string): RegExp =>
  new RegExp(`^Order ${escapeRegExp(orderNumber)} is waiting for payment\\.`);
export const BASKET_RESUME_HELD_UNTIL = /Its items are held for you until \d{1,2}:\d{2}( ?[AaPp][Mm])?\.$/;

export const CHECKOUT_TEST_IDS = {
  root: 'checkout-page',
  submit: 'checkout-submit',
  error: 'checkout-error',
  changes: 'checkout-changes',
  change: 'checkout-change',
  itemsTotal: 'checkout-items-total',
  delivery: 'checkout-delivery',
  total: 'checkout-total',
} as const;

/** The checkout's pay button names the sum (`Pay €45.00`). */
export const checkoutPayLabel = (total: string): string => `Pay ${total}`;

/** The checkout's notice when the basket changed under the visitor (`merch.checkout.changedHeading`, `#6010`). */
export const CHECKOUT_CHANGED_HEADING = 'Your basket changed';
/** One line of that notice for a changed price (`merch.checkout.changes.PRICE_CHANGED`). */
export const checkoutPriceChanged = (name: string, size: string, price: string): string =>
  `${name}, size ${size}, now costs ${price}.`;

/** What a basket line says once its size has sold out (`merch.basket.soldOut`, `#6010`). */
export const BASKET_LINE_SOLD_OUT = 'Sold out. Remove it to carry on.';

/** The checkout form's refusal of a postcode outside Northern Ireland (`#6006`). */
export const CHECKOUT_NI_POSTCODE_NEEDED = 'Enter a Northern Ireland postcode starting with BT.';
/** The start of the note a guest sees above the form (`#6012`). */
export const CHECKOUT_GUEST_NOTE = /^No account needed\./;

/** Checkout form labels (`merch.checkout` in the app's content). */
export const CHECKOUT_FIELDS = {
  name: 'Full name',
  email: 'Email',
  line1: 'Address line 1',
  town: 'Town or city',
  county: 'County',
  country: 'Country',
  northernIreland: 'Northern Ireland',
  postcode: 'Postcode',
  terms: 'I accept the terms of sale, including the right to cancel within 14 days.',
} as const;

/** The basket address. */
export const BASKET_ROUTE = '/shop/basket';

/** The checkout address. */
export const CHECKOUT_ROUTE = '/shop/checkout';

/** Where the empty basket's link back to Shop leads. */
export const SHOP_ROUTE = '/shop';

/** The merch catalogue list (`GET /api/v1/product`) only, not `/product/photo` or a product page. */
export const PRODUCTS_ROUTE = /\/api\/v[12]\/product(?:\?|$)/i;

/** The page Stripe returns the shopper to, paid or not. */
export const CHECKOUT_COMPLETE = {
  testId: 'checkout-complete-page',
  heading: 'Thank you',
  numberTestId: 'checkout-complete-number',
  stateTestId: 'checkout-complete-state',
  confirmed: 'Your payment is confirmed and a receipt is on its way to your email.',
  notPaid: 'This order was not paid, so nothing was charged.',
  backToBasket: 'Back to basket',
} as const;
