// Keyboard input: arrows, WASD and vi-keys move; number keys are the verbs.
export function keyToAction(key) {
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  };
  if (moves[key]) return { type: 'move', dx: moves[key][0], dy: moves[key][1] };
  if (key === '.' || key === ' ') return { type: 'wait' };
  if (key === '1') return { type: 'guard' };
  if (key === '2') return { type: 'shove' };
  if (key === '3') return { type: 'throw' };
  if (key === '4') return { type: 'wait' };
  if (key === 'g') return { type: 'get' };
  if (key === 'Escape') return { type: 'cancelSwap' };
  return null;
}
export const HELP_LINES = [
  'CAIRNLIGHT — help (? to close)',
  'Move: WASD / arrows / vi-keys. Bump an enemy to strike.',
  '1 Guard: halve the telegraphed hit + counter (2 stamina).',
  '2 Shove: push a neighbour into ice, scree, water, cliff.',
  '3 Throw stone: ranged, interrupts charge/lunge (limited).',
  '4 or . Wait.  g Get gear (pack holds 3; swap with 1-3).',
  'Red tiles = telegraphed charge/lunge line. Step out,',
  'guard, or stand in pine T where lunges break.',
  '^ high ground +1 damage. % scree eats a turn. = ice slides.',
  'Gear opens named danger and sealed region gates.',
  'Finish the quest, survive the changed pass, reach * home.',
];
