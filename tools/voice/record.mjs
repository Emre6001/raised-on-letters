// Speaks every line of content/intro.json with Kokoro (Apache 2.0) and saves raw recordings.
// Then encode.py trims them, makes MP3 files and writes their lengths back.
import { mkdirSync, readFileSync } from 'node:fs';
import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';

const here = new URL('.', import.meta.url);
env.cacheDir = decodeURIComponent(new URL('model/', here).pathname).replace(/^\/(\w:)/, '$1');
const { voice, lines } = JSON.parse(
  readFileSync(new URL('../../content/intro.json', here), 'utf8'),
);
const voices = process.argv.length > 2 ? process.argv.slice(2) : [voice];

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
  dtype: 'fp32',
  device: 'cpu',
});
for (const name of voices) {
  mkdirSync(new URL(`raw/${name}/`, here), { recursive: true });
  for (const { id, text } of lines) {
    const audio = await tts.generate(text, { voice: name, speed: 0.86 });
    const file = decodeURIComponent(new URL(`raw/${name}/${id}.wav`, here).pathname);
    await audio.save(file.replace(/^\/(\w:)/, '$1'));
    console.log(name, id, (audio.audio.length / audio.sampling_rate).toFixed(2), 's');
  }
}
