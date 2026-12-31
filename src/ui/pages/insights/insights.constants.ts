/** The admin area's Dashboard tab (`paths.adminDashboard`). */
export const INSIGHTS_ROUTES = { dashboard: '/admin/dashboard' } as const;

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
