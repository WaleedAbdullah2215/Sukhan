# Two films for Sukhan

Signed-out visitors see **An evening in Punjab**. The open book, turning pages, brass lamp, inkpot and quill are modeled in `punjab.mjs`. The scene loads the website’s Nastaliq font to draw the Urdu on the pages. `landscape.mjs` paints the sky, village and mustard fields in layers. Use `node render.mjs --punjab 0 6 18` to sample frames or `npm run render -- --punjab` to render the 36-second loop and still in `public/assets`.

When either account signs in, the site switches to **The poetry letter**. The server checks the session on requests for the movie and poster in `room-media`. Only the Punjab poster goes in the offline shell.

The original 36-second film on Sukhan’s home page is rendered offline. The cats, scarf, blossom, letter and hearts are Three.js models in `scene.mjs`. The background and foreground are drawn by `garden.mjs`. The scene repeats exactly at 36 seconds. The cats sit around x = 1400 in a 1920 × 900 frame so a portrait crop keeps both faces in view.

From this directory, run `npm install`, then `npx playwright install chromium`. To render only selected poses, run `node render.mjs 0 6 13 21 30`. Look for `/tmp/sukhan-6.jpg` and the other samples.

Run `npm run render` to replace the site’s MP4 and WebP poster. The build uses a local Chromium process and FFmpeg. No renderer, model downloads or extra packages are required on the production server.

After changing the art, version the movie URL in `public/garden.mjs` to refresh cached copies and update the shell version in `public/sw.js` for the poster.
