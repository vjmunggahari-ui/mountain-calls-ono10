// Turn engine: the player acts, enemies execute the intent they telegraphed,
// then new intents are planned so the next decision is always informed.
import { REGION_W, REGION_H, START_REGION, tileAt, neighbourRegions, gateTile, regionDistance, REGION_DEFS } from './regions.js';
import { GEAR_DEFS, hasGear, tryTakeGear, packSwap } from './gear.js';
import { QUEST_TYPES, trueClueFor } from './quest.js';
import { planAllIntents, planEnemyIntent } from './enemies.js';
import { canEnterTile, damagePlayer, damageEnemy, playerAttackDamage, resolveGuard, guardCounter, resolveShove, throwStone, nearestEnemy, terrainModifiers } from './combat.js';
import { changeThePass, isGateSealed } from './return-journey.js';
import { logLine } from './worldgen.js';

export function completeQuest(state) {
  if (state.quest.done) return;
  state.quest.done = true;
  const q = QUEST_TYPES[state.quest.type];
  logLine(state, `Quest complete: ${q.verb} the ${q.objectName}! Return to *.`);
  changeThePass(state);
}
function checkWin(state) {
  const p = state.player;
  const cairn = state.regions[START_REGION].cairn;
  if (state.quest.done && p.region === START_REGION && p.x === cairn.x && p.y === cairn.y && !state.outcome) {
    state.outcome = { kind: 'victory', quest: QUEST_TYPES[state.quest.type].name, turns: state.turn, kills: state.kills, seed: state.seed, gear: [...p.pack], level: p.level };
    logLine(state, 'You reach the start cairn alive. Home.');
  }
}
function onEnterTile(state) {
  const p = state.player;
  const region = state.regions[p.region];
  const ch = tileAt(region, p.x, p.y);
  if (ch === '*' && p.region === START_REGION) logLine(state, trueClueFor(state.quest));
  else if (ch === '*' && !region.cairnUsed) {
    region.cairnUsed = true;
    p.hp = Math.min(p.maxHp, p.hp + 4);
    logLine(state, `You rest at the ${region.name} cairn (+4 HP).`);
  }
  const item = region.items.find((i) => i.x === p.x && i.y === p.y);
  if (item && item.kind === 'stones') {
    region.items = region.items.filter((i) => i !== item);
    p.stones += 2;
    logLine(state, `You gather stones (now ${p.stones}). Throw with 3.`);
  }
  if (item && item.kind === 'quest' && !state.quest.done) {
    region.items = region.items.filter((i) => i !== item);
    completeQuest(state);
  }
  checkWin(state);
}
function tryMove(state, dx, dy) {
  const p = state.player;
  p.facing = { dx, dy };
  if (p.slowed) {
    p.slowed = false;
    logLine(state, 'Scree eats your turn as you find footing.');
    return true;
  }
  const region = state.regions[p.region];
  const nx = p.x + dx, ny = p.y + dy;
  // Gate crossing between regions.
  if (nx < 0 || ny < 0 || nx >= REGION_W || ny >= REGION_H) {
    const dir = dx === -1 ? 'W' : dx === 1 ? 'E' : dy === -1 ? 'N' : 'S';
    const link = neighbourRegions(p.region).find((n) => n.dir === dir);
    if (!link || tileAt(region, p.x, p.y) !== '+') return false;
    if (isGateSealed(state, p.region, link.to)) {
      logLine(state, `Avalanche rubble seals the gate to ${state.regions[link.to].name}. Detour!`);
      return true; // a wasted, informed turn
    }
    const need = regionDistance(link.to) >= 2 ? REGION_DEFS[link.to].entryGear : null;
    if (need && !hasGear(state, need)) {
      logLine(state, `${state.regions[link.to].name} gate: ${GEAR_DEFS[need].dangerName} — needs ${GEAR_DEFS[need].name}.`);
      return true;
    }
    const opposite = { W: 'E', E: 'W', N: 'S', S: 'N' }[dir];
    const gate = gateTile(opposite);
    p.region = link.to;
    p.x = gate.x + (dir === 'E' ? -1 : dir === 'W' ? 1 : 0);
    p.y = gate.y + (dir === 'S' ? -1 : dir === 'N' ? 1 : 0);
    if (tileAt(state.regions[p.region], p.x, p.y) === '#') { p.x = gate.x; p.y = gate.y; }
    state.regions[p.region].visited = true;
    logLine(state, `You cross into ${state.regions[p.region].name}.`);
    onEnterTile(state);
    return true;
  }
  const foe = region.enemies.find((e) => e.x === nx && e.y === ny);
  if (foe) {
    const terrain = terrainModifiers(state, p.x, p.y);
    const died = damageEnemy(state, foe, playerAttackDamage(state, foe), terrain.highGround ? 'High-ground strike' : 'Your strike');
    if (died && foe.kind === 'beast' && state.quest.type === 'beast') completeQuest(state);
    return true;
  }
  if (!canEnterTile(state, p.region, nx, ny)) {
    const ch = tileAt(region, nx, ny);
    const gear = Object.values(GEAR_DEFS).find((g) => g.danger === ch);
    logLine(state, gear ? `${gear.dangerName} ${ch} blocks you — needs ${gear.name}.` : 'Rock blocks you.');
    return false; // bumping rock costs no turn
  }
  p.x = nx; p.y = ny;
  const terrain = terrainModifiers(state, p.x, p.y);
  if (terrain.ice && !hasGear(state, 'crampons')) {
    const sx = p.x + dx, sy = p.y + dy;
    if (canEnterTile(state, p.region, sx, sy) && !region.enemies.some((e) => e.x === sx && e.y === sy)) {
      p.x = sx; p.y = sy;
      logLine(state, 'Ice slides you one tile farther!');
    }
  }
  if (terrain.scree) { p.slowed = true; logLine(state, 'Scree shifts underfoot — next move is eaten.'); }
  if (terrain.pineCover) logLine(state, 'Pine cover T: lunges and charges cannot reach you here.');
  onEnterTile(state);
  return true;
}
function tryGet(state) {
  const p = state.player;
  const region = state.regions[p.region];
  const item = region.items.find((i) => i.kind === 'gear' && i.x === p.x && i.y === p.y);
  if (!item) { logLine(state, 'Nothing to get here. Stand on gear, press g.'); return false; }
  const result = tryTakeGear(state, item.gearId);
  if (result === 'full') {
    logLine(state, `Pack full (3)! Press 1-3 to swap out a piece for ${GEAR_DEFS[item.gearId].name}, Esc to leave it.`);
    return false;
  }
  region.items = region.items.filter((i) => i !== item);
  logLine(state, `You take ${GEAR_DEFS[item.gearId].name} — opens ${GEAR_DEFS[item.gearId].opens}.`);
  return true;
}
// Enemies execute the intent telegraphed last turn.
export function advanceEnemies(state) {
  const p = state.player;
  const region = state.regions[p.region];
  for (const enemy of [...region.enemies]) {
    if (state.outcome) break;
    if (enemy.hp <= 0) continue;
    if (enemy.stunned > 0) { enemy.stunned--; continue; }
    const intent = enemy.intent || { kind: 'wait' };
    const terrain = terrainModifiers(state, p.x, p.y);
    if (intent.kind === 'lunge' || intent.kind === 'charge') {
      const inLine = intent.dx !== 0 ? (enemy.y === p.y && Math.sign(p.x - enemy.x) === intent.dx)
        : (enemy.x === p.x && Math.sign(p.y - enemy.y) === intent.dy);
      const d = Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y);
      if (inLine && d <= (intent.kind === 'charge' ? 6 : 2) && terrain.pineCover) {
        logLine(state, `${enemy.name}'s ${intent.kind} breaks on pine cover T — you are safe.`);
        enemy.stunned = intent.kind === 'charge' ? 1 : 0;
      } else if (inLine && d <= (intent.kind === 'charge' ? 6 : 2)) {
        damagePlayer(state, enemy.dmg, `${enemy.name}'s ${intent.kind}`);
        logLine(state, `${enemy.name} ${intent.kind}s into you! HP ${p.hp}/${p.maxHp}.`);
        guardCounter(state, enemy);
        // Attacker ends beside the player.
        enemy.x = p.x - intent.dx; enemy.y = p.y - intent.dy;
        if (intent.kind === 'charge') enemy.stunned = 1;
      } else {
        logLine(state, `${enemy.name} ${intent.kind}s at empty ground — you stepped aside.`);
        const nx = enemy.x + intent.dx * 2, ny = enemy.y + intent.dy * 2;
        if (canEnterTile(state, p.region, nx, ny, enemy.kind)) { enemy.x = nx; enemy.y = ny; }
        if (intent.kind === 'charge') enemy.stunned = 1;
      }
    } else if (intent.kind === 'bite') {
      if (Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y) === 1) {
        damagePlayer(state, enemy.dmg, `${enemy.name}'s bite`);
        guardCounter(state, enemy);
      }
    } else if (intent.kind === 'drain') {
      if (Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y) === 1) {
        p.stamina = Math.max(0, p.stamina - 2);
        damagePlayer(state, enemy.dmg, 'mist-wraith drain');
        logLine(state, 'The wraith drains 2 stamina through the mist.');
        guardCounter(state, enemy);
      }
    } else if (intent.kind === 'shove') {
      if (Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y) === 1) {
        if (p.guarding) { logLine(state, 'Guarded: the warden shove fails.'); guardCounter(state, enemy); }
        else {
          const nx = p.x + intent.dx, ny = p.y + intent.dy;
          if (canEnterTile(state, p.region, nx, ny)) { p.x = nx; p.y = ny; logLine(state, 'Rock-warden shoves you back!'); onEnterTile(state); }
          damagePlayer(state, 1, 'rock-warden shove');
        }
      }
    } else if (intent.kind === 'move') {
      const steps = [[intent.dx, intent.dy], [intent.dx, 0], [0, intent.dy]]
        .filter(([dx, dy]) => dx !== 0 || dy !== 0);
      for (const [dx, dy] of steps) {
        const nx = enemy.x + dx, ny = enemy.y + dy;
        if (nx === p.x && ny === p.y) continue;
        if (region.enemies.some((e) => e !== enemy && e.x === nx && e.y === ny)) continue;
        if (canEnterTile(state, p.region, nx, ny, enemy.kind)) { enemy.x = nx; enemy.y = ny; break; }
      }
    }
  }
}
// One full player turn. Returns true when a turn was spent.
export function applyPlayerTurn(state, action) {
  if (state.outcome) return false;
  const p = state.player;
  if (state.pendingSwap) {
    if (action.type === 'swap') {
      const region = state.regions[p.region];
      const item = region.items.find((i) => i.kind === 'gear' && i.x === p.x && i.y === p.y);
      const taken = state.pendingSwap;
      const dropped = packSwap(state, action.index);
      if (dropped && item) {
        region.items = region.items.filter((i) => i !== item);
        logLine(state, `Swapped ${GEAR_DEFS[dropped].name} (left here) for ${GEAR_DEFS[taken].name}.`);
      }
      return false; // pack decisions are free
    }
    if (action.type === 'cancelSwap') { state.pendingSwap = null; logLine(state, 'You leave the gear where it lies.'); return false; }
    logLine(state, 'Pack full: press 1-3 to swap, Esc to leave it.');
    return false;
  }
  let spent = false;
  p.guarding = false;
  if (action.type === 'move') spent = tryMove(state, action.dx, action.dy);
  else if (action.type === 'wait') { logLine(state, 'You wait, watching intents.'); spent = true; }
  else if (action.type === 'guard') spent = resolveGuard(state);
  else if (action.type === 'shove') spent = resolveShove(state, nearestEnemy(state, 1));
  else if (action.type === 'throw') {
    const foe = nearestEnemy(state, 5);
    const died = foe && foe.hp <= 2;
    spent = throwStone(state, foe);
    if (spent && died && foe.kind === 'beast' && state.quest.type === 'beast') completeQuest(state);
  } else if (action.type === 'get') spent = tryGet(state);
  if (!spent) { planAllIntents(state); return false; }
  state.turn++;
  if (!state.outcome) advanceEnemies(state);
  p.stamina = Math.min(p.maxStamina, p.stamina + 1);
  checkWin(state);
  planAllIntents(state);
  return true;
}
export { planEnemyIntent };
