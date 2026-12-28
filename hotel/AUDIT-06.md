# Naamoq HMS security and architecture review

## Local candidate based on 0.5.0

This report applies to the local 0.6.0 release candidate. No live data migration, hosted verification or fiscal submission is in scope. Only disposable fictional records are used. The signed APK, R&D Worker, standalone HTML and local Node desk are distinct from the signed-in Cloudflare application under review.

## Baseline findings

| Priority | Evidence in v0.5.0 | Impact and plan |
|---|---|---|
| High | worker.mjs around line 40, HOTELS.getByName('first-hotel') | All staff share one property route. Block multi-hotel rollout until server-side tenancy, outlet membership and cross-scope tests are complete. |
| High | worker.mjs persist and /restore, lines 60–77 and final handle branch | The last 100 snapshots support recovery. Older changes disappear and restoring can reverse money. Add durable audit, financial journal and restore barriers. |
| High | src/server.tsx commit, commands.mjs apply | A stale revision is rejected. There is no durable request identity for ambiguous payment retries. Add transactional deduplication. |
| High | src/main.tsx register and src/operations.tsx print handlers | Export is browser-side and may use stale permissions. Recheck access and prevent implicit printing. |
| Medium | src/server.tsx refresh and commit | Staff cannot record during an outage. Isolate encrypted local drafts by grant, hotel and outlet. Require fresh authorization on replay. |

## Trust boundaries

The browser is untrusted. Public assets and the R&D demo have no authority on the staff service. The HTTPS Worker accepts a same-origin session cookie. The HotelDesk Durable Object owns credentials, operations and recovery state. Role projections control which fields leave storage. Once authorized records are displayed a browser or device owner can retain a copy. Offline clients cannot discover revocation until reconnect or expiry.

## Verification plan

The first-pass table records intermediate findings. See the retest table for the latest results. No production readiness claim.

## First emulator pass · superseded by the retest table

| Result | Check | Evidence |
|---|---|---|
| PASS | Local Worker authorization matrix | python test_scope.py used two provisioned workspaces and two outlets, cookie mismatch, role mismatch, staff denial on owner routes and nine export types. |
| PASS after fix | User list, replacement and revoke | First run failed on the synchronous KV list iterator. Changed Records.users to iterate entries. The replacement invalidated the previous grant and a revoked kitchen session failed read, work, export, restore and command. |
| PASS | Duplicate-safe posting | Disregarded the first payment result and retried with the identical request ID and payload. One payment remained. Changed payload and stale second request returned 409. Over-credit and excess refund rejected. |
| PASS | Journal and retention | A 1,800 cash settlement, 350 credit and 300 refund produced 1,500 net. Counting 1,490 gave a difference of −10. Blocked a restore across payment. After 104 subsequent saves and an allowed restore, the journal matched and 178 audit events formed a continuous digest chain back to setup. |
| PASS | Existing model and landing | npm test passed 15 tests. python test_site.py passed widths 1366, 390 and 320 on local static assets. |
| FAILED on first pass, fixed below | Browser suite | First inventory save failed because the optimistic snapshot mutated its own base revision. Separated the provisional version in staffDesk.ts. Rerunning browser checks. |

### Data paths

Workspace names route to separate Durable Objects. The original first-hotel and main keys stay in place. The owner is workspace-wide. Each staff credential belongs to exactly one outlet and role. New outlets use validated, server-generated IDs, prefixed KV records and their own snapshot tables. Journal, audit and request rows include the outlet key. An owner switch rotates the cookie. Staff must sign in through their own outlet link. The server derives the current role from a live grant, checks the request scope and rejects mismatches before routing data. WebSockets validate the cookie, grant and outlet on upgrade and again check session membership before sending a revision number. No guest fields are in notifications.

Only the staff shell is cacheable offline. The browser uses a separate IndexedDB database, an encrypted record per grant and tab-scoped session material. Workspace and outlet are bound to encryption context. A device with a previously authorized session may read already cached data until expiry while disconnected. The server always rechecks membership before replay. Revocation rotates access, but cannot remotely erase devices. Session keys in the same browser do not defend against malicious scripts or an unlocked device.


## Retest evidence by control

The files and line numbers below refer to this checkout. Tests ran locally with Miniflare, a SQLite-backed HotelDesk, and disposable Edge profiles. No external tenant records were read. The Windows emulator occasionally logged WSARecv #64 when a socket disconnected during the tests. This did not change the assertion results.

| Status | Evidence | Local result |
|---|---|---|
| PASS | worker.mjs 35–46, 61–97, 100–155, test_scope.py | Workspace routing, cookie, scoped grant, role and outlet checks. Cross-outlet WebSocket upgrade returned 401. Updating the other outlet produced no notification, the right outlet sent its revision and revocation closed the connection. |
| PASS | records.mjs 7–59, worker.mjs handle, test_scope.py | User grant, replacement, revoke, restore, export and financial actions recorded with actor, server time, outlet, request ID and outcome. Successful posts, audit and dedupe share a transaction. The tests reconstructed each digest independently and checked that guest name, phone, ID, notes, setup secret and passwords were absent. Requests without a valid session are rejected before the outlet trail. |
| PASS | records.mjs 54–110, commands.mjs apply, shared.mjs updated | A lost-result simulation ignored the first result and sent the same payment again. The immutable request fingerprint prevented altered retries. Explicit receipt projection returned names and statement fields without address, guest ID, phone, notes or guest history. Refunds also reach the daily cash report through domain.ts payments. |
| PASS after fix | src/staffDesk.ts 10–123, src/server.tsx commit, build-cloud.mjs, test_device.py | A first notice overlapped Check in. Moved it inside the view. Check-in without a network, reload in the same tab, a 500 deposit against the offline stay, reconnect and exactly one posting passed. A concurrent 40 conflicted. A 70 draft after revocation never posted. Same username on another outlet and tenant did not see the first stay or queue. |
| PASS | src/Inventory.tsx 16, Reports.tsx 62, main.tsx 345, src/staffDesk.ts authorize | Inspected downloaded CSV files. Inventory carried stock columns, period totals included 500 and neither included the guest name or document. Register masked phone and ID by default and the authorized owner reveal included both. |
| PASS | src/main.tsx 875 and 1120, operations.tsx 365 and 455, hotel.css print rule | test_device.py exercised the print buttons with a print hook then parsed browser PDFs using pypdf. Implicit printing omitted the guest. Authorized register printing included the fixture name but masked phone and document. Housekeeping, cash and report PDFs excluded the private fields. |
| PASS | src/Archive.tsx 26–29 and src/server.tsx Admin, test_server.py | Owner backup fetched through /export. Downloaded encrypted bytes did not contain the guest name. Incorrect recovery password failed without creating the target. Correct recovery to a fresh local desk succeeded and a second restore refused to overwrite it. |
| PASS | test_device.py, test_server.py | Desktop outlet switching, 375 px Settings and mobile role screens. The simulated owner opened a second outlet and its former guest was absent. |
| PASS | src/operations.tsx 201 and shared.mjs updated | In the cloud browser test the final receipt PDF contained Bedding and the guest label. It omitted Test note and Guest request. The test sets the print marker to obtain a headless PDF. The separate authorization matrix verifies front desk and owner bill privileges and denial to other roles. |
| PASS | worker.mjs owner password handler and session checks | Wrong current password rejected. Successful rotation rejected the previous password and invalidated an owner session on another outlet. Audit omitted the password. |

## Build and reproduction

Local candidate 0.6.0. The staff bundle uses index-UzYIHt-r.js and index-BTT3MHK1.css. SHA-256 of cloud/app.mjs is FDB74F9608B6F99A0CCF48E1E9CFB52DA35A6CAFA188A8B77872BDC5C7AD170B. SHA-256 of cloud/public.mjs is 90F496A59877AF586B72EF1893C72F82AF72D9BAA727BC33F672FCA6E6BAB7FD.

Run from hotel on the build PC with Node 24, Python, pypdf, websocket-client, Playwright and Edge. All fixture servers bind to loopback. Run browser suites sequentially. Leave production variables unset. Do not run test_public.py on a claimed property.

```powershell
npm.cmd run build
node build-cloud.mjs
node build-site.mjs
npm.cmd test
npx.cmd oxlint --quiet src
python -X utf8 test_scope.py
python -X utf8 test_device.py
$env:HMS_TEST_CLOUD='1'
python -X utf8 test_server.py
Remove-Item Env:HMS_TEST_CLOUD
python -X utf8 test_site.py
```

**Final local run.** Build and lint completed. All 15 unit tests, test_scope.py, test_device.py, the cloud and local variants of test_server.py and test_site.py passed. The separate Node test exercised SQLite backup and recovery. Its route and restore policies remain single-property. The public site test also clicked About, Pricing, Offline and FAQ at all three widths. The mock disconnects sometimes emitted WSASend 10054 as well as WSARecv 64.

[Mobile outlet view](output/playwright/outlets-mobile.png) · [Desktop outage view](output/playwright/offline-check.png) · [Mobile pricing](output/playwright/pricing-mobile.png)

The scope suite ran repeatedly, including after the refund-to-cash-desk change and password changes. The browser suite initially found an invalid save version. The first offline suite found the overlapping notice. The print harness also used an eval-based wait disallowed by the staff CSP. The harness now polls the print hook without changing the CSP. Desktop and mobile checks used emulated viewport widths, not physical phones. R&D and the hosted 0.5.0 release were left untouched.

## Remaining launch gates

| Priority | Status | Required evidence |
|---|---|---|
| High | PENDING | A staging migration and rollback from the existing single-outlet layout, including legacy staff, the original main snapshots, journal opening balances and a full independent restore of all outlet KV, SQL, identity, dedupe and audit data. The property archive alone cannot restore this service. |
| High | PENDING | Accounting review, Nepal reporting and software-enlistment work in NEPAL-BILLING.md. No tax transmission, no IRD approval. This is an internal subledger. Subscription charging and self-service onboarding are absent. |
| High | PENDING | Independent security and privacy review, access recovery, backup key custody, staff device controls, guest retention/deletion policy and a remote incident procedure. Offline revocation is bounded by reconnect and session expiry. Revoked or reset grants cannot recover locally encrypted drafts. Enforce device locks. |
| High | PENDING | Real hardware power cuts, overnight replay, storage pressure, interrupted upgrades and simultaneous peak traffic. A conflict stops replay and requires manual reconciliation. No cross-day acceptance guarantee, automatic merge or background sync when closed. |
| Medium | PENDING | Off-site immutable audit anchoring, journal verification and retention policy. Hash chaining is a consistency check. A storage administrator can rewrite or truncate the trail. The 5 MB snapshot limit, unbounded journal history, whole-outlet optimistic lock and iteration over sessions need load and capacity testing. |
| Medium | PENDING | Production domain and multi-device session checks, full accessibility and translations, real printers, authorized end-user acceptance and operational monitoring. The standalone Node desk, passwordless demo and APK do not acquire the new staff service protections. |

The release decision is **hold for staging**. The checks above establish local behavior of the paths exercised. They do not establish hosted parity, full regulatory compliance or resistance to a compromised device.
