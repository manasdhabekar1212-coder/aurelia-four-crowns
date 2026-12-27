import { useState } from 'react';
import { Compass, Crown, Map, Radio, X } from 'lucide-react';
import { KingdomId, RemotePlayerState, Settlement, WeatherKind } from '../game/types';
import {
  HIDDEN_QUESTS,
  KINGDOM_LIST,
  KINGDOMS,
  NPC_LIST,
  SETTLEMENTS,
  WORLD_HALF_SIZE,
  getTemperatureC,
} from '../game/worldData';

interface WorldAtlasModalProps {
  playerX: number;
  playerZ: number;
  timeOfDay: number;
  weather: WeatherKind;
  remotePlayers: RemotePlayerState[];
  completedQuestIds: string[];
  controlledCityId: string | null;
  reputation: Record<KingdomId, number>;
  onFastTravel: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

const CONTINENT_MAP_URL = '/assets/aistudio/file_00000000f8dc92118aa03761a87c4223_b323f9e8.png';
const TACTICAL_MAP_URL = '/assets/aistudio/file_00000000b8289211a3eb3477741cb0a3_10fdcea2.png';

interface SixKingdomPin {
  id: string;
  name: string;
  capital: string;
  borderHex: string;
  leftPct: number;
  topPct: number;
  targetKingdom: KingdomId;
  targetSettlementId: string;
  fallbackX: number;
  fallbackZ: number;
  regionDesc: string;
}

const SIX_KINGDOM_PINS: SixKingdomPin[] = [
  {
    id: 'frosthaven',
    name: 'Frosthaven Kingdom',
    capital: 'Icecrest',
    borderHex: '#38bdf8',
    leftPct: 51,
    topPct: 19,
    targetKingdom: 'frostvale',
    targetSettlementId: 'cap_frostvale',
    fallbackX: KINGDOMS.frostvale.capitalX,
    fallbackZ: KINGDOMS.frostvale.capitalZ + 12,
    regionDesc: 'Glacial peaks & northern fortress',
  },
  {
    id: 'verdant',
    name: 'Verdant Realms',
    capital: 'Greenfield',
    borderHex: '#4ade80',
    leftPct: 29,
    topPct: 34,
    targetKingdom: 'sylvana',
    targetSettlementId: 'city_riverbend',
    fallbackX: 38,
    fallbackZ: 36,
    regionDesc: 'Lush meadows, winding river & farms',
  },
  {
    id: 'sundera',
    name: 'Sundera Kingdom',
    capital: 'Desertspire',
    borderHex: '#fbbf24',
    leftPct: 73,
    topPct: 35,
    targetKingdom: 'solkhar',
    targetSettlementId: 'cap_solkhar',
    fallbackX: KINGDOMS.solkhar.capitalX,
    fallbackZ: KINGDOMS.solkhar.capitalZ + 12,
    regionDesc: 'Golden dunes, desert oasis & caravan port',
  },
  {
    id: 'dawnstar',
    name: 'Dawnstar Kingdom',
    capital: 'Royalcrest',
    borderHex: '#facc15',
    leftPct: 51,
    topPct: 49,
    targetKingdom: 'sylvana',
    targetSettlementId: 'cap_sylvana',
    fallbackX: KINGDOMS.sylvana.capitalX,
    fallbackZ: KINGDOMS.sylvana.capitalZ + 12,
    regionDesc: 'Central royal palace, blue spires & farmlands',
  },
  {
    id: 'aquacrown',
    name: 'Aqua Crown',
    capital: 'Tidehaven',
    borderHex: '#c084fc',
    leftPct: 26,
    topPct: 68,
    targetKingdom: 'solkhar',
    targetSettlementId: 'city_duneport',
    fallbackX: -120,
    fallbackZ: 162,
    regionDesc: 'Coastal bay, lighthouse & harbor trade',
  },
  {
    id: 'shadowfang',
    name: 'Shadowfang Kingdom',
    capital: 'Ravenhold',
    borderHex: '#f87171',
    leftPct: 73,
    topPct: 68,
    targetKingdom: 'valdoria',
    targetSettlementId: 'cap_valdoria',
    fallbackX: KINGDOMS.valdoria.capitalX,
    fallbackZ: KINGDOMS.valdoria.capitalZ + 12,
    regionDesc: 'Highland cliffs, pine gorges & citadel',
  },
];

export default function WorldAtlasModal({
  playerX,
  playerZ,
  timeOfDay,
  weather,
  remotePlayers,
  completedQuestIds,
  controlledCityId,
  reputation,
  onFastTravel,
  onClose,
}: WorldAtlasModalProps) {
  const [mapMode, setMapMode] = useState<'continent' | 'tactical'>('continent');
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId | 'all'>('all');

  const toPct = (val: number) => 16 + ((val + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * 68;

  const filteredSettlements: Settlement[] = SETTLEMENTS.filter(
    (s) => (selectedKingdom === 'all' || s.kingdomId === selectedKingdom) && s.has3DCluster
  );
  const totalCensus = KINGDOM_LIST.reduce((acc, k) => acc + k.totalPopulation, 0);

  const handlePinTravel = (pin: SixKingdomPin) => {
    const match = SETTLEMENTS.find((s) => s.id === pin.targetSettlementId);
    if (match) {
      onFastTravel(
        match.x,
        match.z + (match.tier === 'capital' ? 12 : 7),
        `${pin.name} (${pin.capital})`
      );
    } else {
      onFastTravel(pin.fallbackX, pin.fallbackZ, `${pin.name} (${pin.capital})`);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-4">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col bg-[#0e1219] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#f2ece1]">
              Atlas of the Six Kingdoms
            </h2>
            <div className="text-[11px] sm:text-xs text-neutral-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-[#f2ca63]">
                {WORLD_HALF_SIZE * 2}×{WORLD_HALF_SIZE * 2}m World
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                You: {Math.round(playerX)}, {Math.round(playerZ)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{totalCensus.toLocaleString()} citizens</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{NPC_LIST.length} NPCs</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {completedQuestIds.length}/{HIDDEN_QUESTS.length} secrets
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Segmented Mode Switcher: Continent / Tactical */}
            <div className="flex items-center p-1 bg-white/5 border border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => setMapMode('continent')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  mapMode === 'continent'
                    ? 'bg-[#d9a94e] text-[#111216]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Map className="w-3.5 h-3.5" />
                Continent Map
              </button>
              <button
                type="button"
                onClick={() => setMapMode('tactical')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  mapMode === 'tactical'
                    ? 'bg-[#d9a94e] text-[#111216]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                Tactical Map
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close atlas"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Interactive 6-Kingdom Map Canvas */}
          <div className="lg:col-span-8 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col gap-3">
            <div className="relative aspect-[16/9] w-full rounded-lg overflow-hidden border border-[#d9a94e]/35 bg-[#0b1522] shadow-xl">
              <img
                src={mapMode === 'continent' ? CONTINENT_MAP_URL : TACTICAL_MAP_URL}
                alt={mapMode === 'continent' ? 'Six Kingdoms Continent Map' : 'Six Kingdoms Tactical Map'}
                className="w-full h-full object-cover select-none"
                draggable={false}
              />

              {/* Subtle dim so interactive pins remain crisp */}
              <div className="absolute inset-0 bg-black/15 pointer-events-none" />

              {/* Clickable 6 Kingdom Fast-Travel Pins */}
              {SIX_KINGDOM_PINS.map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => handlePinTravel(pin)}
                  style={{ left: `${pin.leftPct}%`, top: `${pin.topPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 group z-10 flex flex-col items-center"
                >
                  <span
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#0d121a]/92 border-2 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"
                    style={{ borderColor: pin.borderHex }}
                  >
                    <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5" style={{ color: pin.borderHex }} />
                  </span>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#0b0e14]/92 border border-white/15 text-[9px] sm:text-[10px] font-semibold text-white whitespace-nowrap shadow">
                    {pin.name.replace(' Kingdom', '')}
                  </span>
                </button>
              ))}

              {/* Remote Co-op Friends */}
              {remotePlayers.map((rp) => (
                <div
                  key={rp.id}
                  title={`Friend: ${rp.name}`}
                  style={{ left: `${toPct(rp.x)}%`, top: `${toPct(rp.z)}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#052e16] z-20 shadow"
                />
              ))}

              {/* Live Player Golden Diamond Marker */}
              <div
                title={`You (${Math.round(playerX)}, ${Math.round(playerZ)})`}
                style={{ left: `${toPct(playerX)}%`, top: `${toPct(playerZ)}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none flex flex-col items-center"
              >
                <div className="w-3.5 h-3.5 bg-[#f8d25c] border-2 border-[#090c10] rotate-45 shadow-[0_0_10px_rgba(248,210,92,0.85)]" />
                <span className="mt-1 px-1 py-0.2 rounded bg-black/85 text-[8px] font-bold text-[#f8d25c] uppercase">
                  You
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-neutral-300">
              <span>Tap any of the 6 kingdom crowns to fast travel</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#f8d25c]">Gold diamond: You</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">Green dot: Co-op friend</span>
            </div>

            {/* Compact 6-Kingdom Quick Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SIX_KINGDOM_PINS.map((pin) => (
                <button
                  key={`card_${pin.id}`}
                  type="button"
                  onClick={() => handlePinTravel(pin)}
                  className="text-left p-2 rounded-lg bg-[#141923] border border-white/10 hover:border-[#d9a94e]/70 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{pin.name}</div>
                    <div className="text-[10px] text-neutral-400 truncate">
                      {pin.capital} · {pin.regionDesc}
                    </div>
                  </div>
                  <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: pin.borderHex }} />
                </button>
              ))}
            </div>
          </div>

          {/* Right: Walkable Settlements Directory & Census */}
          <div className="lg:col-span-4 p-4 sm:p-5 flex flex-col gap-3 min-h-0">
            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg overflow-x-auto">
              <button
                onClick={() => setSelectedKingdom('all')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  selectedKingdom === 'all' ? 'bg-[#d9a94e] text-[#111216]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                All
              </button>
              {KINGDOM_LIST.map((k) => (
                <button
                  key={k.id}
                  onClick={() => setSelectedKingdom(k.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    selectedKingdom === k.id ? 'bg-[#d9a94e] text-[#111216]' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {k.id.charAt(0).toUpperCase() + k.id.slice(1)}
                </button>
              ))}
            </div>

            {selectedKingdom !== 'all' && (
              <div className="rounded-lg overflow-hidden border border-white/10 bg-[#141923]">
                <div className="relative h-24">
                  <img
                    src={KINGDOMS[selectedKingdom].imageUrl}
                    alt={KINGDOMS[selectedKingdom].name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3">
                    <div className="font-display text-sm text-white">{KINGDOMS[selectedKingdom].name}</div>
                    <div className="text-[10px] text-neutral-300 truncate">
                      {KINGDOMS[selectedKingdom].rulerName} · {KINGDOMS[selectedKingdom].rulingSystem}
                    </div>
                  </div>
                </div>
                <div className="p-2.5 text-[11px] text-neutral-300 grid grid-cols-3 gap-2">
                  <div>
                    <div className="text-neutral-500">Pop</div>
                    <div className="font-mono-num text-white">{KINGDOMS[selectedKingdom].totalPopulation.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-neutral-500">Temp</div>
                    <div className="font-mono-num text-white">{getTemperatureC(KINGDOMS[selectedKingdom], timeOfDay, weather)}°C</div>
                  </div>
                  <div>
                    <div className="text-neutral-500">Rep</div>
                    <div className="font-mono-num text-white">{reputation[selectedKingdom]}/100</div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2 overflow-y-auto max-h-[360px] pr-1">
              {filteredSettlements.map((s) => {
                const k = KINGDOMS[s.kingdomId];
                const isControlled = controlledCityId === s.id;
                return (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-lg bg-[#141923] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white truncate">{s.name}</span>
                        {isControlled && <span className="text-[10px] text-emerald-400">Seat</span>}
                      </div>
                      <div className="text-[10px] text-neutral-400 mt-0.5 truncate">
                        <span className="capitalize">{s.tier}</span> ·{' '}
                        <span className="font-mono-num">{s.population.toLocaleString()} pop</span>
                      </div>
                    </div>
                    <button
                      onClick={() => onFastTravel(s.x, s.z + (s.tier === 'capital' ? 12 : 7), s.name)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-white/15 text-neutral-200 hover:border-[#d9a94e] hover:text-[#f2ca63] whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors"
                    >
                      <Compass className="w-3 h-3" style={{ color: k.accentHex }} />
                      Go
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
