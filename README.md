# Sukhan (سخن)

**Every word, a world within.**

Sukhan is an installable mobile web app for Urdu vocabulary and poetry. It uses a local, sourced catalog for instant lookup, a personal library stored on the device, and an optional Node backend for AI-assisted dictionary and literary questions.

## Run locally

Requires Node.js 22 or newer. The Neon driver enables optional hosted storage.

```sh
npm ci
npm start
```

Open **http://127.0.0.1:3000**. Try **Hijr**, **سرِ آئینہ**, **Dil e nadan tujhe howa kia h**, or **Teri har baat mohabbat mein gawara kar ke**. The last query resolves to a sourced Rahat Indori ghazal reference with an original summary and a link to the full work.

For a phone, serve the app on an HTTPS origin. On iPhone, open it in Safari and use **Share → Add to Home Screen**. In a compatible Android browser, use **Install app** or the browser’s home-screen menu. Service workers and several device features require HTTPS on phones. The service worker installs its offline assets on the first successful visit.

## Reading and practice

- **Home → The Daily Page.** Tap **More poetry** to read through the current selection immediately. Use **Mood** and **Form** to pick from the local catalog. The reading room’s scheduled anthology letters follow their own delivery rules.
- **Search.** Try a half-remembered line in Urdu or Roman Urdu, or ask for “a couplet about waiting.” **Browse poetry** also filters by poet and era.
- **Reading mode and Words.** Swipe, use the arrow keys, or tap **Previous** and **Next** between selections. Tap an Urdu word for its meaning and any linked verses. Use **Settings** for Midnight, Urdu navigation, text size, and line spacing.
- **Discover → Recitations.** Listen to [35 ghazals read by Ahkam for LibriVox](https://librivox.org/selected-ghazals-of-ghalib-by-mirza-ghalib) or open the [Jashn-e-Rekhta tarannum performance](https://www.youtube.com/watch?v=f0siXm5MpwA).
- **Library and Learn.** Keep a currently reading list and a private local journal. Export a JSON backup or use the print dialog to save a PDF. Poetry and word cards offer 1080 × 1920 PNGs for Stories and statuses. From **Words → Learn and play**, practice meanings or finish a shair and build a daily streak, or play Bait Bazi against Sukhan’s local catalog.

## Online assistance

```sh
cp .env.example .env
```

To use Gemini at $0, create an API key in [Google AI Studio](https://aistudio.google.com/apikey) for an eligible **Free Tier** project with Cloud Billing disabled. Put it in the server’s `.env` as `GEMINI_API_KEY` and restart. On Render, add the same variable in **Environment** and choose **Save and deploy**. Leave `AI_API_KEY` empty for the free setup. The default model is [`gemini-3.1-flash-lite`](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite). The project’s free quota applies to text, image and audio requests. Google may use Free Tier requests to improve its products. Keep the key in server environment settings and out of Git.

**Search** shows a confident catalog match immediately while Rowa’s AI Assistant prepares an explanation. Choose **Catalog only** for local lookup. Word results include matching verses in Sukhan and a link to Rekhta’s online couplet search. **Ask Rowa’s AI Assistant** sends a direct question, the photo button can transcribe or answer a question about a photo, and the microphone records up to 25 seconds for transcription on HTTPS or localhost. Transcripts are editable. Shortcut links send queries to the assistant only when enabled in Settings.

If the live service at `/api/status` reports `"ai": false`, check **Environment** on the exact Render web service that serves your app. Use the case-sensitive name `GEMINI_API_KEY` for new setups. Sukhan also accepts `Gemini_API_Key`, used on the existing Render service, and `GOOGLE_API_KEY`. Paste the full key as the value and choose **Save and deploy**. The status endpoint confirms the presence of a key. A question to Rowa’s AI Assistant checks whether Google accepts it.

An existing OpenAI-compatible deployment can keep using `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` and `AI_OCR_MODEL` for text and photos. When both keys are set, Gemini handles requests and failures do not switch to OpenAI.

### Read aloud in your own voice

**To keep a reading for both accounts**, sign in as the editor, choose a shair and tap **Listen → Record my reading**. Read the two Urdu lines once. Where available, Roman Urdu appears under each line. Tap **Stop and preview → Save for both of us**. The microphone stops at 25 seconds. You can also choose a clip up to 30 seconds and 8 MB. The browser converts it to a mono WAV and balances its volume before preview. Only saving sends the recording to the private room.

For a generated version, use **Adjust pronunciation** to try vowel marks and a slower pace without editing the poem. When a generated reading sounds right, the editor can choose **Keep this AI reading → Save for both of us** for clips up to 30 seconds. The player labels saved AI readings separately from original recordings. Generated pronunciation can vary, especially with ambiguous Urdu spellings and names.

**Listen** checks for a saved take before starting the voice model. Either signed-in account can play a saved clip without downloading model weights. The editor can replace or remove it in the player. Changes in spacing and line breaks still match, while changes to spelling, punctuation or vowel marks create a different passage. The server stores recordings separately from letters in the Postgres table `sukhan_readings`, or beside the local private file. The app limits the library to 64 MB of audio. Include that storage when backing up the private room.

### Set up the on-device narrator

Sukhan can generate Urdu audio with a preset voice using [Gemini Flash-Lite TTS](https://aistudio.google.com/docs/pricing#gemini-3.8-flash-lite-tts) on the existing Free Tier project. On a private letter, choosing online playback sends the verse for synthesis. [Google’s hosted voice replication](https://aistudio.google.com/docs/voice-replication) requires a paid tier. A personal voice can run on the signed-in reader’s own device using [OmniVoice](https://huggingface.co/k2-fsa/OmniVoice) and the [VocoLoco WebGPU engine](https://github.com/Magkino/vocoloco_tts/tree/main/workers/engine). No separate inference server is involved. The model download is about 1.3 GB per device. The browser must support WebGPU with `shader-f16` and private file storage. VocoLoco lists iOS 26 as the iPhone baseline. Actual speed and available memory depend on the device.

1. Record 3–10 seconds of your own Urdu in a quiet room. Save the WAV and a UTF-8 text file with exactly what you said outside this repository.
2. On an Apple Silicon Mac, create a Python 3.11 or 3.12 virtual environment and install `torch==2.8.0 torchaudio==2.8.0 omnivoice soundfile`. For other devices, follow the [OmniVoice installation guide](https://github.com/k2-fsa/OmniVoice#installation).
3. Run `python scripts/personal-narrator.py /path/to/my-voice.wav /path/to/transcript.txt --export-profile /path/to/sukhan-voice.json`. This creates a small reusable voice profile. The raw recording stays on the computer used to create it.
4. Add `sukhan-voice.json` as a **Secret File** on the Render service and choose **Save and deploy**, or use `SUKHAN_DEVICE_VOICE_FILE` locally. `/api/status` reports `"personalVoice": true` once the service has loaded the profile. Treat the profile as sensitive because it can synthesize the enrolled voice. Sukhan serves it only to signed-in reading-room accounts.
5. Sign in to **Our Sukhan**, then tap **Listen** on a word, shair, or letter, or choose **Settings → Try Waleed’s voice**. The first playback asks to download about 1.3 GB on Wi-Fi. While the model is stored on that device, subsequent **Listen** taps start preparing Waleed’s narration automatically. If the browser blocks autoplay, tap **Play audio** when it’s ready. The standard voice remains available as a fallback.

For a server-hosted narrator instead, set `SUKHAN_NARRATOR_TOKEN` to a random secret of at least 32 characters and run the Python helper without `--export-profile`. Configure the same token and `SUKHAN_NARRATOR_URL` in Sukhan. The narrator can run at `http://127.0.0.1:8766/speak` for local development or behind an HTTPS endpoint you control.

The on-device model weights are licensed for personal noncommercial use. The browser engine is Apache-2.0. Built with Higgs Materials licensed from Boson AI USA, Inc., Copyright Boson AI USA, Inc., All Rights Reserved and Meta Llama 3 licensed under the Meta Llama 3 Community License, Copyright Meta Platforms, Inc., All Rights Reserved. See the [model and codec licensing details](https://github.com/Magkino/vocoloco_tts/tree/main/workers/engine#licence).

The server retrieves candidate entries from the editorial catalog. Sourced attribution and completion come from that catalog. When a fragment falls outside the catalog, Sukhan can show possible local matches and leaves attribution unresolved. AI-generated word explanations and follow-up answers are labeled. Full contemporary works are linked at the source. The bundled poetry corpus is a starter selection, and archive coverage grows by adding reviewed entries to `public/catalog.mjs`.

The server rate-limits API requests by peer IP, enforces request and response size constraints, times out provider calls, and keeps a short, bounded in-memory cache for text lookups. For public deployment, use HTTPS, a reverse proxy or hosting platform with client-aware edge rate limits, and provider-side budget limits. Set `HOST=0.0.0.0` if required by your host. Keep the app and API on the same origin. Increment the shell cache version in `public/sw.js` when changing deployed offline assets.

## Ask Sukhan and device support

- **iOS Shortcut.** In Shortcuts, create an action named *Ask Sukhan*. Add **Ask for Input** (Text) or **Dictate Text**, then **URL Encode**. In **URL**, enter your HTTPS Sukhan origin followed by `/?q=` and insert the encoded text. Add **Open URLs** and run it once. Enable **Show in Share Sheet** and accept Text if you want to pass shared text. For that workflow, use Shortcut Input when present and prompt otherwise. Assign the shortcut to the Action Button on a supported iPhone. Sukhan opens the result directly and records it when history is enabled.
- **Home-screen quick access.** Compatible installed browsers expose *Ask Sukhan* as an app shortcut. The universal fallback opens `/?quick=1`, which focuses search. `/?q=...` accepts a URL-encoded Urdu or Roman Urdu query. The launch URL carries the query to the app origin, so avoid including query strings in proxy access logs if you deploy publicly.
- **Sharing.** Use **Copy entry link** on an editorial result to share the exact entry. Saved and catalog results also reopen directly on refresh. Compatible installed Chromium browsers can send text to Sukhan through its manifest share target. Card export uses the device’s share sheet where the Web Share API supports image files. PNG download is available as a fallback.
- **Dictation and pronunciation.** You can use browser speech recognition where supported, or your keyboard’s Urdu dictation. Pronunciation uses an installed Urdu voice when available, with written pronunciation for bundled words.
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

## Our Sukhan

The private room is optional. The public app still opens normally with no account. To enable the room, set two distinct random access keys in `.env` (at least 24 characters each, for example generate each with `openssl rand -hex 24`). Configure the display names with `SUKHAN_EDITOR_NAME` and `SUKHAN_READER_NAME`. Each person opens **Our Sukhan** and uses their own key. Use HTTPS for phone access. For local HTTP testing only, set `SUKHAN_COOKIE_INSECURE=1`.

The editor can compose or import selections, check catalog matches, review and preview drafts, and plan delivery by date or by collection order, shuffle, priority, or theme. **Send as a letter to Roha** on a sourced catalog shair delivers it immediately with the existing meaning and source. It appears as an extra letter in the reading room and archive. Plain text imports use blank lines between verses. JSON accepts an array of entries. CSV uses headers. Both support `urdu`, `roman`, `poet`, `meaning`, `romanMeaning`, `detail`, `vocabulary`, `theme`, `source`, `note`, and `date` (`YYYY-MM-DD`). At minimum add a verse and a short meaning before saving a manual selection. Screenshot transcription requires a configured vision provider and explicit consent.

The private room uses the configured time zone and makes the current day's selection on the reader's first visit or when the editor delivers it manually. It snapshots the delivered letter for the archive. The reader can keep letters, react, and reply. The editor can read and respond. Personal search preferences and bookmarks are scoped to each profile on the current device. Private letters and replies live in Neon when `DATABASE_URL` is set, or on the server at `SUKHAN_PRIVATE_FILE` otherwise. Include the selected store in private backups. Run one server instance for this file-backed store. Device sessions survive server restarts. A returning browser renews its session, with a maximum of one year of inactivity. Signing out, changing a profile key, or clearing site data requires signing in again.

For Home Screen and Lock Screen widgets and optional daily reading reminders, see [the iPhone companion setup](ios/README.md). The widgets display public vocabulary and a doorway to the reading room.

### Private anthology and Through My Eyes

Set `SUKHAN_ANTHOLOGY_FILE` to a private JSON path before starting the server, or use **Our Sukhan → All-time favorites → Import collection** with the editor account. The seed accepts a JSON array or an object containing an `entries`, `items`, `poems`, or `collection` array. Entries can be strings or objects with an original text field (`originalText`, `original_text`, `text`, `poetry`, `urdu`, `verse`, or `content`). Each record retains the exact text and original metadata. Reimporting the same records leaves their annotations intact. Keep the source file outside `public/` and outside Git.

Use **Prepare a letter** to review a selection before it enters the delivery queue. The anthology is editor-only. Where the local catalog recognizes a verse confidently, it can prefill an editable edition. Other records retain their source wording and await review. Enter a source, literary form, reading level, group, and interpretation when you have them. **Build reading confidence** starts with beginner or unrated letters and opens later stages as letters accumulate. The delivery time uses the private room's configured time zone. When enabled, the running server checks twice a minute. Opening the reading room also checks whether today's letter is due.

The envelope uses a 120 ms press response, a 260 ms flap turn and a 490 ms paper lift with decelerating easing. The letter settles in 290 ms with a 55 ms typography stagger. Animations use transform and opacity. Keyboard activation skips the envelope gesture, and Reduce Motion removes the reveal. No animation runtime is required.

### Our 100 Days of Poetry

From **All-time favorites**, open **Prepare a letter**, review its text and meaning, and check **Approve for Our 100 Days of Poetry** before saving. The book starts with the first such delivery. Each reading-room date contributes at most one page. It uses your existing delivery time and waits on days with no eligible approved poem. Regular selections can resume after page 100. Roha can browse earlier pages and keep a memory on any page. The memory is visible only to her.


### Free hosted deployment

Use the included `render.yaml` Blueprint on a Render Free web service and a separate Neon Free project. Set `DATABASE_URL` to the Neon Postgres connection URL and enter the two private access keys and display names as Render environment values. Leave `SUKHAN_COOKIE_INSECURE` unset on HTTPS. For optional AI, use a `GEMINI_API_KEY` from a Gemini Free Tier project with billing disabled. The database table is initialized on first authenticated access. Upload the anthology through the editor's private import form, or initialize the database from an existing private room backup by setting `DATABASE_URL` and `SUKHAN_PRIVATE_FILE` on a trusted machine and opening its private room once before starting the hosted service. A pre-existing database row takes precedence.

Render Free may sleep when idle. On reopening, the reader's first visit checks and delivers the current eligible letter. A sleeping instance cannot deliver at an exact clock time. Neon keeps the private room across server restarts. Use the included provider subdomain to avoid buying a domain, and keep both accounts on their Free plans.
