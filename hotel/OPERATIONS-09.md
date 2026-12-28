# Naamoq HMS · 0.9.0 evaluation guide

Use an empty local test directory with synthetic guests and payments. Keep the sibling 0.5, 0.6 and 0.7 archives for the automated migration fixtures only. See [the setup and recovery guide](OPERATIONS-08.md) and [the local environment handbook](OPERATIONS-07.md) for prerequisites. The unchanged 0.8 ZIP is the prior release. This package updates web interfaces and does not install an APK or modify a hosted service.

## Start locally

Install locked Node dependencies in hotel with npm ci. Use Python with Playwright for Edge, pypdf, cryptography and websocket-client. Run `python -X utf8 verify_candidate.py` in that folder to verify and test the prebuilt candidate. The local tests start and stop disposable services. For manual exploration follow the loopback instructions in OPERATIONS-07.md. Leave production hosts, data directories and credentials out of the test environment. Old scripts for portable HTML and paired devices are outside the candidate verifier.

To rebuild in a separate copy run `python -X utf8 verify_candidate.py --build`. Compare any changed output with the original manifest before making a new release. Rebuilding or resealing changes the evidence boundary.

## Front desk

- Overview is the default for owners and reception. The four figures link to the related room or reservation views. In house counts stays. Arrivals are pending bookings starting today. Reserved counts other pending reservations. Checked out counts today's departures. Reception sees available rooms instead of closed records. Kitchen and housekeeping use separate work boards.
- Choose a day in the chart to inspect booked room value or switch to the number of nights. The seven-day window starts yesterday in Nepal. It follows the dates and nightly rates in the authorized stay records. The overnight departure date is excluded. A same-day checkout counts once under the app's minimum-night rule. The chart excludes cancellations, food, extras, deposits and settlement amounts. Closed stays are visible only to the owner. This is a planning measure. Reconcile money in Cash desk and Payments & shifts.
- Reservations groups the selected seven days by room type. Select an occupied block to inspect the stay. Choose a vacant date to book. On a phone use the plus under a room number to open its dates. The lower pending list retains future and missed arrivals outside the visible window.
- Use Ctrl K or the search button for room numbers, categories or names. Select Rooms for check-in, housekeeping status and room details. The property menu on mobile contains language and sign-out. More opens the rest of the owner's tools.
- A proposed move or date change can be saved, discarded or kept open. Review the rate and conflicts before saving. A move leaves the previous occupied room due for cleaning. During an outage follow the queue review and money reconciliation procedure in the earlier guides.

The public site uses only explicitly selected fictional screenshots. Never replace them with a customer's workspace. Fiscal output and subscription payments remain disabled. The companion evidence archive records local screenshots, checks and limitations.
