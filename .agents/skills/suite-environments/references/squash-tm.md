# Squash TM in this suite

The `squash-tm` skill comes from the kit's optional `pw-agentic-squash` plugin and is
enabled by `"integrations"` in `agentic.config.json`. This file holds what is specific
to this suite.

- Full reference: [`docs/squash-tm.md`](../../../../docs/squash-tm.md).
- Folder layout: `src/squash-package/squash-config.json`; Squash folders start at
  `BjjPlatform/Features/<Feature>` (for example `BjjPlatform/Features/Gyms`).
- Client source: [playwright-squash](https://github.com/ianoflynnautomation/playwright-squash).

## Local Squash

Local Squash: `squash-tm/` (`./init-squash.sh`, `docker compose up -d`),
UI at `http://localhost:8080/squash`. That stack holds port 8080, which is also
the documented minikube port-forward. When both are needed, pass the app's
`BASE_URL` / `API_URL` explicitly.
