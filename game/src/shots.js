// Staged screenshot scenes (?shot=cover etc.): real runs, positioned at the
// decision the frame must sell, with intents planned by the real rules.
import { createRun, logLine } from './worldgen.js';
import { createEnemy, planAllIntents } from './enemies.js';
import { applyPlayerTurn, completeQuest } from './turns.js';
import { setTile, REGION_W, REGION_H } from './regions.js';

function exploreAll(state, regionIndex) {
  for (let y = 0; y < REGION_H; y++) for (let x = 0; x < REGION_W; x++) state.explored[`${regionIndex},${x},${y}`] = 1;
}
function stageCover() {
  const state = createRun('CAIRN-7');
  const region = state.regions[7]; // Scree Stair
  state.player.region = 7; state.player.x = 15; state.player.y = 9;
  state.player.hp = 16; state.player.maxHp = 24; state.player.level = 2;
  state.player.stamina = 5; state.player.stones = 3;
  state.player.pack = ['rope', 'crampons', 'lantern'];
  state.turn = 84; state.kills = 4;
  for (const i of [6, 7, 3, 4]) state.regions[i].visited = true;
  // Terrain that makes the choice real: pine cover NW, high ground NE,
  // ice and meltwater to shove into, scree that eats a turn.
  const paint = [[14, 8, 'T'], [16, 8, '^'], [15, 9, '.'], [18, 10, '='], [19, 10, '='], [17, 11, '~'], [13, 10, '%'], [14, 9, '.'], [16, 9, '.'], [15, 8, '.'], [15, 10, '.']];
  for (const [x, y, ch] of paint) setTile(region, x, y, ch);
  region.enemies = [
    createEnemy('goat', 7, 20, 9),   // telegraphs a charge west along the row
    createEnemy('wolf', 7, 15, 7),   // telegraphs a lunge south
    createEnemy('wraith', 7, 11, 12),
  ];
  state.log = [
    'Goat telegraphs CHARGE W — the red row will hurt.',
    'Wolf will LUNGE S. Two intents, one turn to answer.',
    'Step NW into pine T, Guard (1), Throw (3) to interrupt.',
    'Or Shove (2) the wolf onto ice = and watch it skid.',
  ];
  exploreAll(state, 7);
  planAllIntents(state);
  return state;
}
function stageNineRegions() {
  const state = createRun('CAIRN-7');
  state.player.region = 3; // Mist Fen, at the north gate to Wind Teeth
  state.player.x = 17; state.player.y = 1;
  state.player.pack = ['crampons'];
  state.turn = 31;
  for (const i of [6, 7, 3]) state.regions[i].visited = true;
  const region = state.regions[3];
  region.enemies = [createEnemy('wraith', 3, 8, 6)];
  region.items.push({ kind: 'gear', gearId: 'lantern', x: 15, y: 4 });
  setTile(region, 15, 4, '.');
  exploreAll(state, 3);
  planAllIntents(state);
  applyPlayerTurn(state, { type: 'move', dx: 0, dy: -1 }); // onto the gate +
  applyPlayerTurn(state, { type: 'move', dx: 0, dy: -1 }); // sealed: needs rope
  logLine(state, 'Nine regions, one quest (Q). Gear gates the way.');
  planAllIntents(state);
  return state;
}
function stageChangedPass() {
  const state = createRun('CAIRN-7');
  state.player.pack = ['rope', 'ward', 'lantern'];
  state.turn = 132; state.kills = 7; state.player.level = 3;
  state.player.hp = 13; state.player.maxHp = 28;
  for (const i of [6, 7, 3, 4, 1, state.quest.region]) state.regions[i].visited = true;
  completeQuest(state); // avalanche, mist, meltwater, hunters — for real
  const region = state.regions[4]; // Ember Cave, meltwater risen
  state.player.region = 4; state.player.x = 16; state.player.y = 9;
  region.enemies = [createEnemy('wolf', 4, 16, 7), createEnemy('wraith', 4, 12, 12), createEnemy('warden', 4, 21, 9)];
  exploreAll(state, 4);
  planAllIntents(state);
  return state;
}
function stageOutcome() {
  const state = createRun('CAIRN-7');
  state.player.pack = ['rope', 'crampons', 'ward'];
  state.turn = 167; state.kills = 9; state.player.level = 3;
  state.player.hp = 11; state.player.maxHp = 28;
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) state.regions[i].visited = true;
  completeQuest(state);
  const start = state.regions[6];
  start.enemies = [];
  state.player.region = 6;
  state.player.x = start.cairn.x; state.player.y = start.cairn.y;
  exploreAll(state, 6);
  applyPlayerTurn(state, { type: 'wait' }); // reaching home alive wins
  return state;
}
export function stageShot(name) {
  if (name === 'cover') return stageCover();
  if (name === 'nine-regions') return stageNineRegions();
  if (name === 'changed-pass') return stageChangedPass();
  if (name === 'outcome') return stageOutcome();
  return null;
}
export const SHOT_NAMES = ['cover', 'nine-regions', 'changed-pass', 'outcome'];
