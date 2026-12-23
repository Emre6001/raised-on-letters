# Narrator

Records the lines in `content/intro.json` with Kokoro, an AI voice (Apache 2.0), on your own computer.

1. `npm install` in this folder.
2. `npm run record`. The first run downloads the voice model (326 MB) from Hugging Face. Needs Python with `numpy` and `soundfile`.

It writes six MP3 files to `public/voice/` and each line's length to `content/intro.json`.

**Another voice:** change `"voice"` in `content/intro.json`, for example to `bf_emma` or `bm_george`, and record again.

**A person's voice:** save the six lines as `raw/<name>/<id>.wav`, set `"voice"` to `<name>`, and run only `python -I encode.py`. Then remove the AI voice line from `content/opening.json` and `CREDITS.md`.
