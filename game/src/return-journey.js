// The changed pass: finishing the quest mutates the way home — an avalanche
// seals the direct gate, mist and meltwater spread, hunters come looking.
import { setTile, tileAt, neighbourRegions, regionDistance, START_REGION } from './regions.js';
import { createEnemy } from './enemies.js';
import { logLine } from './worldgen.js';

export function changeThePass(state) {
  if (state.changed) return;
  state.changed = true;
  state.banner = 'THE PASS HAS CHANGED';
  const questRegion = state.regions[state.quest.region];
  // Avalanche seals the gate back toward the start; detour required.
  const back = neighbourRegions(state.quest.region)
    .filter((n) => regionDistance(n.to) === regionDistance(state.quest.region) - 1)
    .sort((a, b) => a.to - b.to)[0];
  if (back) {
    state.sealedGate = { from: state.quest.region, to: back.to };
    logLine(state, `Avalanche seals ${questRegion.name} -> ${state.regions[back.to].name}. Detour!`);
  }
  // Mutation 1: curse-mist floods the quest region.
  let mist = 0;
  for (let y = 2; y < 17 && mist < 26; y++) for (let x = 2; x < 34 && mist < 26; x++) {
    if (tileAt(questRegion, x, y) === '.' && (x * 7 + y * 13) % 5 === 0) { setTile(questRegion, x, y, '&'); mist++; }
  }
  questRegion.mutated = 'curse-mist floods in &';
  // Mutation 2: meltwater rises in a middle region, scree slides in another.
  const mid = state.regions[4];
  let water = 0;
  for (let y = 2; y < 17 && water < 22; y++) for (let x = 2; x < 34 && water < 22; x++) {
    if (tileAt(mid, x, y) === '.' && (x * 5 + y * 11) % 6 === 0) { setTile(mid, x, y, '~'); water++; }
  }
  mid.mutated = 'meltwater rises ~';
  const scree = state.regions[7];
  let slide = 0;
  for (let y = 2; y < 17 && slide < 18; y++) for (let x = 2; x < 34 && slide < 18; x++) {
    if (tileAt(scree, x, y) === '.' && (x * 3 + y * 7) % 6 === 0) { setTile(scree, x, y, '%'); slide++; }
  }
  scree.mutated = 'scree slides %';
  // Hunters: fresh wolves in the quest region and on the road home.
  questRegion.enemies.push(createEnemy('wolf', questRegion.index, 10, 5));
  state.regions[START_REGION === 6 ? 7 : 6].enemies.push(createEnemy('wolf', 7, 20, 12));
  logLine(state, 'THE PASS HAS CHANGED: mist, meltwater, hunters. Go home *.');
}
export function isGateSealed(state, from, to) {
  return !!state.sealedGate && ((state.sealedGate.from === from && state.sealedGate.to === to)
    || (state.sealedGate.from === to && state.sealedGate.to === from));
}
