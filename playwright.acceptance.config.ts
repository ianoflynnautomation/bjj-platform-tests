import { createApiProjects } from './src/api/config/playwright';
import { createUiProjects, isBillingOffRun } from './src/ui/config/playwright';
import { createBaseConfig } from './src/shared/config/playwright';

// The `@stripe-paid` UI and API projects each run one worker and may run side by side. They share the API's three unpaid
// orders per client address, which holds because every test releases its holds in teardown, so together they hold at most
// two or three. They are not chained with `teardown`: a teardown project cannot have dependencies, and `api-stripe`
// depends on `api-setup` on remote stacks.
// With `PW_BILLING_OFF` set, only the Billing-off project may run, so the API projects are left out too.
export default createBaseConfig({
  projects: isBillingOffRun() ? createUiProjects() : [...createApiProjects(), ...createUiProjects()],
});
