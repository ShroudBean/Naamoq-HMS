# Naamoq Hotels · 0.6.0 local candidate

This checkout contains local changes for the **staff Worker** and the public site. The deployed 0.5.0 pilot, phone APK and R&D demo are separate. Use fictional data. See [audit](SECURITY-AUDIT.md) and [Nepal billing](NEPAL-BILLING.md).

## Try locally

On the build PC use Node 24 and the existing dependency lockfile. From hotel run npm ci if dependencies are missing, then npm run build, node build-cloud.mjs and node build-site.mjs. The local staff emulator requires TEST_SETUP set to a fresh random test code before running node mock-cloud.mjs. It listens on http://127.0.0.1:5198 and is disposable. Use that code once on the owner setup screen. The mock second-hotel code adds -two to this local test code. The preview website can be viewed with python -m http.server 5393 --bind 127.0.0.1 --directory cloud/site. Links to the public demo and original staff service are external.

## Workspace and outlet model

Each provisioned workspace maps to a separate HotelDesk object. Production provisioning requires server-managed setup code hashes. The legacy first-hotel uses SETUP_HASH and additional workspace slugs use a secret WORKSPACE_HASHES JSON dictionary with unique SHA-256 digests of strong random setup codes. Never reuse demo secrets, store setup codes in source, or set up a live property with the emulator. Public self-service signup is disabled.

1. On mobile open **More → Settings → Account & outlets**. Owners can create a separate outlet with its own rooms, stock, register and staff, then switch to it. The profile and room controls edit the current outlet. Verify the name before every change.
2. Copy the staff link for that outlet. In staff access create individual users with a role and new password. Editing resets credentials, ends existing sessions and changes the offline encryption grant. Reconcile outstanding drafts before editing or revoking whenever feasible. Revoked staff cannot replay old drafts.
3. Use one active outlet per browser profile. Opening another account in the same browser can replace its login cookie. Use separate browser profiles when testing multiple staff. The sign-in page also accepts a workspace and outlet ID from the invitation.
4. Each staff role gets a server-filtered view. Front desk handles active stays, checkouts and bills. Kitchen receives tickets. Housekeeping sees cleaning work. Only owners have access to the complete register, staff, backups, ledger, recovery and reports.
5. Sign in online first. Wait for Live and keep the tab open. While offline, entries are provisional. Reopen that same tab within the session if necessary. The staff shell requires service workers and a secure browser. Clearing site storage loses unsynced changes. Sign-in, access changes, owner ledger adjustments, exports, restore and printing require connectivity.
6. On reconnection allow the queue to finish. A stale operation stops the queue. Write down the pending work, review the current server records with an authorized colleague, reconcile actual money and use the explicit discard action only after review. Re-enter only missing items. There is no automatic conflict merge.
7. In Settings open **Payments & shifts**. The journal starts with new postings in this build. Use a completed statement's full reference for a credit note. Record a refund against outstanding credit only after returning the money. Closing a shift compares counted net cash movement against posted cash less cash expenses and refunds, with no assumed opening float. Prior shifts stay available. The existing daily Cash desk report uses Nepal calendar days, which are distinct from manually closed shifts.
8. **Activity report** has separate retention from the last 100 recovery snapshots. Restore is blocked across money changes. A downloaded property backup can be recovered into an isolated local desk. It excludes Worker credentials, audit, operation IDs and the separate journal. This is not complete cloud disaster recovery.

Prior to any rollout, take and verify a complete protected service backup, exercise migration on an authorized staging copy, verify the opening balances for each outlet and complete the outstanding audit gates. Never replace the live script or Android installation with the local test build as a side effect of testing.
