# Naamoq Hotels 0.8.0 · security and release review

**Release decision — hold production.** Use only disposable local workspaces with fictional guests and money. This is a first-party engineering assessment. All six original gates still require external acceptance. The deployed site, phone APK, credentials and hotel data were left alone. No real charges, taxpayer submissions, external accounts or deployments were used.

Read [the 0.7 findings](AUDIT-07.md), [the operator guide](OPERATIONS-08.md) and [the fiscal review](NEPAL-BILLING.md). All file references are relative to hotel/ in the tested candidate. Companion evidence contains screenshots under views/, the test summaries with local paths masked under final/, and the earlier attempts under focused/ and baseline/. A pass below applies only to the named scenario and runtime.

## Scope and trust boundaries

- **Staff web app.** The browser is untrusted. worker.mjs:29–68 chooses the workspace object. One Durable Object holds one hotel organization’s operational data. Each outlet has a separate Records namespace and its own revisions, staff, journal and audit rows. The original main outlet retains the legacy layout. An owner is shared within the workspace. The server rechecks the live session, epoch, role, outlet and grant for data operations (worker.mjs:69–89, 110–124, 195–215, 366–435). Login, recovery, invitation and setup routes have their own controls. Session status can bootstrap a matching cookie. A workspace link is not a credential.
- **Sync.** WebSocket admission, notifications and revocation use the session and selected outlet (worker.mjs:90–109). Notifications carry a version. Reads apply role projections. Writes use version checks, scoped request IDs, journal and revision updates (records.mjs:43–104 and worker.mjs:414–440). The server keeps 100 recent snapshots. Its audit and accounting tables have separate retention. Customer restores do not rewind them.
- **Device.** src/staffDesk.ts:8–65, 82–197 handles session storage, encrypted local work, queue locking, replay and the separate review summary. The network is required for first login and reauthorization. A new account or new grant must not inherit the previous operator's pending operations. Switching outlets reloads a new scope. Only authorized summary data is available for review after revocation. Cached application assets are separate from authenticated responses. A compromised browser, unlocked device or malicious extension remains a risk.
- **Separate runtimes.** Local Miniflare with SQLite Durable Objects is the SaaS test target. Edge exercises staff and public pages on loopback. The standalone Node desk is a separate legacy path. Passwordless practice has its own Worker and storage. Neither the Node test nor practice establishes hosted tenant security. Use a distinct practice origin and binding in any future staging environment.
- **Operators.** External audit verification, vault keys, trusted public keys and last checkpoint pins are operator responsibilities. The fixture signs evidence with a separate local key. This does not establish independent human custody, immutable storage or an independent penetration test.

## Defensive testing

### Round 1 · archived baseline — PASS on loopback

The v0.7 ZIP SHA-256 was 09686ef648c2521068b7c6235466eeaefe939b1ceab1d13e743d22b6eec66618. All 18 listed runtime hashes matched before and after replay. In the extracted v0.7 hotel directory, run each command separately.

```
python -X utf8 test_scope.py
python -X utf8 test_drill.py
python -X utf8 test_device.py
$env:HMS_TEST_CLOUD="1"
python -X utf8 test_server.py
```

Four suites passed. Six scope groups included 104 saves, restore and 178 verified audit events. Nine drill groups included legacy migration, financial rollback refusal, cold recovery, opening cash and synthetic onboarding. Four browser groups included actual CSV/PDF content checks and offline replay. Staff tests covered 80 mm receipt metadata, redaction and synchronization. See baseline/*.txt.

### Round 2 · focused changes and retests

| Result and severity | Finding, correction and evidence |
|---|---|
| **Failed → passed · High** | Owner proof throttling counted legitimate repeated actions. A valid hold operation returned 429. worker.mjs:271–302 now reserves an attempt during verification, refunds a successful proof and separately caps invalid authenticator setup codes. test_v08.py:99–160 verifies repeated valid checks, denial throttling, activation, code replay, recovery and device loss. See v08-focus-backend.txt and v08-retest-backend.txt. |
| **Passed · High** | python -X utf8 test_v08.py exercised the v0.6 branch and v0.7 payment upgrade fixtures, checkpoint validation, credit/refund accounting, invitations, simulated subscription retries and 1,200 competing writes. v08-focus-migration.txt contains ten grouped checks. |
| **Passed · High** | python -X utf8 test_device.py exercised five browser groups. After a staff grant was retired, an owner could check a pending NPR 70 claim without guest fields or changing the server's NPR 500 cash. See v08-focus-device.txt. |
| **Failed → passed · Medium** | python -X utf8 test_readiness.py initially sent Tab before the page was ready, then matched a hidden duplicate fiscal warning. The test now waits for the entry controls, checks visible focus and scopes the warning to the open section. A browser timer jump stalled during the idle-lock simulation. The new test advances the page clock on a simulated visibility change and checks the sign-in screen and absence of guest text. Four groups passed. This does not time a real sleeping device. See v08-focus-ready.txt, v08-retest-ready.txt, v08-ready3.txt and v08-ready4.txt. |
| **Failed visual review → passed retest · Medium** | python -X utf8 test_views.py passed geometry checks but dark inactive labels were hard to read on navy. src/summit.css corrects the cascade, and test_views.py now checks navigation text against its dark background, using a navy reference for transparent buttons. The new pass covers 1440, 390 and 320 px, three language settings, document width, visible button/select size and 44 px main phone targets. See v08-view1.txt and v08-view2.txt. |
| **Interrupted · no release credit** | The preliminary extraction with the older clock test was stopped during the upgrade suite after unit, lint, scope and drill passed. The revised test was repackaged and the full sequence started from the beginning. The superseded ZIP digest was caa4758c00ee45a8e8b01b096a2a1f49ccbbc165922122ab129b330bfde1cfe7. |

### Round 3 · final sealed candidate

Build from hotel with Node, TypeScript and Vite, then generate the staff, public and practice bundles. The packaged test ran from an isolated extraction with the existing developer dependencies in an ancestor directory. It did not install packages into an empty machine. The verifier removes the test URL and persistence overrides. Only loopback hosts and generated data were used.

```
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
node build-cloud.mjs
node build-site.mjs
node build-rnd.mjs
python -X utf8 verify_candidate.py --seal
# After packaging and extracting into a new folder, from its hotel directory
python -X utf8 verify_candidate.py
```

| Artifact | SHA-256 |
|---|---|
| Previous staff Worker | e016709655dba96dd099358e21372add86f996a80720022ca235cc1370d93a97 |
| Candidate staff Worker | 894564052a1d1848168d735db12785fcf64cd631a669104b52fddb2fb7129ddc |
| Candidate sealed.json, final/artifacts.json and final/verified.json | d4e5de1fa1305c102e145b1dae9e22a842c5bdd50df75949c3e2e4f42c18a8c2 |
| Tested candidate ZIP | 6b5fd42a0419f9000eb415bedaee2d2a14261fd6840777ab7abc36cf91f7b2f3 |

The ZIP includes historical archives only as fixtures. Check the separate release SHA256 file before extraction. The hashes support repeatability. An independent publisher did not sign the release.

**PASS for the named local scenarios.** 12 verifier stages returned zero. See final/run.txt for elapsed times, and each named log for output. Before and after manifests match for all 105 sealed paths. The package check additionally compared every archived member to the extracted file and tested ZIP integrity. Windows workerd emitted intermittent loopback socket disconnect diagnostics, including WSARecv 64 and WSASend 10054. They are retained for review. No inference about hosted network reliability follows from a passing test.

| Stage | Result |
|---|---|
| unit, lint | 15 unit tests in one file passed. oxlint returned zero on src. |
| scope | 6 grouped checks passed, including the role matrix, cross-tenant/outlet refusal, WebSocket isolation and audit chain. |
| drill | 9 groups passed, including the two-workspace restore and independent evidence verification. |
| upgrade | 10 groups passed. The final paced run took 24.78 s with p50 48.03 ms and p95 67.52 ms. |
| readiness, views, device | 4, 3 and 5 groups passed respectively. The 25 screenshot files are from the tested extraction and use simulated guests. |
| staff, node-desk | Staff Worker and standalone desk browser tests passed. Only the Worker test checks the 80 mm media box. |
| site, rnd | Public website and separate practice tests passed on local services. |

## Six launch gates and follow-up decisions

### 1 · High · Migration, rollback and disaster recovery

**Local pass.** test_drill.py:55–121 covers a v0.5 single-property owner and staff upgrade, three revisions, NPR 400 opening cash, refusal to restore across financial activity, clean rollback before new payments, and a separate two-workspace recovery with a fresh session epoch. test_v08.py:23–98 preserves a v0.6 branch and payment identity. The v0.7 exercise includes a prior cash deposit, checkout, credit and refund before the new snapshot. The restored copy showed NPR 1,850 net, rejected the old cookie and recognized a retried checkout. checkpoint8.py:10–35 rejects a stale, altered or mismatched snapshot against an external pin. service_vault.py:15–53 handles the stopped emulator copy.

**Pending.** A stopped emulator is the only full-service restore tested. Run managed backups, point-in-time recovery, every deployed schema, binding and secret recovery, write freeze and a post-payment rollback drill with an independent operator. The tests cannot recover transactions after capture. Reconcile every tender with trusted external records and establish acceptable downtime and loss limits. Never open an old ledger to new charges.

### 2 · High · Finance, onboarding and fiscal integration

**Local pass.** records.mjs:58–104, controls.mjs:13–56 and assurance8.mjs:55–76 cover journal deduplication, opening movements, adjustments, paired accounting projections and internal TEST statements with credit references. The earlier drill verifies NPR 1,675 net on NPR 1,800 gross. A second drill reconciles NPR 1,900 gross less a NPR 50 credit with a matching refund. Retrying the same ID and payload produces one payment. Changed payload, stale base, wrong outlet and mismatched grant are rejected. A blank local workspace, staff invitation, session removal, subscription request, pause and resume were exercised. The UI sends a version and retry ID for simulated plan changes. Legacy plan requests can omit these. No billing provider is connected.

**Pending.** Get accountant approval for cash counts, chart of accounts, period close, opening balances, VAT categories, rounding and fiscal numbering. Amounts are currently whole NPR converted to paisa for review. VAT is unknown, submission is disabled and the TEST reference is internal. Confirm current Nepal IRD requirements, authorized sandbox results, enlistment and taxpayer authorization separately. Obtain business terms, prices, identity verification, authenticated production signup, provider reconciliation, cancellation and signed webhook tests before accepting subscriptions. Public marketing remains English. No approval or pricing is assumed.

### 3 · High · Access, guest privacy, export and device loss

**Local pass.** worker.mjs:126–198, 222–265, 271–364 and 387–410 implement outlet-bound invitation acceptance, session termination, account changes and recovery. The optional owner authenticator requires a recovery method. Independent test codes cover missing, wrong and repeated codes. One-use recovery removes that factor. Re-enroll immediately after a reset. Staff suspension retires the grant. Holds prevent redaction and restore for the entire outlet until released. Guest redaction removes earlier live recovery points for that outlet.

| Surface | Evidence and limits |
|---|---|
| Guest register | src/main.tsx:345–346, 878 and 1123, src/staffDesk.ts:68–81, test_device.py:98–132. Masked CSV and authorized print exclude the fixture phone and document number. Explicit reveal allows them in the owner CSV. Implicit print excluded guest content. |
| Inventory and period | src/Inventory.tsx:16 and src/Reports.tsx:62. Parsed inventory and period CSV fixtures exclude guest name and ID and contain expected stock or totals. |
| Statements, tasks, cash and reports | src/operations.tsx:202, 369 and 459, src/main.tsx print calls and worker.mjs:207–213. PDFs were parsed for expected content and excluded private fields. test_scope.py:70–92 checks the desk receipt projection with name only and denies private phone, document, address, origin and notes. test_server.py checks owner print text and the 80 mm browser media box. No claim that every role printed every layout. |
| Backup and service evidence | src/Archive.tsx:10–27, src/server.tsx:476 and worker.mjs:266–269. Owner archive is sensitive by design. Tests check the download for guest plaintext and role restrictions, plus independent service evidence verification. A hotel export does not restore authentication or service state. |
| Offline and revoked access | test_device.py:39–97 and test_scope.py exercise different outlets, identical account names at another tenant, revoked sockets and reauthorization. A locked page hides the desk. Loss of connectivity can delay any revocation. |

**Pending.** Independent security and privacy review, mandatory authentication policy, identity proofing, key escrow, recovery channel protection, signed-off retention, training and managed-device loss procedures. Devices and paper already in someone's possession cannot be recalled. Free text, downloaded copies, browser storage and off-site backups need separate controls. The lock is a browser feature and does not replace a secured operating system.

### 4 · High · Outages and offline reconciliation

**Local pass.** src/staffDesk.ts:94–197 replays the original operation and ID only under a matching session. A competing payment or date change stops replay. Storage exhaustion, disconnect, tab reload, linked deposit, offline check-in, reconnect, role changes, manual conflict and amount-only financial review were exercised. A new owner review requires the original profile and a supported retired grant. It exposes a summary for reconciliation, never an automatic duplicate payment or the complete guest draft.

**Pending.** Test physical outages, power loss, cold restart, long clock shifts, browser eviction, interrupted upgrades and multi-day recovery on the hotel's actual equipment. Older drafts without summaries and lost devices cannot be recovered through this feature. A first login and a fresh authorization require connectivity. Restrict access, keep paper fallback and reconcile provisional entries before collecting more money.

### 5 · Medium · Scale, audit and monitoring

**Local pass.** 104 saves plus restore retained 178 verified audit events, including account changes. records.mjs:43–69 separates audit and retry identity from snapshots. test_scope.py verifies actor and event continuity. The drill checks tamper, truncation, missing prefix and 106 expenses across two ledger pages. A further 24-way race allowed one write. The paced test uses six concurrent requests per revision over 200 revisions. Every batch had one winner, 1,000 conflicts overall and eight intermediate balance checks. checkpoint8.py checks archive digest, signed continuity, tenant and pin. Its local monitor reported actual denial activity and simulated capacity and payment differences.

**Pending.** The key and checkpoint in the drill belong to the same test operator. Establish independently held keys, off-site append-only checkpoints, periodic collection, missing-sample detection, escalation, paging and incident exercises. Unanchored history remains exposed to a privileged storage operator. Test representative many-hotel workloads, larger payloads and longer peaks. The 5 MB whole-property cap, bounded snapshot count and growing durable tables still require capacity planning. Local timing is not a production service level.

### 6 · Medium · Design, accessibility, language and devices

**Local pass.** src/summit.css and src/ridge.svg provide a tinted staff workspace, navy navigation, teal actions, illustrated occupancy, status badges and distinct room selection. The main visual overrides apply to screens. Desktop and mobile layouts were inspected, including the front desk, stay, guest details, bill, language views and reports. The narrower room view keeps the due amount and checkout together. test_views.py captured sign-in, ten desktop sections and mobile views with English, Nepali and Roman Nepali. test_readiness.py exercised keyboard focus, language metadata and settings. test_server.py parsed printable text and checked the receipt width.

**Pending.** Validate hosted cookies and service-worker upgrades on the actual domains, a signed phone installation, Android and iOS interruptions, physical A4 and thermal printers, QR scan quality, screen readers, zoom, independent WCAG review, native speaker review of all three language choices and first hotel acceptance. Automated layout checks do not certify visual accessibility.

## Final release rule

Keep real accounts and records out of this candidate. Repeat the integrated checks after any code or packaging change. Approval requires separate staging, operator, security, accounting and fiscal evidence. No hosted, physical, independent or regulatory acceptance is implied by the fixture results.
