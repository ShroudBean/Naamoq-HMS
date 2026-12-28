# Naamoq Lodge

[Open the redesigned homepage](https://naamoq-lodge-82c9.azurewebsites.net/) · [Open the illustrated Ilam homepage](https://naamoq-ilam-82c9.azurewebsites.net/)

This is an independent, static landing page hosted on its own Azure App Service on the existing F1 Free plan. The practice and sign-in links point at the same destinations as the original homepage. This package contains no dashboard code, customer records, authentication, analytics or submission endpoints. The three lodge scenes are generated illustrations of a fictional property. The earlier Ilam illustration and five demo screenshots come from the current Naamoq homepage.

## Run locally

With Node 24, use `node server.js` and open http://127.0.0.1:5293/. CSS, HTML and JavaScript in public are editable without a build step. The full-size photo sources in art are optional for local use. The WebP files and local fonts are packaged. The server exposes only the public folder. No external asset requests are needed.

## Verification

Install Python, requests, Playwright and Microsoft Edge. From this directory run `python -X utf8 verify.py`. It packages the public files with the server, runs a temporary copy on loopback and tests that archive. The optional `--live` flag checks the Azure preview against the exact local archive. Neither command deploys anything. Screenshot tools and asset preparation use the adjacent HMS workspace's Sharp package. The file Compare-Naamoq.html is a standalone full-page comparison with embedded images, native-size mode and links to both live sites.

The test checks every served file against the package. It exercises the scene controls, matching tour, gallery tabs, keyboard and touch paths, zoom dialog, focus return, mobile menu, sample statement, refunds, validation, reset, FAQ, navigation, readable alternatives with scripts disabled, reduced motion, page overflow and button size. It uses browser emulation. It does not test real phones, guest data, account access or any financial services.

## Design decisions

The original homepage is the source of product facts, guest-register story, pilot status, demo controls and artwork. Its sections map to #home, #product, #offline, #about, #pricing and #faq. The redesign separates the practice offline workflow from shared online staff use. It keeps booked room value distinct from received payments. The bill is calculated in the browser and discarded on refresh.

The design references informed composition, motion, interface details and review. Component and slide guidance was adapted to the existing plain HTML stack. No third-party agent integrations or external animation libraries run on this site.
