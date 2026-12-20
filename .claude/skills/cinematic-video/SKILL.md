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
| **Cinematic post**: bloom, depth of field, chromatic aberration, vignette, ACES. Use `<Stage post={…}>`; presets `POST.wide/space/close(focusMetres)/hot` in `src/last/Scenes.tsx` | `src/toolkit/Cine.tsx` |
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

## Post-processing: lessons (read before using CinePost)
- The composer switches the renderer's tone mapping off. CinePost re-applies ACES with a `ToneMapping` effect
  (`tone` defaults to true). Without it everything renders flat and washed out.
- Custom `ShaderMaterial`s (stars, Earth, nebula, planets, holograms, snow) output display-ready colour, which the
  composer would encode to sRGB a second time and lift the blacks. CinePost pre-linearises them by patching their
  fragment shaders from a `useFrame(…, 0)` hook: it has to run there, because the scene isn't mounted yet during render.
- Don't use the postprocessing `Noise` effect: overlay noise in the linear buffer lifts the blacks badly. Keep film
  grain as the SVG `feTurbulence` overlay in the 2D layer.
- `mipmapBlur` bloom is too hazy for big bright objects such as a planet. Use `kernelSize MEDIUM` and a high threshold.
- Depth of field: pass only `worldFocusDistance` and `worldFocusRange` (metres from the camera). Adding `focusDistance={0}`
  pins focus to the near plane and blurs everything. Work the focus out from the camera-to-subject distance and
  animate it with the camera move.
- **Helmet close-ups: no post.** The float buffer brightens the transparent visor and the small glow sprites (tears,
  lamps) into glowing dots. Use `post={false}` for face shots through a visor, and keep post for wide, space,
  explosion and medium shots.
- Measure, don't guess: compare stills with and without post using the mean brightness of a dark region (PIL).
  "Hazy" means lifted blacks, which is almost always a colour-space problem rather than too much bloom.

## Faces: lessons
- The scanned LeePerrySmith head looks real but its eyes are closed and it can't change expression. Use it for the
  hero's emotional close-ups. For anyone who must speak on screen, react or look around, use `<Face>`.
- A face inside a helmet: set `showHead={false}` and `visorGold={0}` on the Astronaut, and render `<Face>` inside its
  `after={(hv) => …}` at `hv`, with rotation Y = the body's rotationY. Scale about 0.066 for a child (0.6-scale suit),
  about 0.1 for an adult outside a helmet.
- Lip sync: generate the envelope from the processed voice file with the shot-local start time, save it as a TS
  array (`src/last/lipsync.ts`) and merge `visemes(env, frame)` over the expression. Keep the jaw subtle (≤0.32)
  or the face looks grotesque.
- Mix expressions over time (`mixExpr(EXPR.sad, EXPR.awe, t)`) and always add `blinkAt(t, seed)`. A face that never
  blinks reads as dead.
- The facecap eyes have no usable UVs: the iris and pupil are drawn from the eyeball's object-space normal (forward = +Y).

## Workflow
1. Voices first: generate, process and measure their lengths, then fix the timeline to them.
2. Build scenes, then render stills of every shot one at a time and look at a contact sheet.
3. Fix framing (vertical fov, distance, eye level) before any effects.
4. Add post per shot type and check stills again.
5. Full render with `--muted`, then mix the music to the voice times, loudnorm, mux, and look at a 0.5 fps contact sheet.
6. Commit the video, the code and the lessons to this repository.

## Publishing to YouTube (Shorts)
- Windsor.ai for Social Media (`youtube` connector) uploads only from a **public URL**, max 100 MB, and has no
  file-upload variant. Put the MP4 in a public GitHub repo and use
  `https://raw.githubusercontent.com/<owner>/<repo>/main/video/<file>.mp4`. Check it with `curl -sI`.
- This session's GitHub proxy refuses repository settings writes, so it can't change a repo's visibility: the user
  has to switch it to Public in Settings → Danger Zone.
- A Short is a vertical video of 3 minutes or less: put `#shorts` in the title, open the title with a hook (it gets cut
  on phones), use 3–5 relevant hashtags in the description (the first three show above the title), ask a question
  to get comments, set category 1 (Film & Animation) and `made_for_kids: false`.
- Uploaded: *The Last Human in the Universe* → https://www.youtube.com/watch?v=3vg78EB9Y1o (public).

## Stick-figure videos (2D, Remotion SVG) — `src/stick/`
The user's reference stickers are in `public/stickman/refs/NN_name.png` (20 images; originals as sent) and
transparent, feet-cropped cut-outs in `public/stickman/cut/` (made by `toolkit/tools/cutout.py`).
Most are stock/fan images (some watermarked, some resemble existing characters): use them as **style
references** and as quick image-puppets; for real videos draw original characters with the rig.
Demo of everything: composition `StickDemo` → `video/Stickman_Toolkit_Demo.mp4`. Test sheet: `StickTest` (sheet 0 = styles×poses, 1 = cycles).

**Rig** `Stickman.tsx` — `<Stickman pose face style outfit facing x y scale frame boil prop/>` inside an `<svg>`.
- Angles: degrees in screen space, 0 = down, +90 = screen-right, 180 = up. `lSh/lEl` = screen-left arm (elbow relative), same for `rSh rEl lHip lKn rHip rKn`; `lean`/`head` + = clockwise.
- Feet are ground-locked (lowest foot on y=0) so walks/jumps bob automatically; `pose.y` < 0 = jump; `squash` anchored at the feet.
- IK: `lHand/rHand` = `"chin" | "mouth" | "head" | "ear" | "chest" | "hip" | [x,y]` with weight `lHandW`; elbow side picked outward (override `lBend/rBend`). Hand-on-chin + hand-on-hip = the "thinking" sticker.
- Styles: `line` (classic, hair tuft), `oval` (big head, tall oval eyes, brown shoes), `toon` (thick outline, shirt/shorts/sneakers, cap with text), `silhouette` (all black, white face), `clay` (white 3D-ish shading). Props in hands: briefcase, dumbbell, gun, glass.
- Face: eyes `dot|oval|tall|round|happy|sad|closed|x`, `look`, `blink`, `turn` (side view), `brows` (+ angry, − worried), mouth `line(smile)|open|o|teeth|wavy`, `blush`, `sweat`, `tears`.
- `boil={1..2}` = hand-drawn line wobble (SVG turbulence, reseeded every 3 frames).

**Motion** `anim.ts`: `mix`, `addPose` (additive layers), `keys/keysN/keysF` keyframes (per-key easing, enums switch at midpoint),
`walk(phase)` + `walkSpeed()` for root motion without foot sliding (x = speed·scale·cycles), `run`, `dance(f,fps,bpm)`, `idle`, `talkGesture`, `flap` (lip flap 0..1), `blink`, `tremble`, `POSES` (stand, thinkChin, handsHips, wave, shrug, cheer, scared, sad, point, facepalm, scratch, liftOverhead, curl(t), talk).
**FX** `fx.tsx`: `QMarks`, `Exclaim`, `Bulb`, `SweatBurst`, `MotionTicks`, `Anger`, `Bubble` (typewriter speech/think bubble), `ImagePuppet` (animate a flat sticker: breathe/bob/sway/shake/hop/walk/boil/pop).
Font: `public/PatrickHand.ttf` (hand-written look) via `@font-face` in a `<style>`.

Lessons:
- Front view arms need ≥ ±17° at the shoulder or they merge with the torso line.
- Arms raised above the head must go out first (shoulder ~100–135°, elbow 30–55°) or they cut through the head.
- Walk: swing-knee peak slightly before the thigh passes vertical, knee ≤ ~36° or the foot kicks up too high; ground-lock gives the bob for free.
- Head target positions depend on the torso → solve torso first, then IK to named head points.
- Size the speech bubble from the *full* wrapped text, then type it in, so the box doesn't grow while typing.
- Never use Python `str.replace(a, b)` with a slice that may be empty — it inserts `b` between every character (it blew a file up to 4 MB). Assert `a` is non-empty.
- SVG-only comps render fast (~1 min for 17 s at 720×1280, concurrency 4).

### Sound for stick-figure videos — `audio/stick/`
- `tts.py`: short voice lines (piper via sherpa-onnx). Very short texts ("Hmmm...") come out ~0.1 s, so write a full phrase ("Hmm... let me think.").
  Speaker per character: ryan (narrator/lead), amy (bright, excited), alan (shocked, pitched +12% by resampling).
- `mix.py`: cheerful 120 bpm score (Karplus-Strong ukulele strums C–G–Am–F, bass, kick/clap/shaker, glockenspiel) + cartoon SFX built from math:
  pop (sine sweep 380→1100 Hz, 90 ms) for ??? / bubbles / stickers, footstep (low-passed noise + 110 Hz thump) on walk contacts at
  t = (0.25 + 0.5k) / cycles-per-second, ding (bell partials) for the idea bulb, boing (rising vibrato sine) for jumps, thud on landing,
  whoosh (swept band noise) ending on each cut, record scratch + 0.5 s music stop for the shock beat, plip for sweat drops, tick for effort.
- Time every SFX from the same frame numbers used in the scene code (frame/30), duck music 55 % under voices, light room reverb, `loudnorm I=-15 TP=-1.5`.

### Full stick-figure story — "One Dollar" (`src/stick/OneDollar.tsx`, `src/stick/sets.tsx`, `audio/story/`)
46 s Short, 720×1280 @30: hook text → problem (last $1) → choice (think bubble: ticket vs bread) → kind act → reward twist (the old man is the CEO) → moral end card + CTA.
- Workflow: write the script → TTS every line first (`audio/story/tts.py`, durations in dur.json) → put line start times in one `VO` table in the scene file → time the action, camera and SFX from that table.
  Voices: narrator ryan, hero joe, old man alan resampled ×0.92 (older/deeper); keep the same factors in the renderer table (dur/0.92).
- Sets (`sets.tsx`): NightSky, City (lit windows / day), Street (wet), Lamp (light cone, screen blend), Rain (+ ground splashes), BrickWall, Shop (neon sign + window goods),
  Office (window city, clock, plant), Desk, ChairBack (spin reveal: scaleX = cos(πp), draw it in front of the boss while p<0.5, behind after), Confetti, props Bread/Coin/Ticket/Briefcase,
  `Captions` (3-word chunks popping in proportionally to the voice; colour per speaker).
- Rig additions: outfit `long` (full sleeves/pants), `beard`, `glasses`, `beanie`, hair `bald|side` + `hairColor`. Same beard/glasses/hair on two outfits = recognisable twist character.
- `toLocal(X, Y, {x, y, scale, facing, pose, style})` converts a screen point into an IK target — use it so two characters' hands meet exactly (hand-offs).
- Sitting on the ground: hips ~130–140°, knees ~−95° (feet stay on the ground line with ground-lock). Kneel: front thigh 80°/knee −95°, back thigh −25°/knee −75°.
- Camera = one `<g>` transform (translate to centre, scale, translate(−focus)); keyframe zoom on the emotional beat; don't zoom while a speech bubble is up (it gets cropped).
- Night look: draw everything, then a multiply tint rect (#5d6fb0 @ .3) + radial vignette.
- Props in hands scale with the character — size them for scale 3 (bread s≈0.6), not for scale 1.
- Score by story beat: sad piano arpeggio (Am F C G) + rain bed → warm major turn → staccato tension + clock ticks → rising drone → dissonant piano stab + record scratch → warm pad → happy ukulele for the payoff.
  Off-screen action can be told by sound only (bakery door bell while the hero is off-frame).
