// Gear that gates danger: each piece opens one named danger tile and the
// region gates sealed by that danger. The pack holds only three pieces.
export const PACK_CAPACITY = 3;
export const GEAR_DEFS = {
  rope:        { id: 'rope',        name: 'climbing rope', glyph: 'r', danger: '|', dangerName: 'cliff face',      opens: 'cliff faces |' },
  crampons:    { id: 'crampons',    name: 'crampons',      glyph: 'c', danger: '=', dangerName: 'deep ice',        opens: 'deep ice =' },
  lantern:     { id: 'lantern',     name: 'storm lantern', glyph: 'l', danger: ':', dangerName: 'cave dark',       opens: 'cave dark :' },
  ward:        { id: 'ward',        name: 'ward-charm',    glyph: 'w', danger: '&', dangerName: 'curse-mist',      opens: 'curse-mist &' },
  emberKnife:  { id: 'emberKnife',  name: 'ember-knife',   glyph: 'k', danger: 'x', dangerName: 'thorn tangle',    opens: 'thorn tangles x' },
  beastBell:   { id: 'beastBell',   name: 'beast-bell',    glyph: 'b', danger: '!', dangerName: 'beast-haunted rocks', opens: 'beast rocks !' },
};
export const GEAR_IDS = Object.keys(GEAR_DEFS);
export function gearForDangerTile(tile) {
  return GEAR_IDS.map((id) => GEAR_DEFS[id]).find((g) => g.danger === tile) || null;
}
export function hasGear(state, gearId) { return state.player.pack.includes(gearId); }
// Pick up gear, or report that the pack is full and a swap decision is owed.
export function tryTakeGear(state, gearId) {
  if (hasGear(state, gearId)) return 'already';
  if (state.player.pack.length >= PACK_CAPACITY) { state.pendingSwap = gearId; return 'full'; }
  state.player.pack.push(gearId);
  return 'taken';
}
// Swap pack slot `index` for the pending piece; the dropped piece stays here.
export function packSwap(state, index) {
  const pending = state.pendingSwap;
  if (!pending || index < 0 || index >= state.player.pack.length) return null;
  const dropped = state.player.pack[index];
  state.player.pack[index] = pending;
  state.pendingSwap = null;
  const region = state.regions[state.player.region];
  region.items.push({ kind: 'gear', gearId: dropped, x: state.player.x, y: state.player.y });
  return dropped;
}
