# Gigi — project handoff

This guide applies to the whole repository. The first playable screen, **Riftwood Glade**, is complete. The user liked this version. Start by playing it and build on the existing game. No follow-up feature has been chosen yet.

## User direction

- Keep the game simple and easy to host. The user chose **TypeScript and Phaser** for browser play and static hosting after considering Lua and LÖVE. Keep the lightweight Vite setup and avoid unnecessary infrastructure.
- Build an original top-down action adventure with discrete, screen-by-screen exploration. The Legend of Zelda inspired the movement and screen structure. Rift inspired the world’s leylines and dimensional tears. Use original characters, art and lore.
- Gigi is a little girl with dark hair and a sorcerer’s powers. Her magic draws on horror, shadows and summoned creatures. Her first spell is a short-range dark lightning bolt called **Dark Bolt**.
- The world is partly post-apocalyptic. Nature has reclaimed modern ruins, and creatures such as dinosaurs can emerge through rifts. Preserve the contrast between cozy places of refuge and unsettling magic.
- Work in small playable increments. The initial request was one screen, one killable monster, a small potion shop and one spell. Additional screens, rift travel, summons and deeper spell systems are possibilities for later discussion.

## Current playable version

The clearing has an apothecary in the upper left, a glowing rift in the upper right and one roaming raptor. The rift and ley lines are scenery for now. Gigi can explore safely around the shop entrance. Approaching the raptor starts a chase.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move | WASD or arrows | Select a point on the ground |
| Cast | Press or hold Space | Tap the raptor to approach and cast, or use Dark Bolt |
| Shop | E near the door | Tap the cottage |
| Heal | Q | Tap Potion |
| Pause | Esc or P | Tap the pause icon |

These are the current tuning choices, open to iteration.

- Gigi starts with 5 hearts, 10 gold and 1 potion. A potion costs 5 gold and restores up to 3 hearts.
- Dark Bolt auto-targets within 239 world pixels and has a 0.52-second cooldown. Four hits defeat the raptor and award 10 gold.
- The browser saves hearts, gold, potions and raptor health in localStorage under `gigi.riftwood.v1`. Reloading resets positions. A defeated raptor stays defeated. Use **Pause → Start over** to replay. Losing all hearts clears the save and offers a retry.

## Where to work

- `src/main.ts` contains the Phaser 3.90 `Clearing` scene, sprite frames, input, combat, effects, shop, menus and saves.
- `src/field.ts` defines walkable boundaries, the door and spell reach. Positions use the characters’ feet on a 1672 × 941 background. If the map changes, check both the boundary coordinates and the pointer hit areas in `src/main.ts`.
- `index.html` and `src/style.css` provide the HUD, menus and responsive controls over the Phaser canvas. Keep keyboard, pointer and touch interactions working together.
- `public/riftwood.png`, `public/actors.png` and `public/bolt.svg` are the original art. The actor sheet also supplies Gigi’s HUD portrait. Keep the pixel-art style, dark pigtails, red ribbons, purple cloak and readable combat silhouettes.
- `src/audio.ts` synthesizes effects with Web Audio. `README.md` provides player and hosting instructions.

## Run, verify and host

1. On a fresh checkout, run `npm ci`. Start the game with `npm run dev -- --host 127.0.0.1` and open the URL Vite prints, usually `http://127.0.0.1:5173/`.
2. For browser tests, install Chromium once with `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `npm test`. Its pretest runs `npm run build` for TypeScript checking and the Vite production build.
3. All five Playwright tests passed at the initial handoff. `tests/game.spec.ts` covers shopping, persistence, combat, healing, retry, reset and touch. `tests/hosting.spec.ts` checks a production build under `/gigi/`. Tests use ports 5173 and 4182. For visual changes, inspect the screenshots in `test-results/` and play through the affected interaction.
4. Use `npm run preview` after building to check the production version. Keep Vite’s relative base (`./`) so the game works in a subdirectory. Publish the contents of `dist/` to a static host. The initial handoff included a local `riftwood-web.zip` and no public deployment. The ZIP is ignored by Git and must be regenerated separately when packaging a new build.

Update this guide when the user changes direction or the playable baseline changes substantially.
