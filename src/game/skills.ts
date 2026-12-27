import { InventoryState, LifeSkillsState, SkillId } from './types';

export const SKILL_ORDER: SkillId[] = [
  'swimming',
  'hunting',
  'cooking',
  'blacksmith',
  'woodcutting',
  'herbalism',
];

export interface SkillMeta {
  id: SkillId;
  name: string;
  tagline: string;
  perkAtLevel: (lvl: number) => string;
  accentHex: string;
  xpPerAction: number;
}

export const SKILL_META: Record<SkillId, SkillMeta> = {
  swimming: {
    id: 'swimming',
    name: 'Swimming',
    tagline: 'Cross deep rivers smoothly & dive for fresh fish.',
    perkAtLevel: (lvl) => `+${(lvl - 1) * 12}% swim speed · -${Math.min(60, (lvl - 1) * 10)}% stamina drain`,
    accentHex: '#56b4d3',
    xpPerAction: 22,
  },
  hunting: {
    id: 'hunting',
    name: 'Hunting',
    tagline: 'Track forest deer & harvest raw meat and pelts.',
    perkAtLevel: (lvl) => `+${(lvl - 1) * 10}% meat yield · +${(lvl - 1) * 2} Might bonus`,
    accentHex: '#d97b59',
    xpPerAction: 34,
  },
  cooking: {
    id: 'cooking',
    name: 'Cooking',
    tagline: 'Roast meat & fish over hearths into hearty meals.',
    perkAtLevel: (lvl) => `+${35 + (lvl - 1) * 12} HP & Stamina restored per meal`,
    accentHex: '#f0a850',
    xpPerAction: 30,
  },
  blacksmith: {
    id: 'blacksmith',
    name: 'Blacksmith',
    tagline: 'Hammer glowing ore into fine swords & armor.',
    perkAtLevel: (lvl) => `+${4 + (lvl - 1) * 3} Might per blade · +${120 + (lvl - 1) * 45}g value`,
    accentHex: '#e06e4f',
    xpPerAction: 38,
  },
  woodcutting: {
    id: 'woodcutting',
    name: 'Woodcutting',
    tagline: 'Fell timber for campfires, houses & smithies.',
    perkAtLevel: (lvl) => `+${1 + Math.floor((lvl - 1) / 2)} wood per harvest`,
    accentHex: '#89b86c',
    xpPerAction: 24,
  },
  herbalism: {
    id: 'herbalism',
    name: 'Herbalism',
    tagline: 'Gather wild herbs to brew healing remedies.',
    perkAtLevel: (lvl) => `+${45 + (lvl - 1) * 14} HP potion potency`,
    accentHex: '#6bc49c',
    xpPerAction: 26,
  },
};

export const INITIAL_LIFE_SKILLS: LifeSkillsState = {
  swimming: { level: 1, xp: 0, actions: 0 },
  hunting: { level: 1, xp: 0, actions: 0 },
  cooking: { level: 1, xp: 0, actions: 0 },
  blacksmith: { level: 1, xp: 0, actions: 0 },
  woodcutting: { level: 1, xp: 0, actions: 0 },
  herbalism: { level: 1, xp: 0, actions: 0 },
};

export const INITIAL_INVENTORY: InventoryState = {
  rawMeat: 2,
  fish: 1,
  wood: 3,
  ironOre: 2,
  herbs: 2,
  cookedMeal: 1,
  forgedBlade: 0,
  potion: 1,
};

export function xpNeededForLevel(level: number): number {
  return 60 + (level - 1) * 45;
}

export function grantSkillXp(
  skills: LifeSkillsState,
  id: SkillId,
  amount: number
): { next: LifeSkillsState; leveledUp: boolean; newLevel: number } {
  const cur = skills[id] ?? { level: 1, xp: 0, actions: 0 };
  let xp = cur.xp + amount;
  let level = cur.level;
  let leveledUp = false;
  while (xp >= xpNeededForLevel(level) && level < 20) {
    xp -= xpNeededForLevel(level);
    level += 1;
    leveledUp = true;
  }
  return {
    next: {
      ...skills,
      [id]: { level, xp, actions: cur.actions + 1 },
    },
    leveledUp,
    newLevel: level,
  };
}
