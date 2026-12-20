# QA report template

## Summary
- Target / commit / environment / date:
- Scope and exclusions:
- Tools and versions, browser projects, viewports, roles:
- Design baseline and acceptance criteria:
- PASS / FAIL / BLOCKED / NOT RUN / total planned:
- Executed pass rate (N/A if none):
- Release recommendation: ready within tested scope / conditional / not ready / insufficient evidence. Explain criteria and remaining risks.

## Test matrix
| ID | Route / state | Browser / viewport | Steps or assertion | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|

## Defects (repeat per confirmed issue)
- ID and short title:
- Severity and priority:
- Environment and preconditions:
- Reproduction steps (numbered):
- Expected versus actual:
- Frequency / reproducibility:
- User impact:
- Evidence (relative screenshot / trace / logs):
- Suspected cause (label as hypothesis unless verified):
- Suggested fix and regression assertion:

## Severity rubric
- Critical: primary service unusable, serious data loss or security/privacy exposure; release blocker.
- High: essential journey fails, major accessibility barrier, or substantial supported-device breakage without reasonable workaround.
- Medium: localized functional or usability defect with workaround or limited reach.
- Low: minor cosmetic inconsistency or inconvenience without material functional impact.
- Priority reflects business urgency separately from severity; explain if different.

## Evidence index
| File | Test ID | What it proves |
|---|---|---|

## Untested areas, limitations and recommendations
Separate confirmed bugs, hypotheses, UX suggestions and deferred coverage. If fixes were authorized, list modified files and before/after results; otherwise state that product source was unchanged. Do not fabricate artifacts or links.
