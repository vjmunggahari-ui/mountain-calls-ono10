// Boot: title screen with seed entry, keyboard + click play, help overlay.
import { createRun } from './worldgen.js';
import { applyPlayerTurn } from './turns.js';
import { frameFor } from './render.js';
import { keyToAction, HELP_LINES } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = params.get('seed') || 'CAIRN-7';
let state = shot ? stageShot(shot) : createRun(seed);
let screen = shot ? 'game' : 'title';
let showHelp = false;

const mapEl = document.getElementById('map');
const hudEl = document.getElementById('hud');
const overlayEl = document.getElementById('overlay');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function draw() {
  const frame = frameFor(state, screen);
  if (frame.kind === 'title' || showHelp) {
    const lines = showHelp ? HELP_LINES.map((t) => ({ text: t, color: '#d8e0f0' })) : frame.lines;
    overlayEl.innerHTML = lines.map((l) => `<div style="color:${l.color}" class="${l.big ? 'big' : ''}">${esc(l.text) || '&nbsp;'}</div>`).join('');
    overlayEl.style.display = 'block';
    mapEl.innerHTML = ''; hudEl.innerHTML = '';
    return;
  }
  overlayEl.style.display = frame.kind === 'outcome' ? 'block' : 'none';
  if (frame.kind === 'outcome') {
    overlayEl.innerHTML = frame.lines.map((l) => `<div style="color:${l.color}" class="${l.big ? 'big' : ''}">${esc(l.text)}</div>`).join('');
  }
  mapEl.innerHTML = frame.mapRows.map((row, y) => row.map((cell, x) =>
    `<span data-x="${x}" data-y="${y}" style="color:${cell.fg}${cell.bg ? `;background:${cell.bg}` : ''}">${esc(cell.ch)}</span>`).join('')).join('\n');
  hudEl.innerHTML = frame.hud.map((l) => `<div style="color:${l.color}">${esc(l.text)}</div>`).join('');
}
function act(action) {
  if (!action) return;
  if (state.pendingSwap && ['1', '2', '3'].includes(action.raw)) {
    applyPlayerTurn(state, { type: 'swap', index: Number(action.raw) - 1 });
  } else applyPlayerTurn(state, action);
  draw();
}
document.addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) ev.preventDefault();
  if (screen === 'title') {
    if (key === 'Enter') { state = createRun(seed); screen = 'game'; }
    else if (key === 'Backspace') seed = seed.slice(0, -1);
    else if (/^[A-Za-z0-9-]$/.test(key) && seed.length < 16) seed = (seed + key).toUpperCase();
    else return;
    state = createRun(seed || 'CAIRN-1');
    if (key === 'Enter') screen = 'game';
    draw();
    return;
  }
  if (key === '?') { showHelp = !showHelp; draw(); return; }
  if (showHelp) { showHelp = false; draw(); return; }
  if (key === 'R') { state = createRun(state.seed); draw(); return; }
  if (key === 'N' && state.outcome) { seed = 'CAIRN-' + Math.floor(Math.random() * 9000 + 1000); state = createRun(seed); draw(); return; }
  const action = keyToAction(key);
  if (action) act({ ...action, raw: key });
});
mapEl.addEventListener('click', (ev) => {
  const x = Number(ev.target.dataset?.x), y = Number(ev.target.dataset?.y);
  if (Number.isNaN(x)) return;
  const dx = Math.sign(x - state.player.x), dy = Math.sign(y - state.player.y);
  if (Math.abs(x - state.player.x) <= 1 && Math.abs(y - state.player.y) <= 1 && (dx || dy)) {
    act({ type: 'move', dx, dy });
  }
});
for (const btn of document.querySelectorAll('[data-verb]')) {
  btn.addEventListener('click', () => act({ type: btn.dataset.verb }));
}
draw();
