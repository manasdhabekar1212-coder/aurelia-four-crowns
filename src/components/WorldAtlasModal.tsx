import { useState } from 'react';
import { Compass, X } from 'lucide-react';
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
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId | 'all'>('all');

  const toMap = (val: number) => ((val + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * 100;

  const filteredSettlements: Settlement[] = SETTLEMENTS.filter(
    (s) => (selectedKingdom === 'all' || s.kingdomId === selectedKingdom) && s.has3DCluster
  );
  const totalCensus = KINGDOM_LIST.reduce((acc, k) => acc + k.totalPopulation, 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col bg-[#0e1219] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f2ece1]">Atlas of Aurelia</h2>
            <div className="text-xs text-neutral-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span className="font-mono-num">{totalCensus.toLocaleString()} total citizens</span>
              <span aria-hidden="true">·</span>
              <span>4 kingdoms</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{NPC_LIST.length} named NPCs</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{completedQuestIds.length}/{HIDDEN_QUESTS.length} secrets found</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close atlas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Interactive SVG Continental Map */}
          <div className="lg:col-span-7 p-6 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col gap-4">
            <div className="relative aspect-square w-full max-h-[520px] mx-auto rounded-lg overflow-hidden border border-white/15 bg-[#121821]">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                {/* 4 Kingdom Biome Quadrants */}
                <rect x="0" y="0" width="50" height="50" fill="#213142" />
                <rect x="50" y="0" width="50" height="50" fill="#233834" />
                <rect x="0" y="50" width="50" height="50" fill="#4f3a22" />
                <rect x="50" y="50" width="50" height="50" fill="#2b3d24" />
                {/* Soft crossroad gridlines */}
                <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.1)" strokeDasharray="1.5 1.5" strokeWidth="0.3" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.1)" strokeDasharray="1.5 1.5" strokeWidth="0.3" />

                {/* Royal roads */}
                {KINGDOM_LIST.map((k) => (
                  <line
                    key={`rd_${k.id}`}
                    x1={50}
                    y1={50}
                    x2={toMap(k.capitalX)}
                    y2={toMap(k.capitalZ)}
                    stroke="rgba(220,200,160,0.45)"
                    strokeWidth="0.65"
                  />
                ))}

                {/* Labels */}
                <text x="8" y="8" fill="#a8d1f7" fontSize="2.8" fontWeight="600">Frostvale ({KINGDOMS.frostvale.totalPopulation.toLocaleString()})</text>
                <text x="62" y="8" fill="#8fd6bd" fontSize="2.8" fontWeight="600">Valdoria ({KINGDOMS.valdoria.totalPopulation.toLocaleString()})</text>
                <text x="8" y="95" fill="#f0c878" fontSize="2.8" fontWeight="600">Solkhar ({KINGDOMS.solkhar.totalPopulation.toLocaleString()})</text>
                <text x="64" y="95" fill="#e6cf85" fontSize="2.8" fontWeight="600">Sylvana ({KINGDOMS.sylvana.totalPopulation.toLocaleString()})</text>

                {/* Walkable Settlements */}
                {SETTLEMENTS.filter((s) => s.has3DCluster).map((s) => {
                  const mx = toMap(s.x);
                  const my = toMap(s.z);
                  const k = KINGDOMS[s.kingdomId];
                  const r = s.tier === 'capital' ? 2.1 : s.tier === 'city' ? 1.45 : 0.95;
                  return (
                    <g
                      key={s.id}
                      className="cursor-pointer"
                      onClick={() => onFastTravel(s.x, s.z + (s.tier === 'capital' ? 10 : 6), s.name)}
                    >
                      <circle cx={mx} cy={my} r={r} fill={s.tier === 'capital' ? k.accentHex : '#e6e1d6'} stroke="#0b0d11" strokeWidth="0.35" />
                      {s.tier !== 'village' && (
                        <text x={mx} y={my - r - 1.1} textAnchor="middle" fill="#f4efe6" fontSize={s.tier === 'capital' ? '2.5' : '2.0'}>
                          {s.name}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Hidden Quest Markers (subtle gold diamonds) */}
                {HIDDEN_QUESTS.filter((q) => !completedQuestIds.includes(q.id)).map((q) => (
                  <rect
                    key={q.id}
                    x={toMap(q.triggerX) - 0.7}
                    y={toMap(q.triggerZ) - 0.7}
                    width="1.4"
                    height="1.4"
                    fill="#f2ca63"
                    opacity="0.7"
                    transform={`rotate(45 ${toMap(q.triggerX)} ${toMap(q.triggerZ)})`}
                  />
                ))}

                {/* Co-op friends */}
                {remotePlayers.map((rp) => (
                  <circle
                    key={rp.id}
                    cx={toMap(rp.x)}
                    cy={toMap(rp.z)}
                    r="1.4"
                    fill="#4ade80"
                    stroke="#052e16"
                    strokeWidth="0.35"
                  />
                ))}

                {/* Player marker */}
                <circle
                  cx={toMap(playerX)}
                  cy={toMap(playerZ)}
                  r="1.8"
                  fill="#ffffff"
                  stroke="#d9a94e"
                  strokeWidth="0.7"
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-neutral-400">
              <span>Click any capital or city to fast travel</span>
              <span aria-hidden="true">·</span>
              <span>White dot: You</span>
              <span aria-hidden="true">·</span>
              <span>Gold diamond: Hidden secret</span>
              <span aria-hidden="true">·</span>
              <span>Green dot: Co-op friend</span>
            </div>
          </div>

          {/* Right: Kingdom Directory & Settlement Census */}
          <div className="lg:col-span-5 p-5 flex flex-col gap-4 min-h-0">
            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg overflow-x-auto">
              <button
                onClick={() => setSelectedKingdom('all')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  selectedKingdom === 'all' ? 'bg-[#d9a94e] text-[#111216]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                All Realms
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

            {/* Kingdom summary strip */}
            {selectedKingdom !== 'all' && (
              <div className="rounded-lg overflow-hidden border border-white/10 bg-[#141923]">
                <div className="relative h-28">
                  <img
                    src={KINGDOMS[selectedKingdom].imageUrl}
                    alt={KINGDOMS[selectedKingdom].name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3">
                    <div className="font-display text-base text-white">{KINGDOMS[selectedKingdom].name}</div>
                    <div className="text-[11px] text-neutral-300">
                      {KINGDOMS[selectedKingdom].rulerName} · {KINGDOMS[selectedKingdom].rulingSystem}
                    </div>
                  </div>
                </div>
                <div className="p-3 text-xs text-neutral-300 grid grid-cols-3 gap-2">
                  <div>
                    <div className="text-neutral-500">Population</div>
                    <div className="font-mono-num text-white mt-0.5">{KINGDOMS[selectedKingdom].totalPopulation.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-neutral-500">Temp</div>
                    <div className="font-mono-num text-white mt-0.5">{getTemperatureC(KINGDOMS[selectedKingdom], timeOfDay, weather)}°C</div>
                  </div>
                  <div>
                    <div className="text-neutral-500">Reputation</div>
                    <div className="font-mono-num text-white mt-0.5">{reputation[selectedKingdom]}/100</div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2 overflow-y-auto max-h-[380px] pr-1">
              {filteredSettlements.map((s) => {
                const k = KINGDOMS[s.kingdomId];
                const isControlled = controlledCityId === s.id;
                return (
                  <div
                    key={s.id}
                    className="p-3 rounded-lg bg-[#141923] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{s.name}</span>
                        {isControlled && <span className="text-[11px] text-emerald-400">Your Seat</span>}
                      </div>
                      <div className="text-xs text-neutral-400 mt-0.5 truncate">
                        <span className="capitalize">{s.tier}</span> · {s.lordName} ·{' '}
                        <span className="font-mono-num">{s.population.toLocaleString()} pop</span>
                      </div>
                    </div>
                    <button
                      onClick={() => onFastTravel(s.x, s.z + (s.tier === 'capital' ? 10 : 6), s.name)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-white/15 text-neutral-200 hover:border-[#d9a94e] hover:text-[#f2ca63] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5" style={{ color: k.accentHex }} />
                      Travel
                    </button>
                  </div>
                );
              })}

              <div className="pt-2 text-xs text-neutral-400 border-t border-white/10">
                Showing walkable 3D hubs ({filteredSettlements.length}). Census includes{' '}
                <span className="font-mono-num">
                  {SETTLEMENTS.filter((s) => s.tier === 'village' && (selectedKingdom === 'all' || s.kingdomId === selectedKingdom)).length}
                </span>{' '}
                registered rural villages of 100–150 residents each.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
