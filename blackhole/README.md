# Mouthhole / 嘴巴黑洞

A playful cinematic installation where your mouth becomes a gravitational singularity that swallows stars, dust, and meaning.

---

## Run Instructions

You need a local HTTP server (camera APIs require HTTPS or localhost):

```bash
# Python
python3 -m http.server 8000

# Node
npx serve .

# PHP
php -S localhost:8000
```

Then open `http://localhost:8000` in Chrome or Edge (best MediaPipe support).

## Permissions

- **Camera** — required for face tracking (MediaPipe FaceMesh).
- **Microphone** — optional; blowing into the mic adds a subtle swirl effect. The experience works fully without mic permission.

## Controls

| Key | Action |
|-----|--------|
| `D` | Toggle debug overlay |
| `R` | Reset to Act I |
| `G` | Toggle film grain |

## How to Play

Open your mouth toward the camera. Your mouth becomes a black hole — its size and gravitational pull scale with how wide you open. Move your head to reposition the singularity. Swallow stars and dust. See what happens when you consume too much.

## Structure

```
index.html     — entry point, CDN links
style.css      — fullscreen black canvas
sketch.js      — main loop, physics, rendering
facemesh.js    — MediaPipe FaceMesh integration
audio.js       — optional mic / blow detection
entity.js      — stars, dust, fragment entities
particles.js   — dissolve FX, lensing pulses
stages.js      — 3-act narrative system
utils.js       — smoothstep, grain, glow helpers
```

## Artist Statement

Every screen is a mouth. We open apps and feeds and swallow light — news, faces, noise — convinced each morsel fills something. *Mouthhole* literalises that hunger: your jaw becomes a gravitational well, and the cosmos obediently spirals in. But density is not fullness. The black hole grows heavier, not satisfied. At collapse it reverses time for a breath, then resets — because appetite has no memory, only repetition. The final caption lingers: *"黑洞并不饱，它只会更像你。"* — the black hole is never full; it only becomes more like you.
