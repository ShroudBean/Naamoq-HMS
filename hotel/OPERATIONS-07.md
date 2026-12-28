# Naamoq Hotels 0.7.0 · isolated evaluation handbook

Use fabricated guests and money only. The 0.5 release and 0.6 candidate remain separate. This candidate is a staff web application. It does not update the deployed website or phone APK.

## Local entry and controls

Use Node 24 and Python 3.14 with Playwright, Edge, pypdf, websocket-client and cryptography. Install dependencies from the lockfile with npm ci. Build with npm run build and node build-cloud.mjs. Run node build-site.mjs for the public page and node build-rnd.mjs for the passwordless practice Worker. Use python verify_candidate.py --build for the full isolated test suite with the archived Naamoq-HMS-v0.5.0.zip in the parent folder. A separate copy of that immutable baseline is required by the migration drill. Keep those files separate from all running hotel services.

For an interactive disposable staff desk, start mock-cloud.mjs in an isolated local folder using a new random test setup code in TEST_SETUP. Open http://127.0.0.1:5198 and choose Create a test workspace. Use the generated private workspace link for subsequent owner logins. Test workspaces are available only on the loopback emulator with the local enrollment binding. Each is empty except for seed inventory and rooms. All emulator state is disposable unless the explicit recovery fixture is used. The sample subscription panel is a simulation. Requesting a subscription records a state change and never contacts a payment provider. Pausing staff signs staff out across outlets. An owner can resume pilot access.

On a phone open More → Settings. Account & outlets lists outlet links and permits creating another outlet. Grant separate staff identities per outlet. Staff receiving a link must still authenticate. A workspace owner may switch between outlets. Use a separate browser profile for each active operator. Guests, snapshots and journals belong to one outlet. The R&D demo has its own storage, service and credentials. Never put actual records in it.

## Daily controls and outage decisions

- Verify workspace, outlet and Nepal business date before recording money. Wait for Live before handing the device to staff. A cold first login needs the network. A previously opened tab can use its unexpired session while disconnected. Keep that tab and the browser profile open.
- A local save is provisional. Check Review pending changes. Reconnect and wait for confirmation. If the business day changed, the request is stale or the server rejected it, replay pauses. Check the server journal on another authorized device. Match pending IDs, guest account, amount and actual cash before making a correction. Do not collect the same payment twice. Discard removes all unposted local changes after confirmation. There is no automatic rebase of money.
- A storage warning means the operation may not have been recorded. Switch to the hotel's approved fallback, keep all drafts intact and reconcile against the last committed version. Do not clear storage, close a browser profile, uninstall or rotate a grant as a routine fix.
- In Payments & shifts check payment, expense, credit, refund and settlement entries. Shift totals use all rows even when only 100 are displayed. A credit reduces a settled statement. A separate refund must be backed by credit. Closing a shift compares counted net cash movement with recorded cash after returns and expenses. Opening float and bank settlements need a separate control. Check each outlet independently.
- Service & billing checks compares historical payment and expense totals to opening net movements plus journal activity by tender. Investigate any mismatch before using the ledger. This catches some inconsistencies and is not a bank or general-ledger reconciliation. Review any warning at 80 percent snapshot use and after 10 denials among the last 100 activity entries. These are local diagnostic thresholds. No background alert delivery is configured.
- Choose A4 or 80 mm on a statement. Check margins, repeated pages, PAN, logo, legibility, QR scan, receipt signature and redaction using synthetic records on the actual printer. The 80 mm browser template uses a 270 mm page length. Verify driver scaling and cut behavior. A printout is an internal statement.

## Security incident procedure

1. For a lost device, end the session in Devices & recovery and revoke the affected staff identity. Check the other outlets for separate credentials. Pause staff where broader containment is necessary. Record the timestamp and outlet. Disconnected devices can retain visible cached information. Arrange device lock and erasure through the authorized device administrator.
2. Rotate the affected credentials, reconcile pending transactions with another authorized operator and investigate the activity report. A revoked or rotated grant makes its local queue unreadable to the replacement credential. Do not reactivate a compromised credential to recover drafts.
3. Owner recovery uses a generated one-use code, separately stored offline. Creating one requires the current owner password. The visible code is hidden after one minute. Generating another replaces the prior code. Use Recover owner access at the main outlet. A successful reset consumes the code, changes the password and terminates owner sessions across all outlets. Reissue a fresh recovery code after a reset. Store device access, service secrets and archive secrets separately, with a named custodian and a second authorized recovery custodian. No emailed recovery or support override exists.
4. Keep protected audit evidence. Record the affected identities, time window, impacted data and actions taken. Have the hotel and its privacy adviser determine notification and preservation obligations. Avoid guest details in free-text journal reasons.
5. Apply a documented retention decision and legal holds before redaction. The owner must supply the full closed stay identifier, current password and REMOVE. This operation clears the selected guest fields, signatures, free-text corrections and extra descriptions. **It also removes all earlier recovery revisions for that outlet.** It does not purge other devices, archived files, printed material, free text elsewhere or accounting and audit records. Never use this to experiment on a live hotel.

## Cold recovery drill and migration decision

The service_vault.py utility handles stopped local Miniflare state only. Do not point it at Cloudflare credentials, arbitrary user directories or a running SQLite service. The drill creates fresh temporary paths, migrates synthetic single-outlet data, checks opening balances, and tests rollback to a separate fresh 0.5 instance. A pre-upgrade restore would omit subsequent postings. Before a real change freeze writes, preserve all unposted transactions, record cutover controls and establish a post-cutover reconciliation and replay plan.

```powershell
python service_vault.py backup ./stopped-emulator ./cold.hms7 --stopped
python service_vault.py restore ./cold.hms7 ./fresh-emulator --stopped --catalogue <trusted-sha256>
```

Use the prompted high-entropy secret and retain the printed catalogue digest outside the archive. A valid digest alone cannot decrypt the archive. The restore checks authenticated encryption and SQLite consistency, refuses an existing destination and restores into a fresh directory. After recovery rotate the session epoch outside the database so saved cookies do not resume. Check all role logins, room counts, ledger totals, historical snapshots, previously accepted request IDs and trusted audit checkpoints before releasing the write freeze. Protect the snapshot as sensitive even after staff changes. No production restore tool was executed. The service's environment secrets, script versions and configuration require independent custody.

## Independent evidence comparison

Download verification records under Service & billing checks using an owner account while entries are paused. Protect the JSON file like accounting records. Use a new checkpoint path every time.

```powershell
python audit_proof.py ./first.json ./checkpoint-1.json
python audit_proof.py ./second.json ./checkpoint-2.json --prior ./checkpoint-1.json
```

Preserve the first verified checkpoint independently with time, reviewer, workspace and outlet in a controlled append-only system. The local verifier refuses overwriting checkpoint files, recomputes the audit sequence and checks the journal against the corresponding audit digests. A misplaced or modified checkpoint is not trustworthy. No off-site immutable service has been provisioned. Define independent retention and retrieval tests before deployment.
