import * as THREE from 'three';
import {
  HIDDEN_QUESTS,
  KINGDOMS,
  WALKABLE_SETTLEMENTS,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
  groundHeightAt,
  riverCenterX,
} from './worldData';
import { ProceduralTexturePack } from './textures';
import { KingdomId, Settlement, WorldStation } from './types';

export interface SkyUniforms {
  uTopColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uTime: { value: number };
  uCloudOpacity: { value: number };
}

export interface WindUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
  uWindDir: { value: THREE.Vector2 };
}

export interface WaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uDeepColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uWindStrength: { value: number };
}

export interface InteractiveDoor {
  id: string;
  label: string;
  pivot: THREE.Group;
  shutterL?: THREE.Group;
  shutterR?: THREE.Group;
  interiorGlow?: THREE.MeshStandardMaterial;
  worldX: number;
  worldY: number;
  worldZ: number;
  isOpen: boolean;
  angle: number;
  targetAngle: number;
}

export interface SmokeWisp {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export interface FireFlame {
  group: THREE.Group;
  light?: THREE.PointLight;
  phase: number;
}

export interface WildlifeActor {
  id: string;
  kind: 'deer';
  group: THREE.Group;
  legs: THREE.Mesh[];
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  wait: number;
  alive: boolean;
  respawnTimer: number;
  phase: number;
}

export interface WorldBuildResult {
  group: THREE.Group;
  questBeaconMeshes: Map<string, THREE.Mesh>;
  bannerMeshes: THREE.Mesh[];
  waterMesh: THREE.Mesh;
  waterUniforms: WaterUniforms;
  skyMesh: THREE.Mesh;
  skyUniforms: SkyUniforms;
  windUniforms: WindUniforms;
  windowGlowMat: THREE.MeshStandardMaterial;
  doors: InteractiveDoor[];
  stations: WorldStation[];
  smokeWisps: SmokeWisp[];
  fireFlames: FireFlame[];
  wildlife: WildlifeActor[];
  fishMeshes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }>;
  windmillBlades: THREE.Group[];
  dispose: () => void;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function applyWindShader(
  mat: THREE.MeshStandardMaterial,
  windUniforms: WindUniforms,
  swayScale: number,
  heightBias = 0.0
) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uWindDir = windUniforms.uWindDir;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\nuniform vec2 uWindDir;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 _wInst = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _wInst = instanceMatrix * _wInst;
        #endif
        float _hFac = max(0.0, position.y + ${heightBias.toFixed(2)});
        float _phase = _wInst.x * 0.17 + _wInst.z * 0.13 + uTime * (1.7 + uWindStrength * 1.4);
        float _gust = sin(_phase) * 0.65 + sin(_phase * 2.1 + 1.3) * 0.35;
        float _amp = ${swayScale.toFixed(3)} * (0.28 + uWindStrength * 0.95) * _hFac;
        transformed.x += uWindDir.x * _gust * _amp;
        transformed.z += uWindDir.y * _gust * _amp;
        `
      );
  };
  mat.customProgramCacheKey = () => `wind_${swayScale.toFixed(3)}_${heightBias.toFixed(2)}`;
}

export function buildOpenWorld(textures: ProceduralTexturePack, isSoftwareGl: boolean): WorldBuildResult {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const bannerMeshes: THREE.Mesh[] = [];
  const questBeaconMeshes = new Map<string, THREE.Mesh>();
  const doors: InteractiveDoor[] = [];
  const stations: WorldStation[] = [];
  const smokeWisps: SmokeWisp[] = [];
  const fireFlames: FireFlame[] = [];
  const wildlife: WildlifeActor[] = [];
  const fishMeshes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  const windmillBlades: THREE.Group[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Shared live wind uniforms driving trees, grass, crops, banners & water ripples
  const windUniforms: WindUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.42 },
    uWindDir: { value: new THREE.Vector2(0.82, 0.57).normalize() },
  };

  // ---- 0. ATMOSPHERIC SKY DOME WITH SUN DISK & DRIFTING CLOUDS ----
  const skyUniforms: SkyUniforms = {
    uTopColor: { value: new THREE.Color('#2c66a6') },
    uHorizonColor: { value: new THREE.Color('#c8d9e6') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.35).normalize() },
    uSunColor: { value: new THREE.Color('#fff2cc') },
    uTime: { value: 0 },
    uCloudOpacity: { value: 0.42 },
  };
  const skyGeo = trackGeo(new THREE.SphereGeometry(390, 32, 20));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        uniform float uCloudOpacity;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.58));

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float sunHalo = pow(sunDot, 12.0) * 0.45;
          float sunDisk = smoothstep(0.9965, 0.9985, sunDot) * 1.45;
          sky += uSunColor * (sunHalo + sunDisk);

          if (dir.y > 0.03) {
            vec2 cuv = dir.xz / (dir.y + 0.16) * 1.55 + vec2(uTime * 0.016, uTime * 0.008);
            float cl = fbm(cuv);
            float mask = smoothstep(0.45, 0.78, cl) * smoothstep(0.03, 0.24, dir.y);
            vec3 cloudCol = mix(vec3(0.96, 0.97, 1.0), uSunColor, pow(sunDot, 3.0) * 0.35 + 0.15);
            sky = mix(sky, cloudCol, mask * uCloudOpacity);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    })
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // ---- 1. CONTINUOUS BIOME TERRAIN ----
  const segments = isSoftwareGl ? 115 : 176;
  const terrainGeo = trackGeo(
    new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2, segments, segments)
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();
  const cFrost = new THREE.Color('#dde8f0');
  const cFrostRock = new THREE.Color('#667483');
  const cDesert = new THREE.Color('#d9b16c');
  const cDesertRock = new THREE.Color('#9f6c3c');
  const cValdoria = new THREE.Color('#47664c');
  const cValdoriaRock = new THREE.Color('#5f676e');
  const cSylvana = new THREE.Color('#527a36');
  const cSylvanaDark = new THREE.Color('#3a5b26');
  const cWheat = new THREE.Color('#c9aa4b');
  const cBankSand = new THREE.Color('#b69e76');
  const cPlaza = new THREE.Color('#b8aa90');
  const cRoad = new THREE.Color('#9a896e');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const kBlend = (val: number, e0: number, e1: number) => {
      const t = Math.max(0, Math.min(1, (val - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const wFrost = kBlend(18 - x, 0, 52) * kBlend(18 - z, 0, 52);
    const wSol = kBlend(18 - x, 0, 52) * kBlend(z + 18, 0, 52);
    const wVal = kBlend(x + 18, 0, 52) * kBlend(18 - z, 0, 52);
    const wSyl = kBlend(x + 18, 0, 52) * kBlend(z + 18, 0, 52);
    const wSum = wFrost + wSol + wVal + wSyl + 0.0001;

    const r = (cFrost.r * wFrost + cDesert.r * wSol + cValdoria.r * wVal + cSylvana.r * wSyl) / wSum;
    const g = (cFrost.g * wFrost + cDesert.g * wSol + cValdoria.g * wVal + cSylvana.g * wSyl) / wSum;
    const b = (cFrost.b * wFrost + cDesert.b * wSol + cValdoria.b * wVal + cSylvana.b * wSyl) / wSum;
    tmpColor.setRGB(r, g, b);

    const mottle = Math.sin(x * 0.09 + Math.cos(z * 0.07)) * Math.cos(z * 0.11);
    if (x > 20 && z > 20 && y < 5.5) {
      if (mottle > 0.32) tmpColor.lerp(cWheat, 0.52);
      else if (mottle < -0.25) tmpColor.lerp(cSylvanaDark, 0.35);
    }

    // Wet sandy pebble riverbanks near WATER_LEVEL
    if (y < WATER_LEVEL + 0.95) {
      const bankAmt = 1 - kBlend(y, WATER_LEVEL - 0.6, WATER_LEVEL + 0.95);
      tmpColor.lerp(cBankSand, bankAmt * 0.85);
    }

    if (y > 10.5) {
      const rockAmt = kBlend(y, 10.5, 25);
      const rockCol = x < 0 && z < 0 ? cFrostRock : x < 0 ? cDesertRock : cValdoriaRock;
      tmpColor.lerp(rockCol, rockAmt * 0.78);
    }
    if (y > 28 && x < 24) {
      tmpColor.lerp(cFrost, 0.52);
    }

    for (let sIdx = 0; sIdx < WALKABLE_SETTLEMENTS.length; sIdx++) {
      const s = WALKABLE_SETTLEMENTS[sIdx];
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.radius) {
        tmpColor.lerp(cPlaza, (1 - d / s.radius) * 0.78);
      }
    }

    if (Math.hypot(x, z) < 18) {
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
      bumpMap: textures.groundBump,
      bumpScale: 0.28,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // ---- 2. ANIMATED FLOWING RIVER & WATER SHADER ----
  const waterUniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.35).normalize() },
    uSunColor: { value: new THREE.Color('#fff2cc') },
    uDeepColor: { value: new THREE.Color('#134e5e') },
    uShallowColor: { value: new THREE.Color('#2d95a6') },
    uWindStrength: { value: 0.42 },
  };
  const waterSeg = isSoftwareGl ? 42 : 78;
  const waterGeo = trackGeo(new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2, waterSeg, waterSeg));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: waterUniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWindStrength;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 p = position;
          float flow = uTime * (1.5 + uWindStrength * 1.1);
          float w1 = sin(p.x * 0.24 + flow * 0.7 + cos(p.z * 0.16) * 1.4);
          float w2 = cos(p.z * 0.31 - flow * 1.25 + sin(p.x * 0.19));
          float wave = (w1 * 0.55 + w2 * 0.45) * (0.065 + uWindStrength * 0.09);
          p.y += wave;
          vWave = wave;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform float uWindStrength;
        varying vec3 vWorldPos;
        varying float vWave;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          // Animated river current flowing along +Z with gentle ripples
          vec2 uv1 = vWorldPos.xz * 0.28 + vec2(0.0, -uTime * 0.85);
          vec2 uv2 = vWorldPos.xz * 0.46 + vec2(uTime * 0.22, -uTime * 1.15);
          float r1 = noise(uv1);
          float r2 = noise(uv2);
          float ripple = (r1 * 0.6 + r2 * 0.4);

          vec3 N = normalize(vec3((r1 - 0.5) * 0.34, 1.0, (r2 - 0.5) * 0.34));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);

          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          float spec = pow(max(dot(N, H), 0.0), 64.0) * 1.35;

          // River centerline foam & white current streaks
          float rcx = sin(vWorldPos.z * 0.025) * 18.0 + 18.0;
          float distCenter = abs(vWorldPos.x - rcx);
          float foamBand = smoothstep(7.5, 11.8, distCenter) * smoothstep(0.45, 0.72, ripple);
          float streak = smoothstep(0.76, 0.92, r2) * (0.28 + uWindStrength * 0.22);

          vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(ripple * 0.65 + vWave * 2.5 + 0.15, 0.0, 1.0));
          vec3 skyRefl = mix(vec3(0.55, 0.75, 0.9), uSunColor, 0.22);
          waterCol = mix(waterCol, skyRefl, fresnel * 0.58);
          waterCol += uSunColor * spec;
          waterCol = mix(waterCol, vec3(0.92, 0.97, 1.0), clamp(foamBand * 0.55 + streak, 0.0, 0.7));

          gl_FragColor = vec4(waterCol, 0.84 + fresnel * 0.12);
        }
      `,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  group.add(waterMesh);

  // Shimmering oasis pool inside Mirage Oasis courtyard
  const oasisPool = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(7.2, 32)), waterMat);
  oasisPool.rotation.x = -Math.PI / 2;
  oasisPool.position.set(
    KINGDOMS.solkhar.capitalX - 11,
    groundHeightAt(KINGDOMS.solkhar.capitalX - 11, KINGDOMS.solkhar.capitalZ + 7) + 0.09,
    KINGDOMS.solkhar.capitalZ + 7
  );
  group.add(oasisPool);

  // ---- 3. ROYAL COBBLESTONE ROADS ----
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadColor,
      bumpMap: textures.roadBump,
      bumpScale: 0.14,
      color: '#c4b49a',
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const buildRoad = (x1: number, z1: number, x2: number, z2: number, width: number) => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(10, Math.floor(dist / 5));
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
      attr.setY(i, groundHeightAt(wx, wz) + 0.075);
    }
    rGeo.computeVertexNormals();
    const road = new THREE.Mesh(rGeo, roadMat);
    road.receiveShadow = true;
    group.add(road);
  };

  buildRoad(0, 0, KINGDOMS.sylvana.capitalX, KINGDOMS.sylvana.capitalZ, 5.4);
  buildRoad(0, 0, KINGDOMS.frostvale.capitalX, KINGDOMS.frostvale.capitalZ, 5.0);
  buildRoad(0, 0, KINGDOMS.solkhar.capitalX, KINGDOMS.solkhar.capitalZ, 5.0);
  buildRoad(0, 0, KINGDOMS.valdoria.capitalX, KINGDOMS.valdoria.capitalZ, 5.0);

  const caps = WALKABLE_SETTLEMENTS.filter((s) => s.tier === 'capital');
  const cities = WALKABLE_SETTLEMENTS.filter((s) => s.tier === 'city');
  cities.forEach((city) => {
    const cap = caps.find((c) => c.kingdomId === city.kingdomId);
    if (cap) buildRoad(cap.x, cap.z, city.x, city.z, 3.8);
  });

  // ---- 4. SHARED PBR MATERIALS FOR ULTRA-REALISTIC ARCHITECTURE ----
  const kMats: Record<
    KingdomId,
    {
      stone: THREE.MeshStandardMaterial;
      plaster: THREE.MeshStandardMaterial;
      roof: THREE.MeshStandardMaterial;
      banner: THREE.MeshStandardMaterial;
      shutter: THREE.MeshStandardMaterial;
    }
  > = {
    frostvale: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.16, color: '#788494', roughness: 0.84 })),
      plaster: trackMat(new THREE.MeshStandardMaterial({ map: textures.plasterColor, bumpMap: textures.plasterBump, bumpScale: 0.1, color: '#cbd6e2', roughness: 0.88 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ map: textures.roofColor, bumpMap: textures.roofBump, bumpScale: 0.15, color: '#38516b', roughness: 0.54, metalness: 0.18 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#2b5f8f', roughness: 0.84, side: THREE.DoubleSide })),
      shutter: trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.08, color: '#2c4662', roughness: 0.72 })),
    },
    solkhar: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.14, color: '#e2c291', roughness: 0.82 })),
      plaster: trackMat(new THREE.MeshStandardMaterial({ map: textures.plasterColor, bumpMap: textures.plasterBump, bumpScale: 0.09, color: '#edd4ab', roughness: 0.86 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ map: textures.roofColor, bumpMap: textures.roofBump, bumpScale: 0.1, color: '#d89b32', roughness: 0.34, metalness: 0.44 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#b8681f', roughness: 0.84, side: THREE.DoubleSide })),
      shutter: trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.08, color: '#754b25', roughness: 0.72 })),
    },
    valdoria: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.16, color: '#8a9299', roughness: 0.86 })),
      plaster: trackMat(new THREE.MeshStandardMaterial({ map: textures.plasterColor, bumpMap: textures.plasterBump, bumpScale: 0.1, color: '#d7dfd9', roughness: 0.88 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ map: textures.roofColor, bumpMap: textures.roofBump, bumpScale: 0.15, color: '#39574c', roughness: 0.58, metalness: 0.14 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#2f6d59', roughness: 0.84, side: THREE.DoubleSide })),
      shutter: trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.08, color: '#2b473d', roughness: 0.72 })),
    },
    sylvana: {
      stone: trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, bumpMap: textures.stoneBump, bumpScale: 0.14, color: '#d8d0c0', roughness: 0.8 })),
      plaster: trackMat(new THREE.MeshStandardMaterial({ map: textures.plasterColor, bumpMap: textures.plasterBump, bumpScale: 0.1, color: '#ede3cf', roughness: 0.86 })),
      roof: trackMat(new THREE.MeshStandardMaterial({ map: textures.roofColor, bumpMap: textures.roofBump, bumpScale: 0.16, color: '#8c3f2e', roughness: 0.6, metalness: 0.08 })),
      banner: trackMat(new THREE.MeshStandardMaterial({ color: '#8a2b34', roughness: 0.84, side: THREE.DoubleSide })),
      shutter: trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.08, color: '#613025', roughness: 0.72 })),
    },
  };

  const timberMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.12, roughness: 0.86 })
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#272a30', roughness: 0.4, metalness: 0.85 })
  );
  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe8b8',
      emissive: '#eb9e34',
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.18,
    })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#e2b855', metalness: 0.9, roughness: 0.22, clearcoat: 0.35 })
  );
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.awningColor, roughness: 0.88, side: THREE.DoubleSide })
  );
  const emberMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ff702e', emissive: '#ff4800', emissiveIntensity: 1.9, roughness: 0.4 })
  );
  const smokeMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#d7dbe0', transparent: true, opacity: 0.26, depthWrite: false })
  );
  const flowerBoxMat = trackMat(new THREE.MeshStandardMaterial({ color: '#456b2e', roughness: 0.9 }));
  const blossomMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e0646e', roughness: 0.7 }));
  const royalBannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.royalBannerColor,
      roughness: 0.78,
      metalness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const royalBlueSpireMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roofColor,
      bumpMap: textures.roofBump,
      bumpScale: 0.14,
      color: '#264ea0',
      roughness: 0.44,
      metalness: 0.22,
    })
  );
  const redCarpetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#9c2228', roughness: 0.9, metalness: 0.04 })
  );
  const creamStuccoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plasterColor,
      bumpMap: textures.plasterBump,
      bumpScale: 0.06,
      color: '#ebe3d4',
      roughness: 0.82,
    })
  );
  const whitewashMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.9 })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roofColor,
      bumpMap: textures.roofBump,
      bumpScale: 0.15,
      color: '#b85a37',
      roughness: 0.62,
    })
  );
  const warmShingleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roofColor,
      bumpMap: textures.roofBump,
      bumpScale: 0.18,
      color: '#7a5234',
      roughness: 0.76,
    })
  );
  const hayMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d4ab48', roughness: 0.96 }));
  const hedgeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#395e2d', roughness: 0.9 }));
  const darkGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#2b3a4a',
      roughness: 0.16,
      metalness: 0.45,
      emissive: '#382a1a',
      emissiveIntensity: 0.22,
    })
  );

  // Reusable gable triangle roof geometry generator
  const gableCache = new Map<string, THREE.BufferGeometry>();
  const getGableGeo = (w: number, h: number, depth: number) => {
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${depth.toFixed(2)}`;
    const existing = gableCache.get(key);
    if (existing) return existing;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const g = trackGeo(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
    g.translate(0, 0, -depth / 2);
    gableCache.set(key, g);
    return g;
  };

  // Helper: rising chimney smoke wisps driven by wind
  const addSmokeStack = (wx: number, wy: number, wz: number, count = 3) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28 + i * 0.14, 7, 6)), smokeMat);
      m.position.set(wx, wy + i * 0.9, wz);
      group.add(m);
      smokeWisps.push({
        mesh: m,
        baseX: wx,
        baseY: wy,
        baseZ: wz,
        phase: Math.random() * 10 + i * 2.4,
        speed: 0.55 + Math.random() * 0.25,
      });
    }
  };

  // Helper: recessed mullioned window with hinged shutters, stone sill & flower box
  const addWindow = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    ry: number,
    w: number,
    h: number,
    kId: KingdomId,
    withFlowers = false
  ) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = ry;
    const recess = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.14)), timberMat);
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.16)), windowGlowMat);
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, h, 0.19)), timberMat);
    const mullionH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.055, 0.19)), timberMat);
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.28, 0.11, 0.22)), kMats[kId].stone);
    lintel.position.set(0, h / 2 + 0.07, 0.04);
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.28, 0.1, 0.28)), kMats[kId].stone);
    sill.position.set(0, -h / 2 - 0.07, 0.07);
    const shLPivot = new THREE.Group();
    shLPivot.position.set(-w / 2 - 0.04, 0, 0.09);
    const shL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.44, h, 0.055)), kMats[kId].shutter);
    shL.position.x = -w * 0.23;
    shLPivot.add(shL);
    shLPivot.rotation.y = -0.25;
    const shRPivot = new THREE.Group();
    shRPivot.position.set(w / 2 + 0.04, 0, 0.09);
    const shR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.44, h, 0.055)), kMats[kId].shutter);
    shR.position.x = w * 0.23;
    shRPivot.add(shR);
    shRPivot.rotation.y = 0.25;
    winGroup.add(recess, glass, mullionV, mullionH, lintel, sill, shLPivot, shRPivot);

    if (withFlowers && kId !== 'frostvale' && kId !== 'solkhar') {
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.16, 0.2)), timberMat);
      box.position.set(0, -h / 2 - 0.16, 0.14);
      const bush = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.12, 0.14)), flowerBoxMat);
      bush.position.set(0, -h / 2 - 0.07, 0.14);
      const bloom1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), blossomMat);
      bloom1.position.set(-w * 0.24, -h / 2 - 0.02, 0.17);
      const bloom2 = bloom1.clone();
      bloom2.position.x = w * 0.24;
      winGroup.add(box, bush, bloom1, bloom2);
    }
    parent.add(winGroup);
    return { shLPivot, shRPivot };
  };

  // Helper: composite royal banner on pole with finial
  const addBanner = (x: number, z: number, kId: KingdomId, height = 6.5) => {
    const y = groundHeightAt(x, z);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.11, height, 8)), timberMat);
    pole.position.set(x, y + height / 2, z);
    pole.castShadow = true;
    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), goldTrimMat);
    finial.position.set(x, y + height + 0.08, z);
    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6)), darkIronMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x + 1.05, y + height - 0.18, z);
    const flag = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 3.1, 3, 4)), kMats[kId].banner);
    flag.position.set(x + 1.05, y + height - 1.72, z);
    bannerMeshes.push(flag);
    group.add(pole, finial, arm, flag);
  };

  // Helper: realistic iron street lantern post
  const addLantern = (x: number, z: number) => {
    const y = groundHeightAt(x, z);
    const lGroup = new THREE.Group();
    lGroup.position.set(x, y, z);
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.45, 6)), darkIronMat);
    plinth.position.y = 0.22;
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.095, 2.8, 8)), darkIronMat);
    post.position.y = 1.7;
    post.castShadow = true;
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.06, 0.06)), darkIronMat);
    arm.position.set(0.24, 3.05, 0);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.18, 4)), darkIronMat);
    cap.position.set(0.45, 3.0, 0);
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.34, 0.26)), windowGlowMat);
    bulb.position.set(0.45, 2.74, 0);
    lGroup.add(plinth, post, arm, cap, bulb);
    group.add(lGroup);
  };

  // Helper: stone arched river bridge + lanterns
  const buildRiverBridge = (z: number) => {
    const cx = riverCenterX(z);
    const deckY = Math.max(WATER_LEVEL + 2.15, groundHeightAt(cx - 16, z) + 0.3);
    const bridge = new THREE.Group();
    bridge.position.set(cx, 0, z);
    const span = 29;
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.65, 6.4)), roadMat);
    deck.position.y = deckY;
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridge.add(deck);
    [-2.95, 2.95].forEach((pz) => {
      const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.95, 0.48)), kMats.sylvana.stone);
      parapet.position.set(0, deckY + 0.72, pz);
      parapet.castShadow = true;
      bridge.add(parapet);
    });
    [-9, 0, 9].forEach((px) => {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 5.2, 6.6)), kMats.sylvana.stone);
      pier.position.set(px, deckY - 2.6, 0);
      pier.castShadow = true;
      bridge.add(pier);
    });
    group.add(bridge);
    addLantern(cx - 13, z + 3.2);
    addLantern(cx + 13, z - 3.2);
  };
  buildRiverBridge(68);

  // Helper: wooden fishing pier jutting into the winding river
  const buildFishingPier = (z: number) => {
    const rcx = riverCenterX(z);
    const bankX = rcx - 11.5;
    const py = WATER_LEVEL + 0.55;
    const pier = new THREE.Group();
    pier.position.set(bankX, py, z);
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.24, 3.2)), timberMat);
    deck.position.x = 3.2;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pier.add(deck);
    [0.2, 3.4, 6.6].forEach((px) => {
      [-1.35, 1.35].forEach((pz) => {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 7)), timberMat);
        post.position.set(px, -0.95, pz);
        pier.add(post);
      });
    });
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.5, 0.65)), timberMat);
    crate.position.set(1.2, 0.37, -0.8);
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.04, 2.8, 6)), timberMat);
    rod.position.set(6.8, 0.85, 0.6);
    rod.rotation.z = -0.62;
    pier.add(crate, rod);
    group.add(pier);
    addLantern(bankX + 0.2, z + 1.8);

    stations.push({
      id: `pier_river_${z}`,
      kind: 'fishing_pier',
      label: 'River Fishing Pier',
      kingdomId: 'sylvana',
      x: bankX + 4.5,
      z,
      radius: 7.5,
    });
  };
  buildFishingPier(96);
  buildFishingPier(142);

  // River fish leaping & gliding along the winding river
  const fishGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.68, 6));
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8ac2cf', roughness: 0.22, metalness: 0.65 }));
  for (let i = 0; i < 16; i++) {
    const fz = 36 + i * 10;
    const fx = riverCenterX(fz) + (Math.random() - 0.5) * 9;
    const m = new THREE.Mesh(fishGeo, fishMat);
    m.position.set(fx, WATER_LEVEL - 0.08, fz);
    group.add(m);
    fishMeshes.push({ mesh: m, baseX: fx, baseZ: fz, phase: i * 1.17 });
  }

  // Reeds & lily pads lining riverbanks
  const reedGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.055, 1.35, 5));
  const reedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d6f33', roughness: 0.86 }));
  applyWindShader(reedMat, windUniforms, 0.34, 0.65);
  const lilyGeo = trackGeo(new THREE.CircleGeometry(0.45, 9));
  lilyGeo.rotateX(-Math.PI / 2);
  const lilyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#396e38', roughness: 0.72 }));

  const reedMats: THREE.Matrix4[] = [];
  const lilyMats: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let z = 22; z < 208; z += 4) {
    if (Math.abs(z - 68) < 9) continue;
    const rcx = riverCenterX(z);
    [-1, 1].forEach((side) => {
      const rx = rcx + side * (8.5 + Math.random() * 2.4);
      const ry = groundHeightAt(rx, z);
      if (ry > WATER_LEVEL - 0.5 && ry < WATER_LEVEL + 0.9) {
        for (let b = 0; b < 3; b++) {
          dummy.position.set(rx + (Math.random() - 0.5) * 1.2, ry + 0.55, z + (Math.random() - 0.5) * 1.6);
          dummy.rotation.set(0, Math.random() * Math.PI, 0);
          dummy.scale.setScalar(0.75 + Math.random() * 0.55);
          dummy.updateMatrix();
          reedMats.push(dummy.matrix.clone());
        }
      }
      if (Math.random() > 0.55) {
        dummy.position.set(rcx + side * (4.2 + Math.random() * 3.0), WATER_LEVEL + 0.04, z + (Math.random() - 0.5) * 2.8);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummy.scale.setScalar(0.7 + Math.random() * 0.65);
        dummy.updateMatrix();
        lilyMats.push(dummy.matrix.clone());
      }
    });
  }

  // Helper: Blacksmith Forge Station (stone hearth, glowing embers, anvil, weapon rack)
  const addBlacksmithForge = (x: number, z: number, kId: KingdomId, yaw = 0, id = 'forge') => {
    const y = groundHeightAt(x, z);
    const fg = new THREE.Group();
    fg.position.set(x, y, z);
    fg.rotation.y = yaw;
    const m = kMats[kId];

    // Timber shelter roof over smithy
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.25, 4.4)), m.stone);
    floor.position.y = 0.12;
    floor.receiveShadow = true;
    fg.add(floor);
    [[-2.5, -1.9], [2.5, -1.9], [-2.5, 1.9], [2.5, 1.9]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 3.0, 6)), timberMat);
      post.position.set(px, 1.6, pz);
      post.castShadow = true;
      fg.add(post);
    });
    const roof = new THREE.Mesh(getGableGeo(6.4, 1.6, 5.1), m.roof);
    roof.position.y = 2.95;
    roof.castShadow = true;
    fg.add(roof);

    // Stone forge furnace + chimney + glowing embers
    const furnace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.35, 1.4)), m.stone);
    furnace.position.set(-1.3, 0.88, -0.8);
    furnace.castShadow = true;
    const embers = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.28, 0.85)), emberMat);
    embers.position.set(-1.3, 1.48, -0.68);
    const chim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 3.8, 0.95)), m.stone);
    chim.position.set(-1.3, 3.1, -1.15);
    chim.castShadow = true;
    fg.add(furnace, embers, chim);

    // Animated flame on forge
    const flameGroup = new THREE.Group();
    flameGroup.position.set(-1.3, 1.72, -0.65);
    const f1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.65, 6)), emberMat);
    const f2 = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.18, 0.45, 5)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffd569' }))
    );
    f2.position.y = -0.05;
    flameGroup.add(f1, f2);
    fg.add(flameGroup);
    fireFlames.push({ group: flameGroup, phase: Math.random() * 6 });

    // Iron anvil on oak stump
    const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 0.62, 8)), timberMat);
    stump.position.set(1.0, 0.52, 0.4);
    const anvilBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.28)), darkIronMat);
    anvilBase.position.set(1.0, 0.98, 0.4);
    const anvilTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.22, 0.36)), darkIronMat);
    anvilTop.position.set(1.0, 1.22, 0.4);
    const quench = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.36, 0.72, 10)), timberMat);
    quench.position.set(2.1, 0.56, -0.6);
    fg.add(stump, anvilBase, anvilTop, quench);

    group.add(fg);
    addSmokeStack(x - Math.cos(yaw) * 1.3, y + 5.2, z + Math.sin(yaw) * 1.3, 3);
    stations.push({ id, kind: 'forge', label: 'Blacksmith Forge', kingdomId: kId, x, z, radius: 5.8 });
  };

  // Helper: Campfire Cooking Hearth (cobble ring, logs, animated flame, iron cauldron)
  const addCampfireHearth = (x: number, z: number, kId: KingdomId, id = 'campfire') => {
    const y = groundHeightAt(x, z);
    const cf = new THREE.Group();
    cf.position.set(x, y, z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.24, 0)), kMats[kId].stone);
      stone.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      cf.add(stone);
    }
    const log1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6)), timberMat);
    log1.rotation.z = Math.PI / 2;
    log1.position.y = 0.14;
    const log2 = log1.clone();
    log2.rotation.y = Math.PI / 2;
    cf.add(log1, log2);

    // Iron tripod + cauldron cooking pot
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 1.9, 5)), darkIronMat);
      leg.position.set(Math.cos(a) * 0.55, 0.85, Math.sin(a) * 0.55);
      leg.rotation.z = -Math.cos(a) * 0.3;
      leg.rotation.x = Math.sin(a) * 0.3;
      cf.add(leg);
    }
    const pot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 8)), darkIronMat);
    pot.position.y = 0.82;
    cf.add(pot);

    const flameGroup = new THREE.Group();
    flameGroup.position.y = 0.36;
    const outer = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.34, 0.72, 6)), emberMat);
    const inner = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.18, 0.48, 5)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffe078' }))
    );
    flameGroup.add(outer, inner);
    cf.add(flameGroup);
    fireFlames.push({ group: flameGroup, phase: Math.random() * 6 });

    // Wooden log seating bench
    const bench = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 2.2, 8)), timberMat);
    bench.rotation.z = Math.PI / 2;
    bench.position.set(0, 0.26, 2.1);
    cf.add(bench);

    group.add(cf);
    addSmokeStack(x, y + 1.8, z, 2);
    stations.push({ id, kind: 'campfire', label: 'Cooking Hearth', kingdomId: kId, x, z, radius: 5.0 });
  };

  // Helper: Wild Herb Patch (gatherable herbalism node)
  const addHerbPatch = (x: number, z: number, kId: KingdomId, id: string) => {
    const y = groundHeightAt(x, z);
    const hg = new THREE.Group();
    hg.position.set(x, y, z);
    const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#39a374', roughness: 0.7, emissive: '#144d35', emissiveIntensity: 0.4 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.65, 5)), leafMat);
      blade.position.set(Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45);
      blade.rotation.z = Math.cos(a) * 0.35;
      hg.add(blade);
    }
    const berry = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 8, 6)), goldTrimMat);
    berry.position.set(0, 0.56, 0);
    hg.add(berry);
    group.add(hg);
    stations.push({ id, kind: 'herb', label: 'Wild Herb Patch', kingdomId: kId, x, z, radius: 4.5 });
  };

  // Helper: Timber Woodcutting Stump
  const addTimberSpot = (x: number, z: number, kId: KingdomId, id: string) => {
    const y = groundHeightAt(x, z);
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.68, 9)), timberMat);
    stump.position.y = 0.34;
    const log1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 1.3, 7)), timberMat);
    log1.rotation.z = Math.PI / 2;
    log1.position.set(0.85, 0.16, 0.35);
    const log2 = log1.clone();
    log2.position.set(0.85, 0.16, 0.72);
    const log3 = log1.clone();
    log3.position.set(0.85, 0.42, 0.54);
    tg.add(stump, log1, log2, log3);
    group.add(tg);
    stations.push({ id, kind: 'timber_spot', label: 'Woodcutting Log', kingdomId: kId, x, z, radius: 4.6 });
  };

  // Helper: wooden market stall with striped cloth awning & crates
  const addMarketStall = (x: number, z: number, yaw: number) => {
    const y = groundHeightAt(x, z);
    const st = new THREE.Group();
    st.position.set(x, y, z);
    st.rotation.y = yaw;
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.92, 1.35)), timberMat);
    counter.position.y = 0.46;
    counter.castShadow = true;
    counter.receiveShadow = true;
    st.add(counter);
    [[-1.55, -0.58], [1.55, -0.58], [-1.55, 0.58], [1.55, 0.58]].forEach(([px, pz], idx) => {
      const h = idx < 2 ? 2.55 : 2.15;
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, h, 6)), timberMat);
      post.position.set(px, h / 2, pz);
      st.add(post);
    });
    const awning = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 1.85)), awningMat);
    awning.rotation.x = -Math.PI / 2 + 0.26;
    awning.position.set(0, 2.38, 0.05);
    awning.castShadow = true;
    st.add(awning);
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.52, 0.58)), timberMat);
    crate.position.set(-1.1, 1.18, 0.05);
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.72, 10)), timberMat);
    barrel.position.set(2.05, 0.36, 0.1);
    const hoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.02, 6, 12)), darkIronMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(2.05, 0.5, 0.1);
    st.add(crate, barrel, hoop);
    group.add(st);
  };

  // Helper: village stone well with pitched wooden roof
  const addWell = (x: number, z: number, kId: KingdomId) => {
    const y = groundHeightAt(x, z);
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const ring = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.3, 0.95, 12)), kMats[kId].stone);
    ring.position.y = 0.48;
    ring.castShadow = true;
    ring.receiveShadow = true;
    const water = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.92, 12)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: '#1b5563', roughness: 0.1, clearcoat: 1 }))
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.75;
    [-1.02, 1.02].forEach((px) => {
      const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 2.25, 6)), timberMat);
      p.position.set(px, 1.85, 0);
      wg.add(p);
    });
    const cap = new THREE.Mesh(getGableGeo(2.8, 1.15, 2.1), kMats[kId].roof);
    cap.position.set(0, 2.8, 0);
    cap.castShadow = true;
    wg.add(ring, water, cap);
    group.add(wg);
  };

  // ---- ULTRA-REALISTIC HOUSE WITH HINGED OPENING DOOR, COZY INTERIOR, SHUTTERS & LAYERED ROOF ----
  let doorSeq = 0;
  const addHouse = (x: number, z: number, kId: KingdomId, scale = 1, yaw = 0, namePrefix = 'House') => {
    const y = groundHeightAt(x, z);
    const house = new THREE.Group();
    house.position.set(x, y, z);
    house.rotation.y = yaw;
    const m = kMats[kId];

    // Stepped stone foundation plinth
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.95 * scale, 0.68 * scale, 5.75 * scale)), m.stone);
    plinth.position.y = 0.34 * scale;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    house.add(plinth);

    // Ground floor ashlar stone walls
    const floor1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4 * scale, 2.38 * scale, 5.2 * scale)), m.stone);
    floor1.position.y = 1.74 * scale;
    floor1.castShadow = true;
    floor1.receiveShadow = true;
    house.add(floor1);

    // Corner stone quoins & oak timber beams
    [[-2.2, -2.6], [2.2, -2.6], [-2.2, 2.6], [2.2, 2.6]].forEach(([bx, bz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26 * scale, 2.42 * scale, 0.26 * scale)), timberMat);
      post.position.set(bx * scale, 1.74 * scale, bz * scale);
      house.add(post);
    });

    // Warm recessed cozy interior visible when door opens!
    const interiorGlow = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2e1d10',
        emissive: '#e88b2e',
        emissiveIntensity: 0.72,
        roughness: 0.85,
      })
    );
    const alcove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04 * scale, 1.88 * scale, 0.36 * scale)), interiorGlow);
    alcove.position.set(0, 1.54 * scale, 2.52 * scale);
    const floorMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1 * scale, 0.08 * scale, 0.6 * scale)), timberMat);
    floorMat.position.set(0, 0.68 * scale, 2.65 * scale);
    house.add(alcove, floorMat);

    // Door frame, stone doorstep & porch roof with hanging iron lantern
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65 * scale, 0.3 * scale, 0.86 * scale)), m.stone);
    step.position.set(0, 0.56 * scale, 2.9 * scale);
    const doorFrameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36 * scale, 0.16 * scale, 0.26 * scale)), timberMat);
    doorFrameTop.position.set(0, 2.54 * scale, 2.64 * scale);
    const doorFrameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16 * scale, 1.98 * scale, 0.26 * scale)), timberMat);
    doorFrameL.position.set(-0.6 * scale, 1.56 * scale, 2.64 * scale);
    const doorFrameR = doorFrameL.clone();
    doorFrameR.position.x = 0.6 * scale;
    house.add(step, doorFrameTop, doorFrameL, doorFrameR);

    // Hinged opening door leaf (rotates smoothly around left jamb!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.5 * scale, 1.52 * scale, 2.66 * scale);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0 * scale, 1.88 * scale, 0.1 * scale)), m.shutter);
    doorLeaf.position.set(0.5 * scale, 0, 0);
    doorLeaf.castShadow = true;
    const strap1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68 * scale, 0.06 * scale, 0.12 * scale)), darkIronMat);
    strap1.position.set(0.34 * scale, 0.52 * scale, 0);
    const strap2 = strap1.clone();
    strap2.position.y = -0.52 * scale;
    const ringHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.065 * scale, 0.015 * scale, 6, 12)), goldTrimMat);
    ringHandle.position.set(0.84 * scale, -0.05 * scale, 0.08 * scale);
    doorPivot.add(doorLeaf, strap1, strap2, ringHandle);
    house.add(doorPivot);

    // Sloped porch awning with exposed brackets & tiny lantern
    const porchRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98 * scale, 0.14 * scale, 1.05 * scale)), m.roof);
    porchRoof.position.set(0, 2.74 * scale, 3.04 * scale);
    porchRoof.rotation.x = 0.34;
    porchRoof.castShadow = true;
    [-0.75, 0.75].forEach((bx) => {
      const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1 * scale, 0.5 * scale, 0.65 * scale)), timberMat);
      bracket.position.set(bx * scale, 2.46 * scale, 2.84 * scale);
      bracket.rotation.x = 0.6;
      house.add(bracket);
    });
    const porchLamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18 * scale, 0.24 * scale, 0.18 * scale)), windowGlowMat);
    porchLamp.position.set(0.75 * scale, 2.34 * scale, 3.0 * scale);
    house.add(porchRoof, porchLamp);

    // Register interactive door world coords
    const localDoor = new THREE.Vector3(0, 1.4, 3.05 * scale);
    localDoor.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const doorId = `door_${++doorSeq}`;
    doors.push({
      id: doorId,
      label: `${namePrefix} Door`,
      pivot: doorPivot,
      interiorGlow,
      worldX: x + localDoor.x,
      worldY: y + localDoor.y,
      worldZ: z + localDoor.z,
      isOpen: false,
      angle: 0,
      targetAngle: 0,
    });

    // Ground floor glowing windows with flower boxes & opening shutters
    const wFL = addWindow(house, -1.4 * scale, 1.84 * scale, 2.62 * scale, 0, 0.62 * scale, 0.72 * scale, kId, true);
    const wFR = addWindow(house, 1.4 * scale, 1.84 * scale, 2.62 * scale, 0, 0.62 * scale, 0.72 * scale, kId, true);
    addWindow(house, 2.22 * scale, 1.84 * scale, 0, Math.PI / 2, 0.65 * scale, 0.72 * scale, kId, true);
    addWindow(house, -2.22 * scale, 1.84 * scale, 0, -Math.PI / 2, 0.65 * scale, 0.72 * scale, kId, true);
    doors[doors.length - 1].shutterL = wFL.shLPivot;
    doors[doors.length - 1].shutterR = wFR.shRPivot;

    if (kId === 'solkhar') {
      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.55 * scale, 2.1 * scale, 5.35 * scale)), m.plaster);
      upper.position.y = 3.92 * scale;
      upper.castShadow = true;
      upper.receiveShadow = true;
      house.add(upper);
      const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.88 * scale, 0.44 * scale, 5.68 * scale)), m.stone);
      parapet.position.y = 5.08 * scale;
      house.add(parapet);
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.68 * scale, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), m.roof);
      dome.position.y = 4.98 * scale;
      dome.castShadow = true;
      const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16 * scale, 0.85 * scale, 6)), goldTrimMat);
      finial.position.y = 6.95 * scale;
      house.add(dome, finial);
      addWindow(house, -1.1 * scale, 3.98 * scale, 2.7 * scale, 0, 0.58 * scale, 0.72 * scale, kId);
      addWindow(house, 1.1 * scale, 3.98 * scale, 2.7 * scale, 0, 0.58 * scale, 0.72 * scale, kId);
    } else {
      // Overhanging half-timbered upper jetty floor with exposed cross-bracing
      const floor2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.92 * scale, 2.3 * scale, 5.72 * scale)), m.plaster);
      floor2.position.y = 4.02 * scale;
      floor2.castShadow = true;
      floor2.receiveShadow = true;
      house.add(floor2);
      const beamBelt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.04 * scale, 0.24 * scale, 5.84 * scale)), timberMat);
      beamBelt.position.y = 2.92 * scale;
      const topPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.06 * scale, 0.2 * scale, 5.86 * scale)), timberMat);
      topPlate.position.y = 5.08 * scale;
      house.add(beamBelt, topPlate);

      // Diagonal Tudor timber braces on front upper facade
      [-1, 1].forEach((s) => {
        const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14 * scale, 2.4 * scale, 0.1 * scale)), timberMat);
        brace.position.set(s * 2.15 * scale, 4.0 * scale, 2.86 * scale);
        brace.rotation.z = s * 0.24;
        house.add(brace);
      });

      // Upper glowing mullioned windows
      addWindow(house, -1.25 * scale, 4.06 * scale, 2.88 * scale, 0, 0.66 * scale, 0.78 * scale, kId, true);
      addWindow(house, 1.25 * scale, 4.06 * scale, 2.88 * scale, 0, 0.66 * scale, 0.78 * scale, kId, true);
      addWindow(house, 0, 4.06 * scale, -2.88 * scale, Math.PI, 0.72 * scale, 0.78 * scale, kId);

      // Steep pitched gabled shingle roof with wide overhanging eaves & exposed rafters
      const gable = new THREE.Mesh(getGableGeo(6.1 * scale, 3.0 * scale, 6.75 * scale), m.roof);
      gable.position.set(0, 5.06 * scale, 0);
      gable.castShadow = true;
      gable.receiveShadow = true;
      house.add(gable);
      const ridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32 * scale, 0.3 * scale, 6.9 * scale)), timberMat);
      ridge.position.set(0, 8.05 * scale, 0);
      house.add(ridge);

      // Exposed roof eaves rafters along both sides
      for (let rz = -2.8; rz <= 2.8; rz += 1.4) {
        [-1, 1].forEach((side) => {
          const rafter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65 * scale, 0.14 * scale, 0.14 * scale)), timberMat);
          rafter.position.set(side * 2.75 * scale, 5.0 * scale, rz * scale);
          rafter.rotation.z = side * -0.55;
          house.add(rafter);
        });
      }

      // Front roof dormer window for unmistakable realistic silhouette
      const dormer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15 * scale, 1.15 * scale, 1.2 * scale)), m.plaster);
      dormer.position.set(1.25 * scale, 6.25 * scale, 0.6 * scale);
      dormer.rotation.y = Math.PI / 2;
      const dormerRoof = new THREE.Mesh(getGableGeo(1.4 * scale, 0.7 * scale, 1.38 * scale), m.roof);
      dormerRoof.position.set(1.25 * scale, 6.76 * scale, 0.6 * scale);
      dormerRoof.rotation.y = Math.PI / 2;
      house.add(dormer, dormerRoof);
      addWindow(house, 1.85 * scale, 6.25 * scale, 0.6 * scale, Math.PI / 2, 0.48 * scale, 0.52 * scale, kId);

      // Stone chimney with chimney pot & rising smoke wisps!
      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76 * scale, 2.3 * scale, 0.76 * scale)), m.stone);
      chimney.position.set(-1.35 * scale, 6.85 * scale, -1.4 * scale);
      chimney.castShadow = true;
      const chimCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96 * scale, 0.2 * scale, 0.96 * scale)), m.stone);
      chimCap.position.set(-1.35 * scale, 8.05 * scale, -1.4 * scale);
      const chimPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, 0.42 * scale, 8)), kMats.sylvana.roof);
      chimPot.position.set(-1.35 * scale, 8.32 * scale, -1.4 * scale);
      house.add(chimney, chimCap, chimPot);

      // Register rising smoke wisp for larger/capital homes
      if (Math.random() > 0.35) {
        const chW = new THREE.Vector3(-1.35 * scale, 8.6 * scale, -1.4 * scale);
        chW.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        addSmokeStack(x + chW.x, y + chW.y, z + chW.z, 2);
      }
    }

    // Lived-in firewood stack & barrel beside the house
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26 * scale, 0.24 * scale, 0.68 * scale, 8)), timberMat);
    barrel.position.set(2.58 * scale, 0.34 * scale, 1.85 * scale);
    barrel.castShadow = true;
    const logPile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95 * scale, 0.55 * scale, 0.52 * scale)), timberMat);
    logPile.position.set(-2.58 * scale, 0.28 * scale, 1.1 * scale);
    house.add(barrel, logPile);

    group.add(house);
  };

  // Helper: Tall Spinning Stone Windmill beside villages & capital meadows
  const addWindmill = (x: number, z: number, kId: KingdomId, yaw = 0.25) => {
    const y = groundHeightAt(x, z);
    const wm = new THREE.Group();
    wm.position.set(x, y, z);
    wm.rotation.y = yaw;
    const m = kMats[kId];

    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.35, 3.0, 1.4, 12)), m.stone);
    base.position.y = 0.7;
    base.castShadow = true;
    base.receiveShadow = true;
    const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.55, 2.38, 10.6, 12)), whitewashMat);
    tower.position.y = 6.2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.92, 2.6, 12)), warmShingleMat);
    cap.position.y = 12.6;
    cap.castShadow = true;
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 1.85, 0.24)), timberMat);
    door.position.set(0, 1.45, 2.68);
    wm.add(base, tower, cap, door);

    // Spinning 4-sail wooden blade hub
    const hub = new THREE.Group();
    hub.position.set(0, 10.4, 1.92);
    const axle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 8)), timberMat);
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);
    const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e5dac3', roughness: 0.88, side: THREE.DoubleSide }));
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 6.4, 0.14)), timberMat);
      spar.position.y = 3.2;
      const cloth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 4.9)), sailMat);
      cloth.position.set(0.62, 3.6, 0.06);
      arm.add(spar, cloth);
      hub.add(arm);
    }
    wm.add(hub);
    windmillBlades.push(hub);
    group.add(wm);
  };

  // Helper: Tier 2 — City Villa (two-storey cream stucco, terracotta hipped roof, wrought-iron balcony, hinged door & palm/hedge fence)
  const addCityVilla = (x: number, z: number, kId: KingdomId, scale = 1, yaw = 0, namePrefix = 'City Villa') => {
    const y = groundHeightAt(x, z);
    const villa = new THREE.Group();
    villa.position.set(x, y, z);
    villa.rotation.y = yaw;
    const m = kMats[kId];
    const villaRoof = kId === 'frostvale' ? m.roof : terracottaMat;

    // Wide low concrete/stone terrace base
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2 * scale, 0.48 * scale, 6.6 * scale)), m.stone);
    plinth.position.y = 0.24 * scale;
    plinth.receiveShadow = true;
    villa.add(plinth);

    // Ground floor left main volume + right garage/wing
    const gMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8 * scale, 2.75 * scale, 5.2 * scale)), creamStuccoMat);
    gMain.position.set(-1.35 * scale, 1.8 * scale, 0);
    gMain.castShadow = true;
    gMain.receiveShadow = true;
    const gWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2 * scale, 2.6 * scale, 4.4 * scale)), creamStuccoMat);
    gWing.position.set(2.35 * scale, 1.72 * scale, 0.1 * scale);
    gWing.castShadow = true;
    gWing.receiveShadow = true;
    villa.add(gMain, gWing);

    // Garage/arcade wide slatted wooden door on right wing
    const garage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35 * scale, 1.9 * scale, 0.16 * scale)), timberMat);
    garage.position.set(2.35 * scale, 1.42 * scale, 2.28 * scale);
    const garageTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55 * scale, 2.08 * scale, 0.1 * scale)), darkIronMat);
    garageTrim.position.set(2.35 * scale, 1.44 * scale, 2.24 * scale);
    villa.add(garageTrim, garage);

    // Second floor stepped cream stucco mass
    const floor2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8 * scale, 2.65 * scale, 4.8 * scale)), creamStuccoMat);
    floor2.position.set(-0.4 * scale, 4.48 * scale, -0.2 * scale);
    floor2.castShadow = true;
    floor2.receiveShadow = true;
    villa.add(floor2);

    // Terracotta hipped roofs (pyramid-topped wide eaves matching Mediterranean villa!)
    const mainRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.95 * scale, 1.65 * scale, 4)), villaRoof);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set(1.22, 1.0, 0.88);
    mainRoof.position.set(-0.4 * scale, 6.62 * scale, -0.2 * scale);
    mainRoof.castShadow = true;
    const wingRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.65 * scale, 0.28 * scale, 4.8 * scale)), villaRoof);
    wingRoof.position.set(2.35 * scale, 3.12 * scale, 0.1 * scale);
    wingRoof.castShadow = true;
    villa.add(mainRoof, wingRoof);

    // Upper wrought-iron balcony deck & railing over ground floor porch
    const balcDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.15 * scale, 0.16 * scale, 1.35 * scale)), m.stone);
    balcDeck.position.set(-1.35 * scale, 3.2 * scale, 2.75 * scale);
    const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.15 * scale, 0.08 * scale, 0.08 * scale)), darkIronMat);
    railTop.position.set(-1.35 * scale, 4.08 * scale, 3.38 * scale);
    villa.add(balcDeck, railTop);
    for (let rx = -1.35; rx <= 1.35; rx += 0.45) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05 * scale, 0.88 * scale, 0.05 * scale)), darkIronMat);
      post.position.set((-1.35 + rx) * scale, 3.64 * scale, 3.38 * scale);
      villa.add(post);
    }

    // Modern dark-framed glass windows across both floors
    [
      [-2.4, 4.45, 2.24, 1.05, 1.15],
      [-0.25, 4.45, 2.24, 1.15, 1.15],
      [1.75, 4.45, 2.24, 0.82, 1.05],
      [-2.6, 1.85, 2.64, 1.12, 1.02],
    ].forEach(([wx, wy, wz, ww, wh]) => {
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry((ww + 0.14) * scale, (wh + 0.14) * scale, 0.12 * scale)), darkIronMat);
      frame.position.set(wx * scale, wy * scale, wz * scale);
      const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww * scale, wh * scale, 0.15 * scale)), darkGlassMat);
      pane.position.set(wx * scale, wy * scale, wz * scale);
      villa.add(frame, pane);
    });

    // Warm interior glow + hinged opening front door ([F]!)
    const interiorGlow = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2e1d10', emissive: '#e88b2e', emissiveIntensity: 0.7, roughness: 0.85 })
    );
    const alcove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06 * scale, 1.9 * scale, 0.34 * scale)), interiorGlow);
    alcove.position.set(-0.65 * scale, 1.44 * scale, 2.52 * scale);
    villa.add(alcove);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-1.16 * scale, 1.44 * scale, 2.64 * scale);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02 * scale, 1.9 * scale, 0.1 * scale)), timberMat);
    doorLeaf.position.set(0.51 * scale, 0, 0);
    doorLeaf.castShadow = true;
    const handle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055 * scale, 6, 5)), goldTrimMat);
    handle.position.set(0.86 * scale, -0.04 * scale, 0.08 * scale);
    doorPivot.add(doorLeaf, handle);
    villa.add(doorPivot);

    const localDoor = new THREE.Vector3(-0.65 * scale, 1.4, 3.05 * scale);
    localDoor.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    doors.push({
      id: `door_${++doorSeq}`,
      label: `${namePrefix} Door`,
      pivot: doorPivot,
      interiorGlow,
      worldX: x + localDoor.x,
      worldY: y + localDoor.y,
      worldZ: z + localDoor.z,
      isOpen: false,
      angle: 0,
      targetAngle: 0,
    });

    // Courtyard low limestone fence pillars, wrought-iron rail & trimmed hedges
    [-3.6, 0.2].forEach((fx) => {
      const pil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45 * scale, 1.15 * scale, 0.45 * scale)), m.stone);
      pil.position.set(fx * scale, 0.58 * scale, 3.8 * scale);
      villa.add(pil);
    });
    const fenceRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6 * scale, 0.65 * scale, 0.08 * scale)), darkIronMat);
    fenceRail.position.set(-1.7 * scale, 0.65 * scale, 3.8 * scale);
    const hedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2 * scale, 0.72 * scale, 0.72 * scale)), hedgeMat);
    hedge.position.set(2.3 * scale, 0.36 * scale, 3.8 * scale);
    villa.add(fenceRail, hedge);

    group.add(villa);
  };

  // Helper: Tier 3 — Village Cottage (rustic whitewashed plaster, X-brace gable, heavy warm brown tiled roof, hinged door, barrels, fence & hay bale!)
  const addVillageCottage = (x: number, z: number, kId: KingdomId, scale = 1, yaw = 0, namePrefix = 'Village Cottage') => {
    const y = groundHeightAt(x, z);
    const cottage = new THREE.Group();
    cottage.position.set(x, y, z);
    cottage.rotation.y = yaw;
    const m = kMats[kId];
    const roofM = kId === 'frostvale' ? m.roof : warmShingleMat;

    // Low stone base plinth
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8 * scale, 0.38 * scale, 5.2 * scale)), m.stone);
    plinth.position.y = 0.19 * scale;
    plinth.receiveShadow = true;
    cottage.add(plinth);

    // Single-storey whitewashed plaster cottage body
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4 * scale, 2.55 * scale, 4.7 * scale)), whitewashMat);
    body.position.y = 1.56 * scale;
    body.castShadow = true;
    body.receiveShadow = true;
    cottage.add(body);

    // Timber corner posts & top beams
    [[-2.7, -2.35], [2.7, -2.35], [-2.7, 2.35], [2.7, 2.35]].forEach(([bx, bz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22 * scale, 2.6 * scale, 0.22 * scale)), timberMat);
      post.position.set(bx * scale, 1.56 * scale, bz * scale);
      cottage.add(post);
    });
    const eavePlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.68 * scale, 0.2 * scale, 4.95 * scale)), timberMat);
    eavePlate.position.y = 2.84 * scale;
    cottage.add(eavePlate);

    // Heavy warm brown pitched tiled roof with wide overhanging eaves
    const gable = new THREE.Mesh(getGableGeo(6.4 * scale, 2.15 * scale, 5.95 * scale), roofM);
    gable.position.y = 2.86 * scale;
    gable.castShadow = true;
    gable.receiveShadow = true;
    const ridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28 * scale, 0.24 * scale, 6.1 * scale)), timberMat);
    ridge.position.y = 4.98 * scale;
    cottage.add(gable, ridge);

    // Iconic front timber X-brace truss inside gable face!
    [-1, 1].forEach((s) => {
      const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14 * scale, 1.9 * scale, 0.14 * scale)), timberMat);
      brace.position.set(s * 0.72 * scale, 3.6 * scale, 2.95 * scale);
      brace.rotation.z = s * 0.56;
      cottage.add(brace);
    });
    const tieBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8 * scale, 0.16 * scale, 0.18 * scale)), timberMat);
    tieBeam.position.set(0, 3.05 * scale, 2.95 * scale);
    cottage.add(tieBeam);

    // Warm interior glow + hinged opening wooden plank door ([F]!)
    const interiorGlow = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2e1d10', emissive: '#e88b2e', emissiveIntensity: 0.72, roughness: 0.85 })
    );
    const alcove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02 * scale, 1.82 * scale, 0.32 * scale)), interiorGlow);
    alcove.position.set(0, 1.32 * scale, 2.24 * scale);
    const doorStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45 * scale, 0.22 * scale, 0.7 * scale)), m.stone);
    doorStep.position.set(0, 0.3 * scale, 2.55 * scale);
    cottage.add(alcove, doorStep);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.48 * scale, 1.3 * scale, 2.38 * scale);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96 * scale, 1.8 * scale, 0.1 * scale)), m.shutter);
    doorLeaf.position.set(0.48 * scale, 0, 0);
    doorLeaf.castShadow = true;
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62 * scale, 0.06 * scale, 0.12 * scale)), darkIronMat);
    strap.position.set(0.32 * scale, 0.42 * scale, 0);
    const ringHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.06 * scale, 0.015 * scale, 6, 10)), goldTrimMat);
    ringHandle.position.set(0.8 * scale, -0.04 * scale, 0.08 * scale);
    doorPivot.add(doorLeaf, strap, ringHandle);
    cottage.add(doorPivot);

    const localDoor = new THREE.Vector3(0, 1.3, 2.85 * scale);
    localDoor.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    doors.push({
      id: `door_${++doorSeq}`,
      label: `${namePrefix} Door`,
      pivot: doorPivot,
      interiorGlow,
      worldX: x + localDoor.x,
      worldY: y + localDoor.y,
      worldZ: z + localDoor.z,
      isOpen: false,
      angle: 0,
      targetAngle: 0,
    });

    // Shuttered rustic mullioned windows
    const wL = addWindow(cottage, -1.52 * scale, 1.54 * scale, 2.37 * scale, 0, 0.68 * scale, 0.72 * scale, kId, true);
    const wR = addWindow(cottage, 1.52 * scale, 1.54 * scale, 2.37 * scale, 0, 0.68 * scale, 0.72 * scale, kId, true);
    doors[doors.length - 1].shutterL = wL.shLPivot;
    doors[doors.length - 1].shutterR = wR.shRPivot;
    addWindow(cottage, 2.72 * scale, 1.54 * scale, 0, Math.PI / 2, 0.62 * scale, 0.68 * scale, kId);

    // Outdoor rustic barrels, golden hay bale & split-rail wooden fence!
    const barrel1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26 * scale, 0.24 * scale, 0.68 * scale, 8)), timberMat);
    barrel1.position.set(2.2 * scale, 0.34 * scale, 2.9 * scale);
    barrel1.castShadow = true;
    const barrel2 = barrel1.clone();
    barrel2.position.set(1.62 * scale, 0.3 * scale, 2.98 * scale);
    barrel2.scale.setScalar(0.84);
    const hay = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.9 * scale, 1.15 * scale, 10)), hayMat);
    hay.position.set(-3.1 * scale, 0.56 * scale, 1.9 * scale);
    hay.castShadow = true;
    cottage.add(barrel1, barrel2, hay);

    // Split-rail wooden fence along front-left edge
    for (let fp = 0; fp < 3; fp++) {
      const fPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14 * scale, 0.92 * scale, 0.14 * scale)), timberMat);
      fPost.position.set((-3.4 + fp * 1.15) * scale, 0.46 * scale, 3.6 * scale);
      cottage.add(fPost);
    }
    const rTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45 * scale, 0.08 * scale, 0.08 * scale)), timberMat);
    rTop.position.set(-2.25 * scale, 0.72 * scale, 3.6 * scale);
    const rBot = rTop.clone();
    rBot.position.y = 0.4 * scale;
    cottage.add(rTop, rBot);

    group.add(cottage);
  };

  // Helper: Tier 1 — Monumental Royal Kingdom Castle (white limestone, blue conical spires, twin lion banners, red carpet stairs, flaming braziers, courtyard fountain & lion statue!)
  const addCitadel = (s: Settlement) => {
    const x = s.x;
    const z = s.z - 12;
    const y = groundHeightAt(x, z);
    const kId = s.kingdomId;
    const m = kMats[kId];
    const citadel = new THREE.Group();
    citadel.position.set(x, y, z);

    const isCap = s.tier === 'capital';
    const sc = isCap ? 1.38 : 0.78;
    const spireMat = kId === 'sylvana' || kId === 'frostvale' ? royalBlueSpireMat : m.roof;

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.4 * sc, 2.4 * sc, 14 * sc)), m.stone);
    base.position.y = 1.1 * sc;
    base.receiveShadow = true;
    citadel.add(base);

    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6 * sc, 10.8 * sc, 9.6 * sc)), m.stone);
    keep.position.y = 6.4 * sc;
    keep.castShadow = true;
    keep.receiveShadow = true;
    citadel.add(keep);

    for (let bx = -5; bx <= 5; bx += 2.0) {
      const mF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05 * sc, 1.2 * sc, 0.65 * sc)), m.stone);
      mF.position.set(bx * sc, 12.2 * sc, 4.6 * sc);
      const mB = mF.clone();
      mB.position.z = -4.6 * sc;
      citadel.add(mF, mB);
    }

    // Grand Arched Gate + Stepped Entrance Stairs + Red Carpet Runner!
    const portal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4 * sc, 5.2 * sc, 1.0 * sc)), m.stone);
    portal.position.set(0, 3.6 * sc, 4.8 * sc);
    const gate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1 * sc, 4.2 * sc, 0.45 * sc)), timberMat);
    gate.position.set(0, 3.2 * sc, 5.15 * sc);
    citadel.add(portal, gate);

    if (isCap) {
      // Stepped limestone stairs + crimson royal carpet
      for (let st = 0; st < 5; st++) {
        const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry((4.4 + st * 0.4) * sc, 0.36 * sc, 0.65 * sc)), m.stone);
        step.position.set(0, (1.1 - st * 0.22) * sc, (5.4 + st * 0.55) * sc);
        step.receiveShadow = true;
        const carpet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1 * sc, 0.39 * sc, 0.68 * sc)), redCarpetMat);
        carpet.position.set(0, (1.12 - st * 0.22) * sc, (5.4 + st * 0.55) * sc);
        citadel.add(step, carpet);
      }

      // Twin Giant Royal Blue Lion Banners hanging on keep front facade!
      [-3.75, 3.75].forEach((bx) => {
        const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1 * sc, 0.1 * sc, 2.5 * sc, 6)), goldTrimMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(bx * sc, 9.5 * sc, 5.05 * sc);
        const cloth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.2 * sc, 4.8 * sc)), royalBannerMat);
        cloth.position.set(bx * sc, 7.05 * sc, 5.08 * sc);
        citadel.add(rod, cloth);
      });

      // Twin Flaming Stone Braziers flanking the grand stairs!
      [-3.15, 3.15].forEach((bx, idx) => {
        const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.5 * sc, 0.65 * sc, 1.8 * sc, 8)), m.stone);
        ped.position.set(bx * sc, 1.8 * sc, 7.4 * sc);
        const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75 * sc, 0.4 * sc, 0.55 * sc, 8)), darkIronMat);
        bowl.position.set(bx * sc, 2.85 * sc, 7.4 * sc);
        const fg = new THREE.Group();
        fg.position.set(bx * sc, 3.35 * sc, 7.4 * sc);
        const fOuter = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45 * sc, 1.15 * sc, 7)), emberMat);
        const fInner = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(0.26 * sc, 0.78 * sc, 6)),
          trackMat(new THREE.MeshBasicMaterial({ color: '#ffe17a' }))
        );
        fg.add(fOuter, fInner);
        citadel.add(ped, bowl, fg);
        fireFlames.push({ group: fg, phase: idx * 2.2 + 0.5 });
      });
    }

    for (let i = -1; i <= 1; i++) {
      addWindow(citadel, i * 3.1 * sc, 8.6 * sc, 4.8 * sc, 0, 1.05 * sc, 1.8 * sc, kId);
    }

    const towerOffsets: Array<[number, number]> = [
      [-6.3, -4.7],
      [6.3, -4.7],
      [-6.3, 4.7],
      [6.3, 4.7],
    ];
    towerOffsets.forEach(([ox, oz]) => {
      const h = isCap ? 15.8 : 10.8;
      const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.85 * sc, 2.25 * sc, h * sc, 14)), m.stone);
      tower.position.set(ox * sc, h * 0.5 * sc, oz * sc);
      tower.castShadow = true;
      tower.receiveShadow = true;
      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15 * sc, 1.9 * sc, 0.75 * sc, 14)), m.stone);
      collar.position.set(ox * sc, h * sc, oz * sc);
      citadel.add(tower, collar);

      const cap =
        kId === 'solkhar'
          ? new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.0 * sc, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), m.roof)
          : new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.45 * sc, 5.2 * sc, 14)), spireMat);
      cap.position.set(ox * sc, (h + (kId === 'solkhar' ? 0.1 : 2.6)) * sc, oz * sc);
      cap.castShadow = true;
      citadel.add(cap);
    });

    if (kId === 'solkhar') {
      const grandDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(4.6 * sc, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)), m.roof);
      grandDome.position.y = 11.6 * sc;
      const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45 * sc, 2.8 * sc, 8)), goldTrimMat);
      finial.position.y = 16.9 * sc;
      citadel.add(grandDome, finial);
    } else {
      const upperSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.45 * sc, 3.1 * sc, 8.6 * sc, 10)), m.stone);
      upperSpire.position.y = 14.8 * sc;
      upperSpire.castShadow = true;
      const spireRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.35 * sc, 8.2 * sc, 10)), spireMat);
      spireRoof.position.y = 22.9 * sc;
      spireRoof.castShadow = true;
      const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.58 * sc)), goldTrimMat);
      finial.position.y = 27.3 * sc;
      citadel.add(upperSpire, spireRoof, finial);
    }

    if (isCap) {
      // Flanking crenellated curtain walls + trimmed hedges
      const wallDefs: Array<[number, number, number, number]> = [
        [-22, 10, 1.8, 32],
        [22, 10, 1.8, 32],
        [-13.5, 26, 17, 1.8],
        [13.5, 26, 17, 1.8],
      ];
      wallDefs.forEach(([wx, wz, ww, wd]) => {
        const gy = groundHeightAt(s.x + wx, s.z + wz);
        const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 5.4, wd)), m.stone);
        w.position.set(s.x + wx, gy + 2.5, s.z + wz);
        w.castShadow = true;
        w.receiveShadow = true;
        group.add(w);
        const count = ww > wd ? 5 : 9;
        for (let i = 0; i < count; i++) {
          const frac = i / (count - 1) - 0.5;
          const mx = ww > wd ? s.x + wx + frac * (ww - 1.5) : s.x + wx;
          const mz = ww > wd ? s.z + wz : s.z + wz + frac * (wd - 1.5);
          const merlon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.05, 1.1)), m.stone);
          merlon.position.set(mx, gy + 5.7, mz);
          group.add(merlon);
        }
      });
      const gY = groundHeightAt(s.x, s.z + 26);
      const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 2.1, 2.4)), m.stone);
      lintel.position.set(s.x, gY + 6.3, s.z + 26);
      lintel.castShadow = true;
      group.add(lintel);

      // Circular Courtyard Stone Fountain + Lion Statue Plinth (matches Kingdom House sheet!)
      const fy = groundHeightAt(s.x, s.z + 11.5);
      const fountain = new THREE.Group();
      fountain.position.set(s.x, fy, s.z + 11.5);
      const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 0.72, 20)), m.stone);
      basin.position.y = 0.36;
      basin.castShadow = true;
      const waterDisk = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(3.05, 20)),
        trackMat(new THREE.MeshPhysicalMaterial({ color: '#3ea4bf', roughness: 0.12, clearcoat: 1 }))
      );
      waterDisk.rotation.x = -Math.PI / 2;
      waterDisk.position.y = 0.66;
      const tier1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.68, 1.85, 10)), m.stone);
      tier1.position.y = 1.25;
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 0.55, 0.38, 14)), m.stone);
      bowl.position.y = 2.05;
      const jet = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.95, 8)), trackMat(new THREE.MeshBasicMaterial({ color: '#d8f3fa', transparent: true, opacity: 0.72 })));
      jet.position.y = 2.68;
      fountain.add(basin, waterDisk, tier1, bowl, jet);
      group.add(fountain);

      // Sculpted limestone lion guardian statue flanking the fountain
      const lionPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.25, 2.3)), m.stone);
      lionPlinth.position.set(s.x + 5.2, fy + 0.62, s.z + 11.5);
      const lionBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.78, 1.45)), m.stone);
      lionBody.position.set(s.x + 5.2, fy + 1.62, s.z + 11.5);
      const lionHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 10, 8)), m.stone);
      lionHead.position.set(s.x + 5.2, fy + 2.15, s.z + 12.1);
      group.add(lionPlinth, lionBody, lionHead);

      // Trimmed courtyard hedges lining the castle walls
      [-11, 11].forEach((hx) => {
        const hedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.1, 1.15)), hedgeMat);
        hedge.position.set(s.x + hx, gY + 0.55, s.z + 24.4);
        group.add(hedge);
      });

      addBanner(s.x - 5.2, s.z + 26.8, kId, 7.8);
      addBanner(s.x + 5.2, s.z + 26.8, kId, 7.8);
      addLantern(s.x - 4.4, s.z + 21.5);
      addLantern(s.x + 4.4, s.z + 21.5);
    }

    group.add(citadel);
  };

  // Build every walkable Capital (Kingdom House), City (City Villa), Village (Village Cottage + Windmill), Forge, Campfire, Timber & Herb Spot!
  const rng = seededRand(123456);
  WALKABLE_SETTLEMENTS.forEach((s) => {
    if (s.tier === 'capital' || s.tier === 'city') {
      addCitadel(s);
      addMarketStall(s.x - 8.5, s.z + 10.5, 0.35);
      addMarketStall(s.x + 8.5, s.z + 10.5, -0.35);
      addBlacksmithForge(s.x + 12.2, s.z + 1.8, s.kingdomId, -Math.PI / 2, `forge_${s.id}`);
      addCampfireHearth(s.x - 5.5, s.z + 15.2, s.kingdomId, `fire_${s.id}`);
      addTimberSpot(s.x + 17.5, s.z + 10.2, s.kingdomId, `timber_${s.id}`);
      addHerbPatch(s.x - 16.5, s.z + 11.5, s.kingdomId, `herb_${s.id}`);
      if (s.tier === 'capital') {
        addMarketStall(s.x - 13.5, s.z + 2.5, Math.PI / 2 - 0.15);
        addWindmill(s.x + 30.5, s.z + 24.5, s.kingdomId, -0.35);
      }
    } else {
      addWell(s.x, s.z, s.kingdomId);
      addBanner(s.x + 3.0, s.z + 3.0, s.kingdomId, 5.4);
      addMarketStall(s.x - 4.8, s.z + 2.6, 0.55);
      addCampfireHearth(s.x + 4.2, s.z + 5.8, s.kingdomId, `fire_${s.id}`);
      addHerbPatch(s.x - 6.8, s.z - 2.5, s.kingdomId, `herb_${s.id}`);
      addWindmill(s.x - 12.5, s.z - 10.2, s.kingdomId, 0.45);
    }

    const houseCount = s.tier === 'capital' ? 10 : s.tier === 'city' ? 6 : 4;
    for (let i = 0; i < houseCount; i++) {
      const ang = (i / houseCount) * Math.PI * 1.45 - Math.PI * 0.22;
      const dist = (s.tier === 'capital' ? 17.2 : s.tier === 'city' ? 13.6 : 9.4) + (i % 2) * 3.8;
      const hx = s.x + Math.cos(ang) * dist;
      const hz = s.z + Math.sin(ang) * dist * 0.85;
      const yaw = Math.atan2(s.x - hx, s.z - hz);

      if (s.tier === 'city') {
        addCityVilla(hx, hz, s.kingdomId, 0.78 + rng() * 0.16, yaw, `${s.name} Villa`);
      } else if (s.tier === 'village') {
        addVillageCottage(hx, hz, s.kingdomId, 0.86 + rng() * 0.2, yaw, `${s.name} Cottage`);
      } else if (i % 2 === 0) {
        addHouse(hx, hz, s.kingdomId, 0.82 + rng() * 0.26, yaw, `${s.name} Manor`);
      } else {
        addVillageCottage(hx, hz, s.kingdomId, 0.9 + rng() * 0.18, yaw, `${s.name} Cottage`);
      }
    }

    const lanternCount = s.tier === 'capital' ? 6 : 3;
    for (let i = 0; i < lanternCount; i++) {
      const la = (i / lanternCount) * Math.PI * 2;
      addLantern(s.x + Math.cos(la) * 8.6, s.z + Math.sin(la) * 8.6);
    }
  });

  // ---- 5. CENTRAL CROSSROADS MONUMENT (0, 0) ----
  const cY = groundHeightAt(0, 0);
  const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.8, 8.0, 0.78, 16)), kMats.sylvana.stone);
  dais.position.set(0, cY + 0.38, 0);
  dais.receiveShadow = true;
  const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.72, 1.45, 8.2, 4)), kMats.valdoria.stone);
  obelisk.position.set(0, cY + 4.5, 0);
  obelisk.rotation.y = Math.PI / 4;
  obelisk.castShadow = true;
  const crownOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.76)), goldTrimMat);
  crownOrb.position.set(0, cY + 9.4, 0);
  group.add(dais, obelisk, crownOrb);
  addCampfireHearth(6.2, 11.2, 'sylvana', 'fire_crossroads');

  (['frostvale', 'solkhar', 'valdoria', 'sylvana'] as KingdomId[]).forEach((kId, idx) => {
    const a = idx * (Math.PI / 2) + Math.PI / 4;
    addBanner(Math.cos(a) * 6.5, Math.sin(a) * 6.5, kId, 5.6);
    addLantern(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
  });

  // ---- 6. WIND-SWAYING TREES, SWAYING WILD GRASS & BOULDERS ----
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.42, 2.5, 7));
  const pineTierGeo = trackGeo(new THREE.ConeGeometry(1.82, 3.0, 9));
  const oakCrownGeo = trackGeo(new THREE.IcosahedronGeometry(1.68, 1));
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.4, 1));
  const grassBladeGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.95, 4));
  grassBladeGeo.translate(0, 0.45, 0);

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodColor, color: '#6b533b', roughness: 0.94 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
  const oakMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneColor, color: '#ffffff', roughness: 0.92 }));

  // Make trees & wild meadow grass physically sway with the live wind!
  applyWindShader(pineMat, windUniforms, 0.22, 1.35);
  applyWindShader(oakMat, windUniforms, 0.28, 1.25);
  applyWindShader(grassMat, windUniforms, 0.36, 0.05);

  const maxTrees = isSoftwareGl ? 240 : 440;
  const pineMatrices: THREE.Matrix4[] = [];
  const pineColors: THREE.Color[] = [];
  const oakMatrices: THREE.Matrix4[] = [];
  const oakColors: THREE.Color[] = [];
  const trunkMatrices: THREE.Matrix4[] = [];
  const rockMatrices: THREE.Matrix4[] = [];
  const rockColors: THREE.Color[] = [];
  const grassMatrices: THREE.Matrix4[] = [];
  const grassColors: THREE.Color[] = [];

  const isClearOfSettlements = (x: number, z: number, minPad: number) => {
    if (Math.hypot(x, z) < 22) return false;
    for (let i = 0; i < WALKABLE_SETTLEMENTS.length; i++) {
      const s = WALKABLE_SETTLEMENTS[i];
      if (Math.hypot(x - s.x, z - s.z) < s.radius + minPad) return false;
    }
    return true;
  };

  for (let i = 0; i < maxTrees; i++) {
    const x = (rng() * 2 - 1) * 218;
    const z = (rng() * 2 - 1) * 218;
    if (!isClearOfSettlements(x, z, 4.5)) continue;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.45 || y > 24) continue;

    const scale = 0.82 + rng() * 0.78;
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);

    if (x < 0 && z > 0) {
      if (Math.hypot(x - KINGDOMS.solkhar.capitalX, z - KINGDOMS.solkhar.capitalZ) > 44) continue;
      dummy.position.set(x, y + 1.5 * scale, z);
      dummy.scale.set(scale * 0.78, scale * 1.38, scale * 0.78);
      dummy.updateMatrix();
      trunkMatrices.push(dummy.matrix.clone());
      for (let f = 0; f < 5; f++) {
        const fa = (f / 5) * Math.PI * 2;
        dummy.position.set(x + Math.cos(fa) * 0.8 * scale, y + (3.15 + (f % 2) * 0.25) * scale, z + Math.sin(fa) * 0.8 * scale);
        dummy.rotation.set(0.18, fa, 0);
        dummy.scale.set(scale * 0.95, scale * 0.26, scale * 0.95);
        dummy.updateMatrix();
        oakMatrices.push(dummy.matrix.clone());
        oakColors.push(new THREE.Color().setHSL(0.27 + rng() * 0.04, 0.46, 0.3 + rng() * 0.06));
      }
      dummy.rotation.set(0, 0, 0);
    } else if (z < 0) {
      dummy.position.set(x, y + 1.15 * scale, z);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunkMatrices.push(dummy.matrix.clone());
      const snowDust = x < 0 ? 0.19 : 0;
      const baseHue = 0.34 + rng() * 0.045;
      const tiers = [
        { oy: 2.85, sx: 1.12, sy: 0.95, light: 0.19 },
        { oy: 4.15, sx: 0.86, sy: 0.95, light: 0.23 },
        { oy: 5.35, sx: 0.58, sy: 0.92, light: 0.29 },
      ];
      tiers.forEach((tr) => {
        dummy.position.set(x, y + tr.oy * scale, z);
        dummy.scale.set(scale * tr.sx, scale * tr.sy, scale * tr.sx);
        dummy.updateMatrix();
        pineMatrices.push(dummy.matrix.clone());
        pineColors.push(new THREE.Color().setHSL(baseHue, 0.36 - snowDust * 0.7, tr.light + snowDust + rng() * 0.04));
      });
    } else {
      dummy.position.set(x, y + 1.2 * scale, z);
      dummy.scale.set(scale * 1.12, scale * 1.12, scale * 1.12);
      dummy.updateMatrix();
      trunkMatrices.push(dummy.matrix.clone());
      const hue = 0.22 + rng() * 0.09;
      for (let l = 0; l < 4; l++) {
        const ang = l * 1.7 + rng() * 0.5;
        const rad = l === 0 ? 0 : 0.84 * scale;
        dummy.position.set(x + Math.cos(ang) * rad, y + (l === 0 ? 3.7 : 3.0) * scale, z + Math.sin(ang) * rad);
        dummy.scale.setScalar(scale * (l === 0 ? 0.96 : 0.74));
        dummy.updateMatrix();
        oakMatrices.push(dummy.matrix.clone());
        oakColors.push(new THREE.Color().setHSL(hue, 0.48, (l === 0 ? 0.34 : 0.25) + rng() * 0.08));
      }
    }
  }

  // Abundant wind-rippling wild grass & golden wheat tufts across meadows
  const maxGrass = isSoftwareGl ? 600 : 1800;
  for (let i = 0; i < maxGrass; i++) {
    const x = (rng() * 2 - 1) * 195;
    const z = (rng() * 2 - 1) * 195;
    if (x < -15 && z > 15) continue; // skip barren desert dunes
    if (!isClearOfSettlements(x, z, 2.5)) continue;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.35 || y > 16) continue;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = 0.75 + rng() * 0.95;
    dummy.scale.set(sc * 0.9, sc, sc * 0.9);
    dummy.updateMatrix();
    grassMatrices.push(dummy.matrix.clone());
    if (z < 0 && x < 0) {
      grassColors.push(new THREE.Color().setHSL(0.54, 0.14, 0.72 + rng() * 0.14)); // frost tuft
    } else if (x > 25 && z > 25 && rng() > 0.6) {
      grassColors.push(new THREE.Color().setHSL(0.12 + rng() * 0.03, 0.56, 0.48 + rng() * 0.12)); // golden wheat
    } else {
      grassColors.push(new THREE.Color().setHSL(0.24 + rng() * 0.06, 0.46, 0.28 + rng() * 0.12)); // lush meadow
    }
  }

  for (let i = 0; i < (isSoftwareGl ? 75 : 140); i++) {
    const x = (rng() * 2 - 1) * 222;
    const z = (rng() * 2 - 1) * 222;
    if (!isClearOfSettlements(x, z, 6)) continue;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL) continue;
    const sc = 0.6 + rng() * 2.2;
    dummy.position.set(x, y + sc * 0.28, z);
    dummy.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
    dummy.scale.set(sc * 1.25, sc * 0.7, sc);
    dummy.updateMatrix();
    rockMatrices.push(dummy.matrix.clone());
    const tone = x < 0 && z > 0 ? new THREE.Color('#b08d63') : x < 0 && z < 0 ? new THREE.Color('#8b9aa8') : new THREE.Color('#82877f');
    rockColors.push(tone);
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
  addInstanced(pineTierGeo, pineMat, pineMatrices, pineColors, true);
  addInstanced(oakCrownGeo, oakMat, oakMatrices, oakColors, true);
  addInstanced(grassBladeGeo, grassMat, grassMatrices, grassColors, false);
  addInstanced(reedGeo, reedMat, reedMats, undefined, false);
  addInstanced(lilyGeo, lilyMat, lilyMats, undefined, false);
  addInstanced(rockGeo, rockMat, rockMatrices, rockColors, false);

  // ---- 7. WILD FOREST DEER (Interactive Hunting Wildlife!) ----
  const deerFurMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8f6239', roughness: 0.85 }));
  const deerBellyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d7c2a3', roughness: 0.88 }));
  const antlerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4c3824', roughness: 0.82 }));
  const spawnDeer = (id: string, x: number, z: number) => {
    const dg = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.56, 1.32)), deerFurMat);
    body.position.y = 1.02;
    body.castShadow = true;
    const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.2, 1.0)), deerBellyMat);
    chest.position.y = 0.78;
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.58, 7)), deerFurMat);
    neck.position.set(0, 1.42, 0.55);
    neck.rotation.x = 0.35;
    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.44)), deerFurMat);
    head.position.set(0, 1.66, 0.78);
    const tail = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 6, 5)), deerBellyMat);
    tail.position.set(0, 1.18, -0.72);
    const antlerL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.035, 0.46, 5)), antlerMat);
    antlerL.position.set(-0.14, 1.94, 0.7);
    antlerL.rotation.z = 0.35;
    const antlerR = antlerL.clone();
    antlerR.position.x = 0.14;
    antlerR.rotation.z = -0.35;
    dg.add(body, chest, neck, head, tail, antlerL, antlerR);

    const legs: THREE.Mesh[] = [];
    [[-0.22, 0.45], [0.22, 0.45], [-0.22, -0.45], [0.22, -0.45]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.045, 0.78, 6)), deerFurMat);
      leg.position.set(lx, 0.42, lz);
      leg.castShadow = true;
      dg.add(leg);
      legs.push(leg);
    });

    const gy = groundHeightAt(x, z);
    dg.position.set(x, gy, z);
    group.add(dg);
    wildlife.push({
      id,
      kind: 'deer',
      group: dg,
      legs,
      homeX: x,
      homeZ: z,
      x,
      z,
      yaw: Math.random() * Math.PI * 2,
      targetX: x,
      targetZ: z,
      wait: 2 + Math.random() * 4,
      alive: true,
      respawnTimer: 0,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const deerCoords: Array<[number, number]> = [
    [48, 92], [88, 108], [108, 72], [38, 134], [122, 118],
    [-46, -68], [-82, -118], [58, -68], [86, -124], [128, -82],
    [10, 42], [-22, -48], [62, 26], [30, 86],
  ];
  deerCoords.forEach(([dx, dz], idx) => spawnDeer(`deer_${idx}`, dx, dz));

  // ---- 8. HIDDEN QUEST SHIMMERING RELIC BEACONS ----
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
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 1.1, 8)), kMats[hq.kingdomId].stone);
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
    waterUniforms,
    skyMesh,
    skyUniforms,
    windUniforms,
    windowGlowMat,
    doors,
    stations,
    smokeWisps,
    fireFlames,
    wildlife,
    fishMeshes,
    windmillBlades,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
