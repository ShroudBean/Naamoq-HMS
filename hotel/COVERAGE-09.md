# Naamoq Hotels 0.9.0 · screen coverage

All evidence comes from simulated Edge viewports on a Windows computer and disposable local services. Open views/ for staff screenshots and public/ for website screenshots. The screenshots are examples of authorized fictional records. No real guests or hotel accounts were used.

## Primary route matrix

Each entry marked **Pass** has a screenshot from the exact package. test_views.py opens the actual navigational control, checks the resulting route, tests document width and visible navigation contrast, and looks for visible enabled buttons and selects smaller than 24 px outside closed details. This is a targeted geometry check. It cannot identify every overlap, low-contrast text or truncated field. The front desk mobile test also checks 44 px on the principal room controls. A screenshot link identifies each screen and width.

| Owner surface | 320 px | 375 px | 820 px | 1360 px |
|---|---|---|---|---|
| Overview | [Pass](output/v09-evidence/views/overview-320.png) | [Pass](output/v09-evidence/views/overview-375.png) | [Pass](output/v09-evidence/views/overview-820.png) | [Pass](output/v09-evidence/views/overview-1360.png) |
| Reservations | [Pass](output/v09-evidence/views/bookings-320.png) | [Pass](output/v09-evidence/views/bookings-375.png) | [Pass](output/v09-evidence/views/bookings-820.png) | [Pass](output/v09-evidence/views/bookings-1360.png) |
| Guests | [Pass](output/v09-evidence/views/register-320.png) | [Pass](output/v09-evidence/views/register-375.png) | [Pass](output/v09-evidence/views/register-820.png) | [Pass](output/v09-evidence/views/register-1360.png) |
| Rooms | [Pass](output/v09-evidence/views/desk-320.png) | [Pass](output/v09-evidence/views/desk-375.png) | [Pass](output/v09-evidence/views/desk-820.png) | [Pass](output/v09-evidence/views/desk-1360.png) |
| Room service | [Pass](output/v09-evidence/views/food-320.png) | [Pass](output/v09-evidence/views/food-375.png) | [Pass](output/v09-evidence/views/food-820.png) | [Pass](output/v09-evidence/views/food-1360.png) |
| Kitchen | [Pass](output/v09-evidence/views/kitchen-320.png) | [Pass](output/v09-evidence/views/kitchen-375.png) | [Pass](output/v09-evidence/views/kitchen-820.png) | [Pass](output/v09-evidence/views/kitchen-1360.png) |
| Housekeeping | [Pass](output/v09-evidence/views/tasks-320.png) | [Pass](output/v09-evidence/views/tasks-375.png) | [Pass](output/v09-evidence/views/tasks-820.png) | [Pass](output/v09-evidence/views/tasks-1360.png) |
| Inventory | [Pass](output/v09-evidence/views/stock-320.png) | [Pass](output/v09-evidence/views/stock-375.png) | [Pass](output/v09-evidence/views/stock-820.png) | [Pass](output/v09-evidence/views/stock-1360.png) |
| Cash desk | [Pass](output/v09-evidence/views/cashier-320.png) | [Pass](output/v09-evidence/views/cashier-375.png) | [Pass](output/v09-evidence/views/cashier-820.png) | [Pass](output/v09-evidence/views/cashier-1360.png) |
| Reports | [Pass](output/v09-evidence/views/reports-320.png) | [Pass](output/v09-evidence/views/reports-375.png) | [Pass](output/v09-evidence/views/reports-820.png) | [Pass](output/v09-evidence/views/reports-1360.png) |
| Settings | [Pass](output/v09-evidence/views/settings-320.png) | [Pass](output/v09-evidence/views/settings-375.png) | [Pass](output/v09-evidence/views/settings-820.png) | [Pass](output/v09-evidence/views/settings-1360.png) |

Overview uses current authorized stays. The chart shows one prior day, the Nepal business date and five future days. It excludes meal charges, extras and payment movements. A same-day departure contributes one room night. Cancellations are excluded. The seven-day reservation filter counts records within the selected window. The Overview reservation figure includes pending reservations beyond that window. All pending reservations are listed beneath the timeline. Two distinct scope differences are important. Reception sees only active stays and reservations, and the owner can also see closed stays. Cash reconciliation belongs to the cash desk and journal.

## Detail, navigation and forms

| Surface | Tested widths | Evidence and walkthrough |
|---|---|---|
| Sign-in | 320, 375, 1360 | sign-in-*.png. Login and role selection also exercised in staff and device suites. |
| Invitation, trial, recovery, workspace selection | 320, 1360 | access-0 through access-3. Expanded individually. Test setup and recovery are separately exercised in readiness and drill. No real enrollment. |
| Find guests or rooms | 320, 375, 1360 | find-*.png. Ctrl K, search, select a stay, Escape with text. |
| Stay | 320, 375, 1360 | room-320, room-375, room-wide. Guest details opened at both phone widths. Guest editing also opened at desktop width. |
| Account and dirty room change | 320, 375, 1360 | bill-* and move-*. Cross, discard, reopen, keep editing and save. Room 101 moved to 107. Original price and advance were verified through a separate authenticated read. |
| Guest edit, checkout, additional charge | 320, 375, 1360 | edit-*, checkout-*, extra-*. The role suite also submits guest edits, service and checkout and checks the statement. |
| Reservation, check-in and available date | 320, 375, 1360 | new-* and checkin-*. On mobile, choose an available day for room 102, create the stay, follow the new arrival and check in. See arrival-375 and desk-flow.txt. |
| Owner workspace | 320, 1360 | account-0 through account-11. Opened outlets, subscriptions, devices, sign-in, staff invitations, internal statements, service checks, redaction, password, reconciliation, audit and encrypted backup. The staff suite exercises granting and ending access and recovery behavior. No screenshot captures a recovery secret. |
| Reception | 320, 375, 1360 | staff-overview, staff-bookings, staff-desk, staff-food for each size. Four routes. No owner register or management tools. |
| Kitchen and housekeeping | 320, 375, 1360 | staff-kitchen and staff-tasks. Fixture guest name excluded. Role workflow starts and serves a ticket and marks the room ready. |
| English, Nepali and Roman Nepali | 320 and desktop settings | overview-language, bookings-language and desk-language with suffix 0, 1 and 2. Language metadata and switching checked. No complete native-speaker sign-off. |
| Offline and revoked access | Browser simulation | readiness, device, scope and staff logs. Includes restart, queue isolation, stale payment, lost response, storage pressure, sign-out and retired-account review. |
| Paper and download | Browser-generated PDF and CSV | device and staff logs. Masked and revealed register, inventory, period CSV, reports, tasks, cash and guest statement. Checked 80 mm width in the Worker run. |
| Public landing, product, About, pricing, offline and FAQ | 320, 390, 1366 | site-* and public-*. Menu routes, product switching, image loads, example bill, FAQ and pricing copy tested. Public content remains English. No external links were followed. |
| Passwordless practice | 390 and desktop | rnd log. Local isolated service, startup, offline change, reload and second device isolation. The app was not installed. |

## Supplementary empty-hotel and localization pass

check_languages.py opens the same sealed staff bundle on a separate loopback port. It verifies the bundle digest first and starts a fresh hotel with eight rooms. English (0), Nepali (1) and Roman Nepali (2) each passed the 11 owner routes at 320 and 1360 px, for 66 route checks. No page errors, document overflow or navigation overflow were detected. This suite verified the initial zero value and room count, captured empty views and expanded inventory, import, staff, history and room setup panels. See languages/, check_languages.py and final/languages.txt. Wide data tables such as recovery history scroll inside their container on narrow screens.

## Limits

The matrix covers the primary routes and listed interactions, not every data combination, dialog branch, language on every control or browser. Manual acceptance remains for full screen-reader and keyboard use, long names, extreme data volume, physical devices, printed signatures, thermal printers, QR scanners, service upgrades, hosted auth and network failures. The device and outlet settings tests used synthetic identities. Dates are based on the emulator's Nepal business date. Test harnesses do not grant permission to run against real hotels.
