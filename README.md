# Gigi • Riftwood Glade

A single-screen action RPG built with TypeScript, Phaser 3 and Vite.

## Play locally

Run `npm ci` and `npm run dev`, then open the local address printed by Vite.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move | WASD or arrows | Select a spot on the ground |
| Cast Dark Bolt | Hold Space | Tap the raptor to approach and cast, or use the Dark Bolt button |
| Open the shop | E near the cottage | Tap the cottage |
| Heal | Q | Tap Potion |
| Pause | Esc or P | Tap the pause icon |

Each bolt automatically targets the raptor within 239 world pixels. Four hits defeat it and earn 10 gold. Each potion costs 5 gold and restores up to 3 of Gigi's 5 hearts. The shop entrance is safe.

The browser saves health, gold, inventory and remaining enemy health locally. Reloading puts both characters back at their starting positions. Choose **Pause → Start over** to reset the encounter. Defeat clears the save.

## Host

Run `npm run build`. Upload the **contents** of `dist/` to a static web host. The build uses relative paths, so a subdirectory works too. There is no server-side component. Use `npm run preview` to check the production build locally.

## Test

Run `npx playwright install chromium` once, then `npm test`. To use an existing Chromium installation, set `CHROMIUM_PATH` to its executable. The browser tests cover combat, inventory, persistence, retry, and touch input.

## Files

- `src/main.ts` handles the Phaser scene, combat, menus and saves.
- `src/field.ts` maps walkable terrain to the original 1672 × 941 background.
- `src/audio.ts` synthesizes sound effects with Web Audio.
- `public/` contains the original clearing, sprite sheet and bolt icon.
