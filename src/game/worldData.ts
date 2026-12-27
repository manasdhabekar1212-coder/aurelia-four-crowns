import {
  CharacterAppearance,
  HiddenQuest,
  Kingdom,
  KingdomId,
  NpcProfile,
  NpcRole,
  RankId,
  Settlement,
  StoryChapter,
  WeatherKind,
} from './types';

export const WORLD_HALF_SIZE = 280;

export const HERO_ART_URL = '/src/assets/images/hero_four_crowns_1798287350569.jpg';

export const KINGDOMS: Record<KingdomId, Kingdom> = {
  frostvale: {
    id: 'frostvale',
    name: 'Kingdom of Frostvale',
    capitalName: 'Winterspire Citadel',
    rulerName: 'King Aldric V',
    rulerTitle: 'High Sovereign of the North',
    rulingSystem: 'Hereditary Frost Monarchy',
    biomeLabel: 'Glacial Tundra & Peaks',
    climateDesc: 'Sub-zero blizzards, aurora skies, and iron-rich glaciers',
    baseTempC: -9,
    tempVarianceC: 6,
    defaultWeather: 'snow',
    possibleWeathers: ['snow', 'clear', 'fog', 'thunderstorm'],
    totalPopulation: 8240,
    accentHex: '#7cc4fa',
    bannerColor: '#254c73',
    secondaryColor: '#cfe6f7',
    stoneColor: '#4c545e',
    roofColor: '#263445',
    groundTint: '#cfdbe6',
    fogColor: '#9fb4c7',
    skyTopColor: '#273a54',
    skyHorizonColor: '#b7cbd9',
    imageUrl: '/src/assets/images/realm_frostvale_1798287351166.jpg',
    centerX: -120,
    centerZ: -120,
    capitalX: -102,
    capitalZ: -96,
    description:
      'Carved into glacial granite, Frostvale commands the northern iron veins and endures endless winter under the banner of the Silver Wolf.',
    tradeGood: 'Star-Iron Ingots & Winter Furs',
  },
  solkhar: {
    id: 'solkhar',
    name: 'Sultanate of Solkhar',
    capitalName: 'Mirage Oasis',
    rulerName: 'Sultan Hakim al-Zahir',
    rulerTitle: 'Keeper of the Golden Sands',
    rulingSystem: 'Grand Merchant Sultanate',
    biomeLabel: 'Sun-Scorched Desert & Canyons',
    climateDesc: 'Blistering noon heat, warm amber dust winds, cool oasis nights',
    baseTempC: 37,
    tempVarianceC: 9,
    defaultWeather: 'clear',
    possibleWeathers: ['clear', 'sandstorm', 'clear', 'fog'],
    totalPopulation: 8610,
    accentHex: '#e6a84c',
    bannerColor: '#9a5b1e',
    secondaryColor: '#f2d399',
    stoneColor: '#c7a474',
    roofColor: '#d99a3d',
    groundTint: '#d6b47c',
    fogColor: '#d4ba92',
    skyTopColor: '#3f76a8',
    skyHorizonColor: '#ebd0a4',
    imageUrl: '/src/assets/images/realm_solkhar_1798287352260.jpg',
    centerX: -120,
    centerZ: 120,
    capitalX: -98,
    capitalZ: 100,
    description:
      'Built around luminous emerald springs amid saffron canyons, Solkhar controls the continent’s spice caravans, silk guilds, and solar astronomy.',
    tradeGood: 'Saffron Spices & Sunfire Silk',
  },
  valdoria: {
    id: 'valdoria',
    name: 'Highland Republic of Valdoria',
    capitalName: 'Skyreach Bastion',
    rulerName: 'Arch-Marshal Ingrid Thorn',
    rulerTitle: 'First Strategos of the Senate',
    rulingSystem: 'High Senate & War Council',
    biomeLabel: 'Alpine Mountains & Pine Gorges',
    climateDesc: 'Crisp mountain air, drifting mist, sudden electrical storms',
    baseTempC: 8,
    tempVarianceC: 6,
    defaultWeather: 'fog',
    possibleWeathers: ['fog', 'rain', 'thunderstorm', 'clear'],
    totalPopulation: 7980,
    accentHex: '#63b89a',
    bannerColor: '#2a5a4d',
    secondaryColor: '#d8e3dc',
    stoneColor: '#697078',
    roofColor: '#3a4a44',
    groundTint: '#5d7360',
    fogColor: '#8e9fa0',
    skyTopColor: '#385266',
    skyHorizonColor: '#adbcc0',
    imageUrl: '/src/assets/images/realm_valdoria_1798287352157.jpg',
    centerX: 120,
    centerZ: -120,
    capitalX: 98,
    capitalZ: -96,
    description:
      'Anchored atop granite cliffs linked by arched stone viaducts, Valdoria raises the finest disciplined legions and engineers in Aurelia.',
    tradeGood: 'Quarried Granite & Siege Steel',
  },
  sylvana: {
    id: 'sylvana',
    name: 'Verdant Crown of Sylvana',
    capitalName: 'Aurelia Prime',
    rulerName: 'High King Aurelian IV',
    rulerTitle: 'Sovereign of the Riverlands',
    rulingSystem: 'Feudal Noble Parliament',
    biomeLabel: 'Temperate Meadows & Royal Forests',
    climateDesc: 'Golden sunbeams, gentle spring showers, fertile river valleys',
    baseTempC: 21,
    tempVarianceC: 5,
    defaultWeather: 'clear',
    possibleWeathers: ['clear', 'rain', 'fog', 'clear'],
    totalPopulation: 8490,
    accentHex: '#d9a94e',
    bannerColor: '#7a252d',
    secondaryColor: '#e9c87a',
    stoneColor: '#c9c1b2',
    roofColor: '#70382e',
    groundTint: '#658046',
    fogColor: '#b9c7bd',
    skyTopColor: '#356ba3',
    skyHorizonColor: '#d8decf',
    imageUrl: '/src/assets/images/realm_sylvana_1798287353203.jpg',
    centerX: 120,
    centerZ: 120,
    capitalX: 68,
    capitalZ: 68,
    description:
      'The sunlit heartland of trade and diplomacy. Its white marble spires overlook golden wheatfields where the Four Crowns once signed the Great Compact.',
    tradeGood: 'Golden Grain & Royal Vintage',
  },
};

export const KINGDOM_LIST: Kingdom[] = [
  KINGDOMS.sylvana,
  KINGDOMS.frostvale,
  KINGDOMS.valdoria,
  KINGDOMS.solkhar,
];

// Deterministic PRNG
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise helpers for terrain
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number): number {
  return (
    smoothNoise(x, z) * 0.52 +
    smoothNoise(x * 2.03 + 17.1, z * 2.03 - 9.2) * 0.28 +
    smoothNoise(x * 4.11 - 5.4, z * 4.11 + 14.7) * 0.14 +
    smoothNoise(x * 8.17, z * 8.17) * 0.06
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Builds settlements with realistic populations:
// Capitals > 800, Cities 500-800, Villages 100-150, each Kingdom ~8,000+ total
export const SETTLEMENTS: Settlement[] = (() => {
  const list: Settlement[] = [];

  // 4 Capitals (all > 800)
  list.push(
    {
      id: 'cap_sylvana',
      kingdomId: 'sylvana',
      name: 'Aurelia Prime',
      tier: 'capital',
      population: 1650,
      x: 68,
      z: 68,
      radius: 28,
      lordName: 'High King Aurelian IV',
      specialty: 'Royal Cathedral & Grand Market',
      has3DCluster: true,
      taxRate: 12,
      prosperity: 88,
      garrison: 420,
    },
    {
      id: 'cap_frostvale',
      kingdomId: 'frostvale',
      name: 'Winterspire Citadel',
      tier: 'capital',
      population: 1420,
      x: -102,
      z: -96,
      radius: 28,
      lordName: 'King Aldric V',
      specialty: 'Star-Iron Foundries & Northern Seat',
      has3DCluster: true,
      taxRate: 15,
      prosperity: 72,
      garrison: 510,
    },
    {
      id: 'cap_solkhar',
      kingdomId: 'solkhar',
      name: 'Mirage Oasis',
      tier: 'capital',
      population: 1580,
      x: -98,
      z: 100,
      radius: 28,
      lordName: 'Sultan Hakim al-Zahir',
      specialty: 'Spice Exchange & Oasis Palace',
      has3DCluster: true,
      taxRate: 10,
      prosperity: 94,
      garrison: 360,
    },
    {
      id: 'cap_valdoria',
      kingdomId: 'valdoria',
      name: 'Skyreach Bastion',
      tier: 'capital',
      population: 1310,
      x: 98,
      z: -96,
      radius: 28,
      lordName: 'Arch-Marshal Ingrid Thorn',
      specialty: 'High Senate & War Academy',
      has3DCluster: true,
      taxRate: 14,
      prosperity: 79,
      garrison: 610,
    }
  );

  // 8 Cities (500-800 each)
  list.push(
    {
      id: 'city_goldwheat',
      kingdomId: 'sylvana',
      name: 'Goldwheat',
      tier: 'city',
      population: 740,
      x: 158,
      z: 74,
      radius: 17,
      lordName: 'Lady Clara Vance',
      specialty: 'Harvest Mills & Guild Granaries',
      has3DCluster: true,
      taxRate: 11,
      prosperity: 84,
      garrison: 180,
    },
    {
      id: 'city_riverbend',
      kingdomId: 'sylvana',
      name: 'Riverbend',
      tier: 'city',
      population: 660,
      x: 56,
      z: 158,
      radius: 17,
      lordName: 'Lord Marcus Hale',
      specialty: 'River Barges & Shipyards',
      has3DCluster: true,
      taxRate: 12,
      prosperity: 81,
      garrison: 165,
    },
    {
      id: 'city_ironfrost',
      kingdomId: 'frostvale',
      name: 'Ironfrost Hold',
      tier: 'city',
      population: 680,
      x: -168,
      z: -48,
      radius: 17,
      lordName: 'Lord Torin Stone',
      specialty: 'Glacial Mines & Armorworks',
      has3DCluster: true,
      taxRate: 16,
      prosperity: 66,
      garrison: 240,
    },
    {
      id: 'city_pinewatch',
      kingdomId: 'frostvale',
      name: 'Pinewatch',
      tier: 'city',
      population: 540,
      x: -44,
      z: -158,
      radius: 16,
      lordName: 'Lady Freya Halvors',
      specialty: 'Timber Trade & Border Watch',
      has3DCluster: true,
      taxRate: 13,
      prosperity: 70,
      garrison: 210,
    },
    {
      id: 'city_sunforge',
      kingdomId: 'solkhar',
      name: 'Sunforge',
      tier: 'city',
      population: 760,
      x: -166,
      z: 62,
      radius: 17,
      lordName: 'Emir Rashid Qasim',
      specialty: 'Brassworks & Glassblowing',
      has3DCluster: true,
      taxRate: 9,
      prosperity: 89,
      garrison: 190,
    },
    {
      id: 'city_duneport',
      kingdomId: 'solkhar',
      name: 'Duneport',
      tier: 'city',
      population: 620,
      x: -48,
      z: 164,
      radius: 16,
      lordName: 'Lady Zahra Mansour',
      specialty: 'Caravan Gates & Silk Auctions',
      has3DCluster: true,
      taxRate: 10,
      prosperity: 86,
      garrison: 150,
    },
    {
      id: 'city_eaglecrest',
      kingdomId: 'valdoria',
      name: 'Eaglecrest',
      tier: 'city',
      population: 710,
      x: 168,
      z: -52,
      radius: 17,
      lordName: 'Commander Bjorn Krauss',
      specialty: 'Sky-Bridges & Falconry',
      has3DCluster: true,
      taxRate: 14,
      prosperity: 75,
      garrison: 290,
    },
    {
      id: 'city_ironridge',
      kingdomId: 'valdoria',
      name: 'Ironridge',
      tier: 'city',
      population: 590,
      x: 42,
      z: -162,
      radius: 16,
      lordName: 'Senator Elara Brandt',
      specialty: 'Stone Quarries & Siege Forges',
      has3DCluster: true,
      taxRate: 13,
      prosperity: 77,
      garrison: 260,
    }
  );

  // Representative 3D walkable villages (3 per kingdom = 12) + census villages (100-150 pop each)
  // so every kingdom mathematically reaches ~8,000+ inhabitants across dozens of villages!
  const villageNames: Record<KingdomId, string[]> = {
    sylvana: [
      'Oakhaven', 'Meadowbrook', 'Millstone', 'Briarwood', 'Larkspur', 'Sunmeadow',
      'Thornfield', 'Redbarn', 'Willow Creek', 'Silverford', 'Greenhollow', 'Alderford',
      'Cloverdale', 'Honeywell', 'Brookside', 'Appleyard', 'Kingscross', 'Stagsrest',
      'Fernwood', 'Highfield', 'Ploughshare', 'Marrowby', 'Stonebridge', 'Galebrook',
      'Ashdown', 'Brampton', 'Fairweather', 'Rosethorn', 'Westerglen', 'Eastmead',
      'Creekfall', 'Orchard Vale', 'Barleycross', 'Lindenhall', 'Dewdrop', 'Saffronhill',
      'Whitegate', 'Clearwater', 'Hearthwick', 'Amberley', 'Oatfield', 'Mossgrove',
      'Bellwood', 'Turnipstead',
    ],
    frostvale: [
      'Snowdrift', 'Rimebrook', 'Frostpine', 'Whitefang', 'Northgate', 'Coldwater',
      'Iceturn', 'Birchfall', 'Timbercrag', 'Hailstone', 'Glacierfoot', 'Wolfsden',
      'Sleetwatch', 'Tundrastep', 'Silverpine', 'Bearhollow', 'Ashenhearth', 'Palebay',
      'Cragside', 'Winterfold', 'Starlight Pass', 'Driftwood', 'Blizzard End', 'Icewell',
      'Hearthpine', 'Fjordholm', 'Rimecliff', 'Kestrel Peak', 'Frozen Mill', 'Oakfrost',
      'Stormhold', 'Crowspire', 'Larkfrost', 'Snowcrest', 'Marrowice', 'Longnight',
      'Coldforge', 'Deeppine', 'Greyrock', 'Sablebrook', 'Northwick', 'Skadi Rest',
      'Flintvale', 'Icehaven',
    ],
    solkhar: [
      'Reddune', 'Palmshade', 'Saltwell', 'Amberwell', 'Kharif Crossing', 'Sandspire',
      'Scorpion Pass', 'Suncrest', 'Goldgrain', 'Myrrhgate', 'Mirage Well', 'Canyon End',
      'Starfall Oasis', 'Silkrest', 'Copperpit', 'Dusthollow', 'Caravan Rest', 'Datevale',
      'Drybrook', 'Opal Spring', 'Saffron Gate', 'Sunstone', 'Heatspire', 'Reedwater',
      'Claykiln', 'Windcarve', 'Basalt Wells', 'Crescent Camp', 'Duskmark', 'East Oasis',
      'Zahir Crossing', 'Qasim Rest', 'Tamarind', 'Incense Road', 'Jade Cistern', 'Lion Rock',
      'Manna Well', 'North Dune', 'Onyx Pit', 'Pearl Spring', 'Ridge Bazaar', 'Solitude',
      'Sandglass', 'Yonder Well', 'Warmrock', 'Loomstead',
    ],
    valdoria: [
      'Highpass', 'Granite Mill', 'Mistvale', 'Pinecrag', 'Cragwatch', 'Deepgorge',
      'Ironstep', 'Ravenscroft', 'Sprucehollow', 'Cliffside', 'Thunderfold', 'Echo Vale',
      'Slatebridge', 'Mossridge', 'Stormpine', 'Talonrest', 'Shaleford', 'Boulder Run',
      'Fogbank', 'Silvervein', 'Cedarpoint', 'Cairnwatch', 'Ridgecrest', 'Blackwater',
      'Windgap', 'Stoneroot', 'Bramble Crag', 'Hawkspire', 'Duskpeak', 'Coldstream',
      'Northledge', 'Valecrest', 'Ironpine', 'Highbrook', 'Galecliff', 'Ashridge',
      'Granitewell', 'Summit Rest', 'Firhollow', 'Steepford', 'Cragmill', 'Kraghorn',
      'Skygate', 'Westridge',
    ],
  };

  const lordFirst = ['Rowan', 'Sera', 'Garrick', 'Helena', 'Tariq', 'Nadia', 'Olaf', 'Astrid', 'Viktor', 'Elena', 'Bram', 'Klara'];
  const lordLast = ['Mercer', 'Thorne', 'Vane', 'Ashford', 'Khoury', 'Haddad', 'Berg', 'Lind', 'Richter', 'Voss', 'Fletcher', 'Ward'];

  const rng = mulberry32(42024);

  (['sylvana', 'frostvale', 'solkhar', 'valdoria'] as KingdomId[]).forEach((kId, kIdx) => {
    const names = villageNames[kId];
    const k = KINGDOMS[kId];
    const sx = Math.sign(k.centerX);
    const sz = Math.sign(k.centerZ);

    // Pick 3 key villages per kingdom to render as full walkable 3D clusters
    const walkableCoords: Array<[number, number]> = [
      [sx * 36, sz * 112],
      [sx * 118, sz * 32],
      [sx * 194, sz * 158],
    ];

    names.forEach((vName, idx) => {
      const pop = 102 + Math.floor(rng() * 48); // strictly 100-150
      const has3DCluster = idx < 3;
      const vx = has3DCluster
        ? walkableCoords[idx][0]
        : sx * (28 + rng() * 210);
      const vz = has3DCluster
        ? walkableCoords[idx][1]
        : sz * (28 + rng() * 210);

      list.push({
        id: `vil_${kId}_${idx}`,
        kingdomId: kId,
        name: vName,
        tier: 'village',
        population: pop,
        x: vx,
        z: vz,
        radius: 10,
        lordName: `Elder ${lordFirst[(idx + kIdx * 3) % lordFirst.length]} ${lordLast[(idx * 2 + kIdx) % lordLast.length]}`,
        specialty: kId === 'frostvale' ? 'Pelts & Pine' : kId === 'solkhar' ? 'Dates & Wool' : kId === 'valdoria' ? 'Ore & Stone' : 'Grain & Timber',
        has3DCluster,
        taxRate: 8 + Math.floor(rng() * 6),
        prosperity: 52 + Math.floor(rng() * 35),
        garrison: 8 + Math.floor(rng() * 18),
      });
    });
  });

  // Update each kingdom's live census sum to reflect capitals + cities + all villages
  (['sylvana', 'frostvale', 'solkhar', 'valdoria'] as KingdomId[]).forEach((kId) => {
    const sum = list.filter((s) => s.kingdomId === kId).reduce((acc, s) => acc + s.population, 0);
    KINGDOMS[kId].totalPopulation = sum;
  });

  return list;
})();

export const WALKABLE_SETTLEMENTS = SETTLEMENTS.filter((s) => s.has3DCluster);

export function getKingdomAt(x: number, z: number): Kingdom {
  if (x < 0 && z < 0) return KINGDOMS.frostvale;
  if (x < 0 && z >= 0) return KINGDOMS.solkhar;
  if (x >= 0 && z < 0) return KINGDOMS.valdoria;
  return KINGDOMS.sylvana;
}

export function getNearestSettlement(x: number, z: number, onlyWalkable = true): { settlement: Settlement; dist: number } {
  const pool = onlyWalkable ? WALKABLE_SETTLEMENTS : SETTLEMENTS;
  let best = pool[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < pool.length; i++) {
    const s = pool[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  return { settlement: best, dist: Math.sqrt(bestDistSq) };
}

// Deterministic terrain height function used identically by terrain mesh, buildings, trees, NPCs, and player!
export function groundHeightAt(x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  let h = (fbm(x * 0.011 + 3.1, z * 0.011 - 2.4) - 0.38) * 14;

  // Kingdom elevation signatures
  // Frostvale (-X, -Z): icy terraced hills & peaks
  const frostWeight = smoothstep(20, -60, x) * smoothstep(20, -60, z);
  h += frostWeight * (5.5 + smoothNoise(x * 0.03, z * 0.03) * 8);

  // Valdoria (+X, -Z): dramatic alpine ridges
  const valWeight = smoothstep(-20, 60, x) * smoothstep(20, -60, z);
  h += valWeight * (7.5 + Math.pow(smoothNoise(x * 0.025 + 4, z * 0.025 - 3), 1.4) * 13);

  // Solkhar (-X, +Z): rolling desert dunes
  const solWeight = smoothstep(20, -60, x) * smoothstep(-20, 60, z);
  const dune = Math.sin(x * 0.065 + Math.cos(z * 0.035) * 1.4) * 2.2 + 2.0;
  h += solWeight * (dune * 0.85 - 1.2);

  // Sylvana (+X, +Z): gentle fertile plains
  const sylWeight = smoothstep(-20, 60, x) * smoothstep(-20, 60, z);
  h += sylWeight * 0.5;

  // Grand Crossroads plaza at (0, 0) stays flat and inviting
  const plazaBlend = 1 - smoothstep(14, 34, distCenter);
  h = h * (1 - plazaBlend) + 1.2 * plazaBlend;

  // Flatten terrain smoothly around every 3D settlement for grounded architecture
  for (let i = 0; i < WALKABLE_SETTLEMENTS.length; i++) {
    const s = WALKABLE_SETTLEMENTS[i];
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.radius + 16) {
      const targetH =
        s.tier === 'capital'
          ? s.kingdomId === 'valdoria'
            ? 8.5
            : s.kingdomId === 'frostvale'
            ? 5.8
            : s.kingdomId === 'solkhar'
            ? 2.2
            : 2.0
          : s.kingdomId === 'valdoria'
          ? 6.0
          : s.kingdomId === 'frostvale'
          ? 4.2
          : 1.8;
      const blend = 1 - smoothstep(s.radius * 0.85, s.radius + 16, d);
      h = h * (1 - blend) + targetH * blend;
    }
  }

  // Natural perimeter mountain ring outside playable radius (230..280)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 218) {
    const ring = smoothstep(218, 275, edgeDist);
    const crag = 0.65 + smoothNoise(x * 0.05, z * 0.05) * 0.7;
    h += ring * ring * 44 * crag;
  }

  // Winding scenic river channel carved across Sylvana (deeper for real swimming & fishing)
  const riverDist = Math.abs(x - riverCenterX(z));
  if (z > 14 && z < 218 && riverDist < 15.5) {
    const nearBridge = Math.abs(z - 68) < 4.5;
    if (!nearBridge) {
      const rBlend = 1 - smoothstep(4.5, 15.5, riverDist);
      h = h * (1 - rBlend * 0.92) + -2.35 * (rBlend * 0.92);
    } else {
      // Gently slope banks up into the stone bridge approach
      const bBlend = 1 - smoothstep(6, 15, riverDist);
      h = Math.max(h, 0.8 + bBlend * 0.45);
    }
  }

  return h;
}

export const WATER_LEVEL = -0.35;

export function riverCenterX(z: number): number {
  return Math.sin(z * 0.025) * 18 + 18;
}

export function isNearRiver(x: number, z: number, margin = 18): boolean {
  return z > 12 && z < 220 && Math.abs(x - riverCenterX(z)) < margin;
}

export function getTemperatureC(kingdom: Kingdom, timeOfDay: number, weather: WeatherKind): number {
  const diurnal = Math.sin(((timeOfDay - 7) / 24) * Math.PI * 2) * kingdom.tempVarianceC;
  const weatherMod =
    weather === 'snow' ? -4 : weather === 'thunderstorm' ? -3 : weather === 'rain' ? -2 : weather === 'sandstorm' ? 4 : weather === 'fog' ? -1 : 0;
  return Math.round(kingdom.baseTempC + diurnal + weatherMod);
}

export function getWeatherLabel(w: WeatherKind): string {
  switch (w) {
    case 'clear':
      return 'Clear Skies';
    case 'rain':
      return 'Steady Rain';
    case 'snow':
      return 'Drifting Snow';
    case 'sandstorm':
      return 'Dust Storm';
    case 'thunderstorm':
      return 'Thunderstorm';
    case 'fog':
      return 'Highland Mist';
  }
}

export const RANK_INFO: Record<
  RankId,
  {
    title: string;
    path: string;
    perk: string;
    reqText: string;
    badgeColor: string;
  }
> = {
  freeman: {
    title: 'Wandering Freeman',
    path: 'Unpledged',
    perk: 'Free to travel all four realms and choose your destiny.',
    reqText: 'Starting rank',
    badgeColor: '#a6a095',
  },
  guild_trader: {
    title: 'Guild Trader',
    path: 'Merchant Path',
    perk: '+20% caravan profit and access to capital bazaars.',
    reqText: '400 Gold · 1 Trade',
    badgeColor: '#d9a94e',
  },
  rich_merchant: {
    title: 'Rich Merchant',
    path: 'Merchant Path',
    perk: 'Master of trade routes; nobles seek your treasury.',
    reqText: '1,200 Gold · 2 Trades',
    badgeColor: '#f0b84f',
  },
  court_envoy: {
    title: 'Court Envoy',
    path: 'Noble Path',
    perk: 'Diplomatic seal grants audience with every royal court.',
    reqText: '20 Influence · 1 Diplomacy',
    badgeColor: '#98a6d4',
  },
  high_noble: {
    title: 'High Noble',
    path: 'Noble Path',
    perk: 'Voice in parliament and hereditary land privileges.',
    reqText: '45 Influence · 2 Diplomacy',
    badgeColor: '#b79cf0',
  },
  vanguard_captain: {
    title: 'Vanguard Captain',
    path: 'Military Path',
    perk: 'Commands a loyal garrison detachment across borders.',
    reqText: '20 Might · 1 Drill/Battle',
    badgeColor: '#c96f5d',
  },
  army_general: {
    title: 'Army General',
    path: 'Military Path',
    perk: 'Supreme field commander respected by all four armies.',
    reqText: '45 Might · 2 Battles',
    badgeColor: '#e06652',
  },
  city_lord: {
    title: 'City Lord',
    path: 'Sovereign Path',
    perk: 'Rules a chartered city — set taxes, garrison & trade.',
    reqText: '60 Influence · 1,000 Gold',
    badgeColor: '#63b89a',
  },
  king: {
    title: 'King of the Realm',
    path: 'Crown Path',
    perk: 'Sovereign ruler over 8,000+ subjects and royal decrees.',
    reqText: '85 Influence · 60 Might · 2,000 Gold (or Finale)',
    badgeColor: '#f2ca63',
  },
};

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  name: 'Aric Stormcrest',
  originKingdom: 'sylvana',
  build: 'broad',
  heightScale: 1.03,
  skinColor: '#d9b292',
  hairStyle: 'warrior_short',
  hairColor: '#1b1613',
  hasBeard: true,
  outfitPreset: 'noble',
  primaryColor: '#1b1e26',
  secondaryColor: '#5c4228',
  cloakColor: '#131722',
  metalColor: '#d4a64a',
  headgear: 'none',
  weapon: 'longsword',
};

export const OUTFIT_PRESETS: Record<
  CharacterAppearance['outfitPreset'],
  Partial<CharacterAppearance>
> = {
  traveler: {
    primaryColor: '#2f3d44',
    secondaryColor: '#634a34',
    cloakColor: '#485942',
    metalColor: '#a6a8a3',
    headgear: 'none',
    weapon: 'longsword',
  },
  merchant: {
    primaryColor: '#6b3e24',
    secondaryColor: '#d4ab60',
    cloakColor: '#8a5221',
    metalColor: '#dfb458',
    headgear: 'turban',
    weapon: 'dagger',
  },
  noble: {
    primaryColor: '#222d4d',
    secondaryColor: '#c9b386',
    cloakColor: '#5c2432',
    metalColor: '#e2c478',
    headgear: 'circlet',
    weapon: 'longsword',
  },
  general: {
    primaryColor: '#3a3f46',
    secondaryColor: '#6e2420',
    cloakColor: '#7a1f1d',
    metalColor: '#d6d9dc',
    headgear: 'helm',
    weapon: 'waraxe',
  },
  monarch: {
    primaryColor: '#3d1c26',
    secondaryColor: '#e0bd65',
    cloakColor: '#5c1522',
    metalColor: '#f0ca60',
    headgear: 'crown',
    weapon: 'staff',
  },
};

export const HIDDEN_QUESTS: HiddenQuest[] = [
  {
    id: 'hq_frozen_signet',
    title: 'The Frozen Signet',
    kingdomId: 'frostvale',
    hint: 'Near the northern edge of Winterspire Citadel, an ancient buried seal gleams in the snow.',
    description:
      'Discover the lost signet ring of King Aldric’s ancestor beneath the glacial terrace and return power to the northern court.',
    triggerX: -124,
    triggerZ: -128,
    triggerRadius: 15,
    rewardGold: 420,
    rewardInfluence: 18,
    rewardMight: 5,
    rewardDiplomacy: 8,
    loreReveal: 'The signet proves Frostvale holds an unbreakable claim to the central Crossroads.',
  },
  {
    id: 'hq_sunken_caravan',
    title: 'The Sunken Caravan Vault',
    kingdomId: 'solkhar',
    hint: 'Search the outer dunes southwest of Mirage Oasis for abandoned silk chests.',
    description:
      'A royal spice caravan vanished during last season’s dust storm. Recover its sealed brass ledger.',
    triggerX: -148,
    triggerZ: 126,
    triggerRadius: 16,
    rewardGold: 650,
    rewardInfluence: 10,
    rewardMight: 4,
    rewardDiplomacy: 6,
    loreReveal: 'Inside the vault sits a manifest showing bribes paid to border captains in two kingdoms.',
  },
  {
    id: 'hq_whispering_shrine',
    title: 'Whispering Pine Shrine',
    kingdomId: 'valdoria',
    hint: 'High on the mist-covered granite trail between Skyreach Bastion and Eaglecrest.',
    description:
      'Honor the forgotten oathstone of the Highland Republic to earn the Senate’s quiet respect.',
    triggerX: 136,
    triggerZ: -86,
    triggerRadius: 15,
    rewardGold: 280,
    rewardInfluence: 16,
    rewardMight: 14,
    rewardDiplomacy: 6,
    loreReveal: 'Carved names reveal the First Legion once saved Aurelia Prime from a winter siege.',
  },
  {
    id: 'hq_royal_cipher',
    title: 'The Midnight Seneschal',
    kingdomId: 'sylvana',
    hint: 'Behind the southern gardens of Aurelia Prime lies a courier drop beneath the lantern arch.',
    description:
      'Intercept a coded royal missive before rival spies alter the parliament vote.',
    triggerX: 88,
    triggerZ: 94,
    triggerRadius: 14,
    rewardGold: 360,
    rewardInfluence: 20,
    rewardMight: 6,
    rewardDiplomacy: 14,
    loreReveal: 'The cipher exposes a secret trade pact proposing a single High Crown.',
  },
  {
    id: 'hq_smugglers_ledger',
    title: "Smuggler's Ledger",
    kingdomId: 'sylvana',
    hint: 'Check the river crossing between Aurelia Prime and Riverbend.',
    description:
      'Retrieve contraband silk accounts washed ashore along the winding valley river.',
    triggerX: 46,
    triggerZ: 118,
    triggerRadius: 15,
    rewardGold: 520,
    rewardInfluence: 12,
    rewardMight: 4,
    rewardDiplomacy: 4,
    loreReveal: 'Merchants from both Solkhar and Sylvana quietly profit from tariff-free night crossings.',
  },
  {
    id: 'hq_forgotten_blade',
    title: "Forgotten General's Blade",
    kingdomId: 'valdoria',
    hint: 'Follow the northern ridge toward Ironridge Quarry.',
    description:
      'Unearth the frost-tempered greatsword left behind at the Battle of Three Bridges.',
    triggerX: 64,
    triggerZ: -138,
    triggerRadius: 15,
    rewardGold: 300,
    rewardInfluence: 14,
    rewardMight: 22,
    rewardDiplomacy: 2,
    loreReveal: 'Soldiers immediately recognize the etched heron crest — your reputation in the legions surges.',
  },
  {
    id: 'hq_mirage_oracle',
    title: 'The Oracle of Mirage',
    kingdomId: 'solkhar',
    hint: 'Walk southeast toward Duneport past the sandstone spires.',
    description:
      'Decode the solar sundial inscription aligned to the noon equinox.',
    triggerX: -66,
    triggerZ: 138,
    triggerRadius: 15,
    rewardGold: 340,
    rewardInfluence: 16,
    rewardMight: 4,
    rewardDiplomacy: 16,
    loreReveal: 'The sundial marks the exact day the Four Crowns may unite peacefully — or fracture forever.',
  },
  {
    id: 'hq_crownbreaker_pact',
    title: "Crownbreaker's Crossroads",
    kingdomId: 'frostvale',
    hint: 'Return to the ancient stone monoliths near the center of all four borders.',
    description:
      'Piece together whispers from all four realms at the Crossroads Monument.',
    triggerX: -12,
    triggerZ: -12,
    triggerRadius: 12,
    rewardGold: 500,
    rewardInfluence: 24,
    rewardMight: 12,
    rewardDiplomacy: 18,
    loreReveal: 'You uncover the true charter of Aurelia: whoever commands trust across the Four Crowns may claim sovereignty.',
  },
];

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'ch_1',
    number: 1,
    title: 'Whispers Across the Border',
    kingdomId: 'sylvana',
    summary:
      'At the Crossroads of Four Crowns, envoys arrive bearing sealed warnings: tariffs are rising, borders are arming, and High King Aurelian seeks a bold outsider.',
    scenePrompt:
      'You stand inside Aurelia Prime as nobles argue over grain taxes while northern iron shipments stall. How will you make your name?',
    targetSettlementId: 'cap_sylvana',
    choices: [
      {
        id: 'c1_trade',
        label: 'Bankroll an emergency grain caravan (+Gold, +Merchant path)',
        outcomeText:
          'Your wagons reach the hungry southern wards ahead of schedule. The Guild marks you as a rising merchant force.',
        effects: { gold: 450, influence: 10, diplomacy: 6, reputationDelta: { sylvana: 12, solkhar: 8 } },
      },
      {
        id: 'c1_diplomacy',
        label: 'Broker a public truce between rival nobles (+Influence, +Noble path)',
        outcomeText:
          'Your calm rhetoric quiets the Parliament floor. Lords exchange glances — an outsider has mastered the hall.',
        effects: { influence: 22, diplomacy: 14, honor: 10, reputationDelta: { sylvana: 16 } },
      },
      {
        id: 'c1_might',
        label: 'Escort the stalled iron convoy through bandits (+Might, +General path)',
        outcomeText:
          'Steel rings on the border road. You scatter the raiders and earn the salute of the city garrison.',
        effects: { might: 22, gold: 220, honor: 12, reputationDelta: { sylvana: 10, frostvale: 10 } },
      },
    ],
  },
  {
    id: 'ch_2',
    number: 2,
    title: 'The Golden Ledger of Solkhar',
    kingdomId: 'solkhar',
    summary:
      'In Mirage Oasis, Sultan Hakim suspects a syndicate of silk merchants is manipulating currency across all four nations.',
    scenePrompt:
      'Under warm lanterns beside the oasis pool, the Sultan places two sealed chests before you: silver coins and treasonous contracts.',
    targetSettlementId: 'cap_solkhar',
    choices: [
      {
        id: 'c2_buy',
        label: 'Purchase the guild debt and absorb their caravans (+Gold, Rich Merchant)',
        outcomeText:
          'With calculated boldness, you become the richest independent factor between Solkhar and Aurelia Prime.',
        effects: { gold: 850, influence: 14, reputationDelta: { solkhar: 14, sylvana: 6 }, unlockRank: 'rich_merchant' },
      },
      {
        id: 'c2_expose',
        label: 'Present the evidence publicly before the Sultan (+Influence, +Honor)',
        outcomeText:
          'Corrupt officials are stripped of office. Sultan Hakim awards you the Golden Seal of Mirage.',
        effects: { influence: 26, diplomacy: 12, honor: 18, reputationDelta: { solkhar: 22 } },
      },
      {
        id: 'c2_raid',
        label: 'Seize the smuggling depot at dawn (+Might, +Gold)',
        outcomeText:
          'Your swift raid captures crates of saffron and forged seals before a single rumor spreads.',
        effects: { might: 18, gold: 480, reputationDelta: { solkhar: 10, valdoria: 8 } },
      },
    ],
  },
  {
    id: 'ch_3',
    number: 3,
    title: 'Frost & Iron',
    kingdomId: 'frostvale',
    summary:
      'Winterspire Citadel faces its harshest blizzard in forty years. King Aldric demands loyalty before releasing star-iron for southern defenses.',
    scenePrompt:
      'Aurora gleams above the battlements as King Aldric’s generals clash over whether to fortify the pass or march south.',
    targetSettlementId: 'cap_frostvale',
    choices: [
      {
        id: 'c3_pact',
        label: 'Draft the Northern Timber & Iron Accord (+Diplomacy, High Noble)',
        outcomeText:
          'Frostvale opens its mines to allied caravans. The northern lords welcome you into the Noble Council.',
        effects: { influence: 24, diplomacy: 18, reputationDelta: { frostvale: 20, sylvana: 12 }, unlockRank: 'high_noble' },
      },
      {
        id: 'c3_duel',
        label: 'Accept the Captain’s duel on the frozen bridge (+Might, Army General)',
        outcomeText:
          'Before hundreds of roaring troops, you disarm the northern champion without drawing fatal blood.',
        effects: { might: 28, honor: 16, reputationDelta: { frostvale: 22, valdoria: 14 }, unlockRank: 'army_general' },
      },
      {
        id: 'c3_supply',
        label: 'Fund heated granaries and fur convoys (+Gold, +Honor)',
        outcomeText:
          'Every village from Pinewatch to Snowdrift sings your name through the long winter.',
        effects: { gold: 380, influence: 20, honor: 20, reputationDelta: { frostvale: 24 } },
      },
    ],
  },
  {
    id: 'ch_4',
    number: 4,
    title: 'The High Senate’s Trial',
    kingdomId: 'valdoria',
    summary:
      'Atop Skyreach Bastion, Arch-Marshal Ingrid Thorn convenes the War Council. A vacant city charter awaits a proven City Lord.',
    scenePrompt:
      'Thunder rolls over the granite aqueducts. The Senate demands proof you can govern thousands without fear or corruption.',
    targetSettlementId: 'cap_valdoria',
    choices: [
      {
        id: 'c4_govern',
        label: 'Claim the City Lord Charter with fair taxes (+City Lord)',
        outcomeText:
          'The wax seal drops. You now govern a thriving city, commanding its garrison, treasury, and civic laws.',
        effects: { influence: 24, gold: 500, diplomacy: 10, honor: 12, reputationDelta: { valdoria: 20 }, unlockRank: 'city_lord' },
      },
      {
        id: 'c4_reform',
        label: 'Unify the city militias under one banner (+Might, +Influence)',
        outcomeText:
          'Legions march in step across the viaducts. Even rival kings take notice of your disciplined command.',
        effects: { might: 26, influence: 20, reputationDelta: { valdoria: 18, frostvale: 10 } },
      },
    ],
  },
  {
    id: 'ch_5',
    number: 5,
    title: 'Coronation of Four Crowns',
    kingdomId: 'sylvana',
    summary:
      'All four capitals send delegates to Aurelia Prime. Over 33,000 citizens watch as the future of the continent hangs on a single decisive act.',
    scenePrompt:
      'Banners of Frostvale, Solkhar, Valdoria, and Sylvana snap in the golden wind. The throne awaits your verdict.',
    targetSettlementId: 'cap_sylvana',
    choices: [
      {
        id: 'c5_crown',
        label: 'Ascend as Sovereign King of the United Realms (+King)',
        outcomeText:
          'Trumpets echo from the marble spires to the mountain passes. You are crowned Sovereign Ruler of Aurelia!',
        effects: {
          influence: 40,
          gold: 1000,
          honor: 25,
          reputationDelta: { sylvana: 25, frostvale: 25, solkhar: 25, valdoria: 25 },
          unlockRank: 'king',
        },
      },
      {
        id: 'c5_league',
        label: 'Forge a Free Trade League of Four Equals (+Gold, +Diplomacy, +King)',
        outcomeText:
          'Caravans flourish across every border without war. The four monarchs elect you First Sovereign of the League.',
        effects: {
          gold: 1600,
          diplomacy: 25,
          influence: 30,
          reputationDelta: { sylvana: 20, frostvale: 20, solkhar: 20, valdoria: 20 },
          unlockRank: 'king',
        },
      },
    ],
  },
];

// Generate 220 distinct intelligent named NPCs across all 4 kingdoms!
const FIRST_NAMES: Record<KingdomId, string[]> = {
  sylvana: [
    'Julian', 'Eleanor', 'Arthur', 'Clara', 'Marcus', 'Beatrice', 'Cedric', 'Evelyn',
    'Roland', 'Sophia', 'Thomas', 'Helena', 'Gareth', 'Lydia', 'Philip', 'Rose',
    'Edmund', 'Isla', 'Vincent', 'Nora', 'Alden', 'Margot', 'Owen', 'Camille',
    'Hugh', 'Violet', 'Damian', 'Flora', 'Simon', 'Alice', 'Lancelot', 'Grace',
  ],
  frostvale: [
    'Torin', 'Freya', 'Erik', 'Astrid', 'Bjorn', 'Sigrid', 'Leif', 'Inga',
    'Harald', 'Runa', 'Soren', 'Klara', 'Gunnar', 'Yrsa', 'Magnus', 'Thyra',
    'Halvor', 'Hilda', 'Ragnar', 'Eira', 'Stig', 'Liv', 'Kael', 'Brynja',
    'Ivar', 'Solveig', 'Torkel', 'Signe', 'Ulf', 'Maren', 'Oskar', 'Svala',
  ],
  solkhar: [
    'Tariq', 'Zahra', 'Rashid', 'Layla', 'Omar', 'Nadia', 'Karim', 'Amira',
    'Malik', 'Yasmin', 'Farid', 'Samira', 'Hassan', 'Dina', 'Zayd', 'Rania',
    'Nasser', 'Salma', 'Jamil', 'Soraya', 'Qasim', 'Lina', 'Bilal', 'Hana',
    'Faisal', 'Mona', 'Idris', 'Farah', 'Sami', 'Noor', 'Kamil', 'Inas',
  ],
  valdoria: [
    'Konrad', 'Elara', 'Viktor', 'Heidi', 'Dieter', 'Marta', 'Lukas', 'Katrina',
    'Anton', 'Petra', 'Stefan', 'Greta', 'Martin', 'Lottie', 'Ernst', 'Sonia',
    'Felix', 'Tessa', 'Werner', 'Britta', 'Jonas', 'Anja', 'Bruno', 'Eva',
    'Ralf', 'Sabine', 'Franz', 'Ilse', 'Otto', 'Clara', 'Hendrik', 'Vera',
  ],
};

const LAST_NAMES: Record<KingdomId, string[]> = {
  sylvana: ['Vance', 'Hale', 'Ashford', 'Mercer', 'Sterling', 'Fairfax', 'Beaumont', 'Alder', 'Crest', 'Whitaker', 'Rowan', 'bell'],
  frostvale: ['Stone', 'Halvors', 'Winterborn', 'Frostbeard', 'Krag', 'Nord', 'Skar', 'Berg', 'Voss', 'Holm', 'Rime', 'Lind'],
  solkhar: ['al-Zahir', 'Qasim', 'Mansour', 'Haddad', 'Khoury', 'Najar', 'Darwish', 'Saleh', 'Bakr', 'Farouk', 'Rami', 'Sabah'],
  valdoria: ['Thorn', 'Krauss', 'Brandt', 'Richter', 'Vogel', 'Weber', 'Schaefer', 'Bauer', 'Keller', 'Wolf', 'Neumann', 'Hart'],
};

const AMBIENT_TOPICS: Record<KingdomId, string[]> = {
  frostvale: [
    'The aurora shines brighter before the deep frost sets in.',
    'Star-iron shipments from Ironfrost are worth double in Aurelia this month.',
    'King Aldric refuses to lower the gate tariffs until the borders calm.',
    'Keep extra firewood stacked — wind is turning sharply from the glacial ridge.',
    'Did you hear a stranger asked about the lost Frozen Signet near the terrace?',
    'Two merchants argued over fur prices right inside the Winterspire hall.',
  ],
  solkhar: [
    'The afternoon bazaar opens once the heat haze breaks near the oasis.',
    'Saffron caravans from Duneport arrived safely ahead of the dust storm.',
    'Sultan Hakim rewards sharp traders, but never crosses a broken oath.',
    'Silk from Sunforge just fetched a fortune from Sylvanan nobles.',
    'Someone spotted old crate markings west of the dunes — could be the lost caravan.',
    'May the oasis wells run cool through the dry season.',
  ],
  valdoria: [
    'The aqueduct sentries spotted thunderheads rolling up the north gorge.',
    'Arch-Marshal Thorn doubled the garrison drills along Eaglecrest bridge.',
    'A smart traveler earns the Senate’s favor before claiming any city charter.',
    'Granite wagons from Ironridge are built to outlast a hundred winters.',
    'They say an old general’s blade still rests somewhere on the northern ridge.',
    'Discipline keeps our cliffs standing when kings squabble below.',
  ],
  sylvana: [
    'Golden wheat yields look strong across Goldwheat and Meadowbrook this season.',
    'High King Aurelian welcomes traders, nobles, and soldiers alike to court.',
    'Whispers claim a royal cipher vanished behind the southern lantern arch.',
    'River barges from Riverbend keep the capital markets humming day and night.',
    'With enough gold, influence, or might, even a freeman can wear a crown here.',
    'Look how calm the river valley stays before the evening rains arrive.',
  ],
};

export const NPC_LIST: NpcProfile[] = (() => {
  const npcs: NpcProfile[] = [];
  const rng = mulberry32(99007);

  const cloakPalette: Record<KingdomId, string[]> = {
    frostvale: ['#254c73', '#3b5870', '#5a6875', '#1d364d'],
    solkhar: ['#9a5b1e', '#b8762e', '#75411c', '#b59445'],
    valdoria: ['#2a5a4d', '#3e4f47', '#535e5c', '#243d36'],
    sylvana: ['#7a252d', '#2b476e', '#584434', '#8a6b30'],
  };

  const armorPalette = ['#4e545c', '#635342', '#394048', '#756852', '#2f3842'];
  const skinPalette = ['#e5c5a8', '#d4aa88', '#bf8c66', '#9b6b49', '#c99c79'];
  const hairPalette = ['#231c18', '#4f3524', '#8a623a', '#c9a66b', '#6d6964', '#161414'];

  const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const addNpc = (
    id: string,
    name: string,
    role: NpcRole,
    kingdomId: KingdomId,
    settlement: Settlement,
    offsetDist: number,
    angle: number,
    isImportant: boolean,
    greeting: string,
    personality: string,
    hiddenQuestId?: string
  ) => {
    const k = KINGDOMS[kingdomId];
    const moods: NpcProfile['mood'][] = ['warm', 'guarded', 'proud', 'scheming', 'weary', 'cheerful'];
    const lines = AMBIENT_TOPICS[kingdomId];
    npcs.push({
      id,
      name,
      role,
      kingdomId,
      settlementId: settlement.id,
      settlementName: settlement.name,
      homeX: settlement.x + Math.cos(angle) * offsetDist,
      homeZ: settlement.z + Math.sin(angle) * offsetDist,
      patrolRadius: isImportant ? 4.5 : 8.5,
      personality,
      mood: moods[Math.floor(rng() * moods.length)],
      loyalty: 45 + Math.floor(rng() * 50),
      wealth: role.includes('King') || role === 'Sultan' ? 9500 : role === 'Merchant Prince' ? 4200 : role === 'High Noble' ? 2800 : 80 + Math.floor(rng() * 600),
      age: 22 + Math.floor(rng() * 42),
      greeting,
      ambientLines: [
        lines[Math.floor(rng() * lines.length)],
        lines[Math.floor(rng() * lines.length)],
        `All roads lead to ${k.capitalName} when taxes shift.`,
      ],
      skinColor: kingdomId === 'solkhar' ? skinPalette[2 + Math.floor(rng() * 2)] : skinPalette[Math.floor(rng() * 3)],
      cloakColor: cloakPalette[kingdomId][Math.floor(rng() * cloakPalette[kingdomId].length)],
      armorColor: isImportant ? k.bannerColor : armorPalette[Math.floor(rng() * armorPalette.length)],
      hairColor: hairPalette[Math.floor(rng() * hairPalette.length)],
      hasHelm: role === 'Army General' || role === 'Guard Captain',
      isImportant,
      hiddenQuestId,
    });
  };

  // 1) 4 Rulers (right in each capital courtyard)
  addNpc(
    'npc_ruler_sylvana',
    'High King Aurelian IV',
    'High King',
    'sylvana',
    SETTLEMENTS[0],
    6,
    -0.8,
    true,
    'Welcome to Aurelia Prime, traveler. Prove your worth through trade, counsel, or steel — the realm rewards merit.',
    'Wise, measured, protective of parliamentary balance yet decisive against rebellion.',
    'hq_royal_cipher'
  );
  addNpc(
    'npc_ruler_frostvale',
    'King Aldric V',
    'King',
    'frostvale',
    SETTLEMENTS[1],
    6,
    -0.6,
    true,
    'You stand inside Winterspire Citadel. Only strong hearts endure the northern winds — state your purpose plainly.',
    'Stern, honorable, fiercely loyal to northern clans and wary of southern merchants.',
    'hq_frozen_signet'
  );
  addNpc(
    'npc_ruler_solkhar',
    'Sultan Hakim al-Zahir',
    'Sultan',
    'solkhar',
    SETTLEMENTS[2],
    6,
    0.5,
    true,
    'May the oasis shade your step. In Mirage Oasis, coin speaks swiftly — and wisdom speaks louder.',
    'Shrewd, hospitable, patron of astronomy and high-stakes caravan diplomacy.',
    'hq_mirage_oracle'
  );
  addNpc(
    'npc_ruler_valdoria',
    'Arch-Marshal Ingrid Thorn',
    'Arch-Marshal',
    'valdoria',
    SETTLEMENTS[3],
    6,
    0.7,
    true,
    'Skyreach Bastion endures because we prepare for storms before they break. Can you command discipline?',
    'Disciplined, direct, deeply respectful of soldiers and fair civic governors.',
    'hq_whispering_shrine'
  );

  // 2) 8 City Lords
  const cities = SETTLEMENTS.filter((s) => s.tier === 'city');
  cities.forEach((city, idx) => {
    const cleaned = city.lordName.replace(/^(Lord|Lady|Emir|Commander|Senator)\s+/, '');
    addNpc(
      `npc_lord_${city.id}`,
      cleaned,
      'City Lord',
      city.kingdomId,
      city,
      5,
      idx * 0.8,
      true,
      `You are in ${city.name}. We oversee ${city.population} souls and specialize in ${city.specialty.toLowerCase()}.`,
      'Pragmatic local governor balancing royal taxes, trade caravans, and garrison morale.'
    );
  });

  // 3) Key court figures in each capital (Merchant Prince, High Noble, Army General, Royal Scholar, Spymaster, Blacksmith, Tavern Keeper)
  const courtRoles: Array<{ role: NpcRole; personality: string; greet: string }> = [
    {
      role: 'High Noble',
      personality: 'Aristocratic, politically observant, values lineage and eloquent diplomacy.',
      greet: 'Word travels fast across court halls. Align yourself wisely with the parliamentary houses.',
    },
    {
      role: 'Merchant Prince',
      personality: 'Calculating, jovial when profiting, deeply informed on shortages and tariffs.',
      greet: 'Gold opens gates that armies cannot breach. Care to discuss a profitable trade route?',
    },
    {
      role: 'Army General',
      personality: 'Battle-hardened, direct, always weighing terrain, supply lines, and morale.',
      greet: 'Stand straight. If you wish to rise as a commander, show strength in the field.',
    },
    {
      role: 'Royal Scholar',
      personality: 'Curious, gentle-voiced, well-versed in ancient charters and lost relics.',
      greet: 'Old stone remembers secrets kings forget. Ask me about the hidden legends of this land.',
    },
    {
      role: 'Spymaster',
      personality: 'Quiet, enigmatic, speaks in careful hints and always knows who met last night.',
      greet: 'Keep your voice low. Even walls hold ears when four crowns vie for dominance.',
    },
    {
      role: 'Master Blacksmith',
      personality: 'Honest, proud of craft, pragmatic about iron quality and weather.',
      greet: 'Good steel survives both blizzard and sandstorm. What brings you to the forge?',
    },
    {
      role: 'Tavern Keeper',
      personality: 'Warm, gossipy, knows every caravan rumor and traveler passing through.',
      greet: 'Pull up a chair by the hearth! Travelers always drop juicy rumors here.',
    },
    {
      role: 'Caravan Master',
      personality: 'Weathered, vigilant, tracks mountain passes and storm seasons by instinct.',
      greet: 'The roads between capitals stay lively — and profitable if you dodge the storms.',
    },
  ];

  const capitals = SETTLEMENTS.filter((s) => s.tier === 'capital');
  capitals.forEach((cap, kIdx) => {
    courtRoles.forEach((cr, rIdx) => {
      const fNames = FIRST_NAMES[cap.kingdomId];
      const lNames = LAST_NAMES[cap.kingdomId];
      const name = `${fNames[(rIdx * 3 + kIdx * 2 + 5) % fNames.length]} ${capFirst(lNames[(rIdx * 2 + kIdx + 1) % lNames.length])}`;
      addNpc(
        `npc_court_${cap.kingdomId}_${rIdx}`,
        name,
        cr.role,
        cap.kingdomId,
        cap,
        10 + (rIdx % 3) * 4,
        (rIdx / courtRoles.length) * Math.PI * 2,
        true,
        cr.greet,
        cr.personality
      );
    });
  });

  // 4) Fill up to 220 total intelligent NPCs across capitals, cities, and walkable villages!
  const ambientRoles: NpcRole[] = [
    'Guard Captain',
    'High Noble',
    'Merchant Prince',
    'Caravan Master',
    'Artisan',
    'Master Blacksmith',
    'Tavern Keeper',
    'Village Elder',
    'Royal Scholar',
    'Citizen',
    'Citizen',
  ];

  const targetTotal = 220;
  let counter = 0;
  while (npcs.length < targetTotal) {
    const s = WALKABLE_SETTLEMENTS[counter % WALKABLE_SETTLEMENTS.length];
    const kId = s.kingdomId;
    const fNames = FIRST_NAMES[kId];
    const lNames = LAST_NAMES[kId];
    const name = `${fNames[(counter * 7 + 3) % fNames.length]} ${capFirst(lNames[(counter * 5 + 2) % lNames.length])}`;
    const role = ambientRoles[counter % ambientRoles.length];
    const ring = s.tier === 'capital' ? 12 + rng() * 12 : s.tier === 'city' ? 8 + rng() * 8 : 4 + rng() * 6;
    const angle = rng() * Math.PI * 2;
    const topics = AMBIENT_TOPICS[kId];
    addNpc(
      `npc_pop_${counter}`,
      name,
      role,
      kId,
      s,
      ring,
      angle,
      false,
      `${topics[counter % topics.length]} What brings you to ${s.name}?`,
      `Everyday resident of ${s.name}, knowledgeable about ${s.specialty.toLowerCase()} and local rumors.`
    );
    counter++;
  }

  return npcs;
})();
