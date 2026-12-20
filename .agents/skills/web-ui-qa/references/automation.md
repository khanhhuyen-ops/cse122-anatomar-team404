# Browser automation guidance

- Inspect package scripts and project configuration first; reuse the existing runner, auth fixtures, baseURL and browser projects. Use project-local commands (for example `npx --no-install playwright test` if Playwright is already installed); verify CLI flags against the local version when needed. Do not silently add new tooling or download browsers.
- For a new authorized harness, prefer Playwright Test for browser automation; use a separate QA directory or existing test conventions. Keep test data deterministic; never commit credentials or session state. Use environment variables and test fixtures.
- Prefer role/name, label, text or explicit test IDs. Avoid brittle DOM positions, force-click, fixed sleep and overbroad selectors. Assert navigation, rendered state, server response where relevant and persistence separately. Do not bypass real user interaction merely to make tests pass.
- Capture `pageerror`, console errors and failed requests, but also inspect HTTP error responses (a completed HTTP 500 is not a requestfailed event). Classify errors with context; redact query strings, bodies, tokens and personal data before reporting. Do not fail on every third-party warning without investigation.
- For visual snapshots, stabilize browser, OS/fonts, viewport, data and theme. Wait for fonts/assets and expected state. Disable incidental animations only for baseline comparisons; test animation behavior separately. Store actual/expected/diff and do not regenerate approved baseline automatically.
- For accessibility, manually navigate with Tab, Shift+Tab, Enter, Space and Escape as appropriate, and check modal focus restoration. Automated checks do not replace manual review. For performance, record run conditions, cold/warm cache and multiple runs where possible.

## Example test pattern (adapt to the actual app)
```ts
import { test, expect } from '@playwright/test';

test('primary navigation opens the documented destination', async ({ page }) => {
  await page.goto('/');
  // Replace with the actual accessible link name and expected destination.
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});
```

This is an illustrative template, not a verified application test. Never report it as executed unless adapted and actually run.
