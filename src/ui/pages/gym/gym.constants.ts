/** App routes for the gym (`bjjeire-app/src/config/paths.ts`): member bookings, the till, one member and belt systems. */
export const GYM_ROUTES = {
  bookings: '/m/bookings',
  till: '/admin/till',
  /** One member, where the owner reads that member's billing. */
  member: '/admin/members',
  /** Belt systems the organisation provides (`paths.adminBelts`). */
  belts: '/admin/belts',
  /** Members who have met the next stripe (`paths.adminBeltsReadiness`). */
  readiness: '/admin/belts/readiness',
  /** Where a visitor books a trial class (`paths.trial`). Public. */
  trial: '/trial',
  /** Where a visitor joins on a plan (`paths.join`). Public. */
  join: '/join',
  /** Where the payment provider sends a new member back (`paths.joinComplete`). */
  joinComplete: '/join/complete',
  /** The signed-in payer's invoices (`paths.memberBilling`). Needs an account. */
  myBilling: '/m/billing',
  /** A member's own rank and next step (`paths.memberProgress`). Needs an account. */
  progress: '/m/progress',
  /** The home of the member's phone app (`paths.memberHome`). Needs an account. */
  memberHome: '/m',
  /** The front-desk tablet (`paths.kiosk`). */
  kiosk: '/kiosk',
  /** Who was let in or refused (`paths.adminAccessLog`). */
  accessLog: '/admin/access-log',
  /** Who was checked in under each class (`paths.adminAttendance`). */
  attendance: '/admin/attendance',
} as const;

/** Copy and hooks on the front-desk tablet (`uiContent.kiosk`, `KioskTestIds`). */
export const GYM_KIOSK_COPY = {
  location: 'Location',
  tabletName: 'Tablet name',
  pair: 'Pair tablet',
  code: 'Member code',
  checkIn: 'Check in',
  /** The list of today's classes. */
  session: 'Class',
  outsideHours: 'Outside the hours this membership allows.',
  notCovered: 'This membership does not cover this class.',
} as const;

export const GYM_KIOSK_TEST_IDS = {
  pair: 'kiosk-pair',
  ready: 'kiosk-ready',
  result: 'kiosk-result',
  refusal: 'kiosk-refusal',
} as const;

export const GYM_KIOSK_API_ROUTES = {
  pair: '/api/v1/attendance/kiosk/pair',
  checkIn: '/api/v1/attendance/kiosk/check-in',
} as const;

/** The check-in code, next booking and lists on the member's app (`GymTestIds.MEMBER_APP_*`). */
export const GYM_MEMBER_APP_TEST_IDS = {
  checkIn: 'member-app-check-in',
  nextBooking: 'member-app-next',
  session: 'member-app-session',
  membership: 'member-app-membership',
} as const;

/** Copy on the member's phone app (`uiContent.memberApp`). */
export const GYM_MEMBER_APP_COPY = {
  nav: 'Phone app',
  timetable: 'Timetable',
  membership: 'Membership',
  progress: 'Progress',
  active: 'Active',
} as const;

/** Copy and hooks on the access log (`uiContent.kiosk.accessLog`, `KioskTestIds.ACCESS_ROW`). */
export const GYM_ACCESS_LOG_COPY = {
  heading: 'Access log',
  allowed: 'Allowed',
  refusedOutsideHours: `Refused (${GYM_KIOSK_COPY.outsideHours})`,
} as const;

export const GYM_ACCESS_LOG_TEST_IDS = {
  row: 'admin-access-row',
} as const;

/** Copy and hooks on the member's progress page (`uiContent.gym.progress`, `GymTestIds.PROGRESS_SYSTEM`). */
export const GYM_PROGRESS_COPY = {
  heading: 'My progress',
  stillToDo: 'Still to do',
  history: 'History',
} as const;

export const GYM_PROGRESS_TEST_IDS = {
  system: 'gym-progress-system',
} as const;

/** Copy and hooks on the join page (`uiContent.billing.join`, `BillingTestIds`). */
export const GYM_JOIN_COPY = {
  heading: 'Join BJJ Éire',
  payerName: 'Your name',
  payerEmail: 'Your email',
  discountCode: 'Discount code',
  waiverSignedBy: 'Type your full name to sign',
  /** Ticked until a payer says they will not train themself. */
  trainSelf: 'I will train',
  addChild: 'Add a child',
  childName: 'Child’s name',
  childDateOfBirth: 'Date of birth',
} as const;

export const GYM_JOIN_TEST_IDS = {
  plan: 'billing-join-plan',
  child: 'billing-join-child',
  submit: 'billing-join-submit',
} as const;

/** Stripe's hosted setup page and its published test card. */
export const GYM_CARD_SETUP = {
  origin: 'https://checkout.stripe.com',
  frameTitle: 'Secure embedded form frame',
  cardNumberLabel: 'Card number',
  expiryLabel: 'Expiration (MM/YY)',
  securityCodeLabel: 'Security code',
  nameLabel: 'Name on card',
  submitTestId: 'payment-form-submit-button',
  cardNumber: '4242424242424242',
  expiry: '12 / 35',
  securityCode: '123',
} as const;

/** The mail a payer gets for a paid invoice (`BillingMail.receipt`). */
export const GYM_RECEIPT_MAIL = {
  subject: 'Your receipt',
} as const;

/** Copy on the signed-in payer's billing page (`uiContent.billing`). */
export const GYM_MY_BILLING_COPY = {
  heading: 'My billing',
  total: 'Total',
  noInvoices: 'No invoices yet.',
  /** Opens the payment provider's page to pay one invoice. */
  payNow: 'Pay now',
} as const;

export const GYM_MY_BILLING_TEST_IDS = {
  panel: 'billing-mine',
} as const;

/** What the trial class page loads: each location's switches, then that location's classes. */
export const GYM_TRIAL_API_ROUTES = {
  locations: '**/api/v1/featureflag/locations',
  classes: /\/api\/v1\/trial\?/,
} as const;

/** Copy and hooks on the trial class page (`uiContent.booking.trial`, `BookingTestIds`). */
export const GYM_TRIAL_COPY = {
  heading: 'Try a class',
  noClasses: 'There are no classes open to a trial this week. Check back soon.',
  loadFailed: 'The classes could not be loaded.',
  retry: 'Retry',
} as const;

export const GYM_TRIAL_TEST_IDS = {
  form: 'booking-trial-form',
} as const;

/** Copy on the owner's belt systems page (`uiContent.gym.belts`). */
export const GYM_BELT_COPY = {
  heading: 'Belts',
  /** The fieldset that lists the locations using one system. */
  usedAt: 'Used at',
} as const;

export const GYM_BELT_TEST_IDS = {
  systems: 'gym-belt-systems',
} as const;

/** Copy on the coach's readiness list (`uiContent.gym.readiness`, `uiContent.gym.rank.check`). */
export const GYM_READINESS_COPY = {
  heading: 'Ready for promotion',
  met: 'Met',
  promote: (step: string) => `Promote to ${step}`,
  confirmHeading: (memberName: string) => `Record a promotion for ${memberName}`,
  confirm: 'Record promotion',
  recorded: (memberName: string) => `Promotion recorded for ${memberName}.`,
} as const;

/** What the app mails a member about a promotion (`BeltServiceImpl`, #9232). */
export const GYM_PROMOTION_MAIL = {
  subject: 'You have been promoted',
  text: (step: string, systemName: string) => `you were promoted to ${step} in ${systemName}`,
} as const;

/** What the app mails the first person waiting when a place frees (`BookingMail.placeFromWaitlist`, #9241). */
export const GYM_WAITLIST_MAIL = {
  subject: (className: string) => `You have a place in ${className}`,
  text: (className: string) => `A place came free and it is yours: ${className} on`,
} as const;

export const GYM_READINESS_TEST_IDS = {
  panel: 'gym-readiness',
  row: 'gym-readiness-row',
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

/** A member's rank on their profile (`uiContent.gym.memberBelts`, `GymTestIds.MEMBER_BELTS`). */
export const GYM_MEMBER_COPY = {
  /** The list of ranks the member holds. */
  belts: 'Belts',
  /** The list of the member's promotions. */
  promotions: 'Promotions',
  /** The line under the member's name for a current member (`uiContent.gym.member.stateLabel`). */
  activeState: 'State: active',
} as const;

export const GYM_MEMBER_TEST_IDS = {
  profile: 'gym-member',
  belts: 'gym-member-belts',
  payment: 'gym-payment-form',
  /** The member's attendance (`KioskTestIds.MEMBER_ATTENDANCE`). */
  attendance: 'admin-member-attendance',
  attendanceRow: 'admin-member-attendance-row',
} as const;

/** Copy and hooks on the staff attendance list (`uiContent.kiosk.attendance`, `KioskTestIds`). */
export const GYM_ATTENDANCE_COPY = {
  heading: 'Attendance',
  /** The field on a refused check-in, before staff let the member in. */
  overrideReason: 'Why are you letting them in?',
  overrideReasonRequired: 'Enter a reason.',
} as const;

export const GYM_ATTENDANCE_TEST_IDS = {
  classGroup: 'admin-attendance-class',
  row: 'admin-attendance-row',
  refusalRow: 'admin-refusal-row',
  overrideOpen: 'admin-override-open',
  overrideSubmit: 'admin-override-submit',
} as const;

/** What the owner reads on a member (`uiContent.billing.history`, `BillingTestIds`). */
export const GYM_BILLING_COPY = {
  heading: 'Billing',
  paid: 'Paid',
  /** The list of payments in a member's billing history. */
  payments: 'Payments',
  /** `uiContent.billing.methods.cash`, as the payment line names it. */
  cash: 'Cash',
} as const;

export const GYM_BILLING_TEST_IDS = {
  history: 'billing-history',
  invoice: 'billing-invoice',
  payment: 'billing-payment-row',
} as const;

/** The hand payment form on a member (`uiContent.gym.member.payment`), shown where Billing is off. */
export const GYM_PAYMENT_COPY = {
  amount: 'Amount',
  date: 'Date paid',
  method: 'Method',
  methodPlaceholder: 'Choose a method',
  cash: 'Cash',
  bankTransfer: 'Bank transfer',
  other: 'Other',
  submit: 'Record payment',
  recorded: 'Payment recorded.',
  /** Names any control that would ask for a card. */
  cardControl: /card/i,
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
  cancel: 'Cancel',
  /** The state of a booking cancelled in time. */
  cancelled: 'Cancelled',
  /** The state of a booking cancelled inside the location's window. */
  cancelledLate: 'Cancelled late',
  /** The heading of a private lesson in Your bookings, before the member's name. */
  privateLesson: 'Private lesson',
  openTimesLabel: 'Open private-lesson times',
  withCoach: (coachName: string) => `With ${coachName}`,
  bookPrivate: 'Book this lesson',
  privateBooked: 'Your private lesson is booked. We emailed you and your coach.',
  /** What a lesson that is marked to pay says. */
  payAtDesk: 'Pay at the front desk',
  /** Names any control that would ask for a card or take a payment. */
  paymentControl: /card|pay now|payment method/i,
} as const;

/** What booking mails about a private lesson (`BookingMail.privateLessonBooked` and `privateLessonForCoach`, #9243). */
export const GYM_PRIVATE_LESSON_MAIL = {
  memberSubject: 'Your private lesson is booked',
  memberText: (coachName: string, when: string) => `Your private lesson with ${coachName} is booked for ${when}.`,
  coachSubject: (memberName: string) => `Private lesson booked: ${memberName}`,
  coachText: (memberName: string, when: string) => `${memberName} booked your private lesson on ${when}.`,
} as const;

/** What a booking says where a late cancel uses a class (`LateRules.describe`), after "Booked". */
export const bookedUnderUseCreditRule = (cancelWindowHours: number): string =>
  `${GYM_BOOKING_COPY.booked}. Cancel at least ${cancelWindowHours} hours before class. ` +
  'A later cancellation or a no-show uses a class from your pack.';
