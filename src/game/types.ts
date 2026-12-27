export type KingdomId = 'frostvale' | 'solkhar' | 'valdoria' | 'sylvana';

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'sandstorm' | 'thunderstorm' | 'fog';

export type RankId =
  | 'freeman'
  | 'guild_trader'
  | 'rich_merchant'
  | 'court_envoy'
  | 'high_noble'
  | 'vanguard_captain'
  | 'army_general'
  | 'city_lord'
  | 'king';

export type SettlementTier = 'capital' | 'city' | 'village';

export type NpcRole =
  | 'King'
  | 'Sultan'
  | 'Arch-Marshal'
  | 'High King'
  | 'City Lord'
  | 'High Noble'
  | 'Merchant Prince'
  | 'Army General'
  | 'Guard Captain'
  | 'Royal Scholar'
  | 'Master Blacksmith'
  | 'Spymaster'
  | 'Tavern Keeper'
  | 'Caravan Master'
  | 'Village Elder'
  | 'Artisan'
  | 'Citizen';

export interface Settlement {
  id: string;
  kingdomId: KingdomId;
  name: string;
  tier: SettlementTier;
  population: number;
  x: number;
  z: number;
  radius: number;
  lordName: string;
  specialty: string;
  has3DCluster: boolean;
  taxRate: number;
  prosperity: number;
  garrison: number;
}

export interface Kingdom {
  id: KingdomId;
  name: string;
  capitalName: string;
  rulerName: string;
  rulerTitle: string;
  rulingSystem: string;
  biomeLabel: string;
  climateDesc: string;
  baseTempC: number;
  tempVarianceC: number;
  defaultWeather: WeatherKind;
  possibleWeathers: WeatherKind[];
  totalPopulation: number;
  accentHex: string;
  bannerColor: string;
  secondaryColor: string;
  stoneColor: string;
  roofColor: string;
  groundTint: string;
  fogColor: string;
  skyTopColor: string;
  skyHorizonColor: string;
  imageUrl: string;
  centerX: number;
  centerZ: number;
  capitalX: number;
  capitalZ: number;
  description: string;
  tradeGood: string;
}

export interface NpcProfile {
  id: string;
  name: string;
  role: NpcRole;
  kingdomId: KingdomId;
  settlementId: string;
  settlementName: string;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  personality: string;
  mood: 'warm' | 'guarded' | 'proud' | 'scheming' | 'weary' | 'cheerful';
  loyalty: number;
  wealth: number;
  age: number;
  greeting: string;
  ambientLines: string[];
  skinColor: string;
  cloakColor: string;
  armorColor: string;
  hairColor: string;
  hasHelm: boolean;
  isImportant: boolean;
  hiddenQuestId?: string;
}

export interface CharacterAppearance {
  name: string;
  originKingdom: KingdomId;
  build: 'slender' | 'balanced' | 'broad';
  heightScale: number;
  skinColor: string;
  hairStyle: 'warrior_short' | 'noble_long' | 'crowned_braid' | 'hooded' | 'shaven';
  hairColor: string;
  hasBeard: boolean;
  outfitPreset: 'traveler' | 'merchant' | 'noble' | 'general' | 'monarch';
  primaryColor: string;
  secondaryColor: string;
  cloakColor: string;
  metalColor: string;
  headgear: 'none' | 'circlet' | 'crown' | 'helm' | 'turban';
  weapon: 'longsword' | 'waraxe' | 'staff' | 'dagger';
}

export interface PlayerStats {
  gold: number;
  influence: number;
  might: number;
  diplomacy: number;
  honor: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  level: number;
  xp: number;
  tradesCompleted: number;
  battlesWon: number;
  questsCompleted: number;
  controlledCityId: string | null;
  ruledKingdomId: KingdomId | null;
  reputation: Record<KingdomId, number>;
}

export interface HiddenQuest {
  id: string;
  title: string;
  kingdomId: KingdomId;
  hint: string;
  description: string;
  triggerX: number;
  triggerZ: number;
  triggerRadius: number;
  npcId?: string;
  rewardGold: number;
  rewardInfluence: number;
  rewardMight: number;
  rewardDiplomacy: number;
  loreReveal: string;
}

export interface StoryChoice {
  id: string;
  label: string;
  outcomeText: string;
  effects: {
    gold?: number;
    influence?: number;
    might?: number;
    diplomacy?: number;
    honor?: number;
    reputationDelta?: Partial<Record<KingdomId, number>>;
    unlockRank?: RankId;
  };
}

export interface StoryChapter {
  id: string;
  number: number;
  title: string;
  kingdomId: KingdomId;
  summary: string;
  scenePrompt: string;
  targetSettlementId: string;
  choices: StoryChoice[];
}

export interface AmbientChatter {
  id: string;
  speaker: string;
  role: string;
  target: string;
  line: string;
  kingdomId: KingdomId;
  timestamp: number;
}

export interface DialogueMessage {
  role: 'player' | 'npc' | 'system';
  text: string;
  timestamp: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  rankId: RankId;
  kingdomId: KingdomId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  appearance: CharacterAppearance;
  lastUpdated: number;
}

export interface MultiplayerChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type SkillId = 'swimming' | 'hunting' | 'cooking' | 'blacksmith' | 'woodcutting' | 'herbalism';

export interface SkillProgress {
  level: number;
  xp: number;
  actions: number;
}

export type LifeSkillsState = Record<SkillId, SkillProgress>;

export interface InventoryState {
  rawMeat: number;
  fish: number;
  wood: number;
  ironOre: number;
  herbs: number;
  cookedMeal: number;
  forgedBlade: number;
  potion: number;
}

export type WorldStationKind = 'forge' | 'campfire' | 'herb' | 'hunting_ground' | 'fishing_pier' | 'timber_spot';

export interface WorldStation {
  id: string;
  kind: WorldStationKind;
  label: string;
  kingdomId: KingdomId;
  x: number;
  z: number;
  radius: number;
}

export interface GameSaveState {
  appearance: CharacterAppearance;
  stats: PlayerStats;
  rankId: RankId;
  position: { x: number; z: number };
  storyChapterIndex: number;
  storyHistory: Array<{ chapterId: string; choiceId: string; title: string; choiceLabel: string }>;
  discoveredQuestIds: string[];
  completedQuestIds: string[];
  timeOfDay: number;
  weatherOverride: WeatherKind | 'auto';
  lifeSkills?: LifeSkillsState;
  inventory?: InventoryState;
}
