import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export interface ProceduralTexturePack {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  plasterColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  roofColor: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  groundDetail: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  awningColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lionCapeColor: THREE.CanvasTexture;
  royalBannerColor: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const configTex = (
    canvas: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
    isColor: boolean
  ) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  // 1) Ashlar medieval stone blocks (512px crisp mortar & weathering)
  const [sc, sCtx] = createCanvas(512);
  const [sb, sbCtx] = createCanvas(512);
  sCtx.fillStyle = '#5c5a55';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#242424';
  sbCtx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 5;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.48);
    for (let c = -1; c <= cols; c++) {
      const n = hash2D(c + r * 3, r * 7);
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = 148 + Math.floor((n - 0.5) * 44);
      const warm = Math.floor((hash2D(c, r) - 0.5) * 14);
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade - 1}, ${shade - 8 - warm * 0.5})`;
      sCtx.beginPath();
      sCtx.roundRect(bx + 3, by + 3, colW - 6, rowH - 6, 4);
      sCtx.fill();

      // Subtle bevel highlight on top edge & shadow on bottom edge
      sCtx.fillStyle = 'rgba(255,255,255,0.14)';
      sCtx.fillRect(bx + 5, by + 4, colW - 10, 3);
      sCtx.fillStyle = 'rgba(0,0,0,0.18)';
      sCtx.fillRect(bx + 5, by + rowH - 7, colW - 10, 3);

      const bv = 165 + Math.floor((n - 0.5) * 65);
      sbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      sbCtx.beginPath();
      sbCtx.roundRect(bx + 3, by + 3, colW - 6, rowH - 6, 4);
      sbCtx.fill();
    }
  }
  for (let i = 0; i < 6500; i++) {
    const nx = hash2D(i, 1.3) * 512;
    const ny = hash2D(i, 9.7) * 512;
    const alpha = 0.04 + hash2D(i, 4.1) * 0.08;
    const dark = i % 2 === 0;
    sCtx.fillStyle = dark ? `rgba(25,22,18,${alpha})` : `rgba(245,240,230,${alpha * 0.6})`;
    sCtx.fillRect(nx, ny, 2 + (i % 3), 2);
    sbCtx.fillStyle = dark ? `rgba(0,0,0,${alpha * 1.4})` : `rgba(255,255,255,${alpha})`;
    sbCtx.fillRect(nx, ny, 2, 2);
  }
  // Subtle lower moss/dirt streaking
  const mossGrad = sCtx.createLinearGradient(0, 360, 0, 512);
  mossGrad.addColorStop(0, 'rgba(60,70,45,0)');
  mossGrad.addColorStop(1, 'rgba(42,50,35,0.22)');
  sCtx.fillStyle = mossGrad;
  sCtx.fillRect(0, 360, 512, 152);

  // 2) Medieval half-timbered stucco plaster wall
  const [pc, pCtx] = createCanvas(256);
  const [pb, pbCtx] = createCanvas(256);
  pCtx.fillStyle = '#ddd3c0';
  pCtx.fillRect(0, 0, 256, 256);
  pbCtx.fillStyle = '#999999';
  pbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = hash2D(i, 2.2) * 256;
    const y = hash2D(i, 5.5) * 256;
    const a = 0.03 + hash2D(i, 8.8) * 0.06;
    pCtx.fillStyle = i % 2 === 0 ? `rgba(90,78,62,${a})` : `rgba(255,250,240,${a})`;
    pCtx.fillRect(x, y, 3, 3);
    pbCtx.fillStyle = i % 2 === 0 ? `rgba(60,60,60,${a * 2})` : `rgba(220,220,220,${a * 2})`;
    pbCtx.fillRect(x, y, 3, 3);
  }
  // Dark oak framing beams (outer border + center vertical + cross brace)
  const drawBeam = (x: number, y: number, w: number, h: number) => {
    pCtx.fillStyle = '#4c3523';
    pCtx.fillRect(x, y, w, h);
    pCtx.fillStyle = '#362417';
    pCtx.fillRect(x, y + h - 3, w, 3);
    pbCtx.fillStyle = '#f0f0f0';
    pbCtx.fillRect(x, y, w, h);
  };
  drawBeam(0, 0, 256, 20);
  drawBeam(0, 236, 256, 20);
  drawBeam(0, 0, 18, 256);
  drawBeam(238, 0, 18, 256);
  drawBeam(119, 0, 18, 256);
  drawBeam(0, 118, 256, 16);
  pCtx.strokeStyle = '#4a3322';
  pCtx.lineWidth = 14;
  pCtx.beginPath();
  pCtx.moveTo(16, 238);
  pCtx.lineTo(120, 126);
  pCtx.moveTo(240, 238);
  pCtx.lineTo(136, 126);
  pCtx.stroke();

  // 3) Roof shingles / slate tiles (neutral grey so biome color tints cleanly!)
  const [tfc, tfCtx] = createCanvas(256);
  const [tfb, tfbCtx] = createCanvas(256);
  tfCtx.fillStyle = '#686868';
  tfCtx.fillRect(0, 0, 256, 256);
  tfbCtx.fillStyle = '#262626';
  tfbCtx.fillRect(0, 0, 256, 256);
  const sRows = 12;
  const sH = 256 / sRows;
  for (let r = 0; r < sRows; r++) {
    const sCols = 8;
    const sW = 256 / sCols;
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const n = hash2D(c * 2.1, r * 3.7);
      const v = 175 + Math.floor((n - 0.5) * 48);
      tfCtx.fillStyle = `rgb(${v},${v},${v})`;
      tfCtx.beginPath();
      tfCtx.roundRect(c * sW + off + 1, r * sH + 1, sW - 2, sH - 2, [0, 0, 4, 4]);
      tfCtx.fill();
      tfCtx.fillStyle = 'rgba(0,0,0,0.28)';
      tfCtx.fillRect(c * sW + off + 1, (r + 1) * sH - 3, sW - 2, 3);
      tfbCtx.fillStyle = `rgb(${150 + r * 3},${150 + r * 3},${150 + r * 3})`;
      tfbCtx.beginPath();
      tfbCtx.roundRect(c * sW + off + 1, r * sH + 1, sW - 2, sH - 2, [0, 0, 4, 4]);
      tfbCtx.fill();
    }
  }

  // 4) Organic micro-detail for vertex-colored terrain (albedo + bump)
  const [gc, gCtx] = createCanvas(512);
  const [gb, gbCtx] = createCanvas(512);
  gCtx.fillStyle = '#e5e5e5';
  gCtx.fillRect(0, 0, 512, 512);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const x = hash2D(i, 3.1) * 512;
    const y = hash2D(i, 7.9) * 512;
    const sz = 1 + hash2D(i, 1.7) * 5;
    const v = 180 + Math.floor(hash2D(i, 6.2) * 75);
    gCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    gCtx.fillRect(x, y, sz, sz);
    const bv = Math.floor(hash2D(i, 4.9) * 255);
    gbCtx.fillStyle = `rgba(${bv},${bv},${bv},0.24)`;
    gbCtx.fillRect(x, y, sz, sz);
  }
  // Fine blades/pebble streaks
  for (let i = 0; i < 2200; i++) {
    const x = hash2D(i, 11.4) * 512;
    const y = hash2D(i, 13.7) * 512;
    gCtx.fillStyle = i % 2 === 0 ? 'rgba(95,95,85,0.14)' : 'rgba(255,255,245,0.14)';
    gCtx.fillRect(x, y, 1.5, 4 + (i % 4));
  }

  // 5) Timber wood planks & grain
  const [wc, wCtx] = createCanvas(256);
  const [wb, wbCtx] = createCanvas(256);
  wCtx.fillStyle = '#5c4028';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#707070';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const py = p * 32;
    const tone = (hash2D(p, 5.1) - 0.5) * 20;
    wCtx.fillStyle = `rgb(${94 + tone}, ${66 + tone * 0.7}, ${42 + tone * 0.5})`;
    wCtx.fillRect(0, py + 1, 256, 30);
    for (let y = py + 2; y < py + 30; y += 3) {
      const wave = Math.sin(y * 0.45 + p) * 10;
      wCtx.fillStyle = `rgba(${45 + wave},${30 + wave * 0.6},${18},0.28)`;
      wCtx.fillRect(0, y, 256, 1.5);
      wbCtx.fillStyle = wave > 0 ? 'rgba(180,180,180,0.4)' : 'rgba(60,60,60,0.4)';
      wbCtx.fillRect(0, y, 256, 1.5);
    }
    wCtx.fillStyle = 'rgba(18,12,8,0.65)';
    wCtx.fillRect(0, py, 256, 2);
    wbCtx.fillStyle = '#181818';
    wbCtx.fillRect(0, py, 256, 2);
  }

  // 6) Cobblestone road with crisp dark mortar & rounded pavers
  const [rc, rCtx] = createCanvas(256);
  const [rb, rbCtx] = createCanvas(256);
  rCtx.fillStyle = '#5a5042';
  rCtx.fillRect(0, 0, 256, 256);
  rbCtx.fillStyle = '#202020';
  rbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) {
    const rowY = r * 25.6;
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const n = hash2D(c * 3.1, r * 5.7);
      const rw = 26 + n * 5;
      const rh = 20 + hash2D(c, r) * 3;
      const v = 132 + Math.floor((n - 0.5) * 44);
      rCtx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v - 12})`;
      rCtx.beginPath();
      rCtx.roundRect(c * 32 + off, rowY + 2, rw, rh, 6);
      rCtx.fill();
      rCtx.fillStyle = 'rgba(255,255,245,0.12)';
      rCtx.fillRect(c * 32 + off + 4, rowY + 4, rw - 8, 2);
      rbCtx.fillStyle = `rgb(${155 + Math.floor(n * 80)},${155 + Math.floor(n * 80)},${155 + Math.floor(n * 80)})`;
      rbCtx.beginPath();
      rbCtx.roundRect(c * 32 + off, rowY + 2, rw, rh, 6);
      rbCtx.fill();
    }
  }

  // 7) Market stall striped fabric awning
  const [ac, aCtx] = createCanvas(128);
  for (let i = 0; i < 8; i++) {
    aCtx.fillStyle = i % 2 === 0 ? '#e8dfd0' : '#9c362e';
    aCtx.fillRect(i * 16, 0, 16, 128);
  }
  const shadeGrad = aCtx.createLinearGradient(0, 0, 0, 128);
  shadeGrad.addColorStop(0, 'rgba(0,0,0,0.18)');
  shadeGrad.addColorStop(1, 'rgba(255,255,255,0.08)');
  aCtx.fillStyle = shadeGrad;
  aCtx.fillRect(0, 0, 128, 128);

  // 8) Soft radial contact shadow plane beneath characters & props
  const [cc, cCtx] = createCanvas(128);
  const grad = cCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(cc);

  // Helper: Draw a bold heraldic Gold Crowned Lion emblem centered at (cx, cy)
  const drawCrownedLion = (ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Rich gold gradient
    const g = ctx.createLinearGradient(0, -135, 0, 115);
    g.addColorStop(0, '#f8dc7c');
    g.addColorStop(0.5, '#d9a43d');
    g.addColorStop(1, '#9e6b1b');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#3b2509';
    ctx.lineWidth = 3;

    // Crown above lion
    ctx.beginPath();
    ctx.moveTo(-42, -92);
    ctx.lineTo(-48, -124);
    ctx.lineTo(-22, -106);
    ctx.lineTo(0, -134);
    ctx.lineTo(22, -106);
    ctx.lineTo(48, -124);
    ctx.lineTo(42, -92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-40, -90, 80, 10);

    // Lion rampant silhouette (bold, recognizable from third-person view)
    ctx.beginPath();
    // Head & mane
    ctx.moveTo(8, -72);
    ctx.quadraticCurveTo(32, -68, 38, -44);
    ctx.quadraticCurveTo(42, -26, 26, -18);
    // Chest & right front raised paw
    ctx.lineTo(54, -36);
    ctx.lineTo(66, -24);
    ctx.lineTo(36, 4);
    // Belly & lower front paw
    ctx.lineTo(58, 22);
    ctx.lineTo(46, 36);
    ctx.lineTo(24, 18);
    // Right hind leg planted
    ctx.quadraticCurveTo(42, 46, 56, 86);
    ctx.lineTo(36, 94);
    ctx.quadraticCurveTo(22, 62, 6, 46);
    // Left hind leg raised
    ctx.lineTo(-10, 86);
    ctx.lineTo(-30, 80);
    ctx.quadraticCurveTo(-18, 46, -16, 26);
    // Sweeping curved back & ornate tail
    ctx.quadraticCurveTo(-52, 22, -68, -12);
    ctx.quadraticCurveTo(-78, -42, -52, -56);
    ctx.quadraticCurveTo(-40, -60, -34, -44);
    ctx.quadraticCurveTo(-44, -42, -48, -28);
    ctx.quadraticCurveTo(-50, -6, -22, 2);
    // Mane back to head
    ctx.quadraticCurveTo(-30, -34, -14, -64);
    ctx.quadraticCurveTo(-4, -74, 8, -72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp eye cutout & crown jewel accent
    ctx.fillStyle = '#241809';
    ctx.beginPath();
    ctx.arc(18, -50, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 9) Obsidian Hero Cape with ornate gold filigree trim & Gold Crowned Lion emblem
  const capeCanvas = document.createElement('canvas');
  capeCanvas.width = 512;
  capeCanvas.height = 512;
  const kCtx = capeCanvas.getContext('2d')!;
  const kGrad = kCtx.createLinearGradient(0, 0, 0, 512);
  kGrad.addColorStop(0, '#181d2b');
  kGrad.addColorStop(0.55, '#121621');
  kGrad.addColorStop(1, '#0b0e16');
  kCtx.fillStyle = kGrad;
  kCtx.fillRect(0, 0, 512, 512);

  // Subtle vertical cloth fold shading
  for (let i = 0; i < 6; i++) {
    const fx = 42 + i * 86;
    const fg = kCtx.createLinearGradient(fx - 35, 0, fx + 35, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0)');
    fg.addColorStop(0.5, 'rgba(255,255,255,0.045)');
    fg.addColorStop(1, 'rgba(0,0,0,0.16)');
    kCtx.fillStyle = fg;
    kCtx.fillRect(fx - 35, 0, 70, 512);
  }
  // Ornate gold border & diamond filigree trim along hem & sides
  kCtx.strokeStyle = '#d4a345';
  kCtx.lineWidth = 10;
  kCtx.strokeRect(20, 12, 472, 480);
  kCtx.strokeStyle = '#9c7124';
  kCtx.lineWidth = 3;
  kCtx.strokeRect(36, 26, 440, 452);
  kCtx.fillStyle = '#e5be65';
  for (let dx = 46; dx < 470; dx += 26) {
    kCtx.beginPath();
    kCtx.moveTo(dx, 468);
    kCtx.lineTo(dx + 7, 476);
    kCtx.lineTo(dx, 484);
    kCtx.lineTo(dx - 7, 476);
    kCtx.closePath();
    kCtx.fill();
  }
  drawCrownedLion(kCtx, 256, 245, 1.32);

  const lionCapeColor = new THREE.CanvasTexture(capeCanvas);
  lionCapeColor.colorSpace = THREE.SRGBColorSpace;
  lionCapeColor.anisotropy = maxAnisotropy;

  // 10) Royal Blue Castle Banner with gold border & Gold Crowned Lion
  const banCanvas = document.createElement('canvas');
  banCanvas.width = 256;
  banCanvas.height = 512;
  const bCtx = banCanvas.getContext('2d')!;
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 512);
  bGrad.addColorStop(0, '#234a99');
  bGrad.addColorStop(0.6, '#1a3b7d');
  bGrad.addColorStop(1, '#122a5c');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 256, 512);

  bCtx.strokeStyle = '#e0b44e';
  bCtx.lineWidth = 14;
  bCtx.strokeRect(10, 10, 236, 492);
  bCtx.strokeStyle = '#9a7122';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(24, 24, 208, 464);
  drawCrownedLion(bCtx, 128, 250, 0.88);

  const royalBannerColor = new THREE.CanvasTexture(banCanvas);
  royalBannerColor.colorSpace = THREE.SRGBColorSpace;
  royalBannerColor.anisotropy = maxAnisotropy;

  const stoneColor = configTex(sc, 2, 2, true);
  const stoneBump = configTex(sb, 2, 2, false);
  const plasterColor = configTex(pc, 1, 1, true);
  const plasterBump = configTex(pb, 1, 1, false);
  const roofColor = configTex(tfc, 3, 2, true);
  const roofBump = configTex(tfb, 3, 2, false);
  const groundDetail = configTex(gc, 42, 42, true);
  const groundBump = configTex(gb, 42, 42, false);
  const woodColor = configTex(wc, 1, 1, true);
  const woodBump = configTex(wb, 1, 1, false);
  const roadColor = configTex(rc, 1, 20, true);
  const roadBump = configTex(rb, 1, 20, false);
  const awningColor = configTex(ac, 1, 1, true);

  return {
    stoneColor,
    stoneBump,
    plasterColor,
    plasterBump,
    roofColor,
    roofBump,
    groundDetail,
    groundBump,
    woodColor,
    woodBump,
    roadColor,
    roadBump,
    awningColor,
    contactShadow,
    lionCapeColor,
    royalBannerColor,
    dispose: () => {
      stoneColor.dispose();
      stoneBump.dispose();
      plasterColor.dispose();
      plasterBump.dispose();
      roofColor.dispose();
      roofBump.dispose();
      groundDetail.dispose();
      groundBump.dispose();
      woodColor.dispose();
      woodBump.dispose();
      roadColor.dispose();
      roadBump.dispose();
      awningColor.dispose();
      contactShadow.dispose();
      lionCapeColor.dispose();
      royalBannerColor.dispose();
    },
  };
}
