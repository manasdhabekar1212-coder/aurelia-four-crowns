import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterAppearance } from '../game/types';
import { animateCharacterRig, buildCharacterRig, RiggedCharacter } from '../game/characterBuilder';
import { createProceduralTextures } from '../game/textures';

interface CharacterPreview3DProps {
  appearance: CharacterAppearance;
  accentColor?: string;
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

export default function CharacterPreview3D({ appearance, accentColor = '#d9a94e' }: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<RiggedCharacter | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const contactTexRef = useRef<THREE.Texture | null>(null);
  const lionCapeTexRef = useRef<THREE.Texture | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'default', alpha: true });
    } catch {
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 420, container.clientHeight || 520);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 420) / (container.clientHeight || 520),
      0.1,
      50
    );
    camera.position.set(0.45, 1.48, 3.65);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.0;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.85;
    controls.update();

    // Three-point studio lighting
    const hemi = new THREE.HemisphereLight('#c6d8ec', '#4a3d31', 0.72);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffecd2', 2.4);
    key.position.set(3.2, 4.8, 3.6);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -2.2;
    key.shadow.camera.right = 2.2;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -1.2;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(accentColor, 1.3);
    rim.position.set(-2.8, 3.0, -3.2);
    scene.add(rim);
    rimLightRef.current = rim;

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    contactTexRef.current = textures.contactShadow;
    lionCapeTexRef.current = textures.lionCapeColor;

    // Grounded circular stone pedestal
    const pedGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.16, 36);
    const pedMat = new THREE.MeshStandardMaterial({
      map: textures.stoneColor,
      color: '#4e4b45',
      roughness: 0.78,
      metalness: 0.15,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.08;
    ped.receiveShadow = true;
    scene.add(ped);

    const ringGeo = new THREE.TorusGeometry(1.18, 0.025, 10, 48);
    const ringMat = new THREE.MeshStandardMaterial({ color: '#c9a659', metalness: 0.88, roughness: 0.22 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    const initialRig = buildCharacterRig(appearance, textures.contactShadow, textures.lionCapeColor);
    scene.add(initialRig.root);
    rigRef.current = initialRig;

    const resize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let frameId = 0;
    let alive = true;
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
      controls.update();
      if (rigRef.current) {
        animateCharacterRig(rigRef.current, 0.0, t, dt);
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      if (rigRef.current) rigRef.current.dispose();
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live rebuild 3D character mesh whenever customization changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
    }
    const nextRig = buildCharacterRig(
      appearance,
      contactTexRef.current ?? undefined,
      lionCapeTexRef.current ?? undefined
    );
    scene.add(nextRig.root);
    rigRef.current = nextRig;
  }, [appearance]);

  useEffect(() => {
    if (rimLightRef.current) rimLightRef.current.color.set(accentColor);
  }, [accentColor]);

  return (
    <div ref={mountRef} className="w-full h-full relative cursor-grab active:cursor-grabbing select-none touch-none" />
  );
}
