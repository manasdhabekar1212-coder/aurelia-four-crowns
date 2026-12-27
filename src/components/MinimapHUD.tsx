import { Compass } from 'lucide-react';
import { WORLD_HALF_SIZE } from '../game/worldData';
import { RemotePlayerState } from '../game/types';

interface MinimapHUDProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  remotePlayers: RemotePlayerState[];
  completedQuestIds: string[];
  onOpenAtlas: () => void;
}

const WORLD_SPAN = WORLD_HALF_SIZE * 2; // 560m x 560m
const CONTINENT_MAP_URL = '/assets/aistudio/file_00000000f8dc92118aa03761a87c4223_b323f9e8.png';

export default function MinimapHUD({
  playerX,
  playerZ,
  playerYaw,
  remotePlayers,
  onOpenAtlas,
}: MinimapHUDProps) {
  // Keep markers cleanly inside the circular continent island area (16%..84%)
  const toMap = (val: number) => 16 + ((val + WORLD_HALF_SIZE) / WORLD_SPAN) * 68;
  const px = toMap(playerX);
  const pz = toMap(playerZ);
  // Three.js yaw 0 faces +Z (down on north-up map). Convert so diamond arrow points along camera/facing.
  const arrowDeg = 180 - (playerYaw * 180) / Math.PI;

  return (
    <button
      type="button"
      onClick={onOpenAtlas}
      title="Open full 6-Kingdom World Atlas (M)"
      className="fixed top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-center group select-none"
    >
      {/* Circular Gold-Rimmed Minimap matching reference HUD */}
      <div className="relative w-20 h-20 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-[#102030] border-2 border-[#d9a94e]/85 ring-2 ring-black/65 shadow-2xl group-hover:border-[#f8d778] transition-colors">
        <img
          src={CONTINENT_MAP_URL}
          alt="6-Kingdom continent minimap"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.22]"
          draggable={false}
        />
        <div className="absolute inset-0 rounded-full shadow-[inset_0_0_16px_rgba(0,0,0,0.65)] pointer-events-none" />

        <svg viewBox="0 0 100 100" className="relative z-10 w-full h-full">
          {/* Subtle compass crosshairs */}
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(242,202,99,0.22)" strokeWidth="0.8" />

          {/* Remote Co-op Players */}
          {remotePlayers.map((rp) => (
            <circle
              key={`mm_rp_${rp.id}`}
              cx={toMap(rp.x)}
              cy={toMap(rp.z)}
              r="3.2"
              fill="#4ade80"
              stroke="#062211"
              strokeWidth="1"
            />
          ))}

          {/* Live Player Golden Diamond Marker */}
          <g transform={`translate(${px}, ${pz}) rotate(${arrowDeg})`}>
            <polygon
              points="0,-6.4 4.2,0 0,4.6 -4.2,0"
              fill="#f8d25c"
              stroke="#090c10"
              strokeWidth="1.2"
            />
            <polygon points="0,-6.4 2.2,-1.5 -2.2,-1.5" fill="#fff7d6" />
          </g>
        </svg>

        {/* Crisp North Marker */}
        <span className="absolute top-0.5 left-1/2 -translate-x-1/2 z-20 text-[9px] sm:text-[10px] font-bold tracking-wider text-[#f8d778] drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
          N
        </span>
      </div>

      {/* Live Map Scale & Coordinates Pill Caption */}
      <div className="mt-1 px-2 py-0.5 rounded bg-[#0d1016]/88 border border-white/15 flex items-center gap-1.5 text-[9px] sm:text-[10px] text-neutral-200 font-mono-num shadow-lg">
        <span>{WORLD_SPAN}×{WORLD_SPAN}m</span>
        <span className="text-[#f2ca63] hidden sm:inline">
          {Math.round(playerX)},{Math.round(playerZ)}
        </span>
        <Compass className="w-2.5 h-2.5 text-[#f2ca63] sm:hidden shrink-0" />
      </div>
    </button>
  );
}
