# Naamoq Front desk
Local review branch feature/front-desk-mvp, based on a client-only snapshot of hotel (fec057d). The existing hotel folder has no Git repository. The included exchange.mjs matches the original dependency for build-rnd.mjs. No server or deployment changes.

Run npm run build, node build-rnd.mjs and python -X utf8 review_desk.py with Edge and Python Playwright installed. The test uses disposable practice storage. All six combinations passed on the retest at 375 x 812 and 1280 x 768 in English, Nepali and Roman Nepali. The initial review found cramped translated checkout targets and an overlapping notification. Fixed and rechecked. The practice set has 12 rooms. A thirteenth room was tested separately. The actual hotel's count is [TO CONFIRM].

The checks include keyboard navigation, room selection, filters, no tasks, failed local write, retry and offline reload. Device testing, hosted verification and later workflows are outside this step. Screenshots use fictional practice records.
