# Test modules and matrix

Use only relevant rows. Assign each case an ID and an observable expected result before running it.

| Module | Checks |
|---|---|
| QA-01 Visual | Alignment, grid, typography, spacing, icons, color consistency, image crop, broken assets, text wrapping, clipping, z-index, modal overlays, dark/light if supported; compare reference at same viewport and state. |
| QA-02 Responsive | Navigation collapse, touch targets, horizontal overflow, tables, cards, charts, sticky elements, safe scroll, modal fit, orientation; test long labels and zoom. |
| QA-03 Functional | Navigation and deep links, back/forward, buttons, tabs, dropdowns, search/filter/sort, pagination, forms, validation, dialogs, upload if supported, role-specific flows. |
| QA-04 States | Loading/skeleton, empty, error and recovery, offline/slow network, success feedback, disabled states, repeated clicks, session expiry if supported. |
| QA-05 Accessibility | Keyboard order, visible focus, no keyboard traps, accessible names, labels/errors, semantics, contrast, reduced motion, zoom/reflow, status announcements; use axe if already available. |
| QA-06 Compatibility | Chromium, Firefox, WebKit where installed; compare critical flows and rendering; note OS, browser version and emulation limitations. |
| QA-07 Performance | Observe page loading, layout shift, long tasks, asset size and slow requests; measure repeatably if available. Lab metrics are not production field metrics. |
| QA-08 Browser health | Console errors, uncaught exceptions, failed resource/API requests, invalid routes, mixed content and unexpected redirects; distinguish intentionally mocked or expected errors. |
| QA-09 Visual regression | Compare approved screenshots using stable settings; inspect actual/expected/diff, mask only explicitly volatile regions, preserve baselines. |
| QA-10 UX | Feedback, discoverability, consistency, error recovery, readable hierarchy, animation and transitions, local language and long content; separate subjective recommendations. |

## Default viewport selection (CSS px)
- 360 x 800 and 390 x 844: small/common mobile
- 768 x 1024: tablet
- 1024 x 768: small desktop/tablet landscape
- 1440 x 900: desktop
- 1920 x 1080: large desktop if relevant
- Also test 1 px below/above documented breakpoints, long content, and zoom or reflow where applicable. Use 320 px reflow check for accessibility where appropriate. Do not imply these are physical devices.

## Prioritize by risk
P0 journeys: sign-in (if present), primary navigation, main task completion, important forms, error recovery. Then representative secondary routes and shared components. Test keyboard and mobile for critical flows; scale across browsers and themes based on actual support. Track exact route, role, data, viewport and state per test. A landing page screenshot is not a full-site test.
