import { useState } from 'react';
import { X } from 'lucide-react';
import { CharacterAppearance, KingdomId } from '../game/types';
import { KINGDOM_LIST, KINGDOMS, OUTFIT_PRESETS } from '../game/worldData';
import CharacterPreview3D from './CharacterPreview3D';

interface CharacterCreatorModalProps {
  appearance: CharacterAppearance;
  isInitial: boolean;
  onChange: (next: CharacterAppearance) => void;
  onConfirm: () => void;
  onClose?: () => void;
}

const SKIN_TONES = ['#ecd1ba', '#d7b090', '#be8c66', '#9a6846', '#70472e'];
const HAIR_COLORS = ['#1d1815', '#3d2a1f', '#6b472a', '#b88f4c', '#c8c4be', '#7a2c24'];
const FABRIC_COLORS = ['#2c3d4f', '#6e2529', '#2a5a4d', '#6b3e24', '#39324d', '#24272c', '#8a6b30'];
const METAL_COLORS = ['#c9a659', '#d2d6dc', '#8c7250', '#b8764f'];

export default function CharacterCreatorModal({
  appearance,
  isInitial,
  onChange,
  onConfirm,
  onClose,
}: CharacterCreatorModalProps) {
  const [tab, setTab] = useState<'identity' | 'body' | 'gear'>('identity');
  const kingdom = KINGDOMS[appearance.originKingdom];

  const update = (patch: Partial<CharacterAppearance>) => onChange({ ...appearance, ...patch });

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-[#0b0e13]">
      {/* Left 55%: Always-visible live 3D Character Studio */}
      <div className="relative w-full lg:w-[54%] h-[42vh] lg:h-full bg-[#11161f] border-b lg:border-b-0 lg:border-r border-white/10">
        <CharacterPreview3D appearance={appearance} accentColor={kingdom.accentHex} />

        <div className="pointer-events-none absolute top-5 left-6 right-6 flex items-start justify-between">
          <div>
            <h1 className="font-display text-2xl lg:text-3xl font-semibold tracking-wide text-[#f2ece1]">
              {appearance.name || 'Unnamed Traveler'}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-neutral-400">
              <span>{kingdom.name}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{appearance.outfitPreset} attire</span>
              <span aria-hidden="true">·</span>
              <span>Drag to rotate 360°</span>
            </div>
          </div>
          {!isInitial && onClose && (
            <button
              onClick={onClose}
              className="pointer-events-auto p-2 text-neutral-300 hover:text-white bg-black/50 border border-white/15 rounded-lg transition-colors"
              aria-label="Close character studio"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-5 left-6 right-6 flex items-center justify-between text-xs text-neutral-400">
          <span>Scroll to zoom · Live 3D model mirrors your in-world avatar</span>
          <span className="font-mono-num">{Math.round(appearance.heightScale * 176)} cm</span>
        </div>
      </div>

      {/* Right 46%: Clean Customization Controls */}
      <div className="flex-1 flex flex-col min-h-0 bg-[#0d1016]">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#f2ece1]">Character Studio</h2>
            <p className="text-xs text-neutral-400 mt-0.5">Shape your appearance before entering Aurelia</p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
            {(['identity', 'body', 'gear'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap transition-colors ${
                  tab === t ? 'bg-[#d9a94e] text-[#111216]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {tab === 'identity' && (
            <>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-2">Character Name</label>
                <input
                  type="text"
                  maxLength={26}
                  value={appearance.name}
                  onChange={(e) => update({ name: e.target.value })}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 bg-[#151a23] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d9a94e]"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2.5">Starting Kingdom</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {KINGDOM_LIST.map((k) => {
                    const active = appearance.originKingdom === k.id;
                    return (
                      <button
                        key={k.id}
                        onClick={() => update({ originKingdom: k.id as KingdomId })}
                        className={`group text-left rounded-lg overflow-hidden border transition-colors ${
                          active ? 'border-[#d9a94e] bg-[#1a1f29]' : 'border-white/10 bg-[#131720] hover:border-white/25'
                        }`}
                      >
                        <div className="relative h-20 overflow-hidden bg-[#1a202c]">
                          <img
                            src={k.imageUrl}
                            alt={k.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                          <div className="absolute bottom-2 left-2.5 right-2.5">
                            <div className="text-xs font-semibold text-white truncate">{k.name}</div>
                            <div className="text-[11px] text-neutral-300 truncate">{k.biomeLabel}</div>
                          </div>
                        </div>
                        <div className="px-2.5 py-2 flex items-center justify-between text-[11px] text-neutral-400">
                          <span>{k.capitalName}</span>
                          <span className="font-mono-num">{k.baseTempC}°C</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="text-xs font-medium text-neutral-300 mb-2">Starting Attire Preset</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(Object.keys(OUTFIT_PRESETS) as CharacterAppearance['outfitPreset'][]).map((preset) => (
                    <button
                      key={preset}
                      onClick={() => update({ outfitPreset: preset, ...OUTFIT_PRESETS[preset] })}
                      className={`py-2 px-2 text-xs font-medium capitalize rounded-lg border transition-colors whitespace-nowrap ${
                        appearance.outfitPreset === preset
                          ? 'bg-[#d9a94e]/15 border-[#d9a94e] text-[#f3d189]'
                          : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'body' && (
            <>
              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Physique & Build</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['slender', 'balanced', 'broad'] as const).map((b) => (
                    <button
                      key={b}
                      onClick={() => update({ build: b })}
                      className={`py-2 text-xs font-medium capitalize rounded-lg border transition-colors ${
                        appearance.build === b
                          ? 'bg-[#d9a94e]/15 border-[#d9a94e] text-[#f3d189]'
                          : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-neutral-300">Height</span>
                  <span className="font-mono-num text-neutral-400">{Math.round(appearance.heightScale * 176)} cm</span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.12}
                  step={0.01}
                  value={appearance.heightScale}
                  onChange={(e) => update({ heightScale: Number(e.target.value) })}
                  className="w-full accent-[#d9a94e]"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Skin Tone</div>
                <div className="flex items-center gap-3">
                  {SKIN_TONES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => update({ skinColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-9 h-9 rounded-full border-2 transition-transform ${
                        appearance.skinColor === hex ? 'border-[#d9a94e] scale-110' : 'border-white/20 hover:scale-105'
                      }`}
                      aria-label={`Skin tone ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Hair Style</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['warrior_short', 'Short Warrior'],
                      ['noble_long', 'Long Noble'],
                      ['crowned_braid', 'Braided'],
                      ['hooded', 'Hooded Cloak'],
                      ['shaven', 'Clean Shaven'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => update({ hairStyle: val })}
                      className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        appearance.hairStyle === val
                          ? 'bg-[#d9a94e]/15 border-[#d9a94e] text-[#f3d189]'
                          : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Hair Color</div>
                <div className="flex items-center gap-3">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => update({ hairColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        appearance.hairColor === hex ? 'border-[#d9a94e] scale-110' : 'border-white/20 hover:scale-105'
                      }`}
                      aria-label={`Hair color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-3 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={appearance.hasBeard}
                  onChange={(e) => update({ hasBeard: e.target.checked })}
                  className="w-4 h-4 accent-[#d9a94e]"
                />
                <span className="text-sm text-neutral-200">Include royal beard</span>
              </label>
            </>
          )}

          {tab === 'gear' && (
            <>
              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Headgear</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(['none', 'circlet', 'crown', 'helm', 'turban'] as const).map((hg) => (
                    <button
                      key={hg}
                      onClick={() => update({ headgear: hg })}
                      className={`py-2 px-2 text-xs font-medium capitalize rounded-lg border transition-colors ${
                        appearance.headgear === hg
                          ? 'bg-[#d9a94e]/15 border-[#d9a94e] text-[#f3d189]'
                          : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      {hg}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Equipped Weapon</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['longsword', 'Longsword'],
                      ['waraxe', 'War Axe'],
                      ['staff', 'Royal Staff'],
                      ['dagger', 'Guild Dagger'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => update({ weapon: val })}
                      className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors ${
                        appearance.weapon === val
                          ? 'bg-[#d9a94e]/15 border-[#d9a94e] text-[#f3d189]'
                          : 'bg-[#141922] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Armor / Tunic Color</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {FABRIC_COLORS.map((hex) => (
                    <button
                      key={`p_${hex}`}
                      onClick={() => update({ primaryColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-full border-2 ${
                        appearance.primaryColor === hex ? 'border-[#d9a94e] scale-110' : 'border-white/20'
                      }`}
                      aria-label={`Primary color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Cape & Banner Color</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {FABRIC_COLORS.map((hex) => (
                    <button
                      key={`c_${hex}`}
                      onClick={() => update({ cloakColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-full border-2 ${
                        appearance.cloakColor === hex ? 'border-[#d9a94e] scale-110' : 'border-white/20'
                      }`}
                      aria-label={`Cape color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-neutral-300 mb-2">Steel & Trim Finish</div>
                <div className="flex items-center gap-2.5">
                  {METAL_COLORS.map((hex) => (
                    <button
                      key={`m_${hex}`}
                      onClick={() => update({ metalColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-full border-2 ${
                        appearance.metalColor === hex ? 'border-[#d9a94e] scale-110' : 'border-white/20'
                      }`}
                      aria-label={`Metal finish ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 bg-[#0a0d12] flex items-center justify-between gap-4">
          <div className="text-xs text-neutral-400 hidden sm:block">
            {isInitial ? 'Spawn near ' + kingdom.capitalName : 'Changes apply immediately to your 3D world model'}
          </div>
          <button
            onClick={onConfirm}
            className="w-full sm:w-auto px-6 py-2.5 bg-[#d9a94e] hover:bg-[#e5ba65] text-[#111216] font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isInitial ? 'Enter World' : 'Save Appearance'}
          </button>
        </div>
      </div>
    </div>
  );
}
