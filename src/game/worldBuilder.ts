import * as THREE from 'three';
import {
  HIDDEN_QUESTS,
  KINGDOMS,
  WALKABLE_SETTLEMENTS,
  WORLD_HALF_SIZE,
  groundHeightAt,
} from './worldData';
import { ProceduralTexturePack } from './textures';
import { KingdomId, Settlement } from './types';

export interface WorldBuildResult {
  group: THREE.Group;
  questBeaconMeshes: Map<string, THREE.Mesh>;
  bannerMeshes: THREE.Mesh[];
  waterMesh: THREE.Mesh;
  dispose: () => void;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildOpenWorld(textures: ProceduralTexturePack, isSoftwareGl: boolean): WorldBuildResult {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const bannerMeshes: THREE.Mesh[] = [];
  const questBeaconMeshes = new Map<string, THREE.Mesh>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // ---- 1. CONTINUOUS BIOME TERRAIN ----
  const segments = isSoftwareGl ? 110 : 160;
  const terrainGeo = trackGeo(
    new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2, segments, segments)
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();
  const cFrost = new THREE.Color('#dbe6ef');
  const cFrostRock = new THREE.Color('#6f7b87');
  const cDesert = new THREE.Color('#d6b174');
  const cDesertRock = new THREE.Color('#a47344');
  const cValdoria = new THREE.Color('#536b55');
  const cValdoriaRock = new THREE.Color('#676d72');
  const cSylvana = new THREE.Color('#627d42');
  const cWheat = new THREE.Color('#bfa554');
  const cPlaza = new THREE.Color('#b6aa94');
  const cRoad = new THREE.Color('#9c8c72');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const kBlend = (val: number, e0: number, e1: number) => {
      const t = Math.max(0, Math.min(1, (val - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const wFrost = kBlend(18 - x, 0, 50) * kBlend(18 - z, 0, 50);
    const wSol = kBlend(18 - x, 0, 50) * kBlend(z + 18, 0, 50);
    const wVal = kBlend(x + 18, 0, 50) * kBlend(18 - z, 0, 50);
    const wSyl = kBlend(x + 18, 0, 50) * kBlend(z + 18, 0, 50);
    const wSum = wFrost + wSol + wVal + wSyl + 0.0001;

    const r = (cFrost.r * wFrost + cDesert.r * wSol + cValdoria.r * wVal + cSylvana.r * wSyl) / wSum;
    const g = (cFrost.g * wFrost + cDesert.g * wSol + cValdoria.g * wVal + cSylvana.g * wSyl) / wSum;
    const b = (cFrost.b * wFrost + cDesert.b * wSol + cValdoria.b * wVal + cSylvana.b * wSyl) / wSum;
    tmpColor.setRGB(r, g, b);

    // Golden wheat patches in Sylvana plains
    if (x > 30 && z > 30 && y < 4.5) {
      const patch = Math.sin(x * 0.1) * Math.cos(z * 0.08);
      if (patch > 0.35) tmpColor.lerp(cWheat, 0.55);
    }

    // Rock exposure on high ridges & mountain perimeters
    if (y > 12) {
      const rockAmt = kBlend(y, 12, 26);
      const rockCol = x < 0 && z < 0 ? cFrostRock : x < 0 ? cDesertRock : cValdoriaRock;
      tmpColor.lerp(rockCol, rockAmt * 0.72);
    }
    if (y > 30 && x < 20) {
      tmpColor.lerp(cFrost, 0.45);
    }

    // Flattened courtyard plaza tints around settlements
    for (let sIdx = 0; sIdx < WALKABLE_SETTLEMENTS.length; sIdx++) {
      const s = WALKABLE_SETTLEMENTS[sIdx];
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.radius) {
        tmpColor.lerp(cPlaza, (1 - d / s.radius) * 0.75);
      }
    }

    // Central Crossroads & cardinal royal roads
    const dCenter = Math.hypot(x, z);
    if (dCenter < 18) {
      tmpColor.lerp(cRoad, 0.8);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.groundDetail,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // ---- 2. WATER (Winding River + Oasis Springs) ----
  const waterGeo = trackGeo(new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#2e6f7a',
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.88,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  group.add(waterMesh);

  // Oasis shimmering pool inside Mirage Oasis courtyard
  const oasisPool = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(7.2, 28)),
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#26a0a6',
        roughness: 0.08,
        metalness: 0.12,
        clearcoat: 1.0,
      })
    )
  );
  oasisPool.rotation.x = -Math.PI / 2;
  oasisPool.position.set(KINGDOMS.solkhar.capitalX - 11, groundHeightAt(KINGDOMS.solkhar.capitalX - 11, KINGDOMS.solkhar.capitalZ + 7) + 0.08, KINGDOMS.solkhar.capitalZ + 7);
  group.add(oasisPool);

  // ---- 3. ROYAL ROADS CONNECTING CROSSROADS -> CAPITALS -> CITIES ----
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadColor,
      color: '#b8a88d',
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const buildRoad = (x1: number, z1: number, x2: number, z2: number, width: number) => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(8, Math.floor(dist / 6));
    const rGeo = trackGeo(new THREE.PlaneGeometry(width, dist, 1, steps));
    rGeo.rotateX(-Math.PI / 2);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    rGeo.rotateY(angle);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const attr = rGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      const wx = attr.getX(i) + midX;
      const wz = attr.getZ(i) + midZ;
      attr.setX(i, wx);
      attr.setZ(i, wz);
      attr.setY(i, groundHeightAt(wx, wz) + 0.07);
    }
    rGeo.computeVertexNormals();
    const road = new THREE.Mesh(rGeo, roadMat);
    road.receiveShadow = true;
    group.add(road);
  };

  buildRoad(0, 0, KINGDOMS.sylvana.capitalX, KINGDOMS.sylvana.capitalZ, 5.2);
  buildRoad(0, 0, KINGDOMS.frostvale.capitalX, KINGDOMS.frostvale.capitalZ, 4.8);
  buildRoad(0, 0, KINGDOMS.solkhar.capitalX, KINGDOMS.solkhar.capitalZ, 4.8);
  buildRoad(0, 0, KINGDOMS.valdoria.capitalX, KINGDOMS.valdoria.capitalZ, 4.8);

  // Roads between capitals & cities
  const caps = WALKABLE_SETTLEMENTS.filter((s) => s.tier === 'capital');
  const cities = WALKABLE_SETTLEMENTS.filter((s) => s.tier === 'city');
  cities.forEach((city) => {
    const cap = caps.find((c) => c.kingdomId === city.kingdomId);
    if (cap) buildRoad(cap.x, cap.z, city.x, city.z, 3.6);
  });

  // ---- 4. SHARED MATERIALS FOR COMPOSITE ARCHITECTURE ----
  const kMats: Record<
    KingdomId,
    { stone: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial; banner: THREE.MeshStandardMaterial }
  > = {
    frostvale: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.08, color: '#6b7582', roughness: 0.86 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ color: '#27384d', roughness: 0.65, metalness: 0.18 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#2b5f8f', roughness: 0.82, side: THREE.DoubleSide })),
    },
    solkhar: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.06, color: '#dfc092', roughness: 0.82 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ color: '#d49a3c', roughness: 0.42, metalness: 0.35 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#b8681f', roughness: 0.82, side: THREE.DoubleSide })),
    },
    valdoria: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.09, color: '#838b91', roughness: 0.88 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ color: '#394f47', roughness: 0.68, metalness: 0.14 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#2f6d59', roughness: 0.82, side: THREE.DoubleSide })),
    },
    sylvana: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.05, color: '#dcd5c6', roughness: 0.78 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ color: '#7a3c30', roughness: 0.68, metalness: 0.1 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#8a2b34', roughness: 0.82, side: THREE.DoubleSide })),
    },
  };

  const timberMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, roughness: 0.88 }));
  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ffdf9e', emissive: '#e69b3a', emissiveIntensity: 0.9, roughness: 0.2 })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d9ad52', metalness: 0.82, roughness: 0.28 })
  );

  // Helper: composite royal banner on pole
  const addBanner = (x: number, z: number, kId: KingdomId, height = 6.5) => {
    const y = groundHeightAt(x, z);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, height, 6)), timberMat);
    pole.position.set(x, y + height / 2, z);
    pole.castShadow = true;
    const flag = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 3.0, 2, 3)), kMats[kId].banner);
    flag.position.set(x + 1.08, y + height - 1.6, z);
    bannerMeshes.push(flag);
    group.add(pole, flag);
  };

  // Helper: composite medieval house / manor
  const addHouse = (x: number, z: number, kId: KingdomId, scale = 1, yaw = 0) => {
    const y = groundHeightAt(x, z);
    const house = new THREE.Group();
    house.position.set(x, y, z);
    house.rotation.y = yaw;
    const m = kMats[kId];

    // Base stone plinth
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4 * scale, 0.65 * scale, 5.2 * scale)), m.stone);
    plinth.position.y = 0.32 * scale;
    plinth.receiveShadow = true;
    house.add(plinth);

    // Main wall body
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0 * scale, 3.1 * scale, 4.8 * scale)), m.stone);
    wall.position.y = 2.0 * scale;
    wall.castShadow = true;
    wall.receiveShadow = true;
    house.add(wall);

    // Timber door
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95 * scale, 1.8 * scale, 0.15 * scale)), timberMat);
    door.position.set(0, 1.2 * scale, 2.42 * scale);
    house.add(door);

    // Glowing warm windows
    const winL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65 * scale, 0.72 * scale, 0.12 * scale)), windowGlowMat);
    winL.position.set(-1.15 * scale, 2.2 * scale, 2.42 * scale);
    const winR = winL.clone();
    winR.position.x = 1.15 * scale;
    house.add(winL, winR);

    // Biome-specific roof (domed in Solkhar, steep pitched elsewhere)
    if (kId === 'solkhar') {
      const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.25 * scale, 0.45 * scale, 5.05 * scale)), m.stone);
      parapet.position.y = 3.7 * scale;
      house.add(parapet);
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.55 * scale, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)), m.roof);
      dome.position.y = 3.65 * scale;
      dome.castShadow = true;
      house.add(dome);
    } else {
      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.85 * scale, 2.8 * scale, 4)), m.roof);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.9 * scale;
      roof.castShadow = true;
      house.add(roof);
      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6 * scale, 1.6 * scale, 0.6 * scale)), m.stone);
      chimney.position.set(1.2 * scale, 4.9 * scale, -1.0 * scale);
      house.add(chimney);
    }
    group.add(house);
  };

  // Helper: Monumental Keep / Citadel / Lord Manor
  const addCitadel = (s: Settlement) => {
    const x = s.x;
    const z = s.z - 12;
    const y = groundHeightAt(x, z);
    const kId = s.kingdomId;
    const m = kMats[kId];
    const citadel = new THREE.Group();
    citadel.position.set(x, y, z);

    const isCap = s.tier === 'capital';
    const sc = isCap ? 1.35 : 0.72;

    // Stepped stone foundation
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16 * sc, 2.2 * sc, 13 * sc)), m.stone);
    base.position.y = 1.0 * sc;
    base.receiveShadow = true;
    citadel.add(base);

    // Central keep
    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11 * sc, 10.5 * sc, 9.2 * sc)), m.stone);
    keep.position.y = 6.2 * sc;
    keep.castShadow = true;
    keep.receiveShadow = true;
    citadel.add(keep);

    // Grand arch doorway + glowing hall windows
    const gate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2 * sc, 4.4 * sc, 0.4 * sc)), timberMat);
    gate.position.set(0, 3.2 * sc, 4.7 * sc);
    citadel.add(gate);

    for (let i = -1; i <= 1; i++) {
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1 * sc, 2.1 * sc, 0.2 * sc)), windowGlowMat);
      win.position.set(i * 3.0 * sc, 8.2 * sc, 4.65 * sc);
      citadel.add(win);
    }

    // 4 Corner Towers
    const towerOffsets: Array<[number, number]> = [
      [-6.2, -4.6],
      [6.2, -4.6],
      [-6.2, 4.6],
      [6.2, 4.6],
    ];
    towerOffsets.forEach(([ox, oz]) => {
      const h = isCap ? 15.5 : 10.5;
      const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.8 * sc, 2.15 * sc, h * sc, 10)), m.stone);
      tower.position.set(ox * sc, (h * 0.5) * sc, oz * sc);
      tower.castShadow = true;
      citadel.add(tower);

      const cap =
        kId === 'solkhar'
          ? new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.95 * sc, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), m.roof)
          : new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.35 * sc, 4.6 * sc, 10)), m.roof);
      cap.position.set(ox * sc, (h + (kId === 'solkhar' ? 0 : 2.1)) * sc, oz * sc);
      cap.castShadow = true;
      citadel.add(cap);
    });

    // Central high spire / grand dome
    if (kId === 'solkhar') {
      const grandDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(4.4 * sc, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), m.roof);
      grandDome.position.y = 11.4 * sc;
      citadel.add(grandDome);
      const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45 * sc, 2.8 * sc, 6)), goldTrimMat);
      finial.position.y = 16.5 * sc;
      citadel.add(finial);
    } else {
      const upperSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4 * sc, 3.0 * sc, 8.2 * sc, 8)), m.stone);
      upperSpire.position.y = 14.5 * sc;
      upperSpire.castShadow = true;
      citadel.add(upperSpire);
      const spireRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2 * sc, 7.6 * sc, 8)), m.roof);
      spireRoof.position.y = 22.0 * sc;
      spireRoof.castShadow = true;
      citadel.add(spireRoof);
      const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.55 * sc)), goldTrimMat);
      finial.position.y = 26.2 * sc;
      citadel.add(finial);
    }

    // Perimeter defensive walls on capitals
    if (isCap) {
      const wallPositions: Array<[number, number, number, number]> = [
        [-22, 10, 1.8, 32],
        [22, 10, 1.8, 32],
        [-13, 26, 18, 1.8],
        [13, 26, 18, 1.8],
      ];
      wallPositions.forEach(([wx, wz, ww, wd]) => {
        const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 5.2, wd)), m.stone);
        const gy = groundHeightAt(s.x + wx, s.z + wz);
        w.position.set(s.x + wx, gy + 2.4, s.z + wz);
        w.castShadow = true;
        w.receiveShadow = true;
        group.add(w);
      });
      // Banners flanking entrance gate
      addBanner(s.x - 5.2, s.z + 26, kId, 7.6);
      addBanner(s.x + 5.2, s.z + 26, kId, 7.6);
    }

    group.add(citadel);
  };

  // Build every walkable Capital, City, and Village!
  const rng = seededRand(123456);
  WALKABLE_SETTLEMENTS.forEach((s) => {
    if (s.tier === 'capital' || s.tier === 'city') {
      addCitadel(s);
    } else {
      // Village Elder hall / center well
      const wy = groundHeightAt(s.x, s.z);
      const wellBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.25, 0.9, 10)), kMats[s.kingdomId].stone);
      wellBase.position.set(s.x, wy + 0.45, s.z);
      wellBase.castShadow = true;
      group.add(wellBase);
      addBanner(s.x + 2.6, s.z + 2.6, s.kingdomId, 5.2);
    }

    const houseCount = s.tier === 'capital' ? 12 : s.tier === 'city' ? 7 : 4;
    for (let i = 0; i < houseCount; i++) {
      const ang = (i / houseCount) * Math.PI * 1.45 - Math.PI * 0.22;
      const dist = (s.tier === 'capital' ? 16 : s.tier === 'city' ? 11.5 : 7.5) + (i % 2) * 3.8;
      const hx = s.x + Math.cos(ang) * dist;
      const hz = s.z + Math.sin(ang) * dist * 0.85;
      addHouse(hx, hz, s.kingdomId, 0.8 + (rng() * 0.35), Math.atan2(s.x - hx, s.z - hz));
    }

    // Warm plaza lanterns
    const lanternCount = s.tier === 'capital' ? 6 : 3;
    for (let i = 0; i < lanternCount; i++) {
      const la = (i / lanternCount) * Math.PI * 2;
      const lx = s.x + Math.cos(la) * 8.2;
      const lz = s.z + Math.sin(la) * 8.2;
      const ly = groundHeightAt(lx, lz);
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 2.8, 6)), timberMat);
      post.position.set(lx, ly + 1.4, lz);
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 8, 8)), windowGlowMat);
      orb.position.set(lx, ly + 2.85, lz);
      group.add(post, orb);
    }
  });

  // ---- 5. CENTRAL CROSSROADS MONUMENT (0, 0) ----
  const cY = groundHeightAt(0, 0);
  const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.5, 7.6, 0.7, 16)), kMats.sylvana.stone);
  dais.position.set(0, cY + 0.35, 0);
  dais.receiveShadow = true;
  group.add(dais);
  const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 1.35, 7.8, 4)), kMats.valdoria.stone);
  obelisk.position.set(0, cY + 4.3, 0);
  obelisk.rotation.y = Math.PI / 4;
  obelisk.castShadow = true;
  const crownOrb = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.7)),
    goldTrimMat
  );
  crownOrb.position.set(0, cY + 9.0, 0);
  group.add(obelisk, crownOrb);

  (['frostvale', 'solkhar', 'valdoria', 'sylvana'] as KingdomId[]).forEach((kId, idx) => {
    const a = idx * (Math.PI / 2) + Math.PI / 4;
    addBanner(Math.cos(a) * 6.2, Math.sin(a) * 6.2, kId, 5.4);
  });

  // ---- 6. INSTANCED FOLIAGE & BOULDERS (High-Perf Realism!) ----
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6));
  const pineCrownGeo = trackGeo(new THREE.ConeGeometry(1.75, 5.2, 7));
  const oakCrownGeo = trackGeo(new THREE.DodecahedronGeometry(1.9, 1));
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.4, 0));

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3a2a', roughness: 0.92 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
  const oakMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#84847f', roughness: 0.94 }));

  const maxTrees = isSoftwareGl ? 220 : 380;
  const pineMatrices: THREE.Matrix4[] = [];
  const pineColors: THREE.Color[] = [];
  const oakMatrices: THREE.Matrix4[] = [];
  const oakColors: THREE.Color[] = [];
  const trunkMatrices: THREE.Matrix4[] = [];
  const rockMatrices: THREE.Matrix4[] = [];

  const dummy = new THREE.Object3D();
  const isClearOfSettlements = (x: number, z: number, minPad: number) => {
    if (Math.hypot(x, z) < 22) return false;
    for (let i = 0; i < WALKABLE_SETTLEMENTS.length; i++) {
      const s = WALKABLE_SETTLEMENTS[i];
      if (Math.hypot(x - s.x, z - s.z) < s.radius + minPad) return false;
    }
    return true;
  };

  for (let i = 0; i < maxTrees; i++) {
    const x = (rng() * 2 - 1) * 212;
    const z = (rng() * 2 - 1) * 212;
    if (!isClearOfSettlements(x, z, 4)) continue;
    const y = groundHeightAt(x, z);
    if (y < 0.2 || y > 24) continue;

    const scale = 0.8 + rng() * 0.72;
    dummy.position.set(x, y + 1.0 * scale, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    if (x < 0 && z > 0) {
      // Sparse desert palms only near oasis or water
      if (Math.hypot(x - KINGDOMS.solkhar.capitalX, z - KINGDOMS.solkhar.capitalZ) > 38) continue;
      trunkMatrices.push(dummy.matrix.clone());
      dummy.position.y = y + 2.8 * scale;
      dummy.scale.set(scale * 1.15, scale * 0.45, scale * 1.15);
      dummy.updateMatrix();
      oakMatrices.push(dummy.matrix.clone());
      oakColors.push(new THREE.Color().setHSL(0.28 + rng() * 0.04, 0.42, 0.34));
    } else if (z < 0) {
      // Pines for Frostvale & Valdoria
      trunkMatrices.push(dummy.matrix.clone());
      dummy.position.y = y + 4.1 * scale;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      pineMatrices.push(dummy.matrix.clone());
      const snowDust = x < 0 ? 0.16 : 0;
      pineColors.push(new THREE.Color().setHSL(0.36 + rng() * 0.04, 0.32 - snowDust * 0.6, 0.24 + rng() * 0.08 + snowDust));
    } else {
      // Leafy oaks for Sylvana
      trunkMatrices.push(dummy.matrix.clone());
      dummy.position.y = y + 3.2 * scale;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      oakMatrices.push(dummy.matrix.clone());
      oakColors.push(new THREE.Color().setHSL(0.22 + rng() * 0.09, 0.44, 0.30 + rng() * 0.1));
    }
  }

  for (let i = 0; i < (isSoftwareGl ? 65 : 120); i++) {
    const x = (rng() * 2 - 1) * 218;
    const z = (rng() * 2 - 1) * 218;
    if (!isClearOfSettlements(x, z, 6)) continue;
    const y = groundHeightAt(x, z);
    if (y < 0.0) continue;
    const sc = 0.6 + rng() * 2.1;
    dummy.position.set(x, y + sc * 0.32, z);
    dummy.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc);
    dummy.updateMatrix();
    rockMatrices.push(dummy.matrix.clone());
  }

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    tints?: THREE.Color[],
    castShadow = true
  ) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      if (tints && tints[i]) mesh.setColorAt(i, tints[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  addInstanced(trunkGeo, trunkMat, trunkMatrices, undefined, true);
  addInstanced(pineCrownGeo, pineMat, pineMatrices, pineColors, true);
  addInstanced(oakCrownGeo, oakMat, oakMatrices, oakColors, true);
  addInstanced(rockGeo, rockMat, rockMatrices, undefined, false);

  // ---- 7. HIDDEN QUEST SUBTLE SHIMMERING RELIC BEACONS ----
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2ca63',
      emissive: '#e09d2c',
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.85,
    })
  );
  HIDDEN_QUESTS.forEach((hq) => {
    const gy = groundHeightAt(hq.triggerX, hq.triggerZ);
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 1.1, 6)), kMats[hq.kingdomId].stone);
    pedestal.position.set(hq.triggerX, gy + 0.55, hq.triggerZ);
    group.add(pedestal);
    const relic = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.48)), beaconMat);
    relic.position.set(hq.triggerX, gy + 2.0, hq.triggerZ);
    group.add(relic);
    questBeaconMeshes.set(hq.id, relic);
  });

  return {
    group,
    questBeaconMeshes,
    bannerMeshes,
    waterMesh,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
