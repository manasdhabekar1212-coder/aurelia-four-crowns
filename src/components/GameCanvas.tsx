import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AmbientChatter,
  CharacterAppearance,
  Kingdom,
  KingdomId,
  NpcProfile,
  RemotePlayerState,
  Settlement,
  WeatherKind,
} from '../game/types';
import {
  HIDDEN_QUESTS,
  KINGDOMS,
  NPC_LIST,
  RANK_INFO,
  WORLD_HALF_SIZE,
  getKingdomAt,
  getNearestSettlement,
  groundHeightAt,
} from '../game/worldData';
import { createProceduralTextures } from '../game/textures';
import { buildOpenWorld } from '../game/worldBuilder';
import {
  RiggedCharacter,
  animateCharacterRig,
  appearanceFromNpc,
  buildCharacterRig,
} from '../game/characterBuilder';
import { audioEngine } from '../game/audio';

export interface ProjectedLabel {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  kind: 'npc' | 'remote' | 'quest';
  accent: string;
}

export interface LiveWorldTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  kingdom: Kingdom;
  nearestSettlement: Settlement;
  nearestDist: number;
  weather: WeatherKind;
  timeOfDay: number;
  nearestNpc: NpcProfile | null;
  nearestNpcDist: number;
}

interface GameCanvasProps {
  appearance: CharacterAppearance;
  weatherOverride: WeatherKind | 'auto';
  timeOfDay: number;
  paused: boolean;
  teleportTarget: { x: number; z: number; nonce: number } | null;
  initialPosition: { x: number; z: number };
  remotePlayers: RemotePlayerState[];
  completedQuestIds: string[];
  onTelemetry: (t: LiveWorldTelemetry) => void;
  onPlayerMove: (x: number, y: number, z: number, yaw: number, speed: number, kingdomId: KingdomId) => void;
  onInteractNpc: (npc: NpcProfile) => void;
  onDiscoverQuest: (questId: string) => void;
  onAmbientChatter: (chatter: AmbientChatter) => void;
  mobileInputRef: React.MutableRefObject<{ mx: number; mz: number; sprint: boolean; jump: boolean }>;
}

const detectSoftwareGl = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
};

// Reusable math scratch variables (zero GC in loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

export default function GameCanvas(props: GameCanvasProps) {
  const {
    appearance,
    weatherOverride,
    timeOfDay,
    paused,
    teleportTarget,
    initialPosition,
    remotePlayers,
    completedQuestIds,
    onTelemetry,
    onPlayerMove,
    onInteractNpc,
    onDiscoverQuest,
    onAmbientChatter,
    mobileInputRef,
  } = props;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [contextLost, setContextLost] = useState(false);

  // Refs synced from React props so WebGL loop never tears down
  const propsRef = useRef(props);
  propsRef.current = props;

  const playerRigRef = useRef<RiggedCharacter | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const contactTexRef = useRef<THREE.Texture | null>(null);
  const playerPosRef = useRef({ x: initialPosition.x, y: groundHeightAt(initialPosition.x, initialPosition.z), z: initialPosition.z, vy: 0, yaw: 0, speed: 0 });
  const cameraOrbitRef = useRef({ yaw: Math.PI * 0.15, pitch: 0.34, distance: 10.5 });

  // Handle teleport requests smoothly
  useEffect(() => {
    if (!teleportTarget) return;
    const gy = groundHeightAt(teleportTarget.x, teleportTarget.z);
    playerPosRef.current.x = teleportTarget.x;
    playerPosRef.current.z = teleportTarget.z;
    playerPosRef.current.y = gy;
    playerPosRef.current.vy = 0;
  }, [teleportTarget]);

  // Rebuild player 3D avatar when customization changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (playerRigRef.current) {
      scene.remove(playerRigRef.current.root);
      playerRigRef.current.dispose();
    }
    const rig = buildCharacterRig(appearance, contactTexRef.current ?? undefined);
    rig.root.position.set(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z);
    rig.root.rotation.y = playerPosRef.current.yaw;
    scene.add(rig.root);
    playerRigRef.current = rig;
  }, [appearance]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'default' });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color('#6f96b8');
    scene.fog = new THREE.FogExp2('#b9c7bd', 0.0046);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 420);

    // Three-point outdoor lighting rig
    const hemi = new THREE.HemisphereLight('#b5d0eb', '#5d5342', 0.78);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0d1', 2.35);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight('#8ab8db', 0.55);
    rim.position.set(-40, 28, -50);
    scene.add(rim);

    // Procedural textures & Open World geometry
    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    contactTexRef.current = textures.contactShadow;
    const world = buildOpenWorld(textures, isSoftwareGl);
    scene.add(world.group);

    // Player Character
    const initialRig = buildCharacterRig(propsRef.current.appearance, textures.contactShadow);
    scene.add(initialRig.root);
    playerRigRef.current = initialRig;

    // ---- DYNAMIC WEATHER PARTICLE SYSTEM ----
    const precipCount = isSoftwareGl ? 380 : 1200;
    const precipGeo = new THREE.BufferGeometry();
    const precipPos = new Float32Array(precipCount * 3);
    for (let i = 0; i < precipCount; i++) {
      precipPos[i * 3] = (Math.random() - 0.5) * 68;
      precipPos[i * 3 + 1] = Math.random() * 28;
      precipPos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    precipGeo.setAttribute('position', new THREE.BufferAttribute(precipPos, 3));
    const precipMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const precipPoints = new THREE.Points(precipGeo, precipMat);
    precipPoints.frustumCulled = false;
    scene.add(precipPoints);

    // ---- NPC STREAMING POOL (Streams closest 32 of 220 intelligent NPCs smoothly) ----
    const activeNpcs = new Map<
      string,
      { npc: NpcProfile; rig: RiggedCharacter; x: number; z: number; yaw: number; phase: number; targetX: number; targetZ: number; wait: number }
    >();

    // ---- REMOTE CO-OP PLAYERS MAP ----
    const remoteRigs = new Map<
      string,
      { rig: RiggedCharacter; name: string; rankId: string; x: number; y: number; z: number; yaw: number; speed: number; sig: string }
    >();

    // Pre-warm shaders once on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ---- INPUT HANDLING ----
    const keys: Record<string, boolean> = {};
    let dragPointerId: number | null = null;
    let lastPX = 0;
    let lastPY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keys[e.code] = true;
      if (e.code === 'KeyE' && !propsRef.current.paused) {
        const nearest = findNearestNpc(playerPosRef.current.x, playerPosRef.current.z);
        if (nearest && nearest.dist < 8.5) {
          propsRef.current.onInteractNpc(nearest.npc);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement || dragPointerId !== null) return;
      dragPointerId = e.pointerId;
      lastPX = e.clientX;
      lastPY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragPointerId !== e.pointerId) return;
      const dx = e.clientX - lastPX;
      const dy = e.clientY - lastPY;
      lastPX = e.clientX;
      lastPY = e.clientY;
      cameraOrbitRef.current.yaw -= dx * 0.0055;
      cameraOrbitRef.current.pitch = THREE.MathUtils.clamp(cameraOrbitRef.current.pitch + dy * 0.0045, 0.14, 1.05);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dragPointerId === e.pointerId) {
        dragPointerId = null;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (e.target !== renderer.domElement) return;
      cameraOrbitRef.current.distance = THREE.MathUtils.clamp(cameraOrbitRef.current.distance + e.deltaY * 0.008, 4.5, 22);
    };
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);

    const findNearestNpc = (px: number, pz: number): { npc: NpcProfile; dist: number } | null => {
      let best: NpcProfile | null = null;
      let bestD = Infinity;
      activeNpcs.forEach((entry) => {
        const d = Math.hypot(entry.x - px, entry.z - pz);
        if (d < bestD) {
          bestD = d;
          best = entry.npc;
        }
      });
      return best ? { npc: best, dist: bestD } : null;
    };

    // ---- ANIMATION LOOP ----
    let alive = true;
    let frameId = 0;
    let lastNpcSync = 0;
    let lastHudSync = 0;
    let lastChatter = 0;
    let lastFootstep = 0;
    let lightningTimer = 6;
    const weatherClockRef = { currentWeather: 'clear' as WeatherKind, nextShift: 28, timer: 0 };

    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!alive) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (!alive) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const t = clock.elapsedTime;
      const p = propsRef.current;
      const pos = playerPosRef.current;

      // 1) Player movement (camera-relative WASD + mobile joystick)
      if (!p.paused) {
        let moveX = mobileInputRef.current.mx;
        let moveZ = mobileInputRef.current.mz;
        if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

        const isSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || mobileInputRef.current.sprint);
        const targetSpeed = isSprint ? 13.5 : 7.6;

        _moveDir.set(0, 0, 0);
        if (Math.hypot(moveX, moveZ) > 0.05) {
          const sinY = Math.sin(cameraOrbitRef.current.yaw);
          const cosY = Math.cos(cameraOrbitRef.current.yaw);
          _forward.set(-sinY, 0, -cosY);
          _right.set(cosY, 0, -sinY);
          _moveDir.addScaledVector(_forward, -moveZ).addScaledVector(_right, moveX).normalize();

          pos.x = THREE.MathUtils.clamp(pos.x + _moveDir.x * targetSpeed * dt, -220, 220);
          pos.z = THREE.MathUtils.clamp(pos.z + _moveDir.z * targetSpeed * dt, -220, 220);
          const desiredYaw = Math.atan2(_moveDir.x, _moveDir.z);
          let deltaYaw = desiredYaw - pos.yaw;
          while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
          while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
          pos.yaw += deltaYaw * (1 - Math.exp(-12 * dt));
          pos.speed = THREE.MathUtils.lerp(pos.speed, targetSpeed, 1 - Math.exp(-10 * dt));

          if (t - lastFootstep > (isSprint ? 0.27 : 0.42)) {
            audioEngine.playFootstep();
            lastFootstep = t;
          }
        } else {
          pos.speed = THREE.MathUtils.lerp(pos.speed, 0, 1 - Math.exp(-10 * dt));
        }

        const gy = groundHeightAt(pos.x, pos.z);
        if ((keys['Space'] || mobileInputRef.current.jump) && pos.y <= gy + 0.08) {
          pos.vy = 7.4;
          mobileInputRef.current.jump = false;
        }
        pos.vy -= 18.5 * dt;
        pos.y += pos.vy * dt;
        if (pos.y < gy) {
          pos.y = gy;
          pos.vy = 0;
        }
      }

      if (playerRigRef.current) {
        playerRigRef.current.root.position.set(pos.x, pos.y, pos.z);
        playerRigRef.current.root.rotation.y = pos.yaw;
        animateCharacterRig(playerRigRef.current, pos.speed, t, dt);
      }

      const currentKingdom = getKingdomAt(pos.x, pos.z);
      p.onPlayerMove(pos.x, pos.y, pos.z, pos.yaw, pos.speed, currentKingdom.id);

      // 2) Smooth Third-Person RPG Camera
      const orb = cameraOrbitRef.current;
      const camTargetX = pos.x;
      const camTargetY = pos.y + 1.85;
      const camTargetZ = pos.z;
      const desiredCamX = camTargetX + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.distance;
      const desiredCamY = Math.max(
        groundHeightAt(camTargetX + Math.sin(orb.yaw) * orb.distance, camTargetZ + Math.cos(orb.yaw) * orb.distance) + 1.4,
        camTargetY + Math.sin(orb.pitch) * orb.distance
      );
      const desiredCamZ = camTargetZ + Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.distance;
      const camDamp = 1 - Math.exp(-9 * dt);
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, camDamp);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, camDamp);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, camDamp);
      camera.lookAt(camTargetX, camTargetY, camTargetZ);

      // 3) Dynamic Weather & Time-of-Day Lighting
      weatherClockRef.timer += dt;
      if (p.weatherOverride === 'auto') {
        if (weatherClockRef.timer > weatherClockRef.nextShift) {
          weatherClockRef.timer = 0;
          weatherClockRef.nextShift = 28 + Math.random() * 24;
          const pool = currentKingdom.possibleWeathers;
          weatherClockRef.currentWeather = pool[Math.floor(Math.random() * pool.length)];
        }
      } else {
        weatherClockRef.currentWeather = p.weatherOverride;
      }
      const activeWeather = weatherClockRef.currentWeather;
      audioEngine.updateWeather(activeWeather);

      const sunAngle = ((p.timeOfDay - 6) / 24) * Math.PI * 2;
      const sunElev = Math.sin(sunAngle);
      const daylight = THREE.MathUtils.clamp((sunElev + 0.25) / 1.05, 0.08, 1);

      sun.position.set(pos.x + Math.cos(sunAngle) * 70, pos.y + Math.max(14, sunElev * 75), pos.z + 32);
      sun.target.position.set(pos.x, pos.y, pos.z);

      let stormDim = activeWeather === 'thunderstorm' ? 0.55 : activeWeather === 'rain' ? 0.72 : activeWeather === 'sandstorm' ? 0.78 : activeWeather === 'fog' ? 0.8 : 1.0;
      if (activeWeather === 'thunderstorm') {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          stormDim = 2.1;
          audioEngine.playThunder();
          lightningTimer = 7 + Math.random() * 9;
        }
      }
      sun.intensity = (0.35 + daylight * 2.1) * stormDim;
      sun.color.set(sunElev < 0.18 ? '#ffbe82' : '#fff0d4');
      hemi.intensity = (0.3 + daylight * 0.58) * (activeWeather === 'thunderstorm' ? 0.7 : 1.0);

      // Blend horizon/fog colors smoothly to biome & day cycle
      _colorA.set(currentKingdom.skyTopColor).multiplyScalar(0.18 + daylight * 0.85);
      _colorB.set(currentKingdom.fogColor).multiplyScalar(0.2 + daylight * 0.82);
      if (activeWeather === 'sandstorm') _colorB.lerp(new THREE.Color('#c79752'), 0.55);
      if (activeWeather === 'thunderstorm') _colorB.lerp(new THREE.Color('#2c3645'), 0.45);
      (scene.background as THREE.Color).lerp(_colorA.clone().lerp(_colorB, 0.52), 1 - Math.exp(-1.5 * dt));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_colorB, 1 - Math.exp(-1.5 * dt));
        const targetDensity =
          activeWeather === 'sandstorm'
            ? 0.015
            : activeWeather === 'fog'
            ? 0.012
            : activeWeather === 'thunderstorm'
            ? 0.0095
            : activeWeather === 'snow'
            ? 0.0085
            : activeWeather === 'rain'
            ? 0.0075
            : 0.0038;
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, 1 - Math.exp(-2 * dt));
      }

      // Precipitation particle motion
      const pAttr = precipGeo.attributes.position as THREE.BufferAttribute;
      if (activeWeather === 'rain' || activeWeather === 'snow' || activeWeather === 'sandstorm' || activeWeather === 'thunderstorm') {
        precipMat.opacity = THREE.MathUtils.lerp(precipMat.opacity, activeWeather === 'snow' ? 0.82 : activeWeather === 'sandstorm' ? 0.62 : 0.72, 1 - Math.exp(-4 * dt));
        precipMat.color.set(activeWeather === 'sandstorm' ? '#deb16d' : activeWeather === 'snow' ? '#f2f7fc' : '#b7cfe6');
        precipMat.size = activeWeather === 'snow' ? 0.34 : activeWeather === 'sandstorm' ? 0.38 : 0.22;
        const fallSpeed = activeWeather === 'snow' ? 4.2 : activeWeather === 'sandstorm' ? 1.8 : 26;
        const driftX = activeWeather === 'sandstorm' ? 18 : activeWeather === 'snow' ? Math.sin(t) * 2.2 : 3.2;
        for (let i = 0; i < precipCount; i++) {
          let px = pAttr.getX(i) + driftX * dt;
          let py = pAttr.getY(i) - fallSpeed * dt;
          let pz = pAttr.getZ(i);
          if (py < -2) {
            py = 26;
            px = (Math.random() - 0.5) * 68;
            pz = (Math.random() - 0.5) * 68;
          }
          if (px > 34) px = -34;
          pAttr.setXYZ(i, px, py, pz);
        }
        pAttr.needsUpdate = true;
        precipPoints.position.set(pos.x, pos.y, pos.z);
      } else {
        precipMat.opacity = THREE.MathUtils.lerp(precipMat.opacity, 0, 1 - Math.exp(-3 * dt));
      }

      // Gentle wind animation on banners + beacon spin
      world.bannerMeshes.forEach((flag, idx) => {
        flag.rotation.y = Math.sin(t * 2.4 + idx) * 0.22;
      });
      world.questBeaconMeshes.forEach((mesh, qId) => {
        const done = p.completedQuestIds.includes(qId);
        mesh.visible = !done;
        if (!done) {
          mesh.rotation.y = t * 1.4;
          mesh.position.y += Math.sin(t * 2.6) * 0.002;
          const hq = HIDDEN_QUESTS.find((q) => q.id === qId);
          if (hq && Math.hypot(pos.x - hq.triggerX, pos.z - hq.triggerZ) < 5.5) {
            p.onDiscoverQuest(qId);
          }
        }
      });

      // 4) Stream nearby NPCs from the 220-NPC population every 0.8s
      if (t - lastNpcSync > 0.8) {
        lastNpcSync = t;
        const ranked = NPC_LIST.map((npc) => ({
          npc,
          d: Math.hypot(npc.homeX - pos.x, npc.homeZ - pos.z),
        }))
          .filter((item) => item.d < 68)
          .sort((a, b) => a.d - b.d)
          .slice(0, isSoftwareGl ? 16 : 30);

        const keepIds = new Set(ranked.map((r) => r.npc.id));
        activeNpcs.forEach((entry, id) => {
          if (!keepIds.has(id)) {
            scene.remove(entry.rig.root);
            entry.rig.dispose();
            activeNpcs.delete(id);
          }
        });
        ranked.forEach(({ npc }) => {
          if (!activeNpcs.has(npc.id)) {
            const rig = buildCharacterRig(appearanceFromNpc(npc), textures.contactShadow);
            const gy = groundHeightAt(npc.homeX, npc.homeZ);
            rig.root.position.set(npc.homeX, gy, npc.homeZ);
            scene.add(rig.root);
            activeNpcs.set(npc.id, {
              npc,
              rig,
              x: npc.homeX,
              z: npc.homeZ,
              yaw: Math.random() * Math.PI * 2,
              phase: Math.random() * Math.PI * 2,
              targetX: npc.homeX,
              targetZ: npc.homeZ,
              wait: Math.random() * 4,
            });
          }
        });
      }

      // Animate & wander streamed NPCs
      activeNpcs.forEach((entry) => {
        const distPlayer = Math.hypot(entry.x - pos.x, entry.z - pos.z);
        let speed = 0;
        if (distPlayer < 5.2) {
          // Turn to politely face player when nearby
          const targetYaw = Math.atan2(pos.x - entry.x, pos.z - entry.z);
          entry.yaw = THREE.MathUtils.lerp(entry.yaw, targetYaw, 1 - Math.exp(-6 * dt));
        } else {
          entry.wait -= dt;
          if (entry.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.random() * entry.npc.patrolRadius;
            entry.targetX = entry.npc.homeX + Math.cos(ang) * rad;
            entry.targetZ = entry.npc.homeZ + Math.sin(ang) * rad;
            entry.wait = 4 + Math.random() * 6;
          }
          const dx = entry.targetX - entry.x;
          const dz = entry.targetZ - entry.z;
          const distT = Math.hypot(dx, dz);
          if (distT > 0.6) {
            speed = 2.0;
            entry.x += (dx / distT) * speed * dt;
            entry.z += (dz / distT) * speed * dt;
            entry.yaw = Math.atan2(dx, dz);
          }
        }
        entry.rig.root.position.set(entry.x, groundHeightAt(entry.x, entry.z), entry.z);
        entry.rig.root.rotation.y = entry.yaw;
        animateCharacterRig(entry.rig, speed, t + entry.phase, dt);
      });

      // Autonomous inter-NPC English chatter every 11s
      if (t - lastChatter > 11 && activeNpcs.size >= 2 && !p.paused) {
        lastChatter = t;
        const arr = Array.from(activeNpcs.values());
        const a = arr[Math.floor(Math.random() * arr.length)].npc;
        const b = arr[Math.floor(Math.random() * arr.length)].npc;
        if (a.id !== b.id) {
          const line = a.ambientLines[Math.floor(Math.random() * a.ambientLines.length)];
          p.onAmbientChatter({
            id: `chat_${Date.now()}`,
            speaker: a.name,
            role: a.role,
            target: b.name,
            line,
            kingdomId: a.kingdomId,
            timestamp: Date.now(),
          });
        }
      }

      // 5) Sync Remote Co-op Friends in 3D World
      const activeRemoteIds = new Set(p.remotePlayers.map((rp) => rp.id));
      remoteRigs.forEach((r, id) => {
        if (!activeRemoteIds.has(id)) {
          scene.remove(r.rig.root);
          r.rig.dispose();
          remoteRigs.delete(id);
        }
      });
      p.remotePlayers.forEach((rp) => {
        const sig = JSON.stringify(rp.appearance);
        let entry = remoteRigs.get(rp.id);
        if (!entry || entry.sig !== sig) {
          if (entry) {
            scene.remove(entry.rig.root);
            entry.rig.dispose();
          }
          const rig = buildCharacterRig(rp.appearance, textures.contactShadow);
          scene.add(rig.root);
          entry = { rig, name: rp.name, rankId: rp.rankId, x: rp.x, y: rp.y, z: rp.z, yaw: rp.yaw, speed: rp.speed, sig };
          remoteRigs.set(rp.id, entry);
        }
        const damp = 1 - Math.exp(-10 * dt);
        entry.x = THREE.MathUtils.lerp(entry.x, rp.x, damp);
        entry.y = THREE.MathUtils.lerp(entry.y, rp.y, damp);
        entry.z = THREE.MathUtils.lerp(entry.z, rp.z, damp);
        entry.yaw = rp.yaw;
        entry.speed = rp.speed;
        entry.name = rp.name;
        entry.rankId = rp.rankId;
        entry.rig.root.position.set(entry.x, entry.y, entry.z);
        entry.rig.root.rotation.y = entry.yaw;
        animateCharacterRig(entry.rig, entry.speed, t, dt);
      });

      // 6) Render
      renderer.render(scene, camera);

      // 7) Throttled HUD & projected label updates (~10Hz)
      if (t - lastHudSync > 0.1) {
        lastHudSync = t;
        const nearSet = getNearestSettlement(pos.x, pos.z, true);
        const nearNpc = findNearestNpc(pos.x, pos.z);
        p.onTelemetry({
          x: pos.x,
          y: pos.y,
          z: pos.z,
          yaw: pos.yaw,
          speed: pos.speed,
          kingdom: currentKingdom,
          nearestSettlement: nearSet.settlement,
          nearestDist: nearSet.dist,
          weather: activeWeather,
          timeOfDay: p.timeOfDay,
          nearestNpc: nearNpc ? nearNpc.npc : null,
          nearestNpcDist: nearNpc ? nearNpc.dist : Infinity,
        });

        const nextLabels: ProjectedLabel[] = [];
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const project = (wx: number, wy: number, wz: number) => {
          _proj.set(wx, wy, wz).project(camera);
          if (_proj.z < -1 || _proj.z > 1) return null;
          return { x: (_proj.x * 0.5 + 0.5) * vw, y: (-_proj.y * 0.5 + 0.5) * vh };
        };

        activeNpcs.forEach((entry) => {
          const d = Math.hypot(entry.x - pos.x, entry.z - pos.z);
          if (d < 17 || (entry.npc.isImportant && d < 26)) {
            const sc = project(entry.x, groundHeightAt(entry.x, entry.z) + 2.35, entry.z);
            if (sc && sc.x > 40 && sc.x < vw - 40 && sc.y > 40 && sc.y < vh - 90) {
              nextLabels.push({
                id: entry.npc.id,
                name: entry.npc.name,
                subtitle: entry.npc.role,
                x: sc.x,
                y: sc.y,
                kind: 'npc',
                accent: KINGDOMS[entry.npc.kingdomId].accentHex,
              });
            }
          }
        });
        remoteRigs.forEach((r, id) => {
          const sc = project(r.x, r.y + 2.45, r.z);
          if (sc && sc.x > 30 && sc.x < vw - 30 && sc.y > 30 && sc.y < vh - 60) {
            nextLabels.push({
              id: `rem_${id}`,
              name: r.name,
              subtitle: RANK_INFO[r.rankId as keyof typeof RANK_INFO]?.title ?? 'Ally',
              x: sc.x,
              y: sc.y,
              kind: 'remote',
              accent: '#6ee7b7',
            });
          }
        });
        setLabels(nextLabels.slice(0, 10));
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      activeNpcs.forEach((e) => e.rig.dispose());
      remoteRigs.forEach((e) => e.rig.dispose());
      if (playerRigRef.current) playerRigRef.current.dispose();
      precipGeo.dispose();
      precipMat.dispose();
      world.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clamp check guard for WORLD_HALF_SIZE
  void WORLD_HALF_SIZE;

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0b0d11]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Crisp screen-projected nameplates (never over-crowded) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
        {labels.map((lbl) => (
          <div
            key={lbl.id}
            style={{ transform: `translate(-50%, -100%) translate(${lbl.x}px, ${lbl.y}px)` }}
            className="absolute top-0 left-0 text-center whitespace-nowrap"
          >
            <div
              className="text-[11px] font-semibold tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
              style={{ color: lbl.kind === 'remote' ? '#86efac' : '#f4f0e8' }}
            >
              {lbl.name}
            </div>
            <div
              className="text-[10px] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
              style={{ color: lbl.accent }}
            >
              {lbl.subtitle}
            </div>
          </div>
        ))}
      </div>

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 text-center p-6">
          <div className="max-w-md rounded-xl bg-[#131822] border border-white/15 p-6 space-y-4">
            <h2 className="font-display text-2xl text-amber-200">Graphics Context Unavailable</h2>
            <p className="text-sm text-neutral-300 leading-relaxed">
              WebGL could not start or was interrupted on this device. Please make sure hardware acceleration is enabled in Chrome/Safari and tap Reload.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2 rounded-lg bg-[#d9a94e] hover:bg-[#e7bd68] text-[#111216] text-sm font-semibold transition-colors"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
