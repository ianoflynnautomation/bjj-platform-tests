# Performance baselines for this app

The `devtools` skill (from the shared kit) is app-neutral. This file holds what it
measured on this app, so a new number has something to compare with. Add a dated line
when a baseline changes.

## Boot path (`boot-profile.js`)

**Reading it.** `bootstrap()` loads the flags and the route chunk in parallel and renders
when both are in (the chunk wait is capped at 1 s), so the page commits with no Suspense
fallback and the list fetch starts straight away. Look for:

- A gap between `max(featureFlag.end, last route chunk)` and `listApi.start`: the page
  waits before it fetches. A gap of about 300 ms means a Suspense fallback committed and
  React's fallback throttle (`FALLBACK_THROTTLE_MS`) is holding the page back. The chunk
  probably missed the preload, as it did on every route before 2026-11-01.
- `contentMs` well after `listApi.end`: rendering or an entrance animation delays content.
- `cls` over 0.1: something shifting as data lands. On 2026-11-01 every route settled at
  about 0.002, so any shift worth reporting is new. The footer is the usual suspect: a
  loading state shorter than the viewport leaves it on screen until content pushes it out.

Docker numbers are lower bounds, because AKS adds network, TLS and the Cloudflare edge.

**As a regression gate.** `npm run test:perf` (`tests/performance/`, opt-in `perf`
project) asserts the same shell, content, LCP and CLS budgets per route. Use this script
to explain a miss, and the test to catch one.

**Turning it into a test timeout story.** If `slow4g.shellMs` approaches
`TIMEOUTS.appBoot`, a cold CI environment will time out in `gotoRoute`. That is an
environment or app finding. Raising the timeout hides it.

## Leak check (`leak-check.js`)

Baseline on 2026-10-30 (Docker): heap +7% over 4 rounds and flattening, while listeners
(199), nodes and documents stayed flat, so no leak.

## JS coverage (`js-coverage.js`)

On 2026-11-01 (`/events`, Docker) it found 511 kB of
JS (uncompressed), 298 kB of it unused, mostly in `vendor`. An `msal` chunk here is a
regression: it should load only for a write. Large and mostly unused points to code
splitting in the app.
