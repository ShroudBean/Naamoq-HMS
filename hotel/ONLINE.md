# Naamoq Hotels 0.5.0 | Online guide

[Open the shared hotel](https://naamoq-hotels.adventurepoke2.workers.dev) on a phone or computer. All staff use this address. The site works over Wi-Fi or mobile data, even if the Windows computer is off. Use fictional records during the pilot. Everyone logging in works with the same hotel.

## Owner setup
1. Choose English, नेपाली or Roman Nepali. On the original PC, open %LOCALAPPDATA%\NaamoqHotels\owner-setup.txt. Paste the private code into the setup form. Keep the file private. The code works once, while the hotel is unclaimed.
2. Enter the property name and number of rooms. Initial room numbers start at 101 and default to NPR 1,800. Later you can add rooms and change rates. Check the numbering before submitting. Choose a unique owner password of 12–160 characters and store it safely. There is no self-service owner reset.
3. In Settings, create named accounts for Front desk, Kitchen and Housekeeping. Choose a role, enter a unique username and password, then save. Using the same role and username replaces that person's password. Remove access for departing staff.
4. Staff scan the QR code in Settings or open the link above. Each person selects their role and enters their own credentials. Tabs in a single browser profile share a session. Sign out at shift change. Sessions last up to eight hours.

## Getting around on a phone
- Tap the hotel name to change language, see both dates or sign out. Front desk shows occupied rooms, the current guest count and checkouts due. The search and filter buttons are beside Room overview.
- Tap an occupied room for guest details, the bill and checkout. Tap a vacant room for actions. Use the arrow to return to the list.
- Use More for kitchen, housekeeping, inventory, the cash desk, reports and Settings. A front desk employee sees only their three permitted sections. In Guest register, open Dates & export for date filters, ID visibility, printing and CSV.
- In Reservations expand the seven-day calendar or select an individual booking. In Inventory expand a product to receive stock.

## मोबाइलबाट चलाउने तरिका
होटल सञ्चालकले पहिले खाता बनाएर प्रत्येक कर्मचारीलाई छुट्टै युजरनेम र पासवर्ड दिनुहोस्। कर्मचारीले होटलको लिङ्क खोल्नुहोस् वा क्यूआर कोड स्क्यान गर्नुहोस्। आफ्नो भूमिका छानेर लगइन गर्नुहोस्। निजी सेटअप कोड अरूलाई नदिनुहोस्। अफलाइन भएमा फेरि जोडिएपछि पछिल्लो विवरण हेरेर मात्र कारोबार दोहोर्‍याउनुहोस्।

## Roman Nepali
Hotel sanchalakle pahile khata banaera harek karmacharilai chhuttai username ra password dinuhos. Karmacharile hotelko link kholnuhos wa QR code scan garnuhos. Aafno bhumika chhanera login garnuhos. Niji setup code arulai nadinuhos. Offline bhaye feri jodiepachhi pachhillo bibaran herera matra karobar dohoryaunuhos.

## Connections
Live indicates an open notification connection. Refreshing indicates periodic checks. After a disconnect or timeout, reconnect and review the room activity, guest account and orders before retrying a charge. Do not collect a payment twice because a screen stopped responding. There is no offline write queue. Keep a paper fallback. On a conflict review the newest record and reopen the form. Changes to a kitchen ticket's stage can proceed while checkout is open if the room and stay are unchanged.

## Recovery
- Settings retains 100 property saves. Restoring creates a new version for all staff. Pause entries, download a backup and reconcile payments before and after restoring. Staff accounts are independent of these saves.
- At shift end choose **Encrypted backup**. Keep a distinct backup password of at least 16 characters separately. Verify the .hms file was downloaded and store a copy off the device. The browser encrypts a fresh snapshot with AES-GCM. This includes guests, stays, orders, expenses and stock. Sessions, credentials and earlier versions are excluded. Losing the backup password prevents recovery.
- To recover on a protected Windows PC with Node 24, open PowerShell in this package. Replace the example file name below. The target must be a new directory. Enter the backup password and a separate new local owner password when prompted.

```powershell
.\Recover-HMS.ps1 -File "$HOME\Downloads\your-backup.hms" -NewFolder "$env:LOCALAPPDATA\NaamoqRecovered"
$env:HMS_DATA = "$env:LOCALAPPDATA\NaamoqRecovered"
$env:HMS_PORT = "5199"
node server.mjs
```

Open http://127.0.0.1:5199 and sign in with the new local owner password. Check the latest room, balance and shift totals. Secure the recovered hotel.key separately. This copy stays independent from the website. Avoid splitting entries between systems. Replacing a lost cloud database requires operator intervention. Backup-HMS.cmd only backs up a local SQLite installation.

## Technical handover
The Cloudflare Worker naamoq-hotels serves the UI over HTTPS. Authenticated browsers receive revision numbers through WebSockets and fetch an authorized view. The UI checks again every 15 seconds and on focus. The SQLite-backed HotelDesk Durable Object named first-hotel serializes property updates. Cloud data is stored under the hosting account. Local hotel.key protection applies only to the PC database. Online passwords use per-account salts and PBKDF2-SHA256 with 100,000 iterations. Session cookies are Secure, HttpOnly and SameSite Strict. The sign-in and setup limit is 12 attempts per IP per minute.

Use Node 24 and npm ci, then npm run package and node build-cloud.mjs. This produces cloud/app.mjs containing the Worker and compressed static files. With Python, Playwright and Edge, set HMS_TEST_CLOUD to 1 and run test_server.py to exercise Miniflare on loopback port 5198. Clear the variable for local server tests. test_public.py checks an unclaimed website using an invalid setup code. Keep rehearsals separate from customer data.

Use module format, nodejs_compat, compatibility date 2026-06-01, HOTELS bound to HotelDesk, and secret SETUP_HASH. Initial migration v1 creates the SQLite class once. Preserve the class, namespace, object name, account and secret on updates. setup-key.mjs prints the digest and creates a local code only if missing. A new file alone cannot change the website. Preview URLs are disabled. Update the WebSocket CSP if the domain changes.

## Rollout limits
One owner and one property share this address. Cloud snapshots have a 5,000,000 byte ceiling. Local writes are limited to 3 million JSON characters. Test realistic volumes, set up archival and check [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Durable Objects usage](https://developers.cloudflare.com/durable-objects/platform/pricing/). Confirm capacity, cost and uptime needs before onboarding. Complete [the checklist](FIRST-HOTEL.md) with the hotel. Keep existing billing and official reporting procedures in place. The register, CSV, printouts and internal review timestamps do not submit anything to the government.
