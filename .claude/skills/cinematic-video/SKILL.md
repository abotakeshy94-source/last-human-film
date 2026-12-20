---
name: cinematic-video
description: Make cinematic 3D short films (sci-fi, emotional, astronaut/space stories) with Remotion + three.js in this repo, with English or Arabic voice-over, subtitles and a synthesized score. Use when the user asks to design, render or change a video here.
---

# Cinematic video toolkit

Everything renders with Remotion 4 + @remotion/three (React Three Fiber). The finished examples are
`src/last/` (*The Last Human in the Universe*, 720×1280, 24 fps) and `src/Shots.tsx` + `src/Film.tsx`
(*Earthlight*, 1920×1080, 30 fps). Reuse them; don't start from scratch.

## Rules that matter (learned the hard way)
- Drive every animation from `useCurrentFrame()`. Never `useFrame`. Each `<Sequence>` gets `premountFor={0}`.
- Cameras that follow a character must be rendered inside the Astronaut `after={(helmetWorld) => <CameraRig …/>}`
  render-prop, otherwise they read stale positions.
- Vertical 9:16 needs a vertical fov of about 45–58; a close-up of a helmet wants the camera 0.6–1.0 m away
  and slightly *below* eye level, or the helmet shell hides the eyes.
- Don't tilt the spine forward while the head looks up: the helmet window is fixed to Spine2.
- Render stills (`npx remotion still <Comp> out.png --frame=N`) for every shot and look at them before a full render.
  Run stills one at a time: parallel Chromium instances run out of memory.
- In this cloud container Chromium can't reach remotion.media or Google Fonts: `remotion.config.ts` points at the
  local headless shell with the `swangle` GL renderer, and fonts are loaded from `public/` with `FontFace` + `delayRender`.
- Full render: `npx remotion render <Comp> out/x.mp4 --concurrency=3 --muted --crf=17`, then mux audio with ffmpeg.

## Building blocks
| What | Where |
|---|---|
| Astronaut (Xbot rig + suit, helmet, real scanned head, tears, visor fog, arm IK, `scale`) | `src/Astronaut.tsx` |
| **Expressive face** — 52 ARKit blendshapes, blinks, eye look, presets `sad crying awe fear determined softSmile surprise`, `mixExpr`, `visemes()` lip sync | `src/toolkit/Face.tsx` (model `public/facecap_plain.glb`) |
| **Cinematic post**: bloom, depth of field, chromatic aberration, grain, vignette (`<CinePost/>` last inside `<Stage>`) | `src/toolkit/Cine.tsx` |
| **HDR image lighting** `<HDREnv file="venice_sunset_1k.hdr"/>` | `src/toolkit/HDR.tsx` |
| Lunar lander, Moon terrain (`ice` option), rocks, stars, Earth, dust | `src/Lander.tsx`, `src/world.tsx`, `src/Dust.tsx` |
| Spaceship, nebula, ice planet, snow, ruins/pillars, hologram Earth, ring machine, explosion, sky dome, gradient env | `src/last/kit.tsx` |
| Camera rig, lights, easing (`ease`, `easeIO`, `seg`, `lerp3`) | `src/common.tsx` |
| Extra characters with clips: `RobotExpressive.glb` (Dance, Death, Idle, Jump, No, Punch, Running, Sitting, Standing, ThumbsUp, Walking, Wave, Yes + Angry/Sad/Surprised morphs), `Soldier.glb` (Idle, Run, Walk), `Michelle.glb` (SambaDance) | `public/` |
| Lens flare sprites, water normals | `public/lensflare0.png`, `lensflare3.png`, `waternormals.jpg` |

Xbot clips: agree, headShake, idle, run, sad_pose, sneak_pose, walk. Bone notes: UpLeg X −80 lifts the leg forward,
Leg X +90 bends the knee, the model faces +z, its left is +x, positive `headRot` X tilts the face down.

## Voice
`audio/last/tts.py`: sherpa-onnx **1.12.40** (newer wheels lack the espeak frontend) with Piper voices from the
k2-fsa GitHub releases (`vits-piper-<voice>.tar.bz2`): `en_US-ryan-high` (hero/narrator), `en_GB-alan-medium`
(friend/radio), `en_US-amy-medium` (child, pitched up), `ar_JO-kareem-medium` (Arabic). Split phrases with `|`
and join with pauses. Process with ffmpeg: narrator `asetrate` ×0.9 + bass; helmet `aecho`; radio
`highpass=450,lowpass=2900,acrusher`.
Lip sync: `python3 toolkit/lipsync.py voice.wav 24 env.json <start_s>` → feed the array to `visemes(env, frame)`.

## Music and sound
`audio/last/mix.py` + `helpers.py` synthesize the score in numpy: `piano`, `strings`, `brass`, `choir`, `timp`,
`stacc`, FFT reverb, ducking under voice, then `ffmpeg -af loudnorm=I=-15:TP=-1.5`. Write cues against the
voice start times so music swells land on cuts.

## Subtitles
Burn them in the Remotion overlay (`Subs` in `src/last/LastHuman.tsx`): Cormorant for English, Noto Naskh Arabic
with `direction: rtl` for Arabic, lower third, text-shadow, 0.2 s fades.

## Converting models
three.js example models that use KTX2/meshopt (e.g. facecap) fail in the plain loader: strip them with
`node toolkit/tools/strip_gltf.mjs in.glb out.glb` (needs `@gltf-transform/core @gltf-transform/extensions meshoptimizer`).
