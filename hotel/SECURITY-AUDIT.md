# Naamoq HMS 0.9.0 · design and security verification

**Decision — ready for controlled evaluation with fictional records. Hold production.** The signed-in application, role boards, practice front end and local marketing build were exercised on loopback. No deployment, real customer access, installation, real payments, tax filings or external account changes took place. This first-party verification cannot grant independent assurance or regulatory approval.

See [the coverage matrix](COVERAGE-09.md), [local setup](OPERATIONS-09.md) and [the baseline security assessment](AUDIT-08.md). Screenshot links in the coverage matrix are relative to the companion evidence directory. The unchanged application package and testing evidence are separate downloads.

## What changed

The desk now opens on Overview. The signed-in outlet supplies room states, occupancy, arrivals, reservations and room-night values. src/Overview.tsx and src/deskWeek.ts implement the chart, guest or room finder and room-type timeline. The calendar defaults to yesterday through the next five days, so Sunday still shows upcoming work. Selecting a date changes the chart readout. The metric menu switches between the scheduled room amount and nights. Stays count through the night before departure with the existing one-night minimum. Amounts are based on stored rates with the room rate as a legacy fallback. Changes to a stay can change the planning history. This is separate from the journal and cash reconciliation.

The desktop rail and mobile navigation in src/main.tsx preserve the operational routes and property menu. Owners have a fifth mobile More control to reach service, administration and reports. Reception has four authorized routes, a filtered chart and an availability figure in place of closed history. Kitchen and housekeeping remain on dedicated boards. The new views use the same in-memory role projection and existing authenticated commands. They do not fetch new guest fields or keep a separate database. Search is local to that projection. It does not search IDs, contact numbers or notes.

src/premium.css applies the green navigation, light surfaces, type and controls at screen media sizes. Existing receipt visibility rules remain in effect. site/ contains the public page, local fonts at build time and five explicitly selected synthetic preview captures. Pricing remains unannounced and subscription actions remain simulations. The preview HTML and its hard-coded hotel were not installed as the application.

## Baseline and boundaries

The archived 0.8.0 package was retained. Its 105-file manifest is in baseline-08.json. Direct source comparisons confirmed that the Worker authorization code, records and journal logic, booking and settlement domain, offline queue implementation, recovery controls, session and WebSocket handling were unchanged from that release. Bundles differ because they embed the rebuilt app. No schema migration is introduced by this release. The legacy demonstrations and historical ZIPs are fixtures. The verification target is the newly extracted candidate.

The browser remains untrusted. worker.mjs:69–125, 195–215 and 366–440 bind the session, grant and outlet, apply per-role read projections and export checks, and restrict writes and restore. WebSockets publish scoped revision notices. src/staffDesk.ts:8–197 scopes local operations, requires reauthorization, and retains retry IDs. Offline work remains provisional. Revocation cannot immediately recall an offline device. records.mjs:43–104 retains audit and transaction evidence separately from the last 100 recovery snapshots. See AUDIT-08.md for detailed trust boundaries and limitations.

## Build and repeatable checks

From hotel, build TypeScript, the client and the three web targets, seal the manifest, package and extract to a new local directory. Run the final command from the extracted hotel folder. The test machine used its existing ancestor node_modules and Python packages. A fresh dependency installation was not tested.

```
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
node build-cloud.mjs
node build-site.mjs
node build-rnd.mjs
python -X utf8 verify_candidate.py --seal
# From the clean extraction
python -X utf8 verify_candidate.py
```

The release ZIP contains the locked source, generated assets, tests, operating instructions and three previous migration fixtures. Verify the supplied SHA-256 file before opening. The release hashes are checksums, not publisher signatures.

| Object | SHA-256 |
|---|---|
| Preserved v0.8.0 candidate | 6b5fd42a0419f9000eb415bedaee2d2a14261fd6840777ab7abc36cf91f7b2f3 |
| Tested v0.9.0 ZIP | 650d28ad33d790ee8afa933d9cb7ddc104499afb350b53497db363854e2c6ae6 |
| Manifest before and after validation | 391ebe6bf297c9dbdda5f524150e2a27bc1e71cbfe15d90716838541796bb6ff |
| Staff Worker | 415f362398252ad8fd27f3612106b438cbbc6b60c734b068a4e842264f37963c |
| Practice Worker | c290461acaeae11f50c8c663e87be52de1b4da9eedf70844a5e92bb043426cde |
| Public Worker | 32366e9b5230a9f39dc2050985e0c5cb9faab71826b625e4cc3300013d039345 |

## Corrective passes

1. **Initial layout review.** The first check still assumed light text on dark navigation. The test now compares the lighter and darker luminance correctly and handles transparent navigation. A later run reached search but Escape cleared the native input and left the overlay open. Explicit Escape handling closes the dialog. Corrected inherited blue mobile navigation, wrapped three-digit room numbers, chart sizing and compacted date controls. See focused/v09-v1.txt through v09-v4.txt. Intermediate discovery runs logged geometry errors. The sealed suite uses assertions.
2. **Workflow and security review.** Focused Worker staff, device, readiness and site suites passed. The move test saved a stay from 101 to 107 with the original NPR 1,800 rate and NPR 500 payment. The test then selected its old room, which correctly needed cleaning. Its next open date was in the future, so the same-day arrival assertion failed. The retest used today's available slot in room 102 before tomorrow's reservation. Admission kept cash at NPR 2,300. No cleaning rule was bypassed. See focused/v09-flow1.txt and v09-flow2.txt. The earlier root Vitest discovery included archived suites. Only the isolated unit count is reported below.
3. **Tablet retest and exact candidate.** The initial 820 px navigation scrolled within its own container. Page-width checks alone missed it. After reviewing screenshots, the first verifier was stopped during the upgrade stage. The earlier ZIP digest was e8348593138d4f312f9519d612c4e83c2ceb5fc6c56ea4d02805cc269281a0eb. The tablet rail, search control and a navigation-width assertion were added. A local targeted retest passed all 11 tablet routes plus the overview at three other widths. The full suite then restarted on a newly sealed extraction. See first-attempt/ and focused/v09-tablet.txt.

## Integrated results

The 13 stages in final/run.txt completed with exit 0. The manifest includes 115 files. All pre-test and post-test hashes match the extracted sources and current working files. Every one of the 131 ZIP entries was compared with its extracted content and ZIP integrity was checked. The evidence ZIP has its own per-file checksum list. Local path prefixes were masked in test logs.

| Suite | Local result |
|---|---|
| Vitest and oxlint | 18 tests in two files passed. Source lint returned zero. Three added tests cover fixed rates, cancellation, departure exclusivity, same-day charging, reservations, empty periods and year boundaries. |
| test_scope.py | Six groups. Two tenants, two outlets, role and export matrix, WebSocket notification scope and revocation, changed-payload rejection and lost response retry. One hundred and four saves plus a restore retained 178 verified audit events. |
| test_drill.py | Nine groups. Historical migration, clean rollback, two-workspace recovery, journal validation, blocked financial restore and a 24-way race with one accepted write. |
| test_v08.py | Ten groups. Legacy v0.6 and v0.7 upgrades, payment continuity after recovery with NPR 1,850 net, authentication and retention controls. The paced run completed 1,200 attempts in 22.9 s with 200 posts, 1,000 conflicts and eight balance checks. The local p50 was 42.88 ms and p95 was 57.42 ms. |
| test_readiness.py | Four groups. Enrollment, test subscription lifecycle, service evidence, device controls, storage pressure, offline reload, reconnect and simulated idle lock. |
| test_views.py | All 11 owner routes at four widths, role boards, four entry forms, 12 account panels, language selection, keyboard search, reservation filters, new booking, guest details and room-change discard. |
| test_desk_flow.py | Two groups. Dialog layouts and a transfer with a fixed rate and advance, followed by a mobile reservation and admission with an unchanged ledger. |
| test_device.py | Five groups. Queue scope, revocation on reconnect, retired summary, CSV and PDF text, and account switching. |
| test_server.py twice | Worker and standalone desk. Synchronized room operations, guest editing, kitchen, housekeeping, spend, statement, backup and session workflows. Worker receipt width was checked with browser PDF metadata. |
| test_site.py and test_rnd.py | Local public sections at 320, 390 and 1366 px, plus separate practice startup, local persistence, offline check-in and server API isolation. |

A separate check_languages.py run used a second emulator on port 5257 with the same verified staff bundle. All 66 combinations of language, owner route and narrow or wide viewport passed the empty-hotel checks. See [coverage](COVERAGE-09.md) for precisely which interactions were tested.

Vite flagged a JavaScript chunk above 500 kB minified and Lucide client-directive warnings. The local workerd logs include loopback socket disconnect diagnostics during emulator runs. The run log records process exits and durations, including these warnings. Review performance and connectivity on real hardware before rollout.

## Remaining release gates

| Gate | Local evidence | Still required |
|---|---|---|
| Migration and disaster recovery · High | Historical upgrades, financial rollback barrier, fresh session epoch, operator checkpoint and restored retry identity | Managed-cloud backup and recovery, including transactions after capture, independent operator reconciliation and downtime targets |
| Financial and commercial · High | Internal booked amounts, itemized payments, credits, refunds, tender checks and simulated plans | Accountant acceptance, fiscal numbering, current IRD process and enlistment, taxpayer permission, verified enrollment, actual provider and subscription controls |
| Access and privacy · High | Tenant isolation, role projection, session removal, recovery, holds, queue scope and export tests | Independent review, device and key custody, identity proofing, operating procedures, legal retention and paper controls |
| Offline · High | Browser disconnect, simulated storage pressure, reload, conflicts and interrupted response replay | Physical restart, brownouts, eviction, long outages, cross-device reconciliation and actual upgrade recovery |
| Scale and audit · Medium | Synthetic concurrency, audit continuity, reconciliation and local alerts | Long-running multi-hotel load, independent off-site checkpoints, paging, monitoring and capacity planning |
| Design and devices · Medium | Rendered layouts, navigation, languages, user actions and browser print output | Independent accessibility and language review, real Android/iOS and printers, hosted service-worker and authentication tests, hotel acceptance |

Do not infer production readiness from local passing results. Keep the unauthenticated practice service separate and use only fictional records until the outstanding acceptance evidence is available.
