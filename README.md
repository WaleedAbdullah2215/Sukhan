# Sukhan (سخن)

**Every word, a world within.**

Sukhan is an installable mobile web app for Urdu vocabulary and poetry. It uses a local, sourced catalog for instant lookup, a personal library stored on the device, and an optional Node backend for AI-assisted dictionary and literary questions.

## Run locally

Requires Node.js 22 or newer. The app has no npm dependencies.

```sh
npm start
```

Open **http://127.0.0.1:3000**. Try **Hijr**, **سرِ آئینہ**, **Dil e nadan tujhe howa kia h**, or **Teri har baat mohabbat mein gawara kar ke**. The last query resolves to a sourced Rahat Indori ghazal reference with an original summary and a link to the full work.

For a phone, serve the app on an HTTPS origin. On iPhone, open it in Safari and use **Share → Add to Home Screen**. In a compatible Android browser, use **Install app** or the browser’s home-screen menu. Service workers and several device features require HTTPS on phones. The service worker installs its offline assets on the first successful visit.

## Online assistance

```sh
cp .env.example .env
```

Set `AI_API_KEY` in `.env`, restart the server, and turn on **Online assistance** in Settings. `AI_MODEL` selects a model that supports JSON Schema in the Responses API. The photo-transcription model must also support image input. Use `AI_OCR_MODEL` to select a separate vision model or `AI_BASE_URL` to point at a compatible endpoint. Only the server reads credentials.

The server retrieves candidate entries from the editorial catalog. Sourced attribution and completion come from that catalog. When a fragment falls outside the catalog, Sukhan can show possible local matches and leaves attribution unresolved. AI-generated word explanations and follow-up answers are labeled. Full contemporary works are linked at the source. The bundled poetry corpus is a starter selection, and archive coverage grows by adding reviewed entries to `public/catalog.mjs`.

The server rate-limits API requests by peer IP, enforces request and response size constraints, times out provider calls, and keeps a short, bounded in-memory cache for text lookups. For public deployment, use HTTPS, a reverse proxy or hosting platform with client-aware edge rate limits, and provider-side budget limits. Set `HOST=0.0.0.0` if required by your host. Keep the app and API on the same origin. Increment the shell cache version in `public/sw.js` when changing deployed offline assets.

## Ask Sukhan and device support

- **iOS Shortcut.** In Shortcuts, create an action named *Ask Sukhan*. Add **Ask for Input** (Text) or **Dictate Text**, then **URL Encode**. In **URL**, enter your HTTPS Sukhan origin followed by `/?q=` and insert the encoded text. Add **Open URLs** and run it once. Enable **Show in Share Sheet** and accept Text if you want to pass shared text. For that workflow, use Shortcut Input when present and prompt otherwise. Assign the shortcut to the Action Button on a supported iPhone. Sukhan opens the result directly and records it when history is enabled.
- **Home-screen quick access.** Compatible installed browsers expose *Ask Sukhan* as an app shortcut. The universal fallback opens `/?quick=1`, which focuses search. `/?q=...` accepts a URL-encoded Urdu or Roman Urdu query. The launch URL carries the query to the app origin, so avoid including query strings in proxy access logs if you deploy publicly.
- **Sharing.** Use **Copy entry link** on an editorial result to share the exact entry. Saved and catalog results also reopen directly on refresh. Compatible installed Chromium browsers can send text to Sukhan through its manifest share target. Card export uses the device’s share sheet where the Web Share API supports image files. PNG download is available as a fallback.
- **Dictation and pronunciation.** Sukhan requests Urdu speech recognition where the browser provides it. A transcript stays editable before search. For browsers without that interface, use the keyboard’s Urdu dictation. Pronunciation uses an installed Urdu voice when available, with written pronunciation for bundled words.
- **Photos.** Camera capture and file selection send a resized image to the configured vision model after you choose **Read photo**. The recognized text can be edited before search. Image bytes are processed in memory and excluded from Sukhan’s history and cache.
- **Native packaging.** This project uses a PWA. Native widgets, direct Shortcuts responses, and iOS share extensions would require an Xcode host with WidgetKit, App Intents, or a Share Extension. A store submission also requires a signed native build and device testing.

## Privacy and library

The offline catalog, fonts and artwork are held in the service-worker cache. Settings, saved entries, successful search history, annotations and collections use browser storage on the current origin. Saving or searching needs no account. Browser data removal can erase the library, so export a JSON or text copy through Settings if needed. Recommendations are opt-in and are calculated on the device. Clipboard access only occurs after pressing **Paste**. Use **Clear history** to remove searches while retaining saved entries.

## Verification

```sh
npm test
```

The suite covers Urdu and Roman Urdu matching, fragment recovery, persistent history and notes, and the server’s structured response contract with a local mock AI provider. The HTTP test needs permission to bind loopback ports.

Browser smoke test: look up Hijr, save it and add a note, search for a misspelled Dil-e-Nadaan fragment, tap a difficult word, save the shair to a collection, download a story card, reload offline and retrieve the saved shair, then switch appearance on a mobile viewport.

## Sources and assets

Individual entries link to the editorial sources. The catalog uses Rekhta and Rekhta Dictionary, Columbia Urdu Poetry Group, and additional literary references. Translations and commentary in the app are Sukhan’s own. The [1868 Ghalib portrait and source credit](https://commons.wikimedia.org/wiki/File:A_print_of_what_apparently_the_only_photo_taken_of_Galib.jpg) are included on his profile. The rose illustration was generated for Sukhan. Noto Nastaliq Urdu and Cormorant are bundled with their SIL Open Font License files in `public/assets/`.
