# Gigi — project handoff

This guide applies to the whole repository. The two playable screens are **Riftwood Glade** and **Riftwood Fork**. Start by playing them and build on the existing game.

## User direction

- Always make changes in a separate Git worktree and open a pull request when the work is complete.
- Keep the game simple and easy to host. The user chose **TypeScript and Phaser** for browser play and static hosting after considering Lua and LÖVE. Keep the lightweight Vite setup and avoid unnecessary infrastructure.
- Build an original top-down action adventure with discrete, screen-by-screen exploration. The Legend of Zelda inspired the movement and screen structure. Rift inspired the world’s leylines and dimensional tears. Use original characters, art and lore.
- Gigi is a little girl with dark hair and a sorcerer’s powers. Her magic draws on horror, shadows and summoned creatures. Her first spell is a short-range dark lightning bolt called **Darkning**.
- Work in small playable increments. Give each screen a puzzle and reasons to investigate familiar places. Some puzzles can be solved locally, others need clues or help from another screen. Finish the first mystery on the two existing screens before expanding the map.

## Story and direction

- Nobody knows what happened to the world. Some cities survived intact and most people live there. Elsewhere nature has reclaimed modern ruins. Magic, monsters from rifts and new technology coexist. Uncovering what happened is the larger mystery.
- Riftwood takes its name from its unusually high concentration of rifts. Few people live here. Gigi lives in the Glade with her mother, the apothecary, who brews potions. Preserve the warmth of home alongside the unsettling things Gigi sees.
- Casting magic briefly shows Gigi the **True World**. Use sprites that appear and fade to reveal hidden things, the past and glimpses of the future. Let players infer what they saw and cast again to look more closely.
- Spells are reusable. Potions are consumable and worth saving. Shadows are central to Gigi’s magic.
- In [The Last Passenger](docs/the-last-passenger.md), Moth can move only through shadow. Show this through his movement. Gigi’s mother brews a potion that extends Gigi’s shadow so he can reach her. Keep the potion useful beyond this rescue.
- Moth is the ghost of someone who has forgotten who he was. He recognizes Gigi but can’t place her. He’s seen death before, and his matter-of-fact remarks can be funny or unexpectedly sad. Leave his identity open.
- **Summon** is Gigi’s second spell. The first mission unlocks Moth, who scouts and shares information. Use Moth’s name after the rescue. Keep narration separate from speaker names. Higher levels and more powerful creatures are future work.

### Next storyboard

[The Last Passenger](docs/the-last-passenger.md) describes the proposed opening. Let combat reveal clues automatically. Save the leaf trick for a closer cast. Gigi enters her home to see Mum and her gothic bedroom. Mum asks for duskbell essence without naming the spell. Moth knows Gigi’s name and introduces himself. Announce Summon separately from dialogue. Keep the player in control of reading, scouting and spending potions.

## Current playable version

The Glade has an apothecary in the upper left, a glowing rift in the upper right and one roaming raptor. The rift tells Gigi she needs to learn **Rift Walking** before she can travel through it. The ley lines are scenery for now. Follow the path south to the Fork, a semi-open field with one raptor on each branch. The left and right paths end at the screen edges. Head north to return to the Glade. Approaching a raptor starts a chase. The shop entrance and the investigation area by the bus are safe.

**The Last Passenger** is playable on the two existing screens. Visit Mum at the apothecary or go directly to the lit school bus. Cast Darkning nearby to reveal Moth. The first exchange waits for input while the leaf animation loops. Replay it with Watch the passenger or Pause → Replay meeting. The pause option includes the reunion after the rescue. In the Glade, cast near the violet flowers, pick the one whose shadow follows Gigi and return to Mum. The flower can be picked before meeting Moth. Once both discoveries are made, Mum brews one free dose of Longshadow. Equip Longshadow, line up with the bus step and deliberately use the dose to rescue him. Equip Summon and call Moth by the bus to read the warning, then try other landmarks. Pause shows a hint for the current stage.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move | WASD or arrows | Select a point on the ground |
| Change screens | Walk down the Glade path or up the Fork path | Tap the gold arrow |
| Switch spell or potion | 1 for spells, 2 for potions | Tap the arrow beside a slot when another choice is available |
| Cast equipped spell | Space, hold for repeated Darkning | Tap the spell. With Darkning equipped, tap a raptor to approach and attack |
| Drink equipped potion | Q | Tap Healing or Longshadow |
| Shop | E near the door | Tap the cottage |
| Investigate, pick, brew, use Longshadow | E at the prompt | Tap a landmark or the prompt. Tapping the step lines Gigi up without drinking |
| Advance dialogue | E, Enter or Space | Tap the dialogue |
| Try the rift | Walk up to the rift or press E there | Tap the rift |
| Skills | K | Tap the book in the action bar |
| Pause | Esc or P | Tap the pause icon |

These are the current tuning choices, open to iteration.

- Gigi starts with 5 hearts, 10 gold and 1 potion. A potion costs 5 gold and starts by restoring up to 3 hearts. Each Potions level adds one heart of healing. Only this bonus can take Gigi past 5 hearts. She can drink again below 5.
- Darkning auto-targets the nearest raptor within 239 world pixels and has a 0.52-second cooldown. Tapping a raptor targets it directly. Darkning starts at 3 damage and gains 1 damage per level. A raptor has 12 health and awards 10 gold.
- Skills start at level 1 and improve independently with use. Darkning needs 40 hits for the first upgrade, then 80 more, then 120 more. Potions needs 12 drinks, then 24, then 36. The cost of each upgrade is the first cost times the current skill level. The triggering action benefits immediately. Misses and failed attempts to drink earn nothing.
- Raptor health lasts for one visit. Leaving and returning to a screen or reloading the game brings back every raptor there at full health. Pausing, viewing skills and shopping keep the current encounter intact.
- The browser saves the current area, hearts, gold, potions, mission discoveries and lifetime uses of each skill for this run in localStorage under `gigi.riftwood.v1`. Older saves start missing skills at zero uses, keep player progress and discard raptor health. Saves without an area open in the Glade. Use **Pause → Start over** to reset the run, including skill progress and Moth’s rescue. The optional passenger field stores discoveries and equipped alternatives. Fresh runs start with Darkning and Healing. Spending Longshadow restores the Healing slot. Choosing an item never casts or drinks it. The single Longshadow dose counts as one drink on a successful crossing and is separate from the healing potion supply. Losing all hearts clears the save and offers a retry in the Glade.

## Where to work

- `src/main.ts` contains the Phaser 3.90 `Clearing` scene, sprite frames, input, combat, effects, shop, menus and saves.
- `src/passenger.ts` defines the mission state, landmark positions, alignment test, hints and dialogue. `src/shadows.ts` draws the True World glimpses and advances the shadow animations on the scene clock. `public/moth.svg` is Moth’s sprite and spell icon.
- `src/skills.ts` defines skill effects, practice costs and progress derived from saved use counts.
- `src/field.ts` defines walkable boundaries, the door and spell reach. Positions use the characters’ feet on a 1672 × 941 background. If the map changes, check both the boundary coordinates and the pointer hit areas in `src/main.ts`.
- `index.html` and `src/style.css` provide the HUD, menus and responsive controls over the Phaser canvas. Keep keyboard, pointer and touch interactions working together.
- `public/riftwood.png` and `public/fork.png` are the backgrounds. `public/actors.png` supplies the sprites and Gigi’s HUD portrait. `public/bolt.svg` is the spell icon. Keep the pixel-art style, dark pigtails, red ribbons, purple cloak and readable combat silhouettes.
- `src/audio.ts` synthesizes effects with Web Audio. `README.md` provides player and hosting instructions.

## Run, verify and host

1. On a fresh checkout, run `npm ci`. Start the game with `npm run dev -- --host 127.0.0.1` and open the URL Vite prints, usually `http://127.0.0.1:5173/`.
2. For browser tests, install Chromium once with `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `npm test`. Its pretest runs `npm run build` for TypeScript checking and the Vite production build.
3. `tests/game.spec.ts` covers travel, respawning, shopping, save compatibility, combat, healing, skill progression, retry, reset and touch. `tests/passenger.spec.ts` covers the rescue in both discovery orders, alignment, progress across reloads, the first scout, dialogue and touch. `tests/hosting.spec.ts` checks a production build under `/gigi/`. Tests use ports 5173 and 4182. For visual changes, inspect the screenshots in `test-results/` and play through the affected interaction.
4. Use `npm run preview` after building to check the production version. Keep Vite’s relative base (`./`) so the game works in a subdirectory. Publish the contents of `dist/` to a static host. The initial handoff included a local `riftwood-web.zip` and no public deployment. The ZIP is ignored by Git and must be regenerated separately when packaging a new build.

Update this guide when the user changes direction or the playable baseline changes substantially.
