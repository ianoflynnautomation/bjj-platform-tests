/** Member bookings (`/m/bookings` in `bjjeire-app` `paths.ts`). */
export const GYM_ROUTES = {
  bookings: '/m/bookings',
  till: '/admin/till',
  /** One member, where the owner reads that member's billing. */
  member: '/admin/members',
} as const;

/** Copy and hooks on the front desk till (`uiContent.pos`, `PosTestIds`). */
export const GYM_TILL_COPY = {
  heading: 'Till',
  member: 'Member',
  add: 'Add',
  addToSale: 'Add to sale',
  totalWithTax: 'Total with tax',
  takeCash: 'Take cash',
  signOut: 'Sign out',
  paidByCash: 'Paid by cash.',
  receiptEmail: 'Email for the receipt',
  sendReceipt: 'Email receipt',
  receiptSent: 'Receipt sent.',
} as const;

export const GYM_TILL_TEST_IDS = {
  sale: 'pos-sale',
  receipt: 'pos-receipt',
} as const;

/** What the owner reads on a member (`uiContent.billing.history`, `BillingTestIds`). */
export const GYM_BILLING_COPY = {
  heading: 'Billing',
  paid: 'Paid',
  /** `uiContent.billing.methods.cash`, as the payment line names it. */
  cash: 'Cash',
} as const;

export const GYM_BILLING_TEST_IDS = {
  history: 'billing-history',
  invoice: 'billing-invoice',
  payment: 'billing-payment-row',
} as const;

/** Copy the member sees on My bookings (`uiContent.booking.mine`). */
export const GYM_BOOKING_COPY = {
  heading: 'Book a class',
  sessionsLabel: 'Classes you can book',
  book: 'Book',
  full: 'Full',
  joinWaitlist: 'Join the waitlist',
  mineLabel: 'Your bookings',
  booked: 'Booked',
  waitlistFirst: 'Waitlist: number 1',
} as const;
