// World generation: nine seeded regions, one quest in a far region, and a
// gear chain placed one region closer than the danger it opens.
import { seededRng, passHash } from './rng.js';
import { REGION_DEFS, START_REGION, generateRegion, clearAround, regionDistance, neighbourRegions, tileAt } from './regions.js';
import { rollQuest } from './quest.js';
import { GEAR_IDS } from './gear.js';
import { createEnemy, planAllIntents } from './enemies.js';

const THEME_ENEMIES = {
  cliff: ['goat', 'wolf'], ice: ['wolf', 'goat'], summit: ['warden', 'goat'],
  mist: ['wraith', 'wolf'], cave: ['wraith', 'warden'], shrine: ['wraith', 'warden'],
  pine: ['wolf'], scree: ['goat', 'wolf'], ledge: ['goat', 'wolf'],
};
function freeTile(rng, region, avoid) {
  for (let tries = 0; tries < 80; tries++) {
    const x = rng.range(2, 33), y = rng.range(2, 16);
    const ch = tileAt(region, x, y);
    if (ch === '#' || ch === '+' || ch === '*') continue;
    if (avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 4)) continue;
    return { x, y };
  }
  return { x: 17, y: 9 };
}
// The neighbour one step closer to the start cairn.
function predecessor(index) {
  const closer = neighbourRegions(index).map((n) => n.to).filter((to) => regionDistance(to) === regionDistance(index) - 1);
  return closer.sort((a, b) => a - b)[0];
}
export function placeQuestAndGear(rng, regions, quest) {
  // Every entry gear for a distance>=2 region sits in its predecessor, so
  // walking outward you always find the key before the sealed gate.
  const placed = new Set();
  for (let i = 0; i < 9; i++) {
    if (regionDistance(i) < 2 || !REGION_DEFS[i].entryGear) continue;
    const gearId = REGION_DEFS[i].entryGear;
    const host = regions[predecessor(i)];
    if (host.items.some((it) => it.kind === 'gear' && it.gearId === gearId)) { placed.add(gearId); continue; }
    const spot = freeTile(rng, host, [host.cairn]);
    clearAround(host, spot.x, spot.y);
    host.items.push({ kind: 'gear', gearId, x: spot.x, y: spot.y });
    placed.add(gearId);
  }
  // Any gear not in the chain still appears, as a pack-choice temptation.
  for (const gearId of GEAR_IDS) {
    if (placed.has(gearId)) continue;
    const host = regions[rng.pick([1, 3, 4, 7])];
    const spot = freeTile(rng, host, [host.cairn]);
    clearAround(host, spot.x, spot.y);
    host.items.push({ kind: 'gear', gearId, x: spot.x, y: spot.y });
  }
  const qRegion = regions[quest.region];
  clearAround(qRegion, quest.x, quest.y);
  if (quest.type !== 'beast') qRegion.items.push({ kind: 'quest', x: quest.x, y: quest.y });
  // Throwing stones scattered as a limited ranged verb.
  for (const region of regions) {
    const spot = freeTile(rng, region, [region.cairn]);
    region.items.push({ kind: 'stones', x: spot.x, y: spot.y });
  }
}
export function generatePass(seed) {
  const rng = seededRng(seed);
  const regions = REGION_DEFS.map((_, i) => generateRegion(rng, i));
  const quest = rollQuest(rng);
  placeQuestAndGear(rng, regions, quest);
  for (const region of regions) {
    const kinds = THEME_ENEMIES[region.theme];
    const count = region.index === START_REGION ? 1 : 2 + rng.int(2);
    for (let k = 0; k < count; k++) {
      const spot = freeTile(rng, region, [region.cairn, { x: 7, y: 9 }]);
      region.enemies.push(createEnemy(kinds[k % kinds.length], region.index, spot.x, spot.y));
    }
    if (quest.type === 'beast' && region.index === quest.region) {
      region.enemies.push(createEnemy('beast', region.index, quest.x, quest.y));
    }
  }
  return { regions, quest };
}
export function createRun(seed) {
  const { regions, quest } = generatePass(seed);
  const state = {
    seed: String(seed), regions, quest, turn: 0, kills: 0, log: [], changed: false,
    sealedGate: null, pendingSwap: null, outcome: null, banner: null, causeOfDeath: null,
    player: {
      region: START_REGION, x: 7, y: 9, hp: 20, maxHp: 20, stamina: 6, maxStamina: 6,
      stones: 3, pack: [], level: 1, xp: 0, guarding: false, slowed: false, facing: { dx: 1, dy: 0 },
    },
    explored: {},
  };
  regions[START_REGION].visited = true;
  logLine(state, 'At the Pine Hollow cairn *. Cross nine regions.');
  planAllIntents(state);
  return state;
}
export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}
export function passFingerprint(state) {
  const body = state.regions.map((r) => r.grid.join('/') + r.items.map((i) => `${i.kind}:${i.gearId || ''}@${i.x},${i.y}`).join(';')).join('|')
    + JSON.stringify(state.quest);
  return passHash(body);
}
// Abstract solvability: search region + carried-gear sets (pack of 3, swaps
// allowed) and confirm the quest region is reachable with its gear chain.
export function verifyPassSolvable(state) {
  const gearIn = state.regions.map((r) => r.items.filter((i) => i.kind === 'gear').map((i) => i.gearId));
  const seen = new Set();
  const queue = [{ region: START_REGION, pack: [] }];
  while (queue.length) {
    const { region, pack } = queue.shift();
    const key = `${region}|${[...pack].sort().join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (region === state.quest.region) return true;
    // Pick up / swap any gear here, keeping at most three.
    const options = [pack];
    for (const g of gearIn[region]) {
      if (pack.includes(g)) continue;
      if (pack.length < 3) options.push([...pack, g]);
      else for (let i = 0; i < 3; i++) { const p = [...pack]; p[i] = g; options.push(p); }
    }
    for (const p of options) {
      for (const n of neighbourRegions(region)) {
        const need = regionDistance(n.to) >= 2 ? REGION_DEFS[n.to].entryGear : null;
        if (need && !p.includes(need)) continue;
        queue.push({ region: n.to, pack: p });
      }
    }
  }
  return false;
}
