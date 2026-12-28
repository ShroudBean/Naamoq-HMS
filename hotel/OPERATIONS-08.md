# Naamoq Hotels 0.8.0 · local evaluation

Use synthetic records only. The candidate and the evidence are separate. The candidate contains the three unmodified historical archives needed for the migration fixtures. Never start or install those historical releases against the candidate database.

1. Extract in an empty folder and open hotel. Follow the dependency instructions in [the previous handbook](OPERATIONS-07.md). Use npm ci to install the locked packages. Keep the prior release ZIP files one level above hotel. No installation on a live machine is required.
2. Run `python -X utf8 verify_candidate.py` to check sealed.json before and after local evaluation. Use an isolated workstation with free loopback ports and Edge. Keep the original sealed archive. Rebuilding with --build is a different exercise and can change the artifacts.
3. For a hands-on session use the loopback setup in the handbook. Create a test workspace, add a branch, invite a separate receptionist, then sign in with a second browser profile. Owners should create a one-use recovery code, store it separately, then enable their authenticator. Keep the test device clock correct. Recovery removes the second factor. Re-enroll after a recovery and review the account history. The 15-minute idle lock protects a running staff page. A sleeping or disconnected device may not process timers or remote sign-out until it wakes or reconnects.
4. Keep the outlet, role and identity correct when issuing a one-use staff invitation. Deliver it privately and accept within 15 minutes. End sessions and revoke staff access for a lost device. Preserve the machine for review if recovered. An owner on the original profile can review summaries for supported stranded changes. Match date, ID and claimed amount to a confirmed journal and actual cash. Summary data cannot authorize an automatic posting. Never treat the device as the authoritative ledger.
5. For a retention dispute, apply the outlet hold before redaction or recovery. Seek separate instructions for printed copies, off-site backups and legal retention. Internal statements and credit references are for review only. No fiscal integration or subscription provider is active.

## Recovery exercise

Read service_vault.py and the 0.7 procedures first. Freeze writes across all workspaces and capture a stopped fixture. Preserve the application version, configuration and session epoch. Have an independent custodian obtain the audit evidence for each outlet, compare journal balances and use a dedicated offline signing key. Example commands for disposable files follow.

```
python checkpoint8.py init --private custody.key --public custody.pub
python checkpoint8.py attest --private custody.key --public custody.pub --archive snapshot.bin --evidence audit.json --checkpoint current.json
python checkpoint8.py verify --public custody.pub --archive snapshot.bin --checkpoint current.json --pinned EXPECTED_SHA256 --workspace first-hotel --outlet main
python checkpoint8.py monitor --evidence health.json
```

For later attestations pass --prior with the previous checkpoint. Independently pin the latest printed digest and public key outside the service. Reject mismatches. Never store private keys or recovery passphrases with a snapshot. The example verifies an operator-supplied archive before recovery. The vault itself cannot enforce custody. Never pass credentials on the command line.

Recover into an empty isolated environment with a fresh session epoch. Compare per-outlet receipts, tender totals, shift cash, journal counts, request identities and audit continuity to trusted records. Account for every payment since capture before reopening. If a posting is missing, stop and investigate. Never roll back to an earlier ledger and start taking payments. The exercise cannot recover writes made after the last backup. Preserve the original environment until independent reconciliation.

Monitoring accepts an owner health JSON file. Exit 2 means storage at least 4,000,000 bytes, a tender mismatch or at least ten recent denials. Other errors also require attention. Establish secure sampling, missing-sample detection, paging, response ownership and retention before hosting. This CLI runs only when invoked.
