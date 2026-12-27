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
  WorldStationKind,
} from '../game/types';
import {
  HIDDEN_QUESTS,
  KINGDOMS,
  NPC_LIST,
  RANK_INFO,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
  getKingdomAt,
  getNearestSettlement,
  groundHeightAt,
  isNearRiver,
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

export interface WorldActionPrompt {
  id: string;
  kind: 'door' | 'deer' | WorldStationKind;
  label: string;
  detail: string;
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
  isSwimming: boolean;
  windKmh: number;
  activePrompt: WorldActionPrompt | null;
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
  swimmingLevel: number;
  onTelemetry: (t: LiveWorldTelemetry) => void;
  onPlayerMove: (x: number, y: number, z: number, yaw: number, speed: number, kingdomId: KingdomId) => void;
  onInteractNpc: (npc: NpcProfile) => void;
  onDiscoverQuest: (questId: string) => void;
  onAmbientChatter: (chatter: AmbientChatter) => void;
  onWorldAction: (prompt: WorldActionPrompt) => void;
  onSwimTick: (seconds: number) => void;
  mobileInputRef: React.MutableRefObject<{ mx: number; mz: number; sprint: boolean; jump: boolean }>;
  actionTriggerRef: React.MutableRefObject<(() => void) | null>;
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
    teleportTarget,
    initialPosition,
    mobileInputRef,
    actionTriggerRef,
  } = props;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef(props);
  propsRef.current = props;

  const playerRigRef = useRef<RiggedCharacter | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const contactTexRef = useRef<THREE.Texture | null>(null);
  const lionCapeTexRef = useRef<THREE.Texture | null>(null);
  const playerPosRef = useRef({
    x: initialPosition.x,
    y: groundHeightAt(initialPosition.x, initialPosition.z),
    z: initialPosition.z,
    vy: 0,
    yaw: 0,
    speed: 0,
  });
  const cameraOrbitRef = useRef({ yaw: Math.PI * 0.15, pitch: 0.34, distance: 10.5 });

  // Handle teleport requests smoothly
  useEffect(() => {
    if (!teleportTarget) return;
    const gy = Math.max(WATER_LEVEL - 0.15, groundHeightAt(teleportTarget.x, teleportTarget.z));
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
    const rig = buildCharacterRig(
      appearance,
      contactTexRef.current ?? undefined,
      lionCapeTexRef.current ?? undefined
    );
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
    renderer.toneMappingExposure = 1.12;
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
    scene.fog = new THREE.FogExp2('#b9c7bd', 0.0038);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 420);

    // Three-point outdoor lighting rig
    const hemi = new THREE.HemisphereLight('#b5d0eb', '#5d5342', 0.8);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0d1', 2.4);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    sun.shadow.camera.left = -48;
    sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 48;
    sun.shadow.camera.bottom = -48;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight('#8ab8db', 0.56);
    rim.position.set(-40, 28, -50);
    scene.add(rim);

    // Procedural textures & Open World geometry
    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    contactTexRef.current = textures.contactShadow;
    lionCapeTexRef.current = textures.lionCapeColor;
    const world = buildOpenWorld(textures, isSoftwareGl);
    scene.add(world.group);

    // Player Character (hero warrior with obsidian Gold Crowned Lion cape & back-slung longsword)
    const initialRig = buildCharacterRig(
      propsRef.current.appearance,
      textures.contactShadow,
      textures.lionCapeColor
    );
    scene.add(initialRig.root);
    playerRigRef.current = initialRig;

    // ---- SWIM RIPPLE RING ----
    const rippleGeo = new THREE.RingGeometry(0.45, 0.62, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: '#d9f4fa',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
    scene.add(rippleMesh);

    // ---- VISIBLE AIR MOTES (Pollen / Leaves / Dust / Frost sparkles) ----
    const moteCount = isSoftwareGl ? 100 : 280;
    const moteGeo = new THREE.BufferGeometry();
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 48;
      motePos[i * 3 + 1] = 0.6 + Math.random() * 14;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#e8f5b8',
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    motePoints.frustumCulled = false;
    scene.add(motePoints);

    // ---- VISIBLE WIND STREAK RIBBONS (makes air feel alive!) ----
    const streakCount = isSoftwareGl ? 8 : 16;
    const streakGeo = new THREE.PlaneGeometry(3.4, 0.06);
    const streakMat = new THREE.MeshBasicMaterial({
      color: '#eef6fc',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const streaks: Array<{ mesh: THREE.Mesh; ox: number; oy: number; oz: number; speed: number; phase: number }> = [];
    for (let i = 0; i < streakCount; i++) {
      const m = new THREE.Mesh(streakGeo, streakMat);
      scene.add(m);
      streaks.push({
        mesh: m,
        ox: (Math.random() - 0.5) * 38,
        oy: 1.5 + Math.random() * 9,
        oz: (Math.random() - 0.5) * 38,
        speed: 9 + Math.random() * 10,
        phase: Math.random() * 20,
      });
    }

    // ---- DYNAMIC WEATHER PRECIPITATION ----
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

    // ---- ACTION SPARK / SPLASH BURST PARTICLES ----
    const burstCount = 24;
    const burstGeo = new THREE.BufferGeometry();
    const burstPos = new Float32Array(burstCount * 3);
    const burstVel = new Float32Array(burstCount * 3);
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    const burstMat = new THREE.PointsMaterial({
      color: '#ffcf6b',
      size: 0.28,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const burstPoints = new THREE.Points(burstGeo, burstMat);
    burstPoints.frustumCulled = false;
    scene.add(burstPoints);
    let burstLife = 0;

    const triggerBurst = (x: number, y: number, z: number, colorHex: string) => {
      burstMat.color.set(colorHex);
      burstLife = 0.7;
      for (let i = 0; i < burstCount; i++) {
        burstPos[i * 3] = x;
        burstPos[i * 3 + 1] = y;
        burstPos[i * 3 + 2] = z;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 3.8;
        burstVel[i * 3] = Math.cos(a) * sp;
        burstVel[i * 3 + 1] = 2.2 + Math.random() * 4.2;
        burstVel[i * 3 + 2] = Math.sin(a) * sp;
      }
      burstGeo.attributes.position.needsUpdate = true;
    };

    // ---- NPC STREAMING POOL ----
    const activeNpcs = new Map<
      string,
      { npc: NpcProfile; rig: RiggedCharacter; x: number; z: number; yaw: number; phase: number; targetX: number; targetZ: number; wait: number }
    >();

    // ---- REMOTE CO-OP PLAYERS MAP ----
    const remoteRigs = new Map<
      string,
      { rig: RiggedCharacter; name: string; rankId: string; x: number; y: number; z: number; yaw: number; speed: number; sig: string }
    >();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ---- INPUT & INTERACTIVE WORLD ACTION HELPER ----
    const keys: Record<string, boolean> = {};
    let dragPointerId: number | null = null;
    let lastPX = 0;
    let lastPY = 0;
    let actionPulse = 0;
    let activePromptCache: WorldActionPrompt | null = null;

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

    const findActivePrompt = (px: number, pz: number): WorldActionPrompt | null => {
      // 1) Nearest interactive House Door (highest feel priority!)
      let bestDoor = null as (typeof world.doors)[number] | null;
      let bestDoorD = 5.2;
      for (let i = 0; i < world.doors.length; i++) {
        const dObj = world.doors[i];
        const d = Math.hypot(dObj.worldX - px, dObj.worldZ - pz);
        if (d < bestDoorD) {
          bestDoorD = d;
          bestDoor = dObj;
        }
      }
      if (bestDoor) {
        return {
          id: bestDoor.id,
          kind: 'door',
          label: bestDoor.isOpen ? 'Close Door' : 'Open Door',
          detail: bestDoor.label,
        };
      }

      // 2) Nearest live Deer for Hunting
      for (let i = 0; i < world.wildlife.length; i++) {
        const w = world.wildlife[i];
        if (!w.alive) continue;
        const d = Math.hypot(w.x - px, w.z - pz);
        if (d < 8.5) {
          return {
            id: w.id,
            kind: 'deer',
            label: 'Hunt Deer',
            detail: '+Raw Meat · +Hunting XP',
          };
        }
      }

      // 3) Nearest Craft/Gather Station (Forge, Hearth, Pier, Herb, Timber)
      for (let i = 0; i < world.stations.length; i++) {
        const st = world.stations[i];
        const d = Math.hypot(st.x - px, st.z - pz);
        if (d < st.radius) {
          const actionMap: Record<WorldStationKind, { label: string; detail: string }> = {
            forge: { label: 'Hammer Forge', detail: '+Iron / Forge Blade · +Blacksmith XP' },
            campfire: { label: 'Cook at Hearth', detail: 'Open Cooking · +Cooking XP' },
            fishing_pier: { label: 'Catch River Fish', detail: '+Fish · +Swimming XP' },
            herb: { label: 'Gather Herbs', detail: '+Wild Herbs · +Herbalism XP' },
            timber_spot: { label: 'Chop Firewood', detail: '+Wood · +Woodcutting XP' },
            hunting_ground: { label: 'Track Game', detail: '+Hunting XP' },
          };
          return {
            id: st.id,
            kind: st.kind,
            label: actionMap[st.kind].label,
            detail: actionMap[st.kind].detail,
          };
        }
      }
      return null;
    };

    const performActiveWorldAction = () => {
      const prompt = findActivePrompt(playerPosRef.current.x, playerPosRef.current.z);
      if (!prompt) return;
      actionPulse = 1.0;
      const pos = playerPosRef.current;

      if (prompt.kind === 'door') {
        const door = world.doors.find((d) => d.id === prompt.id);
        if (door) {
          door.isOpen = !door.isOpen;
          door.targetAngle = door.isOpen ? -Math.PI * 0.58 : 0;
          audioEngine.playDoorCreak(door.isOpen);
          if (door.interiorGlow) {
            door.interiorGlow.emissiveIntensity = door.isOpen ? 1.55 : 0.72;
          }
          if (door.shutterL) door.shutterL.rotation.y = door.isOpen ? -0.95 : -0.25;
          if (door.shutterR) door.shutterR.rotation.y = door.isOpen ? 0.95 : 0.25;
        }
      } else if (prompt.kind === 'deer') {
        const deer = world.wildlife.find((w) => w.id === prompt.id);
        if (deer && deer.alive) {
          deer.alive = false;
          deer.respawnTimer = 24;
          deer.group.visible = false;
          audioEngine.playBowShot();
          triggerBurst(deer.x, groundHeightAt(deer.x, deer.z) + 1.0, deer.z, '#e89060');
        }
      } else if (prompt.kind === 'forge') {
        audioEngine.playHammer();
        triggerBurst(pos.x, pos.y + 1.3, pos.z, '#ffcf6b');
      } else if (prompt.kind === 'campfire') {
        audioEngine.playSizzle();
        triggerBurst(pos.x, pos.y + 1.2, pos.z, '#ffa84a');
      } else if (prompt.kind === 'fishing_pier') {
        audioEngine.playSplash();
        triggerBurst(pos.x, WATER_LEVEL + 0.4, pos.z, '#a6ecff');
      } else if (prompt.kind === 'timber_spot') {
        audioEngine.playChop();
        triggerBurst(pos.x, pos.y + 1.0, pos.z, '#c7a474');
      } else if (prompt.kind === 'herb') {
        audioEngine.playChime(698.46);
        triggerBurst(pos.x, pos.y + 0.8, pos.z, '#6ee7b7');
      }

      propsRef.current.onWorldAction(prompt);
    };
    actionTriggerRef.current = performActiveWorldAction;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keys[e.code] = true;
      if (propsRef.current.paused) return;
      if (e.code === 'KeyE') {
        const nearest = findNearestNpc(playerPosRef.current.x, playerPosRef.current.z);
        if (nearest && nearest.dist < 8.5) {
          propsRef.current.onInteractNpc(nearest.npc);
        }
      } else if (e.code === 'KeyF') {
        performActiveWorldAction();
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
      if (dragPointerId === e.pointerId) dragPointerId = null;
    };
    const onWheel = (e: WheelEvent) => {
      if (e.target !== renderer.domElement) return;
      cameraOrbitRef.current.distance = THREE.MathUtils.clamp(cameraOrbitRef.current.distance + e.deltaY * 0.008, 4.2, 22);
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

    // ---- ANIMATION LOOP ----
    let alive = true;
    let frameId = 0;
    let lastNpcSync = 0;
    let lastHudSync = 0;
    let lastChatter = 0;
    let lastFootstep = 0;
    let lastSplash = 0;
    let swimXpAccum = 0;
    let lightningTimer = 6;
    let wasSwimming = false;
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
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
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

      // 1) Check terrain / river swimming state
      const gy = groundHeightAt(pos.x, pos.z);
      const isSwimming = gy < WATER_LEVEL - 0.14;
      const nearRiverNow = isNearRiver(pos.x, pos.z, 22);

      // Entering water splash
      if (isSwimming && !wasSwimming) {
        audioEngine.playSplash();
        triggerBurst(pos.x, WATER_LEVEL + 0.15, pos.z, '#c7f1ff');
      }
      wasSwimming = isSwimming;

      // 2) Player movement & swimming physics
      if (!p.paused) {
        let moveX = mobileInputRef.current.mx;
        let moveZ = mobileInputRef.current.mz;
        if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

        const isSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || mobileInputRef.current.sprint);
        const swimBonus = 1 + (p.swimmingLevel - 1) * 0.12;
        const targetSpeed = isSwimming
          ? (isSprint ? 6.2 : 4.2) * swimBonus
          : isSprint
          ? 13.5
          : 7.6;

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

          if (isSwimming) {
            swimXpAccum += dt;
            if (swimXpAccum >= 3.2) {
              p.onSwimTick(swimXpAccum);
              swimXpAccum = 0;
            }
            if (t - lastSplash > 0.65) {
              audioEngine.playSplash();
              lastSplash = t;
            }
          } else if (t - lastFootstep > (isSprint ? 0.27 : 0.42)) {
            audioEngine.playFootstep();
            lastFootstep = t;
          }
        } else {
          pos.speed = THREE.MathUtils.lerp(pos.speed, 0, 1 - Math.exp(-10 * dt));
        }

        const nextGy = groundHeightAt(pos.x, pos.z);
        if (isSwimming) {
          const swimSurface = WATER_LEVEL - 0.1;
          pos.y = THREE.MathUtils.lerp(pos.y, swimSurface, 1 - Math.exp(-8 * dt));
          pos.vy = 0;
          rippleMesh.visible = true;
          rippleMesh.position.set(pos.x, WATER_LEVEL + 0.05, pos.z);
          const rScale = 1 + ((t * 1.6) % 1.8);
          rippleMesh.scale.setScalar(rScale);
          rippleMat.opacity = Math.max(0, 0.65 - (rScale - 1) * 0.36);
        } else {
          rippleMesh.visible = false;
          if ((keys['Space'] || mobileInputRef.current.jump) && pos.y <= nextGy + 0.08) {
            pos.vy = 7.4;
            mobileInputRef.current.jump = false;
          }
          pos.vy -= 18.5 * dt;
          pos.y += pos.vy * dt;
          if (pos.y < nextGy) {
            pos.y = nextGy;
            pos.vy = 0;
          }
        }
      }

      if (actionPulse > 0) {
        actionPulse = Math.max(0, actionPulse - dt * 2.4);
      }

      if (playerRigRef.current) {
        playerRigRef.current.root.position.set(pos.x, pos.y, pos.z);
        playerRigRef.current.root.rotation.y = pos.yaw;
        animateCharacterRig(playerRigRef.current, pos.speed, t, dt, isSwimming, actionPulse);
      }

      const currentKingdom = getKingdomAt(pos.x, pos.z);
      p.onPlayerMove(pos.x, pos.y, pos.z, pos.yaw, pos.speed, currentKingdom.id);

      // 3) Smooth Third-Person RPG Camera
      const orb = cameraOrbitRef.current;
      const camTargetX = pos.x;
      const camTargetY = pos.y + (isSwimming ? 1.1 : 1.85);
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

      // 4) Dynamic Weather, Wind Strength & Time-of-Day Lighting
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

      const baseWind =
        activeWeather === 'sandstorm'
          ? 1.05
          : activeWeather === 'thunderstorm'
          ? 0.92
          : activeWeather === 'rain'
          ? 0.65
          : activeWeather === 'snow'
          ? 0.58
          : 0.34;
      const windStrength = baseWind + Math.sin(t * 0.45) * 0.14 + Math.sin(t * 1.1) * 0.06;
      const windDirX = Math.cos(t * 0.06 + 0.6);
      const windDirZ = Math.sin(t * 0.06 + 0.6);
      const windKmh = Math.round(windStrength * 34);

      world.windUniforms.uTime.value = t;
      world.windUniforms.uWindStrength.value = windStrength;
      world.windUniforms.uWindDir.value.set(windDirX, windDirZ);

      audioEngine.updateWeather(activeWeather, windStrength, nearRiverNow, isSwimming);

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
      sun.intensity = (0.42 + daylight * 2.38) * stormDim;
      sun.color.set(sunElev < 0.2 ? '#ffc07d' : '#fff2d6');
      hemi.intensity = (0.36 + daylight * 0.64) * (activeWeather === 'thunderstorm' ? 0.72 : 1.0);

      // Update Sky Dome & Flowing River Shader
      const sunDirNorm = world.skyUniforms.uSunDir.value;
      sunDirNorm.set(Math.cos(sunAngle) * 0.9, Math.max(0.06, sunElev), 0.42).normalize();
      world.skyMesh.position.set(pos.x, pos.y, pos.z);
      world.skyUniforms.uTime.value = t;
      world.skyUniforms.uSunColor.value.set(sunElev < 0.22 ? '#ffb96c' : '#fff1cc');
      world.skyUniforms.uCloudOpacity.value =
        activeWeather === 'clear' ? 0.42 : activeWeather === 'sandstorm' ? 0.24 : 0.78;

      world.waterUniforms.uTime.value = t;
      world.waterUniforms.uSunDir.value.copy(sunDirNorm);
      world.waterUniforms.uSunColor.value.copy(world.skyUniforms.uSunColor.value);
      world.waterUniforms.uWindStrength.value = windStrength;

      const nightFactor = THREE.MathUtils.clamp((0.35 - sunElev) / 0.6, 0, 1);
      world.windowGlowMat.emissiveIntensity = 0.48 + nightFactor * 1.48;

      _colorA.set(currentKingdom.skyTopColor).multiplyScalar(0.18 + daylight * 0.88);
      _colorB.set(currentKingdom.fogColor).multiplyScalar(0.2 + daylight * 0.85);
      if (activeWeather === 'sandstorm') _colorB.lerp(new THREE.Color('#c79752'), 0.55);
      if (activeWeather === 'thunderstorm') _colorB.lerp(new THREE.Color('#2c3645'), 0.45);
      world.skyUniforms.uTopColor.value.lerp(_colorA, 1 - Math.exp(-1.5 * dt));
      world.skyUniforms.uHorizonColor.value.lerp(_colorB, 1 - Math.exp(-1.5 * dt));
      (scene.background as THREE.Color).lerp(_colorA.clone().lerp(_colorB, 0.52), 1 - Math.exp(-1.5 * dt));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_colorB, 1 - Math.exp(-1.5 * dt));
        const targetDensity =
          activeWeather === 'sandstorm'
            ? 0.014
            : activeWeather === 'fog'
            ? 0.011
            : activeWeather === 'thunderstorm'
            ? 0.009
            : activeWeather === 'snow'
            ? 0.008
            : activeWeather === 'rain'
            ? 0.007
            : 0.003;
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, 1 - Math.exp(-2 * dt));
      }

      // 5) Animate Hinged Doors, Smoke Wisps, Fire Flames, Wind Ribbons, Air Motes, Fish & Deer!
      const doorDamp = 1 - Math.exp(-7 * dt);
      for (let i = 0; i < world.doors.length; i++) {
        const dObj = world.doors[i];
        dObj.angle = THREE.MathUtils.lerp(dObj.angle, dObj.targetAngle, doorDamp);
        dObj.pivot.rotation.y = dObj.angle;
      }

      // Rising chimney & hearth smoke drifting downwind
      for (let i = 0; i < world.smokeWisps.length; i++) {
        const s = world.smokeWisps[i];
        const cycle = (t * s.speed + s.phase) % 6;
        const life = cycle / 6;
        s.mesh.position.set(
          s.baseX + windDirX * life * (2.6 + windStrength * 4.5),
          s.baseY + life * 4.8,
          s.baseZ + windDirZ * life * (2.6 + windStrength * 4.5)
        );
        s.mesh.scale.setScalar(0.65 + life * 1.4);
      }

      // Campfire, forge & royal castle brazier flame flicker
      for (let i = 0; i < world.fireFlames.length; i++) {
        const f = world.fireFlames[i];
        f.group.scale.y = 0.86 + Math.sin(t * 14 + f.phase) * 0.22;
        f.group.scale.x = 0.92 + Math.cos(t * 11 + f.phase) * 0.1;
        f.group.rotation.z = windDirX * windStrength * 0.22;
      }

      // Rotating village & meadow windmill blades driven by live wind speed
      for (let i = 0; i < world.windmillBlades.length; i++) {
        world.windmillBlades[i].rotation.z -= dt * (0.45 + windStrength * 1.15);
      }

      // Visible wind streaks sweeping across the viewport
      const windAngle = Math.atan2(windDirZ, windDirX);
      streakMat.opacity = 0.08 + windStrength * 0.22;
      for (let i = 0; i < streaks.length; i++) {
        const st = streaks[i];
        st.ox += windDirX * st.speed * (0.6 + windStrength) * dt;
        st.oz += windDirZ * st.speed * (0.6 + windStrength) * dt;
        if (st.ox > 20) st.ox = -20;
        if (st.ox < -20) st.ox = 20;
        if (st.oz > 20) st.oz = -20;
        if (st.oz < -20) st.oz = 20;
        st.mesh.position.set(pos.x + st.ox, pos.y + st.oy + Math.sin(t * 2 + st.phase) * 0.4, pos.z + st.oz);
        st.mesh.rotation.set(0, -windAngle, 0);
      }

      // Biome floating air motes (leaves/pollen/frost/dust)
      moteMat.color.set(
        currentKingdom.id === 'frostvale'
          ? '#e8f5ff'
          : currentKingdom.id === 'solkhar'
          ? '#f0d096'
          : currentKingdom.id === 'valdoria'
          ? '#d6e3df'
          : '#e5f0b6'
      );
      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let mx = mAttr.getX(i) + windDirX * (1.8 + windStrength * 4.2) * dt;
        let my = mAttr.getY(i) + Math.sin(t * 1.4 + i) * 0.35 * dt - 0.15 * dt;
        let mz = mAttr.getZ(i) + windDirZ * (1.8 + windStrength * 4.2) * dt;
        if (mx > 24) mx = -24;
        if (mx < -24) mx = 24;
        if (mz > 24) mz = -24;
        if (mz < -24) mz = 24;
        if (my < 0.3) my = 12;
        mAttr.setXYZ(i, mx, my, mz);
      }
      mAttr.needsUpdate = true;
      motePoints.position.set(pos.x, pos.y, pos.z);

      // Action spark / splash burst update
      if (burstLife > 0) {
        burstLife -= dt;
        burstMat.opacity = Math.max(0, burstLife / 0.7);
        const bp = burstGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < burstCount; i++) {
          burstVel[i * 3 + 1] -= 9.8 * dt;
          bp.setXYZ(
            i,
            bp.getX(i) + burstVel[i * 3] * dt,
            bp.getY(i) + burstVel[i * 3 + 1] * dt,
            bp.getZ(i) + burstVel[i * 3 + 2] * dt
          );
        }
        bp.needsUpdate = true;
      }

      // River fish gliding & jumping
      for (let i = 0; i < world.fishMeshes.length; i++) {
        const fm = world.fishMeshes[i];
        const loop = (t * 0.9 + fm.phase) % 6.28;
        const leap = Math.max(0, Math.sin(loop) - 0.76) * 2.8;
        fm.mesh.position.set(
          fm.baseX + Math.sin(t * 1.2 + fm.phase) * 1.2,
          WATER_LEVEL - 0.08 + leap,
          fm.baseZ + Math.cos(t * 0.7 + fm.phase) * 2.4
        );
        fm.mesh.rotation.x = leap > 0.05 ? -0.45 : 0;
      }

      // Wild Forest Deer AI
      for (let i = 0; i < world.wildlife.length; i++) {
        const w = world.wildlife[i];
        if (!w.alive) {
          w.respawnTimer -= dt;
          if (w.respawnTimer <= 0) {
            w.alive = true;
            w.x = w.homeX;
            w.z = w.homeZ;
            w.group.visible = true;
          }
          continue;
        }
        w.wait -= dt;
        const dxP = w.x - pos.x;
        const dzP = w.z - pos.z;
        const distP = Math.hypot(dxP, dzP);
        let speedW = 0;
        if (distP < 5.5 && pos.speed > 7.5) {
          // Gently bound away if player sprints straight at the deer
          w.targetX = THREE.MathUtils.clamp(w.x + (dxP / (distP + 0.1)) * 12, -200, 200);
          w.targetZ = THREE.MathUtils.clamp(w.z + (dzP / (distP + 0.1)) * 12, -200, 200);
          w.wait = 2.0;
        } else if (w.wait <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 4 + Math.random() * 14;
          w.targetX = THREE.MathUtils.clamp(w.homeX + Math.cos(ang) * rad, -200, 200);
          w.targetZ = THREE.MathUtils.clamp(w.homeZ + Math.sin(ang) * rad, -200, 200);
          w.wait = 3 + Math.random() * 5;
        }
        const dxT = w.targetX - w.x;
        const dzT = w.targetZ - w.z;
        const distT = Math.hypot(dxT, dzT);
        if (distT > 0.8) {
          speedW = distP < 7 && pos.speed > 7 ? 4.4 : 1.7;
          w.x += (dxT / distT) * speedW * dt;
          w.z += (dzT / distT) * speedW * dt;
          w.yaw = Math.atan2(dxT, dzT);
        }
        w.group.position.set(w.x, groundHeightAt(w.x, w.z), w.z);
        w.group.rotation.y = w.yaw;
        const strideW = speedW > 0.2 ? Math.sin(t * (speedW > 3 ? 11 : 5) + w.phase) * 0.45 : 0;
        w.legs[0].rotation.x = strideW;
        w.legs[1].rotation.x = -strideW;
        w.legs[2].rotation.x = -strideW;
        w.legs[3].rotation.x = strideW;
      }

      // Precipitation particle motion
      const pAttr = precipGeo.attributes.position as THREE.BufferAttribute;
      if (activeWeather === 'rain' || activeWeather === 'snow' || activeWeather === 'sandstorm' || activeWeather === 'thunderstorm') {
        precipMat.opacity = THREE.MathUtils.lerp(precipMat.opacity, activeWeather === 'snow' ? 0.82 : activeWeather === 'sandstorm' ? 0.62 : 0.72, 1 - Math.exp(-4 * dt));
        precipMat.color.set(activeWeather === 'sandstorm' ? '#deb16d' : activeWeather === 'snow' ? '#f2f7fc' : '#b7cfe6');
        precipMat.size = activeWeather === 'snow' ? 0.34 : activeWeather === 'sandstorm' ? 0.38 : 0.22;
        const fallSpeed = activeWeather === 'snow' ? 4.2 : activeWeather === 'sandstorm' ? 1.8 : 26;
        const driftX = windDirX * (activeWeather === 'sandstorm' ? 18 : activeWeather === 'snow' ? 3.5 : 4.2);
        const driftZ = windDirZ * (activeWeather === 'sandstorm' ? 14 : 2.2);
        for (let i = 0; i < precipCount; i++) {
          let px = pAttr.getX(i) + driftX * dt;
          let py = pAttr.getY(i) - fallSpeed * dt;
          let pz = pAttr.getZ(i) + driftZ * dt;
          if (py < -2) {
            py = 26;
            px = (Math.random() - 0.5) * 68;
            pz = (Math.random() - 0.5) * 68;
          }
          if (px > 34) px = -34;
          if (pz > 34) pz = -34;
          pAttr.setXYZ(i, px, py, pz);
        }
        pAttr.needsUpdate = true;
        precipPoints.position.set(pos.x, pos.y, pos.z);
      } else {
        precipMat.opacity = THREE.MathUtils.lerp(precipMat.opacity, 0, 1 - Math.exp(-3 * dt));
      }

      // Wind-rippling banners + quest beacon spin
      world.bannerMeshes.forEach((flag, idx) => {
        flag.rotation.y = Math.sin(t * (2.6 + windStrength * 2.5) + idx) * (0.16 + windStrength * 0.28);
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

      // 6) Stream nearby NPCs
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
            const ngy = groundHeightAt(npc.homeX, npc.homeZ);
            rig.root.position.set(npc.homeX, ngy, npc.homeZ);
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

      activeNpcs.forEach((entry) => {
        const distPlayer = Math.hypot(entry.x - pos.x, entry.z - pos.z);
        let speed = 0;
        if (distPlayer < 5.2) {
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

      // 7) Remote Co-op Players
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
        animateCharacterRig(entry.rig, entry.speed, t, dt, groundHeightAt(entry.x, entry.z) < WATER_LEVEL - 0.14);
      });

      renderer.render(scene, camera);

      // 8) Throttled HUD & projected label updates (~10Hz)
      if (t - lastHudSync > 0.1) {
        lastHudSync = t;
        const nearSet = getNearestSettlement(pos.x, pos.z, true);
        const nearNpc = findNearestNpc(pos.x, pos.z);
        activePromptCache = findActivePrompt(pos.x, pos.z);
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
          isSwimming,
          windKmh,
          activePrompt: activePromptCache,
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
      actionTriggerRef.current = null;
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
      rippleGeo.dispose();
      rippleMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      precipGeo.dispose();
      precipMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      world.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  void WORLD_HALF_SIZE;

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0b0d11]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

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
