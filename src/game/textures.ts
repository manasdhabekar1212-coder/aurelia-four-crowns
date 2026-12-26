import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface ProceduralTexturePack {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  groundDetail: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1) Ashlar medieval stone blocks
  const [sc, sCtx] = createCanvas(256);
  const [sb, sbCtx] = createCanvas(256);
  sCtx.fillStyle = '#8b8a84';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#303030';
  sbCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 28;
    const cols = 4;
    const colW = 256 / cols;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = 148 + ((r * 37 + c * 53) % 34) - 17;
      sCtx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 8})`;
      sCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
      const bVal = 175 + ((r * 19 + c * 31) % 45) - 22;
      sbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      sbCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
    }
  }
  for (let i = 0; i < 1600; i++) {
    const nx = (i * 73) % 256;
    const ny = (i * 151) % 256;
    const alpha = 0.04 + (i % 5) * 0.015;
    sCtx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,18,16,${alpha})`;
    sCtx.fillRect(nx, ny, 2, 2);
  }
  const stoneColor = new THREE.CanvasTexture(sc);
  stoneColor.wrapS = stoneColor.wrapT = THREE.RepeatWrapping;
  stoneColor.repeat.set(2, 2);
  stoneColor.colorSpace = THREE.SRGBColorSpace;
  stoneColor.anisotropy = maxAnisotropy;

  const stoneBump = new THREE.CanvasTexture(sb);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(2, 2);
  stoneBump.anisotropy = maxAnisotropy;

  // 2) Micro-detail noise for vertex-colored terrain (multiplied cleanly)
  const [gc, gCtx] = createCanvas(256);
  gCtx.fillStyle = '#dcdcdc';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    const v = 185 + Math.floor(Math.random() * 68);
    gCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    gCtx.fillRect(x, y, r, r);
  }
  const groundDetail = new THREE.CanvasTexture(gc);
  groundDetail.wrapS = groundDetail.wrapT = THREE.RepeatWrapping;
  groundDetail.repeat.set(36, 36);
  groundDetail.colorSpace = THREE.SRGBColorSpace;
  groundDetail.anisotropy = maxAnisotropy;

  // 3) Timber planks / bark
  const [wc, wCtx] = createCanvas(128);
  wCtx.fillStyle = '#60452e';
  wCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) {
    const v = Math.floor(Math.sin(y * 0.4) * 14);
    wCtx.fillStyle = `rgb(${94 + v}, ${67 + Math.floor(v * 0.7)}, ${43 + Math.floor(v * 0.5)})`;
    wCtx.fillRect(0, y, 128, 3);
  }
  const woodColor = new THREE.CanvasTexture(wc);
  woodColor.wrapS = woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.anisotropy = maxAnisotropy;

  // 4) Cobblestone road
  const [rc, rCtx] = createCanvas(256);
  rCtx.fillStyle = '#8b7b63';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const cx = Math.random() * 256;
    const cy = Math.random() * 256;
    const rw = 8 + Math.random() * 14;
    const rh = 6 + Math.random() * 10;
    const v = 115 + Math.floor(Math.random() * 48);
    rCtx.fillStyle = `rgb(${v + 12}, ${v + 2}, ${v - 14})`;
    rCtx.beginPath();
    rCtx.roundRect(cx, cy, rw, rh, 3);
    rCtx.fill();
  }
  const roadColor = new THREE.CanvasTexture(rc);
  roadColor.wrapS = roadColor.wrapT = THREE.RepeatWrapping;
  roadColor.repeat.set(1, 20);
  roadColor.colorSpace = THREE.SRGBColorSpace;
  roadColor.anisotropy = maxAnisotropy;

  // 5) Soft radial contact shadow plane beneath characters
  const [cc, cCtx] = createCanvas(128);
  const grad = cCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(cc);

  return {
    stoneColor,
    stoneBump,
    groundDetail,
    woodColor,
    roadColor,
    contactShadow,
    dispose: () => {
      stoneColor.dispose();
      stoneBump.dispose();
      groundDetail.dispose();
      woodColor.dispose();
      roadColor.dispose();
      contactShadow.dispose();
    },
  };
}
