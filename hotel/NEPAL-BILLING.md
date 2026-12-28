# Nepal billing readiness · internal pilot

## Source review

The [IRD CBMS specification](https://www.ird.gov.np/public/pdf/976029276.pdf) describes a JSON bill interface and a separate [sales-return interface](https://www.ird.gov.np/public/pdf/976029276.pdf#page=4). The published [enlisted software register](https://ird.gov.np/public/pdf/2092321715.pdf) associates an application and version with a PAN, technology details and enlistment number. The register includes hotel software such as WebHMS. A listing for another vendor or version conveys no approval for Naamoq. Confirm the current register and process directly with IRD before fiscal use.

This candidate has no taxpayer credential fields, tax submission transport or outgoing fiscal API jobs. Only Naamoq's local synthetic fixtures were used. No third-party accounts, demo credentials or taxpayer accounts were used.

## Pilot mapping and gaps

| Area | Candidate | Required before fiscal testing |
|---|---|---|
| Seller and buyer | Editable outlet profile and PAN, guests and internal statement | Validate seller registration, authorized branches and buyer identity fields separately from guest ID. |
| Document identity | Stay UUID, outlet and journal sequence, linked credit and cash refund | Define full unique invoice and credit-note numbers, fiscal-year boundaries, dates, issue locks, permitted correction and reprint rules with an authorized adviser. A short stay reference is unsuitable as an invoice number. |
| Charges | Room nights, food, services, advances and settlement in whole NPR | Implement approved precision and rounding, taxable, exempt and export categories, applicable VAT, excise, service taxes and other required breakdowns. Do not infer tax from a PAN or guest nationality. |
| Returns | Credit references a settled statement. A refund consumes available credit. The original settlement stays unchanged. | Produce a separately numbered return referencing the original invoice, with its reason, date and correct tax reversal. |
| Offline | Local provisional queue, replay with request ID and version conflicts | Preserve authoritative issue date and client timestamp, distinguish real-time and delayed transmission, confirm current outage and reporting procedures. Current replay uses the server business day. |
| Submission | Disabled | Provision a separate authorized sandbox and server-only secrets. Check response body codes including success 200, credential mismatch 100, invalid model 104 and missing original bill 105 for a return. Reconcile ambiguous responses before retry. |
| Authorization | Owner-only adjustment and shift close | Obtain appropriate review of segregation of duties, retention, access, filing, software enlistment and taxpayer authorization before customer use. |

This is a hotel subledger. It does not provide a statutory general ledger, bank reconciliation, automated payment processing, VAT returns or IRD-certified invoices. Maintain the hotel's existing approved billing and guest reporting process.

## Candidate 0.7.0

The Service & billing checks view shows gross settled statements, credits and net internal sales. It compares cash, card and QR activity to recorded opening net movements and journal postings. A statement debits guest control and credits sales. A payment debits settlement and credits guest control. A credit note debits sales returns and credits guest control. A paid refund debits guest control and credits settlement. Expenses debit expenses and credit settlement. Shift close records a count, not a sale. These pairs are a projection of the internal journal. The implementation does not create a separate statutory general ledger.

The server returns an internal-only status and keeps submission disabled. It flags missing legal numbering, verified tax details, fiscal year, taxpayer authorization and enlistment. A nine-digit PAN format check is not registration verification. The drill exercised a fictional NPR 1,800 settlement less a credit of NPR 125. Net internal sales were NPR 1,675. A separately posted NPR 125 refund reduced net settlement by the same amount without a second reduction in sales.
