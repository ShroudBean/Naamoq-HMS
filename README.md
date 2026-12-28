# Naamoq HMS

Hotel management software for small hotels in Nepal. This is a development snapshot for evaluation with fictional records. The release notes and security assessments apply to their respective builds.

## Run the web client locally

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
cd hotel
npm ci
npm run build
npm test
npm run dev -- --host 127.0.0.1
```

Use a fresh browser profile for testing. The local server can open an existing hotel database by default. Before starting it, set HMS_DATA to a new empty test directory. See the [operations guide](hotel/OPERATIONS-09.md) and [security assessment](hotel/SECURITY-AUDIT.md) before evaluating server features.

## Source guide

- [Hotel](hotel/) contains the React dashboard, local Node server, cloud worker, Android wrapper, landing page, tests and operating guides.
- [Front desk comparison](Front-desk-compare/) contains the separate practice comparison tools and their pinned browser assets.
- [Hotel tour](Naamoq-Landing/) and [Lodge](Naamoq-Lodge/) are standalone landing page variants.
- [Design prototype](Premium-UI/) and [original demo](prototype/) preserve earlier interface work.

The repository excludes live records, local credentials, signing material, dependency installations, release archives and historical test evidence. Build outputs must be recreated locally. There is no deployment workflow.
