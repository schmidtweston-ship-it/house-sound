# House Sound — Schmidt Family House studio

**Equal always · Soft Mom · Boom boom**

General music studio for when Dad is looping songs — like a DJ app companion: pull DJ exports, pull AI-generated music, hit buttons (or family bots are on it), add a drum when you need one, drop rain under a loop, play a full synth keyboard (hit once or latch/loop), route phone ↔ computer ↔ music box, and invent sounds you don’t know how to name yet in **Family AI**.

Local only until Dad says publish. No CDN. Pure Web Audio + MediaRecorder + IndexedDB. PWA-ready.

## Open it
- **URL:** http://127.0.0.1:8780/
- Path: `/home/box/library/made/house-sound/` (+ `/workspace/house-sound/` mirror)

## What’s in here (~72%)
| Tab | What |
|-----|------|
| **Weird Lab** | 35+ generative engines (rain, thunder, vinyl, modem, bam bam, bee-doo…). Hit once / long-press or Shift+num to loop. XY shape. Chaos. Soft Mom lines. Patch Whisperer. |
| **Synth** | Multi-octave poly keyboard. Presets: piano / ep / organ / strings / brass / bass / lead / pad / pluck / bell / choir. Hold · Latch · Arp. Atmos beds (rain, thunder, wind, vinyl, white/pink…). Record phrase → Loop Deck. Computer keys A–K. |
| **DJ / Samples** | Drag-drop mp3/wav/m4a/webm from DJ apps / AI downloads. Waveform cue in/out, loop region, hot cues (long-press to set), BPM sync toggle, library in IndexedDB, → Loop Deck. |
| **Add Drum** | Record or upload a one-shot → name it → save as a Lab pad you can hit or loop. |
| **Loop Deck** | 8 tracks, mic/lab capture, mute/solo/rev/½, WAV export, play under guitar / music box. |
| **Record** | Takes with tags, countdown, stem ideas, WAV. Source uses I/O-selected input. |
| **I/O Studio** | Phone → PC input path + music box → phone reverse path documented. Enumerate devices, monitor, meter, record selected input → WAV download + Deck. MediaStream now; AudioWorklet later. |
| **Family AI** | Digital kids bay. Prompt → patch + generative bed. Surprise me invents sound designs. Novel engines beyond the first Lab set (fridge constellation, spoon bell, under-the-bed hush, boom boom room, guitar-waiting pad…). Honest placeholder for future Grok/API wire. |
| **Lumenway** | 3-song arc builder + navigator prompt (Ada DNA). |
| **Export** | How to get audio out to phone / Love and Music / real speakers. |

## Hard rules
- **NEVER 988** anywhere in this project.
- **Local only** until Dad explicitly says publish (no GitHub/Drive push from here).
- Do **not** delete boom-boom / lumenway / under-the-bed / love-and-music siblings.
- Honesty: no invented Spotify catalog; no claiming cloud AI until wired.

## Stack
`index.html` · `styles.css` · `app.js` (core Lab/Deck/Record/Lumen) · `js/synth.js` · `js/samples.js` · `js/drums.js` · `js/io.js` · `js/familyai.js` · `sw.js` · icons · manifest.

## Estimate
**~72%** of the “world’s best general house studio” vision Dad locked. Jump from ~10%: full synth, DJ import, Add Drum, I/O studio, Family AI inventiveness, polish. Still open — see NOTES.md.
