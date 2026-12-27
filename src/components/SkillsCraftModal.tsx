import { X, Compass, Flame, Hammer, Leaf, Fish, Crosshair, Axe } from 'lucide-react';
import { InventoryState, LifeSkillsState, PlayerStats, SkillId } from '../game/types';
import { SKILL_META, SKILL_ORDER, xpNeededForLevel } from '../game/skills';
import { KINGDOMS, riverCenterX } from '../game/worldData';

interface SkillsCraftModalProps {
  skills: LifeSkillsState;
  inventory: InventoryState;
  stats: PlayerStats;
  onCookMeal: (kind: 'meat' | 'fish') => void;
  onForgeBlade: () => void;
  onBrewPotion: () => void;
  onConsume: (kind: 'meal' | 'potion') => void;
  onSellBlade: () => void;
  onTravel: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

const SKILL_ICONS: Record<SkillId, typeof Hammer> = {
  swimming: Fish,
  hunting: Crosshair,
  cooking: Flame,
  blacksmith: Hammer,
  woodcutting: Axe,
  herbalism: Leaf,
};

export default function SkillsCraftModal({
  skills,
  inventory,
  stats,
  onCookMeal,
  onForgeBlade,
  onBrewPotion,
  onConsume,
  onSellBlade,
  onTravel,
  onClose,
}: SkillsCraftModalProps) {
  const sylv = KINGDOMS.sylvana;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#10141c] border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#f4eee2]">
              Life Skills & Crafting
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Swim rivers, hunt deer, chop timber, gather herbs, cook meals & forge steel to level up.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-6">
          {/* Health, Stamina & Quick Travel Spots */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div className="flex flex-wrap items-center gap-5 text-xs font-mono-num">
              <div>
                <span className="text-neutral-400">HP </span>
                <span className="text-emerald-300 font-semibold">
                  {Math.round(stats.health)}/{stats.maxHealth}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Stamina </span>
                <span className="text-sky-300 font-semibold">
                  {Math.round(stats.stamina)}/{stats.maxStamina}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Gold </span>
                <span className="text-[#f2ca63] font-semibold">{stats.gold.toLocaleString()}g</span>
              </div>
              <div>
                <span className="text-neutral-400">Might </span>
                <span className="text-amber-200 font-semibold">{stats.might}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onTravel(riverCenterX(96) - 6.5, 96, 'River Fishing Pier')}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/12 text-[11px] text-sky-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Compass className="w-3 h-3" /> River & Swim
              </button>
              <button
                onClick={() => onTravel(sylv.capitalX + 12, sylv.capitalZ + 6, 'Blacksmith Forge')}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/12 text-[11px] text-amber-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Hammer className="w-3 h-3" /> Forge
              </button>
              <button
                onClick={() => onTravel(sylv.capitalX - 5, sylv.capitalZ + 18, 'Cooking Hearth')}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/12 text-[11px] text-orange-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Flame className="w-3 h-3" /> Hearth
              </button>
              <button
                onClick={() => onTravel(48, 97, 'Sylvana Hunting Ground')}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/12 text-[11px] text-rose-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Crosshair className="w-3 h-3" /> Deer Woods
              </button>
            </div>
          </div>

          {/* 6 Learnable Life Skills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SKILL_ORDER.map((id) => {
              const meta = SKILL_META[id];
              const prog = skills[id] ?? { level: 1, xp: 0, actions: 0 };
              const need = xpNeededForLevel(prog.level);
              const pct = Math.min(100, Math.round((prog.xp / need) * 100));
              const Icon = SKILL_ICONS[id];
              return (
                <div key={id} className="p-3.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4" style={{ color: meta.accentHex }} />
                      <span className="text-sm font-semibold text-[#f4eee2]">{meta.name}</span>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#f2ca63]">Lv {prog.level}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-snug">{meta.tagline}</p>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-neutral-400">
                      <span>{prog.xp} / {need} XP</span>
                      <span>{prog.actions} done</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-neutral-300 pt-1 border-t border-white/5">
                    {meta.perkAtLevel(prog.level)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inventory & Crafting Workbench */}
          <div className="pt-2 border-t border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#f4eee2]">Satchel & Workbench</h3>
              <div className="text-xs font-mono-num text-neutral-300 flex flex-wrap gap-3">
                <span>Raw Meat {inventory.rawMeat}</span>
                <span aria-hidden="true">·</span>
                <span>Fish {inventory.fish}</span>
                <span aria-hidden="true">·</span>
                <span>Wood {inventory.wood}</span>
                <span aria-hidden="true">·</span>
                <span>Iron Ore {inventory.ironOre}</span>
                <span aria-hidden="true">·</span>
                <span>Herbs {inventory.herbs}</span>
                <span aria-hidden="true">·</span>
                <span>Meals {inventory.cookedMeal}</span>
                <span aria-hidden="true">·</span>
                <span>Blades {inventory.forgedBlade}</span>
                <span aria-hidden="true">·</span>
                <span>Potions {inventory.potion}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <button
                onClick={() => onCookMeal('meat')}
                disabled={inventory.rawMeat < 1 || inventory.wood < 1}
                className="text-left p-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 transition-colors"
              >
                <div className="text-xs font-semibold text-orange-200">Roast Venison Meal</div>
                <div className="text-[11px] text-neutral-400 mt-0.5">1 Raw Meat + 1 Wood → +1 Meal (+Cooking XP)</div>
              </button>

              <button
                onClick={() => onCookMeal('fish')}
                disabled={inventory.fish < 1 || inventory.wood < 1}
                className="text-left p-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 transition-colors"
              >
                <div className="text-xs font-semibold text-sky-200">Grill River Fish</div>
                <div className="text-[11px] text-neutral-400 mt-0.5">1 Fish + 1 Wood → +1 Meal (+Cooking XP)</div>
              </button>

              <button
                onClick={onForgeBlade}
                disabled={inventory.ironOre < 1 || inventory.wood < 1}
                className="text-left p-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 transition-colors"
              >
                <div className="text-xs font-semibold text-amber-200">Forge Steel Blade</div>
                <div className="text-[11px] text-neutral-400 mt-0.5">1 Iron Ore + 1 Wood → +1 Blade & Might (+Smith XP)</div>
              </button>

              <button
                onClick={onBrewPotion}
                disabled={inventory.herbs < 1}
                className="text-left p-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 transition-colors"
              >
                <div className="text-xs font-semibold text-emerald-200">Brew Herbal Remedy</div>
                <div className="text-[11px] text-neutral-400 mt-0.5">1 Herb → +1 Potion (+Herbalism XP)</div>
              </button>

              <button
                onClick={() => onConsume('meal')}
                disabled={inventory.cookedMeal < 1}
                className="text-left p-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed border border-emerald-400/25 transition-colors"
              >
                <div className="text-xs font-semibold text-emerald-300">Eat Hearty Meal ({inventory.cookedMeal})</div>
                <div className="text-[11px] text-neutral-300 mt-0.5">Restores HP & full Stamina</div>
              </button>

              <button
                onClick={onSellBlade}
                disabled={inventory.forgedBlade < 1}
                className="text-left p-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed border border-amber-400/25 transition-colors"
              >
                <div className="text-xs font-semibold text-[#f2ca63]">Sell Forged Blade ({inventory.forgedBlade})</div>
                <div className="text-[11px] text-neutral-300 mt-0.5">
                  Earn +{120 + (skills.blacksmith.level - 1) * 45}g profit
                </div>
              </button>
            </div>
            {inventory.potion > 0 && (
              <button
                onClick={() => onConsume('potion')}
                className="px-4 py-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/35 text-xs font-medium text-emerald-200 transition-colors"
              >
                Drink Herbal Potion ({inventory.potion}) — Instant Heal
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
