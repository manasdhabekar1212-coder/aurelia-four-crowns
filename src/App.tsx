import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Crown,
  DoorOpen,
  Hammer,
  Image as ImageIcon,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Minimize2,
  RotateCw,
  Smartphone,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  AmbientChatter,
  CharacterAppearance,
  GameSaveState,
  HiddenQuest,
  InventoryState,
  KingdomId,
  LifeSkillsState,
  MultiplayerChatMsg,
  NpcProfile,
  PlayerStats,
  RankId,
  RemotePlayerState,
  SkillId,
  StoryChapter,
  StoryChoice,
  WeatherKind,
} from './game/types';
import {
  DEFAULT_APPEARANCE,
  HERO_ART_URL,
  HIDDEN_QUESTS,
  KINGDOM_LIST,
  KINGDOMS,
  NPC_LIST,
  RANK_INFO,
  SETTLEMENTS,
  STORY_CHAPTERS,
  getTemperatureC,
  getWeatherLabel,
} from './game/worldData';
import { INITIAL_INVENTORY, INITIAL_LIFE_SKILLS, SKILL_META, grantSkillXp } from './game/skills';
import { MultiplayerClient } from './game/multiplayerClient';
import { apiUrl } from './game/serverConfig';
import { audioEngine } from './game/audio';
import GameCanvas, { LiveWorldTelemetry, WorldActionPrompt } from './components/GameCanvas';
import CharacterCreatorModal from './components/CharacterCreatorModal';
import WorldAtlasModal from './components/WorldAtlasModal';
import DialogueModal from './components/DialogueModal';
import ChroniclePanelModal from './components/ChroniclePanelModal';
import ArtStudioModal from './components/ArtStudioModal';
import SkillsCraftModal from './components/SkillsCraftModal';
import PWAInstallButton from './components/PWAInstallButton';
import ErrorBoundary from './components/ErrorBoundary';
import AndroidInstallGuideModal from './components/AndroidInstallGuideModal';
import MinimapHUD from './components/MinimapHUD';

const STORAGE_KEY = 'aurelia_four_crowns_save_v1';

const INITIAL_STATS: PlayerStats = {
  gold: 250,
  influence: 8,
  might: 10,
  diplomacy: 8,
  honor: 50,
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  level: 1,
  xp: 0,
  tradesCompleted: 0,
  battlesWon: 0,
  questsCompleted: 0,
  controlledCityId: null,
  ruledKingdomId: null,
  reputation: {
    sylvana: 25,
    frostvale: 15,
    solkhar: 15,
    valdoria: 15,
  },
};

function loadSave(): Partial<GameSaveState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<GameSaveState>) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const saved = useMemo(() => loadSave(), []);

  // Phase: title -> creator -> play
  const [phase, setPhase] = useState<'title' | 'creator' | 'play'>('title');
  const [appearance, setAppearance] = useState<CharacterAppearance>(saved?.appearance ?? DEFAULT_APPEARANCE);
  const [stats, setStats] = useState<PlayerStats>(saved?.stats ?? INITIAL_STATS);
  const [rankId, setRankId] = useState<RankId>(saved?.rankId ?? 'freeman');
  const [storyChapterIndex, setStoryChapterIndex] = useState<number>(saved?.storyChapterIndex ?? 0);
  const [storyHistory, setStoryHistory] = useState<GameSaveState['storyHistory']>(saved?.storyHistory ?? []);
  const [discoveredQuestIds, setDiscoveredQuestIds] = useState<string[]>(saved?.discoveredQuestIds ?? []);
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>(saved?.completedQuestIds ?? []);
  const [timeOfDay, setTimeOfDay] = useState<number>(saved?.timeOfDay ?? 11.2);
  const [weatherOverride, setWeatherOverride] = useState<WeatherKind | 'auto'>(saved?.weatherOverride ?? 'auto');
  const [autoTime, setAutoTime] = useState(true);
  const [lifeSkills, setLifeSkills] = useState<LifeSkillsState>(saved?.lifeSkills ?? INITIAL_LIFE_SKILLS);
  const [inventory, setInventory] = useState<InventoryState>(saved?.inventory ?? INITIAL_INVENTORY);

  const [spawnPos, setSpawnPos] = useState<{ x: number; z: number }>(
    saved?.position ?? { x: KINGDOMS.sylvana.capitalX, z: KINGDOMS.sylvana.capitalZ + 14 }
  );
  const [teleportTarget, setTeleportTarget] = useState<{ x: number; z: number; nonce: number } | null>(null);

  // Overlays & HUD dock
  const [dockExpanded, setDockExpanded] = useState(true);
  const [activeModal, setActiveModal] = useState<
    null | 'creator' | 'atlas' | 'story' | 'rank' | 'secrets' | 'multiplayer' | 'art' | 'skills'
  >(null);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);
  const [talkingNpc, setTalkingNpc] = useState<NpcProfile | null>(null);
  const [audioOn, setAudioOn] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches : false
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < window.innerHeight && window.innerWidth < 900 : false
  );
  const [dismissedRotate, setDismissedRotate] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    const onLayout = () => {
      setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 640);
      setIsPortraitMobile(window.innerWidth < window.innerHeight && window.innerWidth < 900);
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    onLayout();
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('resize', onLayout);
    window.addEventListener('orientationchange', onLayout);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('resize', onLayout);
      window.removeEventListener('orientationchange', onLayout);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  // Live telemetry from 3D world
  const [telemetry, setTelemetry] = useState<LiveWorldTelemetry>({
    x: spawnPos.x,
    y: 2,
    z: spawnPos.z,
    yaw: 0,
    speed: 0,
    kingdom: KINGDOMS.sylvana,
    nearestSettlement: SETTLEMENTS[0],
    nearestDist: 14,
    weather: 'clear',
    timeOfDay: 11.2,
    nearestNpc: null,
    nearestNpcDist: Infinity,
    isSwimming: false,
    windKmh: 12,
    activePrompt: null,
  });
  const [chatter, setChatter] = useState<AmbientChatter | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Multiplayer state
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [mpStatus, setMpStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [mpMessages, setMpMessages] = useState<MultiplayerChatMsg[]>([]);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  // Mobile touch input & action trigger refs
  const mobileInputRef = useRef({ mx: 0, mz: 0, sprint: false, jump: false });
  const actionTriggerRef = useRef<(() => void) | null>(null);
  const [mobileSprint, setMobileSprint] = useState(false);

  const toggleMobileSprint = () => {
    setMobileSprint((prev) => {
      const next = !prev;
      mobileInputRef.current.sprint = next;
      return next;
    });
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Gentle real-time day/night clock
  useEffect(() => {
    if (phase !== 'play' || !autoTime) return;
    const id = window.setInterval(() => {
      setTimeOfDay((prev) => (prev + 0.04) % 24);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, autoTime]);

  // Save single-player progress to localStorage
  useEffect(() => {
    if (phase !== 'play') return;
    const payload: GameSaveState = {
      appearance,
      stats,
      rankId,
      position: { x: telemetry.x, z: telemetry.z },
      storyChapterIndex,
      storyHistory,
      discoveredQuestIds,
      completedQuestIds,
      timeOfDay,
      weatherOverride,
      lifeSkills,
      inventory,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    phase,
    appearance,
    stats,
    rankId,
    storyChapterIndex,
    storyHistory,
    discoveredQuestIds,
    completedQuestIds,
    timeOfDay,
    weatherOverride,
    lifeSkills,
    inventory,
    telemetry.x,
    telemetry.z,
  ]);

  // Keyboard shortcut H to toggle Cinema Mode (collapse bottom dock)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyH' && phase === 'play' && !activeModal && !talkingNpc) {
        setDockExpanded((v) => !v);
      } else if (e.code === 'KeyM' && phase === 'play' && !talkingNpc) {
        setActiveModal((m) => (m === 'atlas' ? null : 'atlas'));
      } else if (e.code === 'Escape') {
        setActiveModal(null);
        setTalkingNpc(null);
        setShowAndroidGuide(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeModal, talkingNpc]);

  // Initialize Multiplayer WebSocket client
  useEffect(() => {
    const client = new MultiplayerClient({
      onInit: (code, selfId, players) => {
        setRoomCode(code);
        setRemotePlayers(players.filter((p) => p.id !== selfId));
      },
      onPlayerJoined: (player) => {
        setRemotePlayers((prev) => (prev.some((p) => p.id === player.id) ? prev : [...prev, player]));
        showToast(`${player.name} joined your realm.`);
      },
      onPlayerUpdated: (player) => {
        setRemotePlayers((prev) => prev.map((p) => (p.id === player.id ? player : p)));
      },
      onPlayerMoved: (id, x, y, z, yaw, speed, kingdomId) => {
        setRemotePlayers((prev) =>
          prev.map((p) => (p.id === id ? { ...p, x, y, z, yaw, speed, kingdomId: kingdomId as KingdomId } : p))
        );
      },
      onPlayerLeft: (id) => {
        setRemotePlayers((prev) => prev.filter((p) => p.id !== id));
      },
      onChat: (msg) => {
        setMpMessages((prev) => [...prev.slice(-49), msg]);
      },
      onWorldEvent: (text, senderName) => {
        showToast(`${senderName}: ${text}`);
      },
      onStatusChange: (status) => setMpStatus(status),
    });
    mpClientRef.current = client;
    return () => client.disconnect();
  }, [showToast]);

  // Sync profile updates to multiplayer peers
  useEffect(() => {
    if (mpStatus === 'connected') {
      mpClientRef.current?.sendProfile(appearance.name, rankId, appearance);
    }
  }, [appearance, rankId, mpStatus]);

  const handlePlayerMove = useCallback(
    (x: number, y: number, z: number, yaw: number, speed: number, kingdomId: KingdomId) => {
      mpClientRef.current?.sendMove(x, y, z, yaw, speed, kingdomId);
    },
    []
  );

  const handleAmbientChatter = useCallback((c: AmbientChatter) => {
    setChatter(c);
    setTimeout(() => {
      setChatter((prev) => (prev?.id === c.id ? null : prev));
    }, 6800);
  }, []);

  const handleDiscoverQuest = useCallback(
    (questId: string) => {
      setCompletedQuestIds((prev) => {
        if (prev.includes(questId)) return prev;
        const q = HIDDEN_QUESTS.find((item) => item.id === questId);
        if (!q) return prev;
        audioEngine.playChime(587.33);
        showToast(`Secret discovered: ${q.title} (+${q.rewardGold} Gold)`);
        setDiscoveredQuestIds((d) => (d.includes(questId) ? d : [...d, questId]));
        setStats((s) => ({
          ...s,
          gold: s.gold + q.rewardGold,
          influence: s.influence + q.rewardInfluence,
          might: s.might + q.rewardMight,
          diplomacy: s.diplomacy + q.rewardDiplomacy,
          questsCompleted: s.questsCompleted + 1,
          level: s.level + 1,
        }));
        mpClientRef.current?.sendWorldEvent(`discovered hidden relic "${q.title}"!`);
        return [...prev, questId];
      });
    },
    [showToast]
  );

  const handleFastTravel = (x: number, z: number, label: string) => {
    setTeleportTarget({ x, z, nonce: Date.now() });
    setActiveModal(null);
    showToast(`Traveled to ${label}`);
  };

  const awardSkill = useCallback(
    (skillId: SkillId, xpAmount: number, prefixMsg?: string) => {
      setLifeSkills((prev) => {
        const res = grantSkillXp(prev, skillId, xpAmount);
        if (res.leveledUp) {
          audioEngine.playSkillUp();
          showToast(`${SKILL_META[skillId].name} reached Level ${res.newLevel}!`);
        } else if (prefixMsg) {
          showToast(`${prefixMsg} (+${xpAmount} ${SKILL_META[skillId].name} XP)`);
        }
        return res.next;
      });
    },
    [showToast]
  );

  const handleSwimTick = useCallback(() => {
    awardSkill('swimming', 16, 'Swimming practiced');
    setStats((prev) => {
      const drain = Math.max(2, 6 - Math.floor((lifeSkills.swimming.level - 1) * 0.6));
      return { ...prev, stamina: Math.max(15, prev.stamina - drain) };
    });
  }, [awardSkill, lifeSkills.swimming.level]);

  const handleWorldAction = useCallback(
    (prompt: WorldActionPrompt) => {
      if (prompt.kind === 'door') {
        showToast(prompt.label === 'Open Door' ? `Opened ${prompt.detail}` : `Closed ${prompt.detail}`);
      } else if (prompt.kind === 'deer') {
        const meatGain = 1 + (lifeSkills.hunting.level >= 3 ? 1 : 0);
        setInventory((inv) => ({ ...inv, rawMeat: inv.rawMeat + meatGain }));
        setStats((s) => ({ ...s, might: s.might + 1 }));
        awardSkill('hunting', SKILL_META.hunting.xpPerAction, `Hunted deer (+${meatGain} Raw Meat)`);
      } else if (prompt.kind === 'fishing_pier') {
        setInventory((inv) => ({ ...inv, fish: inv.fish + 1 }));
        awardSkill('swimming', 18, 'Caught fresh river fish');
      } else if (prompt.kind === 'timber_spot') {
        const woodGain = 1 + Math.floor((lifeSkills.woodcutting.level - 1) / 2);
        setInventory((inv) => ({ ...inv, wood: inv.wood + woodGain }));
        awardSkill('woodcutting', SKILL_META.woodcutting.xpPerAction, `Chopped +${woodGain} Wood`);
      } else if (prompt.kind === 'herb') {
        setInventory((inv) => ({ ...inv, herbs: inv.herbs + 2 }));
        awardSkill('herbalism', SKILL_META.herbalism.xpPerAction, 'Gathered +2 Wild Herbs');
      } else if (prompt.kind === 'forge') {
        setInventory((inv) => ({ ...inv, ironOre: inv.ironOre + 1 }));
        awardSkill('blacksmith', 20, 'Worked the forge (+1 Iron Ore)');
        setActiveModal('skills');
      } else if (prompt.kind === 'campfire') {
        setActiveModal('skills');
        showToast('Choose a meal to roast over the hearth.');
      }
    },
    [awardSkill, lifeSkills.hunting.level, lifeSkills.woodcutting.level, showToast]
  );

  const handleCookMeal = (kind: 'meat' | 'fish') => {
    setInventory((inv) => {
      if (inv.wood < 1 || (kind === 'meat' ? inv.rawMeat < 1 : inv.fish < 1)) return inv;
      audioEngine.playSizzle();
      return {
        ...inv,
        wood: inv.wood - 1,
        rawMeat: kind === 'meat' ? inv.rawMeat - 1 : inv.rawMeat,
        fish: kind === 'fish' ? inv.fish - 1 : inv.fish,
        cookedMeal: inv.cookedMeal + 1,
      };
    });
    awardSkill('cooking', SKILL_META.cooking.xpPerAction, 'Cooked a hearty meal');
  };

  const handleForgeBlade = () => {
    if (inventory.ironOre < 1 || inventory.wood < 1) return;
    audioEngine.playHammer();
    setInventory((inv) => ({
      ...inv,
      ironOre: inv.ironOre - 1,
      wood: inv.wood - 1,
      forgedBlade: inv.forgedBlade + 1,
    }));
    const mightGain = 4 + (lifeSkills.blacksmith.level - 1) * 3;
    setStats((s) => ({ ...s, might: s.might + mightGain }));
    awardSkill('blacksmith', SKILL_META.blacksmith.xpPerAction, `Forged Steel Blade (+${mightGain} Might)`);
  };

  const handleBrewPotion = () => {
    if (inventory.herbs < 1) return;
    audioEngine.playChime(659.25);
    setInventory((inv) => ({ ...inv, herbs: inv.herbs - 1, potion: inv.potion + 1 }));
    awardSkill('herbalism', SKILL_META.herbalism.xpPerAction, 'Brewed Herbal Remedy');
  };

  const handleConsume = (kind: 'meal' | 'potion') => {
    if (kind === 'meal' && inventory.cookedMeal > 0) {
      const heal = 35 + (lifeSkills.cooking.level - 1) * 12;
      setInventory((inv) => ({ ...inv, cookedMeal: inv.cookedMeal - 1 }));
      setStats((s) => ({ ...s, health: Math.min(s.maxHealth, s.health + heal), stamina: s.maxStamina }));
      audioEngine.playChime(523.25);
      showToast(`Ate meal (+${heal} HP & Full Stamina)`);
    } else if (kind === 'potion' && inventory.potion > 0) {
      const heal = 45 + (lifeSkills.herbalism.level - 1) * 14;
      setInventory((inv) => ({ ...inv, potion: inv.potion - 1 }));
      setStats((s) => ({ ...s, health: Math.min(s.maxHealth, s.health + heal) }));
      audioEngine.playChime(783.99);
      showToast(`Drank potion (+${heal} HP)`);
    }
  };

  const handleSellBlade = () => {
    if (inventory.forgedBlade < 1) return;
    const goldVal = 120 + (lifeSkills.blacksmith.level - 1) * 45;
    setInventory((inv) => ({ ...inv, forgedBlade: inv.forgedBlade - 1 }));
    setStats((s) => ({ ...s, gold: s.gold + goldVal, tradesCompleted: s.tradesCompleted + 1 }));
    audioEngine.playChime(880);
    showToast(`Sold Forged Blade for +${goldVal} Gold!`);
  };

  const handleEnterFromCreator = () => {
    const k = KINGDOMS[appearance.originKingdom];
    const sx = k.capitalX;
    const sz = k.capitalZ + 12;
    setSpawnPos({ x: sx, z: sz });
    setPhase('play');
    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom && mpClientRef.current) {
      mpClientRef.current.connectAndJoin(urlRoom, {
        name: appearance.name,
        rankId,
        kingdomId: appearance.originKingdom,
        x: sx,
        y: 2,
        z: sz,
        yaw: 0,
        appearance,
      });
    }
    showToast(`Welcome to ${k.capitalName}, ${appearance.name}.`);
  };

  const handleStoryChoice = (chapter: StoryChapter, choice: StoryChoice) => {
    const e = choice.effects;
    setStats((prev) => {
      const nextRep = { ...prev.reputation };
      if (e.reputationDelta) {
        (Object.keys(e.reputationDelta) as KingdomId[]).forEach((kId) => {
          nextRep[kId] = Math.max(0, Math.min(100, nextRep[kId] + (e.reputationDelta?.[kId] ?? 0)));
        });
      }
      return {
        ...prev,
        gold: prev.gold + (e.gold ?? 0),
        influence: prev.influence + (e.influence ?? 0),
        might: prev.might + (e.might ?? 0),
        diplomacy: prev.diplomacy + (e.diplomacy ?? 0),
        honor: Math.min(100, prev.honor + (e.honor ?? 0)),
        level: prev.level + 1,
        controlledCityId: e.unlockRank === 'city_lord' ? 'city_goldwheat' : prev.controlledCityId,
        ruledKingdomId: e.unlockRank === 'king' ? chapter.kingdomId : prev.ruledKingdomId,
        reputation: nextRep,
      };
    });
    if (e.unlockRank) {
      setRankId(e.unlockRank);
      if (e.unlockRank === 'king') {
        setAppearance((prev) => ({ ...prev, headgear: 'crown' }));
      }
    }
    setStoryHistory((prev) => [
      ...prev,
      { chapterId: chapter.id, choiceId: choice.id, title: chapter.title, choiceLabel: choice.label },
    ]);
    setStoryChapterIndex((idx) => idx + 1);
    audioEngine.playChime(659.25);
    showToast(choice.outcomeText);
  };

  const handleClaimRank = (nextRank: RankId) => {
    setRankId(nextRank);
    setStats((prev) => ({
      ...prev,
      controlledCityId: nextRank === 'city_lord' ? prev.controlledCityId ?? 'city_goldwheat' : prev.controlledCityId,
      ruledKingdomId: nextRank === 'king' ? telemetry.kingdom.id : prev.ruledKingdomId,
    }));
    if (nextRank === 'king') {
      setAppearance((prev) => ({ ...prev, headgear: 'crown' }));
    } else if (nextRank === 'army_general') {
      setAppearance((prev) => ({ ...prev, headgear: 'helm' }));
    } else if (nextRank === 'high_noble') {
      setAppearance((prev) => ({ ...prev, headgear: 'circlet' }));
    }
    audioEngine.playChime(783.99);
    showToast(`Ascended to ${RANK_INFO[nextRank].title}!`);
    mpClientRef.current?.sendWorldEvent(`ascended to ${RANK_INFO[nextRank].title}!`);
  };

  const handleAdjustCity = (cityId: string, taxDelta: number, garrisonDelta: number) => {
    const city = SETTLEMENTS.find((s) => s.id === cityId);
    if (!city) return;
    if (garrisonDelta > 0) {
      if (stats.gold < 150) {
        showToast('Need 150 Gold to recruit +25 garrison soldiers.');
        return;
      }
      city.garrison += garrisonDelta;
      setStats((prev) => ({ ...prev, gold: prev.gold - 150, might: prev.might + 4 }));
      showToast(`Recruited +${garrisonDelta} soldiers at ${city.name}.`);
    } else if (taxDelta !== 0) {
      city.taxRate = Math.max(5, Math.min(25, city.taxRate + taxDelta));
      showToast(`${city.name} tax rate set to ${city.taxRate}%.`);
    }
  };

  const handleCreateRoom = async () => {
    try {
      const res = await fetch(apiUrl('/api/multiplayer/room'), { method: 'POST' });
      const data = await res.json();
      if (data.roomCode && mpClientRef.current) {
        mpClientRef.current.connectAndJoin(data.roomCode, {
          name: appearance.name,
          rankId,
          kingdomId: telemetry.kingdom.id,
          x: telemetry.x,
          y: telemetry.y,
          z: telemetry.z,
          yaw: telemetry.yaw,
          appearance,
        });
      }
    } catch {
      showToast('Failed to create multiplayer room.');
    }
  };

  const handleJoinRoom = (code: string) => {
    mpClientRef.current?.connectAndJoin(code, {
      name: appearance.name,
      rankId,
      kingdomId: telemetry.kingdom.id,
      x: telemetry.x,
      y: telemetry.y,
      z: telemetry.z,
      yaw: telemetry.yaw,
      appearance,
    });
  };

  const cycleWeather = () => {
    const seq: Array<WeatherKind | 'auto'> = ['auto', 'clear', 'rain', 'snow', 'sandstorm', 'thunderstorm', 'fog'];
    const idx = seq.indexOf(weatherOverride);
    const next = seq[(idx + 1) % seq.length];
    setWeatherOverride(next);
    showToast(next === 'auto' ? 'Weather set to dynamic biome cycle.' : `Weather set to ${getWeatherLabel(next)}.`);
  };

  const toggleAudio = () => {
    const on = audioEngine.toggle();
    setAudioOn(on);
    showToast(on ? 'Ambient soundscape enabled.' : 'Ambient soundscape muted.');
  };

  const toggleLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (typeof orient?.lock === 'function') {
          await orient.lock('landscape').catch(() => undefined);
        }
        showToast('Fullscreen landscape enabled.');
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      showToast('Rotate your phone sideways for horizontal play.');
    }
  };

  // ---- PHASE 1: CINEMATIC TITLE SCREEN ----
  if (phase === 'title') {
    const totalCitizens = KINGDOM_LIST.reduce((acc, k) => acc + k.totalPopulation, 0);
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#0a0c10]">
        <img
          src={HERO_ART_URL}
          alt="Aurelia: Four Crowns continent panorama"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090b0f] via-[#090b0f]/50 to-[#090b0f]/40" />

        <div className="relative z-10 h-full overflow-y-auto">
          <div className="min-h-full flex flex-col justify-between p-5 sm:p-12 lg:p-16 max-w-6xl gap-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-lg tracking-wider text-[#f2ece1]">Aurelia</div>
              <div className="text-[11px] sm:text-xs text-neutral-300 flex flex-wrap items-center gap-2 sm:gap-3">
                <span>4 Kingdoms</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{totalCitizens.toLocaleString()} Citizens</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{NPC_LIST.length} Intelligent NPCs</span>
              </div>
            </div>

            <div className="max-w-2xl space-y-4 sm:space-y-5">
              <h1 className="font-display text-3xl sm:text-6xl font-bold leading-[1.08] tracking-wide text-[#f6f1e7] [text-wrap:balance]">
                Four Crowns, One Living Realm
              </h1>
            <p className="text-base sm:text-lg text-neutral-200 leading-relaxed max-w-xl">
              Explore four contrasting kingdoms from glacial citadels to desert oases. Design your 3D hero, speak with intelligent citizens, rise from freeman to merchant, noble, general, or king, and play co-op with friends.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                onClick={() => setPhase('creator')}
                className="px-7 py-3 bg-[#d9a94e] hover:bg-[#e7bd68] text-[#111216] font-semibold text-sm rounded-lg transition-colors whitespace-nowrap"
              >
                Create Character & Play
              </button>
              {saved ? (
                <button
                  onClick={() => setPhase('play')}
                  className="px-6 py-3 bg-black/55 hover:bg-black/75 border border-white/25 text-[#f2ece1] font-medium text-sm rounded-lg transition-colors whitespace-nowrap"
                >
                  Continue as {saved.appearance?.name ?? 'Traveler'}
                </button>
              ) : (
                <button
                  onClick={() => setPhase('play')}
                  className="px-6 py-3 bg-black/55 hover:bg-black/75 border border-white/25 text-[#f2ece1] font-medium text-sm rounded-lg transition-colors whitespace-nowrap"
                >
                  Play Now
                </button>
              )}
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setShowAndroidGuide(true)}
                className="px-5 py-3 bg-black/45 hover:bg-black/70 border border-white/20 text-[#f2ece1] font-medium text-sm rounded-lg flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Smartphone className="w-4 h-4 text-[#f2ca63]" />
                Android APK
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-white/15">
            {KINGDOM_LIST.map((k) => (
              <div key={k.id}>
                <div className="text-sm font-semibold text-white">{k.name}</div>
                <div className="text-xs text-neutral-300 mt-0.5">
                  {k.capitalName} · <span className="font-mono-num">{k.baseTempC}°C</span> ·{' '}
                  <span className="font-mono-num">{k.totalPopulation.toLocaleString()} pop</span>
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>

        {showAndroidGuide && (
          <AndroidInstallGuideModal
            onClose={() => setShowAndroidGuide(false)}
            onToast={showToast}
          />
        )}
        {toast && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 rounded-lg bg-[#11161f]/95 border border-[#d9a94e]/50 text-xs font-medium text-[#f6eedb] shadow-lg whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // ---- PHASE 2: LIVE 3D CHARACTER CREATOR ----
  if (phase === 'creator') {
    return (
      <ErrorBoundary fallbackTitle="Character Preview Paused">
        <CharacterCreatorModal
          appearance={appearance}
          isInitial={true}
          onChange={setAppearance}
          onConfirm={handleEnterFromCreator}
        />
      </ErrorBoundary>
    );
  }

  // ---- PHASE 3: LIVE 3D OPEN-WORLD RPG ----
  const tempC = getTemperatureC(telemetry.kingdom, timeOfDay, telemetry.weather);
  const hourStr = `${String(Math.floor(timeOfDay)).padStart(2, '0')}:${String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0')}`;
  const isPaused = Boolean(activeModal || talkingNpc || showAndroidGuide);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d11]">
      <ErrorBoundary fallbackTitle="3D World Paused">
        <GameCanvas
          appearance={appearance}
          weatherOverride={weatherOverride}
          timeOfDay={timeOfDay}
          paused={isPaused}
          teleportTarget={teleportTarget}
          initialPosition={spawnPos}
          remotePlayers={remotePlayers}
          completedQuestIds={completedQuestIds}
          swimmingLevel={lifeSkills.swimming.level}
          onTelemetry={setTelemetry}
          onPlayerMove={handlePlayerMove}
          onInteractNpc={(npc) => setTalkingNpc(npc)}
          onDiscoverQuest={handleDiscoverQuest}
          onAmbientChatter={handleAmbientChatter}
          onWorldAction={handleWorldAction}
          onSwimTick={handleSwimTick}
          mobileInputRef={mobileInputRef}
          actionTriggerRef={actionTriggerRef}
        />
      </ErrorBoundary>

      {/* Top-Left Hero Portrait Frame + Red HP / Blue MP Bars + Lv. + Main Quest (Zero backdrop-blur!) */}
      {(() => {
        const hpPct = Math.max(0, Math.min(100, Math.round((stats.health / Math.max(1, stats.maxHealth)) * 100)));
        const mpPct = Math.max(0, Math.min(100, Math.round((stats.stamina / Math.max(1, stats.maxStamina)) * 100)));
        const activeChapter = STORY_CHAPTERS[storyChapterIndex];
        const headingDeg = ((180 - (telemetry.yaw * 180) / Math.PI) % 360 + 360) % 360;
        const cardinal =
          headingDeg >= 337.5 || headingDeg < 22.5
            ? 'N'
            : headingDeg < 67.5
            ? 'NE'
            : headingDeg < 112.5
            ? 'E'
            : headingDeg < 157.5
            ? 'SE'
            : headingDeg < 202.5
            ? 'S'
            : headingDeg < 247.5
            ? 'SW'
            : headingDeg < 292.5
            ? 'W'
            : 'NW';
        const leftDir =
          cardinal === 'N' ? 'W' : cardinal === 'NE' ? 'N' : cardinal === 'E' ? 'N' : cardinal === 'SE' ? 'E' : cardinal === 'S' ? 'E' : cardinal === 'SW' ? 'S' : cardinal === 'W' ? 'S' : 'W';
        const rightDir =
          cardinal === 'N' ? 'E' : cardinal === 'NE' ? 'E' : cardinal === 'E' ? 'S' : cardinal === 'SE' ? 'S' : cardinal === 'S' ? 'W' : cardinal === 'SW' ? 'W' : cardinal === 'W' ? 'N' : 'N';

        return (
          <>
            <div className="fixed top-3 left-3 sm:top-4 sm:left-4 z-20 pointer-events-none select-none flex flex-col gap-1.5 max-w-[66vw] sm:max-w-[360px]">
              {/* Hero Portrait + HP/MP Bars */}
              <div className="flex items-center gap-2 sm:gap-2.5 p-1.5 pr-3 rounded-xl bg-[#0d1016]/88 border border-[#d9a94e]/45 shadow-xl">
                <div className="relative shrink-0">
                  <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-[#d9a94e] bg-[#1b1f29] shadow-lg">
                    <svg viewBox="32 18 106 106" className="w-full h-full">
                      <image
                        href="/assets/aistudio/file_0000000087849211b60ef2ffd46ac787_fa4c62a8.png"
                        width="1672"
                        height="941"
                      />
                    </svg>
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded bg-[#0c0f15] border border-[#d9a94e]/80 text-[9px] font-bold text-[#f8d778] font-mono-num whitespace-nowrap">
                    Lv. {stats.level}
                  </span>
                </div>

                <div className="flex-1 min-w-[120px] sm:min-w-[168px] space-y-1">
                  {/* Red HP Bar */}
                  <div className="relative h-3.5 sm:h-4 w-full rounded bg-[#1d1416] border border-white/15 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8f1c24] via-[#c82832] to-[#e03e46] transition-all duration-150"
                      style={{ width: `${hpPct}%` }}
                    />
                    <span className="absolute inset-0 flex items-center px-1.5 text-[9px] sm:text-[10px] font-bold text-white font-mono-num drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                      HP {Math.round(stats.health)} / {stats.maxHealth}
                    </span>
                  </div>
                  {/* Blue MP / Stamina Bar */}
                  <div className="relative h-3 sm:h-3.5 w-full rounded bg-[#121a24] border border-white/15 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#164b8f] via-[#2170c9] to-[#3c97f0] transition-all duration-150"
                      style={{ width: `${mpPct}%` }}
                    />
                    <span className="absolute inset-0 flex items-center px-1.5 text-[8px] sm:text-[9px] font-bold text-white font-mono-num drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                      MP {Math.round(stats.stamina)} / {stats.maxStamina}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] text-neutral-300 font-mono-num whitespace-nowrap">
                    <span className="font-sans font-semibold text-[#f2ca63] truncate">
                      {telemetry.nearestDist < 34 ? telemetry.nearestSettlement.name : telemetry.kingdom.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{stats.gold.toLocaleString()}g</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Wind className="w-2.5 h-2.5 text-sky-300" />
                      {telemetry.windKmh}
                    </span>
                    {telemetry.isSwimming && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-300 font-sans font-semibold">Swim</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Compact Main Quest Objective Line */}
              <div className="hidden sm:block px-2.5 py-1.5 rounded-lg bg-[#0d1016]/82 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#f8d778]">
                  <span>! Main Quest</span>
                  <span className="text-neutral-400 font-normal">· {tempC}°C · {getWeatherLabel(telemetry.weather)} · {hourStr}</span>
                </div>
                <div className="text-[11px] text-neutral-100 mt-0.5 truncate">
                  {activeChapter ? activeChapter.title : 'Meet the King · Royal Palace'}
                </div>
                {roomCode && (
                  <div className="text-[10px] text-emerald-300 font-mono-num mt-0.5">
                    Room {roomCode} ({remotePlayers.length + 1} online) · {RANK_INFO[rankId].title}
                  </div>
                )}
              </div>

              {!isPaused && (
                <div className="hidden lg:block px-1.5 text-[10px] text-neutral-200/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
                  WASD move · Drag look · Space jump · F door/craft/hunt · E talk · M atlas
                </div>
              )}
            </div>

            {/* Sleek Top-Center Horizontal Compass Tape (W · N · E · S) */}
            {!isPaused && (
              <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center justify-between w-52 md:w-64 px-4 py-1 rounded-full bg-[#0d1016]/82 border border-[#d9a94e]/35 pointer-events-none select-none shadow-lg">
                <span className="text-[11px] font-semibold text-neutral-300 w-5 text-center">{leftDir}</span>
                <span className="w-px h-2 bg-white/25" />
                <span className="px-2 py-0.5 rounded bg-[#d9a94e] text-[#111216] text-[11px] font-bold tracking-wider min-w-[28px] text-center">
                  {cardinal}
                </span>
                <span className="w-px h-2 bg-white/25" />
                <span className="text-[11px] font-semibold text-neutral-300 w-5 text-center">{rightDir}</span>
              </div>
            )}
          </>
        );
      })()}

      {/* Live Corner Minimap (Top-Right — click/tap to open full World Atlas) */}
      {!isPaused && (
        <MinimapHUD
          playerX={telemetry.x}
          playerZ={telemetry.z}
          playerYaw={telemetry.yaw}
          remotePlayers={remotePlayers}
          completedQuestIds={completedQuestIds}
          onOpenAtlas={() => setActiveModal('atlas')}
        />
      )}

      {/* Portrait Rotate Tip for Phones (encourages horizontal play, dismissible) */}
      {isPortraitMobile && !dismissedRotate && !isPaused && (
        <div className="fixed inset-x-4 top-28 z-30 p-3.5 rounded-xl bg-[#11161f]/95 border border-[#d9a94e]/55 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <RotateCw className="w-5 h-5 text-[#f2ca63] shrink-0" />
            <div className="text-xs text-neutral-200 leading-snug">
              Rotate phone sideways for <strong className="text-white">Horizontal View</strong>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void toggleLandscapeFullscreen()}
              className="px-2.5 py-1.5 rounded-lg bg-[#d9a94e] text-[#111216] text-[11px] font-semibold whitespace-nowrap"
            >
              Fullscreen
            </button>
            <button
              type="button"
              onClick={() => setDismissedRotate(true)}
              className="px-2 py-1.5 rounded-lg bg-white/10 text-neutral-200 text-[11px] whitespace-nowrap"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast Notifications */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-lg bg-[#11161f]/95 border border-[#d9a94e]/50 text-xs font-medium text-[#f6eedb] shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Ambient Inter-NPC English Chatter */}
      {chatter && !isPaused && (
        <div className="fixed bottom-56 lg:bottom-28 left-4 z-20 max-w-xs px-3.5 py-2.5 rounded-lg bg-[#0d1016]/85 border border-white/10 pointer-events-none">
          <div className="text-[11px] text-neutral-400">
            <span className="text-[#f2ca63] font-medium">{chatter.speaker}</span> to {chatter.target}
          </div>
          <p className="text-xs text-neutral-100 mt-0.5 leading-relaxed">“{chatter.line}”</p>
        </div>
      )}

      {/* Contextual Action / Door / Hunt / Craft / NPC Prompts */}
      {!isPaused && (telemetry.activePrompt || (telemetry.nearestNpc && telemetry.nearestNpcDist < 8.5)) && (
        <div className="fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[92vw]">
          {telemetry.activePrompt && (
            <button
              onClick={() => actionTriggerRef.current?.()}
              className="px-4 py-2 rounded-lg bg-[#16202e]/95 border border-[#56b4d3]/75 text-xs font-semibold text-white hover:bg-[#1e2d40] flex items-center gap-2 transition-colors whitespace-nowrap shadow-lg"
            >
              {telemetry.activePrompt.kind === 'door' ? (
                <DoorOpen className="w-3.5 h-3.5 text-[#f2ca63]" />
              ) : (
                <Hammer className="w-3.5 h-3.5 text-sky-300" />
              )}
              <span>[F] {telemetry.activePrompt.label}</span>
              <span className="text-[10px] font-normal text-neutral-300 hidden sm:inline">
                · {telemetry.activePrompt.detail}
              </span>
            </button>
          )}
          {telemetry.nearestNpc && telemetry.nearestNpcDist < 8.5 && (
            <button
              onClick={() => setTalkingNpc(telemetry.nearestNpc)}
              className="px-4 py-2 rounded-lg bg-[#11161f]/95 border border-[#d9a94e]/70 text-xs font-medium text-white hover:bg-[#1a2230] flex items-center gap-2 transition-colors whitespace-nowrap shadow-lg"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#f2ca63]" />
              [E] {telemetry.nearestNpc.name}
            </button>
          )}
        </div>
      )}

      {/* Mobile Touch Controls (shown on touch devices in BOTH portrait and horizontal landscape!) */}
      {!isPaused && isTouchDevice && (
        <>
          <div className="fixed bottom-20 left-3 sm:left-5 z-20 flex flex-col gap-1.5 select-none touch-none">
            <button
              type="button"
              onPointerDown={() => (mobileInputRef.current.mz = -1)}
              onPointerUp={() => (mobileInputRef.current.mz = 0)}
              onPointerLeave={() => (mobileInputRef.current.mz = 0)}
              onPointerCancel={() => (mobileInputRef.current.mz = 0)}
              onContextMenu={(e) => e.preventDefault()}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#0d1016]/85 border border-white/25 text-white text-xs font-semibold mx-auto active:bg-[#d9a94e] active:text-[#111216]"
            >
              W
            </button>
            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={() => (mobileInputRef.current.mx = -1)}
                onPointerUp={() => (mobileInputRef.current.mx = 0)}
                onPointerLeave={() => (mobileInputRef.current.mx = 0)}
                onPointerCancel={() => (mobileInputRef.current.mx = 0)}
                onContextMenu={(e) => e.preventDefault()}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#0d1016]/85 border border-white/25 text-white text-xs font-semibold active:bg-[#d9a94e] active:text-[#111216]"
              >
                A
              </button>
              <button
                type="button"
                onPointerDown={() => (mobileInputRef.current.mz = 1)}
                onPointerUp={() => (mobileInputRef.current.mz = 0)}
                onPointerLeave={() => (mobileInputRef.current.mz = 0)}
                onPointerCancel={() => (mobileInputRef.current.mz = 0)}
                onContextMenu={(e) => e.preventDefault()}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#0d1016]/85 border border-white/25 text-white text-xs font-semibold active:bg-[#d9a94e] active:text-[#111216]"
              >
                S
              </button>
              <button
                type="button"
                onPointerDown={() => (mobileInputRef.current.mx = 1)}
                onPointerUp={() => (mobileInputRef.current.mx = 0)}
                onPointerLeave={() => (mobileInputRef.current.mx = 0)}
                onPointerCancel={() => (mobileInputRef.current.mx = 0)}
                onContextMenu={(e) => e.preventDefault()}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#0d1016]/85 border border-white/25 text-white text-xs font-semibold active:bg-[#d9a94e] active:text-[#111216]"
              >
                D
              </button>
            </div>
          </div>

          <div className="fixed bottom-20 right-3 sm:right-5 z-20 flex flex-col gap-2 select-none touch-none">
            <button
              type="button"
              onClick={toggleMobileSprint}
              onContextMenu={(e) => e.preventDefault()}
              className={`px-3.5 h-11 rounded-lg border text-xs font-semibold transition-colors ${
                mobileSprint
                  ? 'bg-[#d9a94e] border-[#f2ca63] text-[#111216]'
                  : 'bg-[#0d1016]/85 border-white/25 text-white'
              }`}
            >
              {mobileSprint ? 'Run: ON' : 'Run'}
            </button>
            <button
              type="button"
              onPointerDown={() => (mobileInputRef.current.jump = true)}
              onContextMenu={(e) => e.preventDefault()}
              className="px-3.5 h-12 rounded-lg bg-[#0d1016]/85 border border-white/25 text-white text-xs font-semibold active:bg-[#d9a94e] active:text-[#111216]"
            >
              Jump
            </button>
          </div>
        </>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          onClick={() => setDockExpanded((v) => !v)}
          className="mb-1 px-3 py-1 rounded-md bg-[#0d1016]/85 border border-white/12 text-[11px] text-neutral-300 hover:text-white flex items-center gap-1 transition-colors"
        >
          {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockExpanded ? 'Hide Dock (H)' : 'Show Dock (H)'}
        </button>

        {dockExpanded && (
          <div className="flex items-center gap-1 p-1.5 rounded-xl bg-[#0d1016]/90 border border-white/15 shadow-2xl overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveModal('atlas')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#d9a94e]" />
              Atlas (M)
            </button>
            <button
              onClick={() => setActiveModal('story')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-[#d9a94e]" />
              Story
            </button>
            <button
              onClick={() => setActiveModal('rank')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Crown className="w-3.5 h-3.5 text-[#d9a94e]" />
              Rank
            </button>
            <button
              onClick={() => setActiveModal('skills')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Hammer className="w-3.5 h-3.5 text-sky-300" />
              Skills
            </button>
            <button
              onClick={() => setActiveModal('creator')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#d9a94e]" />
              Hero 3D
            </button>
            <button
              onClick={() => setActiveModal('multiplayer')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              Co-op
            </button>
            <button
              onClick={() => setActiveModal('art')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-neutral-200 hover:text-white hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-300" />
              Art Studio
            </button>

            <div className="w-px h-5 bg-white/15 mx-1 shrink-0" />

            <button
              onClick={cycleWeather}
              className="px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Cycle weather"
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span className="capitalize">{weatherOverride === 'auto' ? 'Auto' : weatherOverride}</span>
            </button>
            <button
              onClick={() => {
                setAutoTime((v) => !v);
                setTimeOfDay((t) => (t < 18 ? 20.5 : 11.2));
              }}
              className="px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Toggle day/night"
            >
              <Sun className="w-3.5 h-3.5" />
              <span className="font-mono-num">{hourStr}</span>
            </button>
            <button
              onClick={toggleAudio}
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 shrink-0"
              aria-label="Toggle sound"
            >
              {audioOn ? <Volume2 className="w-3.5 h-3.5 text-[#d9a94e]" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void toggleLandscapeFullscreen()}
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 shrink-0"
              aria-label="Toggle fullscreen landscape"
              title="Fullscreen Horizontal Mode"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-[#d9a94e]" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAndroidGuide(true)}
              className="px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Android APK & server link"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#f2ca63]" />
              <span>APK</span>
            </button>
            <PWAInstallButton compact />
          </div>
        )}
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-30 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium shadow-lg">
          Offline Mode — Using cached game data
        </div>
      )}

      {/* ---- ACTIVE MODALS ---- */}
      {activeModal === 'creator' && (
        <CharacterCreatorModal
          appearance={appearance}
          isInitial={false}
          onChange={setAppearance}
          onConfirm={() => {
            setActiveModal(null);
            showToast('Appearance updated.');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'atlas' && (
        <WorldAtlasModal
          playerX={telemetry.x}
          playerZ={telemetry.z}
          timeOfDay={timeOfDay}
          weather={telemetry.weather}
          remotePlayers={remotePlayers}
          completedQuestIds={completedQuestIds}
          controlledCityId={stats.controlledCityId}
          reputation={stats.reputation}
          onFastTravel={handleFastTravel}
          onClose={() => setActiveModal(null)}
        />
      )}

      {(activeModal === 'story' || activeModal === 'rank' || activeModal === 'secrets' || activeModal === 'multiplayer') && (
        <ChroniclePanelModal
          initialTab={activeModal}
          stats={stats}
          rankId={rankId}
          storyChapterIndex={storyChapterIndex}
          storyHistory={storyHistory}
          discoveredQuestIds={discoveredQuestIds}
          completedQuestIds={completedQuestIds}
          roomCode={roomCode}
          mpStatus={mpStatus}
          remotePlayers={remotePlayers}
          mpMessages={mpMessages}
          onSelectStoryChoice={handleStoryChoice}
          onClaimRank={handleClaimRank}
          onFastTravelQuest={(q: HiddenQuest) => handleFastTravel(q.triggerX + 3, q.triggerZ + 3, `near ${q.title}`)}
          onAdjustCity={handleAdjustCity}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={() => {
            mpClientRef.current?.disconnect();
            setRoomCode(null);
            setRemotePlayers([]);
          }}
          onSendMpChat={(text) => mpClientRef.current?.sendChat(text)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'art' && (
        <ArtStudioModal appearance={appearance} kingdom={telemetry.kingdom} onClose={() => setActiveModal(null)} />
      )}

      {activeModal === 'skills' && (
        <SkillsCraftModal
          skills={lifeSkills}
          inventory={inventory}
          stats={stats}
          onCookMeal={handleCookMeal}
          onForgeBlade={handleForgeBlade}
          onBrewPotion={handleBrewPotion}
          onConsume={handleConsume}
          onSellBlade={handleSellBlade}
          onTravel={(x, z, label) => handleFastTravel(x, z, label)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {talkingNpc && (
        <DialogueModal
          npc={talkingNpc}
          kingdom={KINGDOMS[talkingNpc.kingdomId]}
          weather={telemetry.weather}
          timeOfDay={timeOfDay}
          stats={stats}
          rankId={rankId}
          playerName={appearance.name}
          onApplyEffects={(eff, note) => {
            setStats((prev) => ({
              ...prev,
              gold: Math.max(0, prev.gold + (eff.gold ?? 0)),
              influence: Math.max(0, prev.influence + (eff.influence ?? 0)),
              might: Math.max(0, prev.might + (eff.might ?? 0)),
              diplomacy: Math.max(0, prev.diplomacy + (eff.diplomacy ?? 0)),
              tradesCompleted: prev.tradesCompleted + (eff.tradeDone ? 1 : 0),
              battlesWon: prev.battlesWon + (eff.battleDone ? 1 : 0),
              reputation: {
                ...prev.reputation,
                [talkingNpc.kingdomId]: Math.max(
                  0,
                  Math.min(100, prev.reputation[talkingNpc.kingdomId] + (eff.reputation ?? 0))
                ),
              },
            }));
            if (note) showToast(note);
          }}
          onClose={() => setTalkingNpc(null)}
        />
      )}
      {showAndroidGuide && (
        <AndroidInstallGuideModal
          onClose={() => setShowAndroidGuide(false)}
          onToast={showToast}
        />
      )}
    </div>
  );
}
