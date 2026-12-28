# First hotel acceptance checklist · Naamoq HMS 0.5.0

**Use fictional guest records until the hotel signs off.** For a shared rehearsal use [the site](https://naamoq-hotels.adventurepoke2.workers.dev) and follow [ONLINE.md](ONLINE.md). The HTML demo, local desk and hosted site have separate databases.

## Online rehearsal
- [ ] The owner opens the private code on the setup PC and creates an account. Check the room count and numbering first. Use a dedicated password manager.
- [ ] Create three named staff accounts. Try a real phone on mobile data and a different device on hotel Wi-Fi. Verify Live on both devices. Run the front desk exercise with kitchen and housekeeping in separate sessions.
- [ ] Have two receptionists try to sell the same room. Confirm only one booking saves. Open checkout, add another charge elsewhere, then confirm the old checkout cannot complete.
- [ ] Disconnect one device. Confirm it warns staff, reconnect and check the state. Remove a staff account and verify it can no longer read the hotel.
- [ ] Verify the manager can open a downloaded encrypted backup on another protected computer. Record the version, payment totals and guest count. Assign shift backups and specify how much data loss the hotel can tolerate. Confirm hosting limits, privacy, owner recovery, and who can administer this Cloudflare account.
- [ ] Before going live provision a separate empty property and verify there are no practice balances, dummy stays or training logins.

## Local installation only
- [ ] Identify the hotel manager, duty receptionist, accountant and recovery contact. Name each shift user individually. Remove shared logins. Confirm Windows disk protection and use a locked OS account. Set automatic screen locking on the workstation.
- [ ] If upgrading, stop 0.2 and preserve its entire data directory in protected storage first. The first 0.3 start migrates existing snapshots. Never start the old app on a migrated database.
- [ ] Use a separate training directory via HMS_DATA. Set property name, room count, rates, menu, and stock. Verify the property’s actual numbering before entering any records. Setup starts numbering at 101 and only permits additions afterwards.
- [ ] Review where the SQLite file and hotel.key are kept. Provide separate protected storage for the recovery key and for the database backup. Assign someone to make and verify a copy after each shift. Restore in an isolated folder on another protected computer with the matching key and test sign-in. Do not rely on local snapshots for device loss.

## Front desk exercise
1. Start with an empty room at NPR 1,800. Reserve three nights, enter two fictional guests and record a cash advance of NPR 700. Try a second booking over the same dates. Confirm it is refused.
2. Check in today. Open the room and compare both guest cards with every field in the paper book. Verify the 30-second mask on phone and ID. Add a companion with a reason, change a note and verify the register numbers are stable.
3. Post one tea at NPR 70 and one bedding service at NPR 100. Kitchen should see one ticket without guest contact details. Advance the ticket to served. Confirm only one tea left stock.
4. The agreed full stay should total NPR 5,570, leaving NPR 4,870. Same-day checkout should total NPR 1,970, leaving NPR 1,270 after the advance. Confirm these rules match the hotel's pricing policy before relying on them. Taxes, commissions, discounts and official invoice numbering are outside this calculation.
5. Transfer the stay and verify the original nightly rate. Release the old room through housekeeping. Close the stay and print the final statement. Verify the receptionist can no longer open the guest record from the active room board. The owner can retrieve the statement under Reports.
6. Record a NPR 300 cash expense. If the advance and settlement were both cash today and there were no other transactions, the net cash movement should be NPR 1,670. Verify drawer count and compare both statements with the hotel’s existing accounts.
7. Test an advance greater than early departure charges and verify the refund. Try changing a booking from two sessions. Verify the stale session is asked to reload. Test power recovery using a training database.

## Required decisions before live data
- [ ] Have the hotel confirm its register convention, required signature, accepted formats, recipient, cutoffs, document handling and retention. One person currently occupies one numbered row. The register shows the current or final room. Transfers are in stay activity. Test guest and recipient signatures with fictional entries. Keep the paper process until the hotel confirms which records and signatures are accepted.
- [ ] Obtain the actual blank forms and verify the report with the responsible authorities for this hotel. Confirm immigration steps for foreign visitors. The two internal review timestamps are only staff acknowledgements.
- [ ] Use the hotel's authorized billing system for fiscal documents. Confirm taxes, invoice requirements, refund handling, and external payment reconciliation. This app does not submit CBMS records or collect funds.
- [ ] Approve a privacy and retention procedure, independent security review, access controls for exports and an incident response plan. Confirm any required permanent audit logging. Test the expected record volume and implement archival or migration before approaching the snapshot size limit.
- [ ] Agree on a parallel run and a staffed support plan. Record mismatches each shift. Stop if a register entry disappears, a room is double-booked, money does not reconcile or an unauthorized role sees personal data. Keep the current paper and billing processes available throughout.

Record the decision, reviewer, date and unresolved exceptions outside this app. Do not use a passed demo as regulatory approval.
