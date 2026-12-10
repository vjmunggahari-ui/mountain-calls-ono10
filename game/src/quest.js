// One quest per seed, rolled from the seed and placed in a far region.
// The start cairn's clue is built from the actual placement, so it is true.
import { REGION_DEFS, regionDistance } from './regions.js';
import { GEAR_DEFS } from './gear.js';

export const QUEST_TYPES = {
  relic: { id: 'relic', glyph: '$', name: 'recover the Sun Relic', verb: 'recover', objectName: 'Sun Relic' },
  curse: { id: 'curse', glyph: 'O', name: 'break the curse-stone', verb: 'break', objectName: 'curse-stone' },
  beast: { id: 'beast', glyph: 'B', name: 'drive out the Cairn Beast', verb: 'drive out', objectName: 'Cairn Beast' },
};
export function rollQuest(rng) {
  const far = REGION_DEFS.map((_, i) => i).filter((i) => regionDistance(i) >= 3);
  const region = rng.pick(far);
  const type = rng.pick(Object.keys(QUEST_TYPES));
  return { type, region, x: rng.range(24, 31), y: rng.range(4, 14), done: false };
}
// The gear the quest region's danger demands is its entry gear.
export function questGearId(quest) { return REGION_DEFS[quest.region].entryGear; }
export function trueClueFor(quest) {
  const q = QUEST_TYPES[quest.type];
  const gear = GEAR_DEFS[questGearId(quest)];
  return `Cairn clue: ${q.verb} the ${q.objectName} in ${REGION_DEFS[quest.region].name}. Its ${gear.dangerName} demands the ${gear.name}.`;
}
export function questHudLine(quest) {
  const q = QUEST_TYPES[quest.type];
  const gear = GEAR_DEFS[questGearId(quest)];
  return quest.done
    ? `Quest done: ${q.name}. Return to the Pine Hollow cairn *.`
    : `Quest: ${q.name} in ${REGION_DEFS[quest.region].name} (needs ${gear.name})`;
}
