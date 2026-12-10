// The nine regions of the pass: a 3x3 grid, each region a 36x19 ASCII map
// generated from the seed, joined to its neighbours by edge gates.
export const REGION_W = 36;
export const REGION_H = 19;
export const START_REGION = 6; // bottom-left of the 3x3 pass
// entryGear seals this region's gates (from distance 2 out); that piece is
// always placed one region closer to the start, so the chain is solvable.
export const REGION_DEFS = [
  { name: 'Wind Teeth',    theme: 'cliff',  entryGear: 'rope',       terrain: [['#', .10], ['^', .10], ['%', .08], ['T', .04], ['|', .05]] },
  { name: 'Icefall',       theme: 'ice',    entryGear: 'crampons',   terrain: [['#', .06], ['=', .16], ['^', .05], ['%', .05], ['~', .04]] },
  { name: 'Summit Cairn',  theme: 'summit', entryGear: 'emberKnife', terrain: [['#', .09], ['^', .12], ['%', .07], ['x', .05], ['T', .03]] },
  { name: 'Mist Fen',      theme: 'mist',   entryGear: 'ward',       terrain: [['T', .10], ['~', .10], ['&', .07], ['%', .04], ['#', .03]] },
  { name: 'Ember Cave',    theme: 'cave',   entryGear: 'lantern',    terrain: [['#', .16], [':', .10], ['%', .05], ['^', .03]] },
  { name: 'Sunken Shrine', theme: 'shrine', entryGear: 'ward',       terrain: [['#', .08], ['~', .08], ['&', .06], ['T', .06], ['^', .04]] },
  { name: 'Pine Hollow',   theme: 'pine',   entryGear: null,         terrain: [['T', .14], ['^', .04], ['%', .04], ['~', .03], ['#', .03]] },
  { name: 'Scree Stair',   theme: 'scree',  entryGear: 'beastBell',  terrain: [['%', .16], ['^', .08], ['#', .06], ['!', .04], ['T', .03]] },
  { name: 'Goat Ledge',    theme: 'ledge',  entryGear: 'emberKnife', terrain: [['^', .12], ['%', .08], ['x', .05], ['#', .06], ['T', .04]] },
];
export const regionCol = (i) => i % 3;
export const regionRow = (i) => Math.floor(i / 3);
export const regionDistance = (i) => Math.abs(regionCol(i) - regionCol(START_REGION)) + Math.abs(regionRow(i) - regionRow(START_REGION));
export function neighbourRegions(i) {
  const out = [];
  const c = regionCol(i), r = regionRow(i);
  if (c > 0) out.push({ dir: 'W', dx: -1, dy: 0, to: i - 1 });
  if (c < 2) out.push({ dir: 'E', dx: 1, dy: 0, to: i + 1 });
  if (r > 0) out.push({ dir: 'N', dx: 0, dy: -1, to: i - 3 });
  if (r < 2) out.push({ dir: 'S', dx: 0, dy: 1, to: i + 3 });
  return out;
}
// Gate tile on region i's edge toward a neighbour direction.
export function gateTile(dir) {
  if (dir === 'W') return { x: 0, y: 9 };
  if (dir === 'E') return { x: REGION_W - 1, y: 9 };
  if (dir === 'N') return { x: 17, y: 0 };
  return { x: 17, y: REGION_H - 1 };
}
export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= REGION_W || y >= REGION_H) return '#';
  return region.grid[y][x];
}
export function setTile(region, x, y, ch) {
  if (x < 0 || y < 0 || x >= REGION_W || y >= REGION_H) return;
  region.grid[y] = region.grid[y].substring(0, x) + ch + region.grid[y].substring(x + 1);
}
const BLOCKING = new Set(['#']);
export function isBlockingTile(ch) { return BLOCKING.has(ch); }
// Carve an L-shaped path so gates, cairns, gear and the quest always connect.
function carvePath(region, x0, y0, x1, y1) {
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 200) {
    if (tileAt(region, x, y) !== '+') setTile(region, x, y, '.');
    if (x !== x1 && (y === y1 || (x + y) % 2 === 0)) x += Math.sign(x1 - x);
    else if (y !== y1) y += Math.sign(y1 - y);
  }
  if (tileAt(region, x, y) !== '+') setTile(region, x, y, '.');
}
export function generateRegion(rng, index) {
  const def = REGION_DEFS[index];
  const grid = [];
  for (let y = 0; y < REGION_H; y++) {
    let row = '';
    for (let x = 0; x < REGION_W; x++) {
      if (x === 0 || y === 0 || x === REGION_W - 1 || y === REGION_H - 1) { row += '#'; continue; }
      const roll = rng.next();
      let acc = 0, ch = '.';
      for (const [glyph, p] of def.terrain) { acc += p; if (roll < acc) { ch = glyph; break; } }
      row += ch;
    }
    grid.push(row);
  }
  const region = { index, name: def.name, theme: def.theme, entryGear: def.entryGear, grid, items: [], enemies: [], visited: false, cairnUsed: false, mutated: null };
  for (const n of neighbourRegions(index)) {
    const g = gateTile(n.dir);
    setTile(region, g.x, g.y, '+');
    carvePath(region, g.x, g.y, 17, 9);
  }
  // A clue cairn in every region; the start cairn carries the true clue.
  region.cairn = index === START_REGION ? { x: 5, y: 9 } : { x: rng.range(4, 31), y: rng.range(3, 15) };
  carvePath(region, region.cairn.x, region.cairn.y, 17, 9);
  setTile(region, region.cairn.x, region.cairn.y, '*');
  return region;
}
export function clearAround(region, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const ch = tileAt(region, x + dx, y + dy);
    if (ch !== '+' && ch !== '*') setTile(region, x + dx, y + dy, '.');
  }
  carvePath(region, x, y, 17, 9);
}
