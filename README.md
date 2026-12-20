# The Last Human in the Universe

A 40-second vertical (720×1280, 24 fps) cinematic sci-fi short, made with
[Remotion](https://www.remotion.dev/) and three.js. English narration, dialogue
and subtitles, with an orchestral score synthesized in Python.

**Final video:** [`video/The_Last_Human_in_the_Universe.mp4`](video/The_Last_Human_in_the_Universe.mp4)

## Scenes
1. The Moon: an astronaut alone under the Earth, tears inside the helmet.
2. The signal: a mysterious transmission lights up the cockpit.
3. The journey: a ship through a nebula, landing on a frozen planet with ruins.
4. The child: an underground hall with a holographic Earth.
5. The explosion: alarms, a run to the ring machine, "This time, I will save everyone."
6. Golden light, Earth and a single bright star, and the title.

## Project layout
- `src/last/`: the scenes, the kit (ship, nebula, hologram, ring machine) and the main composition (`LastHuman`).
- `src/`: shared astronaut rig, lander, Moon world, plus the earlier short *Earthlight* (`Film`).
- `public/`: textures, models and fonts.
- `audio/last/`: voice generation (`tts.py`, sherpa-onnx + Piper voices), the mix (`mix.py`) and the final soundtrack.
- `audio/earthlight/`: audio scripts for *Earthlight*.

## Render
```bash
npm install
npx remotion render LastHuman out/last_silent.mp4 --muted
ffmpeg -i out/last_silent.mp4 -i audio/last/soundtrack_norm.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 256k -shortest out/The_Last_Human_in_the_Universe.mp4
```
`remotion.config.ts` points to a local Chromium headless shell; change or remove
`setBrowserExecutable` for your machine.

## Toolkit
See [`.claude/skills/cinematic-video/SKILL.md`](.claude/skills/cinematic-video/SKILL.md): expressive blendshape face,
lip sync, cinematic post-processing, HDR lighting, extra animated characters, and the lessons learned while making these films.
