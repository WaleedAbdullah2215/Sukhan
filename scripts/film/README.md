# The poetry letter

The original 36-second film on Sukhan’s home page is rendered offline. The cats, scarf, blossom, letter and hearts are Three.js models in `scene.mjs`. The background and foreground are drawn by `garden.mjs`. The scene repeats exactly at 36 seconds. The cats sit around x = 1400 in a 1920 × 900 frame so a portrait crop keeps both faces in view.

From this directory, run `npm install`, then `npx playwright install chromium`. To render only selected poses, run `node render.mjs 0 6 13 21 30`. Look for `/tmp/sukhan-6.jpg` and the other samples.

Run `npm run render` to replace the site’s MP4 and WebP poster. The build uses a local Chromium process and FFmpeg. No renderer, model downloads or extra packages are required on the production server.

After changing the art, version the movie URL in `public/garden.mjs` to refresh cached copies and update the shell version in `public/sw.js` for the poster.
