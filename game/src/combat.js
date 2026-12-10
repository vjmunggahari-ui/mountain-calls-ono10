// Tactical verbs and terrain: guard, shove and throw stone answer the
// telegraphed intents; high ground, pine cover, ice and scree all matter.
import { tileAt, isBlockingTile } from './regions.js';
import { gearForDangerTile, hasGear } from './gear.js';
import { logLine } from './worldgen.js';

export function terrainModifiers(state, x, y) {
  const ch = tileAt(state.regions[state.player.region], x, y);
  return {
    tile: ch,
    highGround: ch === '^',
    pineCover: ch === 'T',
    ice: ch === '=',
    scree: ch === '%',
    meltwater: ch === '~',
  };
}
export function canEnterTile(state, regionIndex, x, y, who = 'player') {
  const region = state.regions[regionIndex];
  const ch = tileAt(region, x, y);
  if (isBlockingTile(ch)) return false;
  const danger = gearForDangerTile(ch);
  if (danger) {
    if (who === 'wraith' && ch === '&') return true;
    return who === 'player' && hasGear(state, danger.id);
  }
  return true;
}
export function damagePlayer(state, amount, source) {
  const p = state.player;
  let dealt = amount;
  if (p.guarding && amount > 0) {
    dealt = Math.ceil(amount / 2);
    logLine(state, `Guard halves the ${source}: ${amount} -> ${dealt}.`);
  }
  p.hp -= dealt;
  state.causeOfDeath = source;
  if (p.hp <= 0 && !state.outcome) {
    p.hp = 0;
    state.outcome = { kind: 'death', cause: source, region: state.regions[p.region].name, questDone: state.quest.done, turns: state.turn, kills: state.kills, seed: state.seed, gear: [...p.pack] };
    logLine(state, `You die in ${state.regions[p.region].name} — ${source}. The run ends.`);
  }
  return dealt;
}
export function damageEnemy(state, enemy, amount, how) {
  enemy.hp -= amount;
  logLine(state, `${how} hits ${enemy.name} for ${amount} (hp ${Math.max(0, enemy.hp)}/${enemy.maxHp}).`);
  if (enemy.hp <= 0) {
    const region = state.regions[enemy.region];
    region.enemies = region.enemies.filter((e) => e !== enemy);
    state.kills++;
    state.player.xp++;
    logLine(state, `${enemy.name} falls. Kills ${state.kills}.`);
    if (state.player.xp >= 3) {
      state.player.xp = 0; state.player.level++; state.player.maxHp += 4;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
      logLine(state, `Level ${state.player.level}! Max HP ${state.player.maxHp}, wounds close.`);
    }
    return true;
  }
  return false;
}
export function playerAttackDamage(state, enemy) {
  const p = state.player;
  const terrain = terrainModifiers(state, p.x, p.y);
  let dmg = 3 + (terrain.highGround ? 1 : 0) + (p.level - 1);
  if (hasGear(state, 'emberKnife') && (enemy.kind === 'beast' || enemy.kind === 'wraith')) dmg += 2;
  if (hasGear(state, 'beastBell') && enemy.kind === 'beast') dmg += 1;
  return dmg;
}
// Guard: halve the coming telegraphed hit and counter adjacent attackers.
export function resolveGuard(state) {
  const p = state.player;
  if (p.stamina < 2) { logLine(state, 'Too winded to guard (needs 2 stamina).'); return false; }
  p.stamina -= 2;
  p.guarding = true;
  logLine(state, 'You guard — the telegraphed hit will halve, and you will counter.');
  return true;
}
export function guardCounter(state, enemy) {
  if (!state.player.guarding) return;
  if (Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y) <= 2) {
    damageEnemy(state, enemy, 2, 'Guard counter');
  }
}
// Shove: push an adjacent enemy into terrain that punishes it.
export function resolveShove(state, enemy) {
  const p = state.player;
  if (!enemy) { logLine(state, 'No enemy beside you to shove.'); return false; }
  if (p.stamina < 2) { logLine(state, 'Too winded to shove (needs 2 stamina).'); return false; }
  p.stamina -= 2;
  const region = state.regions[p.region];
  const dx = Math.sign(enemy.x - p.x), dy = Math.sign(enemy.y - p.y);
  let pushed = 0;
  for (let step = 0; step < 2; step++) {
    const nx = enemy.x + dx, ny = enemy.y + dy;
    const ch = tileAt(region, nx, ny);
    if (isBlockingTile(ch) || ch === 'T') { damageEnemy(state, enemy, 2, `Shove into ${ch === 'T' ? 'pine' : 'rock'}`); enemy.stunned = 1; break; }
    if (region.enemies.some((e) => e !== enemy && e.x === nx && e.y === ny)) break;
    enemy.x = nx; enemy.y = ny; pushed++;
    if (ch === '|') { damageEnemy(state, enemy, 4, 'Shoved off the cliff face'); break; }
    if (ch === '~') { damageEnemy(state, enemy, 2, 'Shoved into meltwater'); enemy.stunned = 1; break; }
    if (ch === '%') { enemy.stunned = 1; logLine(state, `${enemy.name} sprawls in scree — stunned.`); break; }
    if (ch === '=') { // ice carries it one tile farther
      const sx = enemy.x + dx, sy = enemy.y + dy;
      if (!isBlockingTile(tileAt(region, sx, sy))) { enemy.x = sx; enemy.y = sy; }
      damageEnemy(state, enemy, 2, 'Shoved skidding across ice');
      enemy.stunned = 1; break;
    }
  }
  if (pushed > 0) logLine(state, `You shove ${enemy.name} ${pushed} tile${pushed > 1 ? 's' : ''} — its telegraphed intent is ruined.`);
  enemy.intent = { kind: 'wait', dx: 0, dy: 0, text: `${enemy.name} recovers` };
  return true;
}
// Throw stone: ranged, limited, and interrupts a telegraphed charge/lunge.
export function throwStone(state, enemy) {
  const p = state.player;
  if (!enemy) { logLine(state, 'No enemy in stone range.'); return false; }
  if (p.stones <= 0) { logLine(state, 'No stones left. Find o piles.'); return false; }
  if (p.stamina < 1) { logLine(state, 'Too winded to throw.'); return false; }
  p.stones--; p.stamina -= 1;
  const interrupted = enemy.intent && (enemy.intent.kind === 'charge' || enemy.intent.kind === 'lunge');
  damageEnemy(state, enemy, 2, 'Thrown stone');
  if (interrupted && enemy.hp > 0) {
    enemy.intent = { kind: 'wait', dx: 0, dy: 0, text: `${enemy.name} shakes off the stone` };
    logLine(state, `The stone interrupts ${enemy.name}'s telegraphed attack!`);
  }
  return true;
}
export function nearestEnemy(state, maxDist) {
  const p = state.player;
  const foes = state.regions[p.region].enemies
    .map((e) => ({ e, d: Math.abs(e.x - p.x) + Math.abs(e.y - p.y) }))
    .filter((f) => f.d <= maxDist)
    .sort((a, b) => a.d - b.d);
  return foes.length ? foes[0].e : null;
}
