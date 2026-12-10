// Rendering: builds the exact frame both the browser and the screenshot
// exporter draw — glyph grid with intent highlights plus a legible HUD.
import { REGION_W, REGION_H, START_REGION, tileAt } from './regions.js';
import { GEAR_DEFS } from './gear.js';
import { QUEST_TYPES, trueClueFor, questHudLine } from './quest.js';
import { ENEMY_DEFS, intentThreatTiles } from './enemies.js';

export const TILE_COLORS = {
  '#': '#8a93a6', '.': '#3d465c', 'T': '#4fae62', '^': '#e8d28a', '%': '#c9a06a',
  '=': '#a8e2f0', '~': '#4a9fd8', '+': '#ffd75e', '*': '#ffe9a8', '!': '#ff7a5e',
  '|': '#d88a5a', ':': '#7a6ab0', '&': '#b08ae0', 'x': '#7ab04a',
};
function sightRadius(state) {
  const region = state.regions[state.player.region];
  if (region.theme === 'cave' && !state.player.pack.includes('lantern')) return 3;
  return state.player.pack.includes('lantern') ? 10 : 8;
}
export function updateExplored(state) {
  const p = state.player;
  const r = sightRadius(state);
  for (let y = 0; y < REGION_H; y++) for (let x = 0; x < REGION_W; x++) {
    if (Math.hypot(x - p.x, y - p.y) <= r) state.explored[`${p.region},${x},${y}`] = 1;
  }
}
function isVisible(state, x, y) {
  const p = state.player;
  return Math.hypot(x - p.x, y - p.y) <= sightRadius(state);
}
export function drawGrid(state) {
  updateExplored(state);
  const p = state.player;
  const region = state.regions[p.region];
  const threats = intentThreatTiles(state);
  const rows = [];
  for (let y = 0; y < REGION_H; y++) {
    const row = [];
    for (let x = 0; x < REGION_W; x++) {
      const visible = isVisible(state, x, y);
      const explored = state.explored[`${p.region},${x},${y}`];
      if (!visible && !explored) { row.push({ ch: ' ', fg: '#000000', bg: null }); continue; }
      let ch = tileAt(region, x, y);
      let fg = TILE_COLORS[ch] || '#c8d0e0';
      let bg = threats.has(`${x},${y}`) && visible ? '#5a1620' : null;
      const item = region.items.find((i) => i.x === x && i.y === y);
      if (item && visible) {
        if (item.kind === 'gear') { ch = GEAR_DEFS[item.gearId].glyph; fg = '#5ee8d8'; bg = '#123a3a'; }
        else if (item.kind === 'quest') { ch = QUEST_TYPES[state.quest.type].glyph; fg = '#ffd75e'; bg = '#4a3808'; }
        else if (item.kind === 'stones') { ch = 'o'; fg = '#aab4c8'; }
      }
      const enemy = region.enemies.find((e) => e.x === x && e.y === y);
      if (enemy && visible) {
        ch = enemy.glyph;
        fg = ENEMY_DEFS[enemy.kind].color;
        if (enemy.intent && (enemy.intent.kind === 'charge' || enemy.intent.kind === 'lunge')) bg = '#6a1420';
      }
      if (x === p.x && y === p.y) { ch = '@'; fg = '#ffb347'; bg = '#4a2c08'; }
      if (!visible) fg = '#454f63';
      row.push({ ch, fg, bg });
    }
    rows.push(row);
  }
  return rows;
}
const bar = (v, max, width = 10) => '#'.repeat(Math.round(width * Math.max(0, v) / max)).padEnd(width, '-');
function wrap(text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > width) { lines.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
export function minimapLines(state) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    let line = r === 0 ? 'Pass  ' : '      ';
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      let ch = state.regions[i].visited ? '.' : '?';
      if (i === state.quest.region && !state.quest.done) ch = 'Q';
      if (i === START_REGION) ch = '*';
      if (i === state.player.region) ch = '@';
      line += `[${ch}]`;
    }
    if (r === 0) line += '  @ you  Q quest  * home';
    if (r === 1) line += '  . seen  ? unseen';
    if (r === 2 && state.sealedGate) line += '  avalanche seals a gate!';
    rows.push(line);
  }
  return rows;
}
export function drawHud(state) {
  const p = state.player;
  const region = state.regions[p.region];
  const lines = [];
  const push = (text, color = '#d8e0f0') => lines.push({ text, color });
  if (state.banner) push(`!! ${state.banner} !!`, '#ff7a5e');
  else push(`CAIRNLIGHT  seed ${state.seed}  turn ${state.turn}`, '#ffd75e');
  push(`${region.name}  HP [${bar(p.hp, p.maxHp)}] ${p.hp}/${p.maxHp}  Lv${p.level}`, p.hp <= 6 ? '#ff7a5e' : '#9fe8a8');
  push(`Stamina [${bar(p.stamina, p.maxStamina, 6)}] ${p.stamina}  stones o x${p.stones}  kills ${state.kills}`, '#a8c8e8');
  for (const l of wrap(questHudLine(state.quest), 54)) push(l, '#ffe9a8');
  for (const l of wrap(trueClueFor(state.quest), 54).slice(0, 2)) push(l, '#b8c8e0');
  const packNames = p.pack.map((id) => GEAR_DEFS[id].name).join(' | ') || '(empty)';
  push(`Pack ${p.pack.length}/3: ${packNames}`.slice(0, 56), '#5ee8d8');
  const opens = p.pack.map((id) => GEAR_DEFS[id].opens).join('  ') || 'gear opens named danger';
  push(`Opens: ${opens}`.slice(0, 56), '#7ab8b0');
  for (const l of minimapLines(state)) push(l, '#c8d0e0');
  const intents = region.enemies.filter((e) => e.intent && e.intent.kind !== 'wait')
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))
    .slice(0, 3);
  if (intents.length === 0) push('Intents: no foe threatens you.', '#8a93a6');
  for (const e of intents) {
    const hot = e.intent.kind === 'charge' || e.intent.kind === 'lunge';
    push(`Intent: ${e.glyph} ${e.intent.text} (hp ${e.hp})`.slice(0, 56), hot ? '#ff8a6a' : '#e8c88a');
  }
  for (const l of state.log.slice(-4)) push(l.slice(0, 56), '#c0cadc');
  if (state.pendingSwap) push('PACK FULL: press 1-3 swap, Esc leave it', '#ff8a6a');
  else push('Move WASD/arrows  1 Guard 2 Shove 3 Throw 4 Wait', '#8a93a6');
  push('g get gear  ? help  R restart  T pine cover ^ high', '#8a93a6');
  return lines.slice(0, 21);
}
export function frameFor(state, screen = 'game') {
  if (screen === 'title') return { kind: 'title', lines: titleLines(state) };
  if (state.outcome) return { kind: 'outcome', lines: outcomeLines(state), mapRows: drawGrid(state), hud: drawHud(state) };
  return { kind: 'game', mapRows: drawGrid(state), hud: drawHud(state) };
}
export function titleLines(state) {
  return [
    { text: 'C A I R N L I G H T', color: '#ffd75e', big: true },
    { text: 'When the mountain calls, answer with a plan.', color: '#d8e0f0' },
    { text: '', color: '#000' },
    { text: `Seed: ${state.seed}   (type to change seed, Enter to start)`, color: '#5ee8d8' },
    ...wrap(trueClueFor(state.quest), 62).map((t) => ({ text: t, color: '#ffe9a8' })),
    { text: '', color: '#000' },
    { text: 'Cross nine seeded regions. Every enemy telegraphs its', color: '#c0cadc' },
    { text: 'next move: guard it, shove it into terrain, throw a', color: '#c0cadc' },
    { text: 'stone to interrupt, or step out of the red line.', color: '#c0cadc' },
    { text: 'Gear opens named danger. Pack holds only 3 pieces.', color: '#c0cadc' },
    { text: 'Finish the quest, then survive the changed pass home.', color: '#c0cadc' },
    { text: '', color: '#000' },
    { text: 'Move WASD/arrows/vi  1 Guard 2 Shove 3 Throw 4 Wait', color: '#8a93a6' },
    { text: 'g get  ? help  R restart  Death ends the run.', color: '#8a93a6' },
  ];
}
export function outcomeLines(state) {
  const o = state.outcome;
  const gear = o.gear.map((id) => GEAR_DEFS[id].name).join(', ') || 'none';
  if (o.kind === 'victory') {
    return [
      { text: 'YOU CAME HOME', color: '#9fe8a8', big: true },
      { text: `Quest: ${o.quest} — done, and the pass survived.`, color: '#ffe9a8' },
      { text: `Turns ${o.turns}   Kills ${o.kills}   Level ${o.level}   Seed ${o.seed}`, color: '#d8e0f0' },
      { text: `Gear carried home: ${gear}`, color: '#5ee8d8' },
      { text: 'R restart same seed   N new seed', color: '#8a93a6' },
    ];
  }
  return [
    { text: 'THE MOUNTAIN KEEPS YOU', color: '#ff7a5e', big: true },
    { text: `Cause of death: ${o.cause} in ${o.region}.`, color: '#ffe9a8' },
    { text: `Quest ${o.questDone ? 'done, but the way home killed you' : 'unfinished'}. Turns ${o.turns}  Kills ${o.kills}  Seed ${o.seed}`, color: '#d8e0f0' },
    { text: `Gear lost: ${gear}`, color: '#5ee8d8' },
    { text: 'Death ends the run. R restart same seed   N new seed', color: '#8a93a6' },
  ];
}
