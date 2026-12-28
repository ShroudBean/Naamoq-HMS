# Naamoq hotel tour

A separate interactive preview at [naamoq-hotel-tour-82c9.azurewebsites.net](https://naamoq-hotel-tour-82c9.azurewebsites.net/). The Azure App Service is `naamoq-hotel-tour-82c9` on `naamoq-hotel-tour-f1` in the resource group `naamoq-hotel-tour-rg`, Central India. It uses the Linux F1 Free tier, Node 24 LTS and the startup command `node server.js`. Treat this public URL as a preview. It can take time to wake after inactivity.

The site serves static files with a small Node server. The page only links out to the existing public practice demo. It has no hotel database, guest records, authentication, dashboard source or analytics. The model, type and fallback renders are local assets. All five sections and static renders are available without JavaScript. With scripts enabled, the tour uses Three.js when WebGL 2 is available. The motion control switches to immediate navigation and suppresses mouse parallax. Drag horizontally to rotate the model. Focus it and use Left, Right or Home for keyboard control. Page Up and Page Down move between chapters.

## Develop

Use Node 24 and npm in this directory. Run `npm ci`, then `npm run dev` for loopback port 5292. The geometry, furniture, lighting, camera and chapter positions live in `hotel.js`. The copy is in `index.html` and interactions are in `main.js`. Use `style.css` for sizing and breakpoints. After editing the 3D scene, run `python -X utf8 render.py export` while the dev server is running. This regenerates five WebP illustrations from the same scene. Both Python scripts for browser checks use Playwright and Microsoft Edge.

## Build and check

1. Run `npm run build`.
2. Run `python -X utf8 package.py` to package the dist assets and runtime as `artifacts/naamoq-hotel-tour.zip`.
3. Run `python -X utf8 check.py` to serve that archive temporarily on 127.0.0.1 port 5293 and run the browser checks. The test uses headless Edge with software WebGL. The 60 responsive layout checks exercise the fallback at 12 sizes. Desktop and phone interactions also run in 3D.
4. After deploying the same archive to the dedicated preview app, `python -X utf8 check.py --live` checks each published asset against the local archive and runs the same browser interactions. It does not deploy anything or send data to the practice desk.

The Three.js module is loaded separately. Vite flags its uncompressed minified size above 500 kB. The server sends gzip-compressed JavaScript and CSS when supported. Third-party licenses are in `public/`.
