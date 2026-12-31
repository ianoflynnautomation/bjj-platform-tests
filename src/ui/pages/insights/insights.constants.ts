/** The admin area's insights tabs, and the public join page (`bjjeire-app/src/config/paths.ts`). */
export const INSIGHTS_ROUTES = {
  dashboard: '/admin/dashboard',
  reports: '/admin/reports',
  attendancePatterns: '/admin/attendance-analytics',
  forecast: '/admin/forecast',
  join: '/join',
} as const;

/** The period and location fields the insights pages share (`uiContent.insights.period`). */
export const PERIOD_COPY = { from: 'From', to: 'To', location: 'Location' } as const;

/** `uiContent.insights.reports`. */
export const REPORTS_COPY = {
  heading: 'Reports',
  notAllowed: 'Not allowed',
  revenue: 'Revenue',
  splitBy: 'Split revenue by',
  total: 'Total (EUR)',
  export: 'Export to a spreadsheet',
} as const;
export type RevenueSplit = 'Location' | 'Plan';

export const REPORTS_TEST_IDS = {
  panel: 'insights-reports',
  row: 'insights-report-row',
  tabs: 'admin-tabs',
  reportsTab: 'admin-tab-reports',
} as const;

/** `uiContent.insights.analytics`. */
export const ATTENDANCE_COPY = {
  heading: 'Attendance patterns',
  hours: (location: string): string => `Check-ins by weekday and hour at ${location}`,
  busiest: (weekday: string, hour: string, count: number): string =>
    `Busiest: ${weekday} at ${hour}, ${count} check-ins.`,
  cell: (weekday: string, hour: string, count: number): string => `${weekday} ${hour}: ${count} check-ins`,
} as const;
/** How the page names a class by its average fill. */
export type FillStatus = 'Fills' | 'Runs under';

export const ATTENDANCE_TEST_IDS = {
  busiest: 'insights-peak-busiest',
  classRow: 'insights-class-fill-row',
} as const;

/** `uiContent.insights.forecast`. */
export const FORECAST_COPY = {
  heading: 'Revenue forecast',
  yearEnd: (date: string): string => `To the financial year end, ${date}.`,
  /** A location with no billing before this month has a table of its own. */
  renewals: (location: string): string => `Scheduled renewals at ${location}`,
  basis: 'Memberships renewing on their own schedule',
  uncertain: 'This forecast is uncertain',
  shortHistory: 'there are fewer than three months of billing history',
  renewalsOnly: 'it counts scheduled renewals only, with no cancellations, joiners or class packs',
} as const;

export const FORECAST_TEST_IDS = {
  basis: 'insights-forecast-basis',
  uncertain: 'insights-forecast-uncertain',
} as const;

/** The member insights notice on the join page (`uiContent.gym.insightsNotice`). */
export const JOIN_NOTICE_TEST_ID = 'gym-insights-notice';

/** Copy on the dashboard (`uiContent.insights.dashboard`). */
export const DASHBOARD_COPY = {
  heading: 'Today',
  lastMonth: 'Last month: ',
  showRecords: (figure: string): string => `Show the records behind ${figure}`,
  records: (count: string): string => `${count} records`,
} as const;

/** The names on the figure cards (`uiContent.insights.dashboard.figures`). */
export const DASHBOARD_FIGURES = {
  classes: 'Classes today',
  checkIns: 'Check-ins today',
  activeMembers: 'Active members',
  newMembers: 'New members this week',
  trials: 'Trials this week',
  revenue: 'Revenue this month',
  failedPayments: 'Failed payments this month',
} as const;
export type DashboardFigure = (typeof DASHBOARD_FIGURES)[keyof typeof DASHBOARD_FIGURES];

/** `InsightsTestIds` in the app. */
export const DASHBOARD_TEST_IDS = {
  figure: 'insights-figure',
  figureValue: 'insights-figure-value',
  sessionRow: 'insights-session-row',
  trend: 'insights-checkin-trend',
  drilldown: 'insights-drilldown',
  drilldownRow: 'insights-drilldown-row',
} as const;
