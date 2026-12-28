# Naamoq Hotels 0.7.0 · architecture and security assurance

**Release decision — hold for controlled staging.** This release candidate is for synthetic evaluation. The engineering work covers all six previous gate groups. Each still has acceptance work outside the tested local environment. Do not use this report as a production attestation, software listing or permission to submit invoices.

Read [the operating and recovery guide](OPERATIONS-07.md), [the original findings and control tests](AUDIT-06.md) and [the Nepal billing assessment](NEPAL-BILLING.md). The 0.5.0 and 0.6.0 releases were kept separate. No hosted changes, customer migration, real charges, outbound tax requests or changes to an installed phone were performed in this round.

## Scope and architecture

- The public website, staff Worker, passwordless practice Worker and single-PC Node desk have distinct runtimes. The local trial is restricted to the loopback emulator and an explicit binding. It creates a new random workspace. The hosted pilot still uses the old release. The archived APK was not rebuilt or installed.
- The URL selects a provisioned Durable Object, never authorization. The service checks the cookie, session epoch, role, live account grant and outlet before serving authenticated data paths. Accounts are per outlet except for the workspace owner. HTTP and notification checks are in worker.mjs lines 35–118 and the authenticated dispatch below login. A WebSocket receives revision numbers for its outlet. It does not carry guest records.
- The original main property keeps its KV layout. New outlets have namespaced parts, revision tables, journal, audit and operation identities. records.mjs commits deduplication, money movements, snapshots and their audit events together. Online restore is bounded by the financial barrier and the remaining history. The new full-service drill is separate from a downloadable single-property archive.
- The web shell caches public files only. src/staffDesk.ts seals role-filtered state and pending work per grant, workspace and outlet. The signed-in tab holds key material. It is not protection against an unlocked phone, malicious script or a compromised browser. Replay requires a valid role and grant. Identical request retries return their accepted revision. A conflicting revision or an old Nepal business date pauses new postings. The client-supplied day is a consistency check. The server remains authoritative for booking and checkout validation.
- src/Assurance.tsx implements local trial setup, simulated subscription state, recovery, session control, operational checks and explicit closed-record redaction. worker.mjs lines 125–258 enforce these controls. controls.mjs calculates opening balances, tender differences, billing readiness and accounting entry projections. Records and test logs do not include live guest data.

## Three defensive rounds

Counts below are distinct unit tests or grouped scenarios as labeled. Repeats are not counted as new product features. The Windows emulator may report WSARecv 64 or WSASend 10054 during a deliberately closed socket. Inspect subsequent assertions and the exit code. These warnings are recorded in the logs.

### 1 · Frozen 0.6.0 baseline

**PASS on the previous local Worker.** The baseline archive SHA-256 was D362B322A9EB93F4C724A13737872307A70285903B657FBFE65B3E0F8607F45A. Original Worker SHA-256 was FDB74F9608B6F99A0CCF48E1E9CFB52DA35A6CAFA188A8B77872BDC5C7AD170B. The last 100 recovery snapshots are distinct from the durable audit log.

| Command | Observed result |
|---|---|
| npm.cmd test | 15 unit tests passed |
| python -X utf8 test_scope.py | 6 grouped checks passed. Two workspaces, two outlets, scoped WebSockets, 104 saves, a restore and 178 verified activity entries |
| python -X utf8 test_device.py | 4 grouped browser checks passed. Included an offline deposit, conflict, revoked user, private exports and outlet switch |
| HMS_TEST_CLOUD=1 with python -X utf8 test_server.py | 1 integrated staff workflow passed, including encrypted property backup, recovery and expired access |

Evidence is in output/v07-baseline-*.txt. These tests ran before changing the application. They did not exercise the new controls.

### 2 · Changes, observed failures and targeted retests

| Finding | Resolution and local evidence |
|---|---|
| FAILED on first recovery probe | Windows shortened the temporary root while the member path was canonical. The safety check refused the new archive. service_vault.py now resolves both sides before the containment test. The existing-directory, wrong-secret, corrupted archive and wrong-catalogue tests then passed. |
| FAILED on second drill | The trial test client changed the workspace without loading its new grant. The first read received 401. The harness now requests status as a real new tab does. Server authorization stayed enabled. Recovery and isolation passed on retest. |
| Test harness response cleanup | An expected 409 in the concurrent fixture produced a Python response-finalizer warning. test_scope.py now consumes and closes responses before asserting status. The scaled run passed without the finalizer error. |
| UI review and accounting | The first service view called net statement value cash flow. The updated localized label distinguishes them. The service also compares payment and expense totals to opening balances and posted movements by tender, with a discrepancy warning. |
| PASS on targeted local candidates | test_drill.py ultimately passed 9 grouped scenarios, test_readiness.py passed 3 and test_device.py passed 4. The cloud test_server.py printed and parsed an 80 mm sample in addition to its staff workflow. See output/v07-target-*.txt. |

The targeted build used the same sources as the final build except where subsequent fixes are described above. Test drill inputs came from the original 0.5.0 archive (SHA-256 2A9EA6F1BF8B6995F6FAB2812A19891A2BCA087A9F3686D8755FBF46F8F2D9B7). Its backend was bundled with an empty public assets map and disposable storage. This was a real old-schema fixture, not a copy of a live customer's database.

### 3 · Final integrated run

Use **python -X utf8 verify_candidate.py --build** from the hotel directory. This builds the staff application, marketing page and isolated R&D Worker. It records the exact runtime hashes before testing and compares the same files after the tests. Reproduction needs the original 0.5 archive in the parent directory. All fixture services bind only to loopback. Process output is under output/v07-final. The release checklist below is specific to this build.

<!-- FINAL07 -->
**PASS locally.** Type checking, Vite, the three Worker builds and lint completed successfully. The Vite build warned about bundle size and ignored library-level use-client directives. The release retains a single bundle to support the current offline and standalone packaging approach.

| Script | Result on the exact candidate |
|---|---|
| [Vitest](output/v07-final/unit.txt) | 15 tests passed |
| [test_scope.py](output/v07-final/scope.txt) | 6 grouped checks passed. Cross-tenant and cross-outlet denial, role and export matrix, WebSockets, stale sessions, changed-payload rejection, duplicate-safe settlement and recovery barriers. Rebuilt all 178 audit digests after 104 additional saves and an allowed restore. |
| [test_drill.py](output/v07-final/drill.txt) | 9 grouped checks passed. Old-schema migration and rollback, cold backup integrity, new session epoch, audit and financial tamper detection, parallel posting, scale, trial, privacy, accounting and owner recovery. |
| [test_readiness.py](output/v07-final/readiness.txt) | 3 groups passed. Mobile enrollment and subscription simulation, independent evidence verification and three-language controls, simulated low storage and restart. |
| [test_device.py](output/v07-final/device.txt) | 4 groups passed. Offline check-in and deposit on the same stay, conflict and revocation on reconnect, isolation for the same username across outlets and workspaces, masked and revealed CSV, protected print content and outlet switching. |
| [test_server.py on staff Worker](output/v07-final/staff.txt) | End-to-end staff workflow passed. Parsed A4 and 80 mm output, including itemized charge and private note checks. Verified encrypted property archive recovery, role restrictions, session invalidation and rejection of an unsafe restore. |
| [test_server.py on local Node desk](output/v07-final/node-desk.txt) | One separate single-property workflow passed, including its SQLite recovery path. |
| [test_site.py](output/v07-final/site.txt) | 1366, 390 and 320 px navigation, preview, calculator, FAQ, About and Pricing checks passed. |
| [test_rnd.py](output/v07-final/rnd.txt) | One isolated emulator run passed. Passwordless startup, offline practice entry, separate profiles, no default server writes and no staff read API. |

The final run used Node, Python and Edge on Windows. It exercised only fixture content. Logs contain expected 401, 403 and 409 responses. The passwordless demo was tested with the loopback-only test override. The live URLs in old test scripts are outside this verification workflow. The ZIP includes the old release as a separate migration fixture. Only the hotel folder contains the new candidate. Test logs in the ZIP have local path names minimized.

[Mobile service panel](output/playwright/v07-service.png) · [Offline desk](output/playwright/offline-check.png) · [Pricing](output/playwright/pricing-mobile.png)

## Exact runtime SHA-256 values

| Artifact | SHA-256 |
|---|---|
| cloud/app.mjs | `e016709655dba96dd099358e21372add86f996a80720022ca235cc1370d93a97` |
| cloud/public.mjs | `df18ecd8457f045ded6c59b9aa6549908f6f7b53e8bd482f6aded708c08e00f9` |
| cloud/rnd.mjs | `c6fa8a88525acfc2de6fcdd476f239986a99bdb9d371606ed236167463ffeae9` |
| dist/assets/index-BjzH0HuY.css | `b8bf18441ea175cb273b3adfe1708bb8ebbb9831a7ea8e0ac019956cfc3fcc10` |
| dist/assets/index-CwBQl7xI.js | `50ec2a1af33d4a6fa77a63f12a0861f6e16f1ec5eb25bfb4d99ec2c937a8461f` |

[All 18 runtime hashes before the tests](output/v07-final/artifacts.json) · [Verified hashes after testing](output/v07-final/verified.json)

## Decision on the six original launch gates

| Gate and severity | Implemented and locally exercised | Remaining blocker and acceptance evidence |
|---|---|---|
| 1 · High · Migration and recovery | **Local pass.** test_drill.py upgraded the archived single-property backend with a staff account, three versions and NPR 400 opening cash. It rejected a financial rollback through the UI, recovered the untouched 0.5 image separately, then restored two workspace objects including their branches, credentials, history, payment retry identity, ledger and trusted audit prefix. The new session epoch invalidated old cookies. | **Open.** No hosted staging clone or live restore. A protected stopped emulator directory is different from the managed service. Rehearse production-native backup, code, bindings and secret custody, migration from every deployed layout, write freeze, point-in-time restore, rollback after new payments and an independent operator's reconciliation. Opening net movements are not a verified count of cash in a drawer. |
| 2 · High · Accounting, IRD and onboarding | **Local pass.** Blank workspace enrollment, request/pause/resume simulation, per-tender checks, paired accounting entries, credits and refunds were exercised. One example reconciled NPR 1,800 gross to NPR 1,675 net. Fiscal output is blocked. | **Open.** The pilot has no live subscription billing or public production signup. Business-approved pricing, payment-provider integration, authenticated onboarding, legal terms, tax computations and numbering, accounting sign-off, current IRD procedures, authorized sandbox testing, enlistment and taxpayer-specific approval remain outstanding. No external demo or taxpayer login was used. |
| 3 · High · Access and guest privacy | **Local pass.** Password-confirmed recovery code issuance, one-use reset, invalidation of other owner logins, outlet-scoped session ending, subscription pause, staff revoke, redacted role output and guest redaction with a restore barrier were verified. The runbook covers key custody and incident response. | **Open.** Independent security/privacy assessment, enrollment identity proofing, stronger authentication, lost-device policy, staff training, key escrow and legal retention approval are unverified. Offline devices cannot be recalled instantly. Redaction intentionally removes all earlier live recovery snapshots for its outlet. External copies, receipts, backups and unrelated free text require separate handling. |
| 4 · High · Offline and outages | **Local pass.** Simulated full storage, network loss, tab reload, conditional replay, previous-day refusal, conflicting deposits, revocation, duplicate submission and concurrent changes. All pending work requires reauthorization. | **Open.** A tab reload is not a physical power cut. Test actual phone and desktop hardware, brownouts, overnight clock changes, cold browser/device restart, app upgrade interruption and realistic multi-day outages. Conflicts and cross-day entries require manual review. No autonomous background posting or automatic money merge. Rotating credentials can strand drafts. |
| 5 · Medium · Scale and audit | **Local pass.** 24 competing requests produced one successful write and 23 conflicts. 106 synthetic expenses spanned two report pages with matching totals. The independent verifier checked journal coverage, previous digest, prefix and trusted checkpoint and rejected edited or truncated inputs. Health checks report near-capacity storage, tender differences and recent denials. | **Open.** A local no-overwrite file is not immutable off-site storage. Establish independent custody, periodic anchoring, tested alerts, retention, incident thresholds, capacity planning and sustained peak-load tests. Whole-property revisions remain capped at 5 MB, history at 100, and durable tables grow. An administrator with storage access can rewrite unanchored activity. These tests do not benchmark production throughput. |
| 6 · Medium · Hosted behavior, accessibility, translation and printing | **Local pass for listed scenarios.** Tested keyboard entry, reduced-motion browser settings, phone-width setup, language switching and private PDF content including an 80 mm media box. Added visible focus, a skip link, labeled controls and 43 nonempty three-language entries for the new controls. | **Open.** No actual production domain, verified phone upgrade, native device lab, independent WCAG review, full localization review, screen-reader walkthrough, physical A4 or roll printer, QR scanner, remote monitoring or customer acceptance. The public marketing page remains English. A browser print authorization cannot prevent screenshots or capture by an already authorized operator. |

## Release boundary

No external or physical gate has been marked complete by inference. This report records repeatable first-party checks. An independent reviewer, the hotel operator and the appropriate fiscal authorities must provide their own acceptance evidence. The original R&D environment must never be used for real customer records.
