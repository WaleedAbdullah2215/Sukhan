"""Serve an Urdu narrator from a consenting speaker's local reference clip."""

import argparse
import hmac
import io
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path, help="A recording of your own voice")
    parser.add_argument("transcript", type=Path, help="UTF-8 transcript of the recording")
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--export-profile", type=Path, help="Write a voice profile for on-device playback and exit")
    options = parser.parse_args()
    token = os.environ.get("SUKHAN_NARRATOR_TOKEN", "")
    if not options.export_profile and len(token) < 32:
        parser.error("Set SUKHAN_NARRATOR_TOKEN to a random value of at least 32 characters.")
    transcript = options.transcript.read_text(encoding="utf-8").strip()
    if not options.reference.is_file() or not transcript:
        parser.error("Provide a reference recording and its exact transcript.")

    import soundfile
    import torch
    from omnivoice import OmniVoice

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    dtype = torch.float16 if device == "mps" else torch.float32
    model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map=device, dtype=dtype)
    voice = model.create_voice_clone_prompt(ref_audio=str(options.reference), ref_text=transcript)
    if options.export_profile:
        frames = voice.ref_audio_tokens.shape[-1]
        if not 1 <= frames <= 500:
            parser.error("Use the short reference take for on-device playback.")
        profile = {"version":1,"text":voice.ref_text,"tokens":voice.ref_audio_tokens.detach().cpu().tolist()}
        fd = os.open(options.export_profile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd,"w",encoding="utf-8") as output:
            json.dump(profile,output,ensure_ascii=False,separators=(",",":"))
        print("Saved the private voice profile.",flush=True)
        return

    class Narrator(BaseHTTPRequestHandler):
        def setup(self):
            super().setup()
            self.connection.settimeout(25)

        def do_POST(self):
            if self.path != "/speak":
                return self.send_error(404)
            auth = self.headers.get("Authorization", "").encode()
            if not hmac.compare_digest(auth, ("Bearer " + token).encode()):
                return self.send_error(401)
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= 12000:
                    return self.send_error(413)
                body = json.loads(self.rfile.read(length))
                text = body.get("text", "") if isinstance(body, dict) else ""
                if not isinstance(text, str) or not 0 < len(text.strip()) <= 1400:
                    return self.send_error(400)
            except (OSError, ValueError):
                return self.send_error(400)
            try:
                language = "en" if body.get("language") == "en" else "ur"
                samples = model.generate(text=text, language=language, voice_clone_prompt=voice)[0]
                output = io.BytesIO()
                soundfile.write(output, samples, 24000, format="WAV", subtype="PCM_16")
                audio = output.getvalue()
            except Exception:
                return self.send_error(500, "Speech synthesis failed")
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(audio)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(audio)

    with HTTPServer(("127.0.0.1", options.port), Narrator) as server:
        print(f"Narrator ready at http://127.0.0.1:{options.port}/speak", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
