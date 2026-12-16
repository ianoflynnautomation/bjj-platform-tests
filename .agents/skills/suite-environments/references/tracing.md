# Tracing in this suite

The `trace-correlation` skill comes from the kit's optional `pw-agentic-tracing` plugin
and is enabled by `"integrations"` in `agentic.config.json`. This file holds this suite's
setup.

- Docker (`APP_ENV=docker`): the API runs with `OTEL_SDK_DISABLED`, so only the log
  window works (container `api`).
- Minikube with the observability stack: Tempo by trace id.
- The trace id comes from `src/shared/otel/trace-context.ts`.
- A 429 on `/featureflag` or a list API is the rate limit described in the
  `suite-environments` skill: an environment fault, not code.

Tempo on minikube (`bjj-platform-deploy/.../observability/install.sh full`):

```sh
npm run otel:forward                                              # collector 4318, keep running
kubectl port-forward -n observability svc/tempo 3200:3200         # Tempo query API, keep running
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 PLAYWRIGHT_HTML_OPEN=never \
  npx playwright test -c playwright.ui.config.ts <spec>:<line> --project=chromium-desktop
npm run trace:correlate -- --tempo http://127.0.0.1:3200
```
