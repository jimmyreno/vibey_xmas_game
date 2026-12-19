# Timmy's Jam Arena

A top-down 2D musical twin-stick roguelite arena game built with TypeScript, Vite, HTML5 Canvas 2D, and a procedural Web Audio API synthesizer.

Play as **Timmy**, a rockstar guitar-playing dog battling waves of anti-music foes across a dark concert stage lit by bold outlines and dynamic colored spotlights!

## Controls

- **Move:** `WASD` or Arrow Keys
- **Aim & Shoot Guitar Notes:** Mouse + `Left Click` (hold or tap)
- **Dash (with brief i-frames):** `Space` or `Shift`
- **Power Chord Special:** `Right Click` or `Q`
- **Pause / Settings:** `Esc` or `P`

## Gameplay Highlights

- **On-Beat Bonus:** Shots and dashes synced near the groove pulse deal bonus crit damage with bright colored light flares — with zero penalty for playing off-beat.
- **10-Wave Run + Endless Mode:** Every wave culminates in an escalating boss battle:
  - **Waves 1–5:** **The Headphone Monster** tracked continuously by sweeping colored stage spotlights.
  - **Waves 6–10:** **The Angry Old Lady with a Cane** (higher HP!) shouting `"WHAT'S THAT RACKET?!"` with cane slams, boomerang throws, and `"SHHH!"` silence zones.
  - **Endless Mode (Wave 11+):** Alternating powered-up bosses plus chaotic **Double-Boss** waves every 5 endless waves.
- **Roguelite Instrument Upgrades:** Draft 1 of 3 upgrade cards after every wave to evolve Timmy's guitar and layer in Kick Drum, Brass Trumpet, Bassline Orbs, Crash Cymbal, and Keytar Arc.

## Development

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit tests
npm run build    # Typecheck and build production bundle
```