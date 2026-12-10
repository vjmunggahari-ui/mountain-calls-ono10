[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vjmunggahari-ui/mountain-calls-ono10/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vjmunggahari-ui/mountain-calls-ono10/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# Cairnlight

An original ASCII roguelike of a nine-region mountain pass. One `@` adventurer,
keyboard turns, and one quest per seed: recover the Sun Relic, break the
curse-stone, or drive out the Cairn Beast. The start cairn's clue is generated
from the actual placement, so it always tells the truth.

Every enemy telegraphs its next move — a wolf's lunge, a goat's charge along
the row, a mist-wraith's stamina drain, a rock-warden's shove. Answer with
positioning, Guard, Shove into ice/scree/meltwater/cliff, or a thrown stone
that interrupts the telegraphed attack. Six gear pieces (rope, crampons,
lantern, ward-charm, ember-knife, beast-bell) each open a named danger and
sealed region gates, but the pack holds only three, so swaps matter. Finish
the quest and the pass changes on the way home: an avalanche seals the direct
gate, mist and meltwater spread, and hunters come looking. Death ends the run.

## Controls

- Move: WASD / arrows / vi-keys (bump to strike, click an adjacent tile too)
- `1` Guard, `2` Shove, `3` Throw stone, `4` Wait, `g` get gear
- `?` help, `R` restart same seed; type a seed on the title screen

## Run

`node serve.ts`, then open the local address it prints — or open
`game/index.html` directly in a desktop browser. No network, no libraries.

## Seeds

The same seed text always generates the same nine regions, quest, gear chain
and clue; a different seed builds a different pass.
