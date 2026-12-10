[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vansouthrace/mountain-calls-2353/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vansouthrace/mountain-calls-2353/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII Roguelike

An original desktop browser roguelike drawn entirely in ASCII. One seeded
mountain pass of nine connected regions, one adventurer (`@`), one quest per
seed, and a pass that changes on the way home.

## The game

Every seed sets exactly one quest: recover the Sunstone Relic, break the
White Curse, or drive out the Pale Beast. A true clue, shown on screen from
the first turn, names the region where the quest waits — trust it, it is
never a lie.

Gear found in the pass gates the dangers ahead: a climbing rope crosses the
crevasse, a storm lantern opens the dark mouths of the caves, a warm cloak
shrugs off the blizzard, crampons climb the steep ice. An ice axe hits
harder, a pitch torch banishes wraiths, dried meat feeds wolves, and
mountain herbs heal. Which way you climb, and what you carry when you get
there, changes what the mountain can do to you.

Ordinary encounters are a choice, not a cutscene. A snow wolf, an ice
wraith or a rock troll bars the way and you pick: fight it blow for blow,
flee and hope it lets you go, use the right item from your pack, or lure it
onto the thin ice nearby. A lost climber would rather talk.

Finish the quest and the pass changes behind you: rockfall blocks the old
route, a new crack opens below, and snow covers your old tracks. The way
home is not the way up. Death ends the run, and the run reports its outcome
— quest, turns, regions seen, foes beaten, gear carried — on screen.

## Controls

- Arrows or WASD: move, one key one turn
- `.` or Space: rest a turn (heals a little, unless the blizzard is on you)
- In an encounter: `F` fight, `R` flee, `U` use item, `T` lure, `K` talk

## How to run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network requests,
no build step, no libraries. Screenshot scenes: `?shot=start&seed=1`
(title over Region 1 with the HUD), `?shot=play&seed=1` (an ordinary
encounter with its choice on the changed way home), `?shot=end&seed=1` (the
run's outcome screen).

## Layout

- `game/src/config.js` — tuning, palette, quest, gear and creature tables
- `game/src/random.js` — the seeded random source
- `game/src/world.js` — the pass, the quest, gear gates, encounters, the changing pass
- `game/src/render.js` — canvas text drawing, HUD and panels
- `game/src/input.js` — turn-based keyboard input
- `game/src/shots.js` — the three staged screenshot scenes
- `game/src/main.js` — boot and the one loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

All art is original ASCII, no external assets.

## License

MIT. See [LICENSE](LICENSE).
