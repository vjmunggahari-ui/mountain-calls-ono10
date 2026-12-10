// Enemies with telegraphed intents: every foe shows what it will do next
// turn, so positioning and verb choice — not luck — decide ordinary fights.
import { tileAt, isBlockingTile } from './regions.js';

export const ENEMY_DEFS = {
  wolf:   { id: 'wolf',   name: 'pass wolf',   glyph: 'w', hp: 5,  dmg: 3, color: '#e8b04b', ai: 'flank-lunge' },
  goat:   { id: 'goat',   name: 'crag goat',   glyph: 'g', hp: 7,  dmg: 4, color: '#d8d3c3', ai: 'telegraphed-charge' },
  wraith: { id: 'wraith', name: 'mist-wraith', glyph: 'm', hp: 6,  dmg: 2, color: '#9fd8e8', ai: 'mist-drain' },
  warden: { id: 'warden', name: 'rock-warden', glyph: 'W', hp: 11, dmg: 3, color: '#c98a5a', ai: 'gate-shove' },
  beast:  { id: 'beast',  name: 'Cairn Beast', glyph: 'B', hp: 15, dmg: 5, color: '#ff5a4e', ai: 'flank-lunge' },
};
let nextEnemyId = 1;
export function createEnemy(kind, region, x, y) {
  const def = ENEMY_DEFS[kind];
  return { id: nextEnemyId++, kind, name: def.name, glyph: def.glyph, region, x, y, hp: def.hp, maxHp: def.hp, dmg: def.dmg, intent: null, stunned: 0, home: { x, y } };
}
export const dirName = (dx, dy) => (dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : dy === -1 ? 'N' : 'here');
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Decide and store the enemy's next-turn intent, with a readable line.
export function planEnemyIntent(state, enemy) {
  const p = state.player;
  const region = state.regions[enemy.region];
  const dx = Math.sign(p.x - enemy.x), dy = Math.sign(p.y - enemy.y);
  const d = dist(enemy, p);
  const sameRegion = enemy.region === p.region;
  let intent;
  if (!sameRegion || enemy.stunned > 0) {
    intent = { kind: 'wait', dx: 0, dy: 0, text: `${enemy.name} ${enemy.stunned > 0 ? 'is stunned' : 'waits'}` };
  } else if (enemy.kind === 'goat' && (enemy.x === p.x || enemy.y === p.y) && d >= 2 && d <= 6) {
    intent = { kind: 'charge', dx, dy, tx: p.x, ty: p.y, text: `goat will CHARGE ${dirName(dx, dy)} along the ${enemy.y === p.y ? 'row' : 'column'} !` };
  } else if ((enemy.kind === 'wolf' || enemy.kind === 'beast') && d === 2 && (enemy.x === p.x || enemy.y === p.y)) {
    intent = { kind: 'lunge', dx, dy, tx: p.x, ty: p.y, text: `${enemy.name} will LUNGE ${dirName(dx, dy)} !` };
  } else if (d === 1 && enemy.kind === 'wraith') {
    intent = { kind: 'drain', dx, dy, tx: p.x, ty: p.y, text: 'mist-wraith will DRAIN stamina' };
  } else if (d === 1 && enemy.kind === 'warden') {
    intent = { kind: 'shove', dx, dy, tx: p.x, ty: p.y, text: `rock-warden will SHOVE you ${dirName(dx, dy)}` };
  } else if (d === 1) {
    intent = { kind: 'bite', dx, dy, tx: p.x, ty: p.y, text: `${enemy.name} will bite` };
  } else if (d <= 9 || state.changed) {
    // Wolves flank: aim beside the player, not straight at them.
    let tx = p.x, ty = p.y;
    if (enemy.kind === 'wolf') { tx = p.x + (enemy.id % 2 ? 1 : -1); ty = p.y + (enemy.id % 3 === 0 ? 1 : 0); }
    if (enemy.kind === 'warden' && d > 4) { tx = enemy.home.x; ty = enemy.home.y; }
    if (tx === enemy.x && ty === enemy.y) intent = { kind: 'wait', dx: 0, dy: 0, text: `${enemy.name} guards its ground` };
    else intent = { kind: 'move', dx: Math.sign(tx - enemy.x), dy: Math.sign(ty - enemy.y), tx, ty, text: `${enemy.name} stalks ${dirName(Math.sign(tx - enemy.x), Math.sign(ty - enemy.y))}` };
  } else {
    intent = { kind: 'wait', dx: 0, dy: 0, text: `${enemy.name} waits` };
  }
  enemy.intent = intent;
  return intent;
}
export function planAllIntents(state) {
  for (const region of state.regions) for (const e of region.enemies) planEnemyIntent(state, e);
}
// Tiles a telegraphed charge/lunge threatens, for red intent highlights.
export function intentThreatTiles(state) {
  const out = new Set();
  const region = state.regions[state.player.region];
  for (const e of region.enemies) {
    if (!e.intent || (e.intent.kind !== 'charge' && e.intent.kind !== 'lunge')) continue;
    let x = e.x, y = e.y;
    for (let i = 0; i < 7; i++) {
      x += e.intent.dx; y += e.intent.dy;
      if (isBlockingTile(tileAt(region, x, y))) break;
      out.add(`${x},${y}`);
      if (x === e.intent.tx && y === e.intent.ty) break;
    }
  }
  return out;
}
