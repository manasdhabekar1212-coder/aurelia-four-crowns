import * as THREE from 'three';
import { CharacterAppearance, NpcProfile } from './types';

export interface RiggedCharacter {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  capePivot: THREE.Group;
  shadowPlane?: THREE.Mesh;
  dispose: () => void;
}

export function buildCharacterRig(
  appearance: CharacterAppearance,
  contactShadowTex?: THREE.Texture,
  lionCapeTex?: THREE.Texture
): RiggedCharacter {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const widthScale =
    appearance.build === 'broad' ? 1.15 : appearance.build === 'slender' ? 0.89 : 1.0;
  const hScale = appearance.heightScale || 1.0;
  bodyGroup.scale.set(widthScale, hScale, widthScale * 0.96);

  const matCache: THREE.Material[] = [];
  const geoCache: THREE.BufferGeometry[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geoCache.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    matCache.push(m);
    return m;
  };

  // Richer physically based materials with realistic roughness contrast
  const skinMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.skinColor,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.05,
      clearcoatRoughness: 0.8,
    })
  );
  const primaryMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.primaryColor,
      roughness: 0.72,
      metalness: 0.14,
      sheen: 0.3,
      sheenRoughness: 0.65,
    })
  );
  const secondaryMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.secondaryColor, roughness: 0.82, metalness: 0.04 })
  );
  const cloakMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.cloakColor,
      roughness: 0.88,
      metalness: 0.02,
      sheen: 0.6,
      sheenRoughness: 0.55,
      side: THREE.DoubleSide,
    })
  );
  const metalMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.metalColor,
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    })
  );
  const steelMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd6de',
      roughness: 0.18,
      metalness: 0.95,
    })
  );
  const leatherMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#382418', roughness: 0.68, metalness: 0.08 })
  );
  const bootMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.62, metalness: 0.1 })
  );
  const hairMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.84, metalness: 0.02 })
  );
  const scleraMat = regMat(new THREE.MeshStandardMaterial({ color: '#f0eee8', roughness: 0.25 }));
  const eyeMat = regMat(new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.12, metalness: 0.15 }));
  const lipMat = regMat(new THREE.MeshStandardMaterial({ color: '#9c635c', roughness: 0.55 }));

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Optional grounding contact shadow
  let shadowPlane: THREE.Mesh | undefined;
  if (contactShadowTex) {
    const sGeo = regGeo(new THREE.PlaneGeometry(1.3, 1.3));
    const sMat = regMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    );
    shadowPlane = new THREE.Mesh(sGeo, sMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    root.add(shadowPlane);
  }

  // ---- LEGS (pivot at hip y=0.86) ----
  const buildLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.86, 0);
    const thigh = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.095, 0.078, 0.42, 12)), secondaryMat));
    thigh.position.y = -0.21;
    pivot.add(thigh);
    const knee = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.076, 10, 8)), metalMat));
    knee.scale.set(1.0, 0.9, 1.08);
    knee.position.set(0, -0.41, 0.03);
    pivot.add(knee);
    const shin = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.076, 0.062, 0.36, 12)), bootMat));
    shin.position.y = -0.59;
    pivot.add(shin);
    // Boot cuff trim
    const cuff = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.076, 0.015, 8, 12)), leatherMat));
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.45;
    pivot.add(cuff);
    // Sculpted boot foot + toe cap
    const foot = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.128, 0.095, 0.22)), bootMat));
    foot.position.set(0, -0.81, 0.04);
    pivot.add(foot);
    const toe = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.062, 10, 8)), bootMat));
    toe.scale.set(1.0, 0.72, 1.15);
    toe.position.set(0, -0.815, 0.13);
    pivot.add(toe);
    return pivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // ---- TORSO / ARMOR / LAYERED TUNIC ----
  const pelvis = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.195, 0.175, 0.19, 14)), secondaryMat));
  pelvis.position.y = 0.92;
  bodyGroup.add(pelvis);

  // Split front & back armored tabard / tunic panels
  const frontTabard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.42, 0.032)), cloakMat));
  frontTabard.position.set(0, 0.76, 0.165);
  frontTabard.rotation.x = -0.07;
  const backTabard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 0.44, 0.032)), cloakMat));
  backTabard.position.set(0, 0.76, -0.155);
  backTabard.rotation.x = 0.08;
  bodyGroup.add(frontTabard, backTabard);

  // Subtle side tassets / armor skirts
  [-1, 1].forEach((side) => {
    const tasset = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.24, 0.2)), leatherMat));
    tasset.position.set(side * 0.17, 0.84, 0);
    tasset.rotation.z = side * -0.18;
    bodyGroup.add(tasset);
  });

  // Sculpted chest cuirass / doublet
  const torso = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.245, 0.18, 0.48, 16)), primaryMat));
  torso.scale.set(1.12, 1.0, 0.78);
  torso.position.y = 1.24;
  bodyGroup.add(torso);

  // Rounded chest pectoral plates / coat lapels
  const chestPlate = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.19, 0.15, 0.34, 12, 1, false, -0.9, 1.8)), metalMat));
  chestPlate.position.set(0, 1.28, 0.075);
  chestPlate.scale.set(1.05, 1, 0.78);
  bodyGroup.add(chestPlate);

  // Diagonal leather baldric strap across chest
  const baldric = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.065, 0.54, 0.38)), leatherMat));
  baldric.position.set(0, 1.24, 0.0);
  baldric.rotation.z = -0.52;
  baldric.scale.set(1, 1, 0.94);
  bodyGroup.add(baldric);

  // Broad leather belt + brass buckle + coin/supply pouch
  const belt = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.195, 0.036, 8, 18)), leatherMat));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.84, 1);
  belt.position.y = 0.985;
  bodyGroup.add(belt);
  const buckle = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.088, 0.08, 0.045)), metalMat));
  buckle.position.set(0, 0.985, 0.175);
  bodyGroup.add(buckle);
  const pouch = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.12, 0.085)), leatherMat));
  pouch.position.set(-0.2, 0.94, 0.08);
  bodyGroup.add(pouch);

  // Mantle / fur-edged gorget collar + shoulder clasps
  const gorget = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.17, 0.048, 10, 18)), secondaryMat));
  gorget.rotation.x = Math.PI / 2;
  gorget.scale.set(1.12, 0.95, 1);
  gorget.position.y = 1.48;
  bodyGroup.add(gorget);
  [-1, 1].forEach((side) => {
    const clasp = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.038, 10, 8)), metalMat));
    clasp.position.set(side * 0.17, 1.46, 0.14);
    bodyGroup.add(clasp);
  });

  // Neck + subtle trapezius shoulder bridge
  const neck = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.068, 0.088, 0.15, 12)), skinMat));
  neck.position.y = 1.54;
  bodyGroup.add(neck);

  // ---- BILLOWING CAPE (sculpted wider hem + optional Gold Crowned Lion emblem) ----
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.49, -0.155);

  // Draped shoulder hood fold at top of obsidian cape
  const cowlFold = enableShadows(
    new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.195, 0.056, 8, 16, Math.PI * 1.15)), cloakMat)
  );
  cowlFold.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.92);
  cowlFold.position.set(0, -0.02, 0.04);
  capePivot.add(cowlFold);

  if (lionCapeTex) {
    // Tapered curved plane with clean 0..1 UVs so the Gold Lion & filigree border render sharp on the back!
    const cpGeo = regGeo(new THREE.PlaneGeometry(0.62, 1.14, 6, 8));
    const cpPos = cpGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cpPos.count; i++) {
      const vx = cpPos.getX(i);
      const vy = cpPos.getY(i); // +0.57 top, -0.57 bottom
      const t = (0.57 - vy) / 1.14; // 0 top -> 1 hem
      const widthFac = 0.72 + t * 0.56;
      const waveZ = Math.pow(t, 1.45) * 0.14 + Math.cos(vx * 5.0) * 0.022 * t;
      cpPos.setXYZ(i, vx * widthFac, -t * 1.14, waveZ);
    }
    cpGeo.computeVertexNormals();
    const lionCapeMat = regMat(
      new THREE.MeshPhysicalMaterial({
        map: lionCapeTex,
        roughness: 0.84,
        metalness: 0.18,
        sheen: 0.55,
        sheenRoughness: 0.5,
        side: THREE.DoubleSide,
      })
    );
    const capeMesh = enableShadows(new THREE.Mesh(cpGeo, lionCapeMat));
    capeMesh.rotation.y = Math.PI; // face outward behind the character toward camera
    capePivot.rotation.x = 0.1;
    capePivot.add(capeMesh);
  } else {
    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.21, 0);
    capeShape.lineTo(0.21, 0);
    capeShape.lineTo(0.32, -1.02);
    capeShape.quadraticCurveTo(0, -1.1, -0.32, -1.02);
    capeShape.closePath();
    const capeGeo = regGeo(new THREE.ExtrudeGeometry(capeShape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }));
    const capeMesh = enableShadows(new THREE.Mesh(capeGeo, cloakMat));
    capeMesh.position.set(0, 0, -0.02);
    capePivot.rotation.x = 0.12;
    capePivot.add(capeMesh);
  }

  // ---- BACK-SLUNG STEEL LONGSWORD (iconic diagonal silhouette for hero warrior) ----
  if (lionCapeTex && appearance.weapon === 'longsword') {
    const backSword = new THREE.Group();
    backSword.position.set(0.05, -0.30, -0.14);
    backSword.rotation.set(-0.08, 0, -0.44); // hilt over right shoulder, blade sweeping diagonally down-left
    const scabbard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.066, 0.78, 0.026)), steelMat));
    scabbard.position.y = -0.16;
    const chape = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.044, 0.16, 4)), metalMat));
    chape.rotation.z = Math.PI;
    chape.rotation.y = Math.PI / 4;
    chape.scale.set(1, 1, 0.42);
    chape.position.y = -0.62;
    const bGuard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.036, 0.052)), metalMat));
    bGuard.position.y = 0.25;
    const bGrip = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.25, 8)), leatherMat));
    bGrip.position.y = 0.39;
    const bPommel = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.038, 10, 8)), metalMat));
    bPommel.position.y = 0.53;
    backSword.add(scabbard, chape, bGuard, bGrip, bPommel);
    capePivot.add(backSword);
  }

  bodyGroup.add(capePivot);

  // ---- HEAD GROUP (more lifelike facial sculpting) ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.70, 0);
  bodyGroup.add(headGroup);

  const cranium = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.152, 20, 16)), skinMat));
  cranium.scale.set(0.91, 1.06, 0.99);
  headGroup.add(cranium);

  // Subtle sculpted jaw/chin
  const jaw = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.11, 14, 10)), skinMat));
  jaw.scale.set(0.84, 0.8, 0.86);
  jaw.position.set(0, -0.075, 0.045);
  headGroup.add(jaw);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.032, 8, 6)), skinMat));
    ear.scale.set(0.45, 1.05, 0.72);
    ear.position.set(side * 0.138, 0.0, -0.01);
    headGroup.add(ear);
  });

  // Brow ridge & nose bridge
  const brow = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.155, 0.022, 0.042)), hairMat));
  brow.position.set(0, 0.046, 0.135);
  headGroup.add(brow);
  const nose = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.024, 0.068, 8)), skinMat));
  nose.rotation.x = Math.PI / 2 - 0.18;
  nose.position.set(0, -0.012, 0.155);
  headGroup.add(nose);

  // Sclera + iris eyes
  [-1, 1].forEach((side) => {
    const sclera = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.021, 8, 8)), scleraMat);
    sclera.scale.set(1.15, 0.78, 0.55);
    sclera.position.set(side * 0.052, 0.022, 0.136);
    const pupil = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.012, 8, 8)), eyeMat);
    pupil.position.set(side * 0.052, 0.022, 0.145);
    headGroup.add(sclera, pupil);
  });

  // Subtle mouth
  const mouth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.012, 0.02)), lipMat);
  mouth.position.set(0, -0.072, 0.132);
  headGroup.add(mouth);

  // Hair styles
  if (appearance.hairStyle !== 'shaven') {
    const hairCap = enableShadows(
      new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat)
    );
    hairCap.scale.set(0.94, 1.05, 1.01);
    hairCap.position.y = 0.018;
    headGroup.add(hairCap);
  }
  if (appearance.hairStyle === 'noble_long') {
    const backHair = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.34, 0.115)), hairMat));
    backHair.position.set(0, -0.1, -0.1);
    headGroup.add(backHair);
  } else if (appearance.hairStyle === 'crowned_braid') {
    const braid = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.044, 0.03, 0.38, 10)), hairMat));
    braid.position.set(0, -0.15, -0.145);
    braid.rotation.x = 0.2;
    headGroup.add(braid);
  } else if (appearance.hairStyle === 'hooded') {
    const hood = enableShadows(
      new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.19, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.74)), cloakMat)
    );
    hood.position.set(0, 0.02, -0.028);
    hood.rotation.x = -0.26;
    headGroup.add(hood);
  }

  if (appearance.hasBeard) {
    const beard = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.112, 0.175, 10)), hairMat));
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.135, 0.072);
    const mustache = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.024, 0.035)), hairMat));
    mustache.position.set(0, -0.056, 0.136);
    headGroup.add(beard, mustache);
  }

  // Headgear
  if (appearance.headgear === 'circlet') {
    const band = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.148, 0.017, 10, 22)), metalMat));
    band.rotation.x = Math.PI / 2 - 0.1;
    band.position.y = 0.078;
    const gem = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.022)), steelMat);
    gem.position.set(0, 0.09, 0.15);
    headGroup.add(band, gem);
  } else if (appearance.headgear === 'crown') {
    const band = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.156, 0.146, 0.07, 16, 1, true)), metalMat));
    band.position.y = 0.135;
    headGroup.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.026, 0.08, 6)), metalMat));
      spire.position.set(Math.cos(a) * 0.146, 0.2, Math.sin(a) * 0.146);
      headGroup.add(spire);
    }
  } else if (appearance.headgear === 'helm') {
    const helm = enableShadows(
      new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), steelMat)
    );
    helm.position.y = 0.025;
    const nasal = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.024, 0.095, 0.025)), metalMat));
    nasal.position.set(0, 0.03, 0.168);
    const crest = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.036, 0.115, 0.26)), cloakMat));
    crest.position.set(0, 0.18, -0.02);
    headGroup.add(helm, nasal, crest);
  } else if (appearance.headgear === 'turban') {
    const wrap = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.146, 0.064, 12, 20)), secondaryMat));
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.118;
    const cap = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.13, 12, 8)), secondaryMat));
    cap.position.y = 0.13;
    const gem = enableShadows(new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.036)), metalMat));
    gem.position.set(0, 0.12, 0.178);
    headGroup.add(wrap, cap, gem);
  }

  // ---- ARMS & LAYERED PAULDRONS ----
  const buildArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.30, 1.44, 0);

    const pauldron = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.115, 12, 10)), metalMat));
    pauldron.scale.set(1.16, 0.72, 1.05);
    pauldron.position.y = 0.02;
    const pauldronTrim = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.1, 0.015, 8, 14)), steelMat));
    pauldronTrim.rotation.x = Math.PI / 2;
    pauldronTrim.position.y = -0.015;
    pivot.add(pauldron, pauldronTrim);

    const upper = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.072, 0.062, 0.30, 10)), primaryMat));
    upper.position.y = -0.15;
    pivot.add(upper);

    const elbow = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.064, 10, 8)), leatherMat));
    elbow.position.y = -0.30;
    pivot.add(elbow);

    const bracer = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.062, 0.052, 0.27, 10)), metalMat));
    bracer.position.y = -0.43;
    pivot.add(bracer);

    const hand = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.056, 10, 8)), skinMat));
    hand.position.y = -0.58;
    pivot.add(hand);

    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // ---- OPTIONAL HEATER SHIELD ON LEFT ARM (for armored generals/monarchs/helm bearers) ----
  if (appearance.outfitPreset === 'general' || appearance.outfitPreset === 'monarch' || appearance.headgear === 'helm') {
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(-0.2, 0.24);
    shieldShape.lineTo(0.2, 0.24);
    shieldShape.lineTo(0.19, -0.04);
    shieldShape.quadraticCurveTo(0, -0.3, -0.19, -0.04);
    shieldShape.closePath();
    const shieldGeo = regGeo(new THREE.ExtrudeGeometry(shieldShape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }));
    const shield = enableShadows(new THREE.Mesh(shieldGeo, metalMat));
    shield.position.set(-0.08, -0.42, 0.06);
    shield.rotation.y = -Math.PI * 0.48;
    const boss = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.05, 10, 8)), cloakMat));
    boss.scale.set(1, 1, 0.6);
    boss.position.set(0, 0.02, 0.05);
    shield.add(boss);
    leftArm.add(shield);
  }

  // ---- EQUIPPED WEAPON (Right Hand) ----
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.57, 0.05);
  weaponGroup.rotation.x = Math.PI * 0.44;
  if (appearance.weapon === 'longsword') {
    const pommel = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.03, 8, 8)), metalMat));
    pommel.position.y = -0.02;
    const grip = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.019, 0.021, 0.22, 8)), leatherMat));
    grip.position.y = 0.08;
    const guard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.034, 0.046)), metalMat));
    guard.position.y = 0.19;
    const blade = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.056, 0.78, 0.018)), steelMat));
    blade.position.y = 0.59;
    const tip = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.039, 0.14, 4)), steelMat));
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1, 1, 0.35);
    tip.position.y = 1.05;
    weaponGroup.add(pommel, grip, guard, blade, tip);
  } else if (appearance.weapon === 'waraxe') {
    const shaft = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.96, 8)), leatherMat));
    shaft.position.y = 0.35;
    const headShape = new THREE.Shape();
    headShape.moveTo(0, -0.04);
    headShape.lineTo(0.24, -0.14);
    headShape.quadraticCurveTo(0.3, 0, 0.24, 0.14);
    headShape.lineTo(0, 0.04);
    headShape.closePath();
    const head = enableShadows(new THREE.Mesh(regGeo(new THREE.ExtrudeGeometry(headShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1 })), steelMat));
    head.position.set(0.0, 0.72, -0.014);
    weaponGroup.add(shaft, head);
  } else if (appearance.weapon === 'staff') {
    const shaft = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.025, 0.021, 1.52, 10)), leatherMat));
    shaft.position.y = 0.3;
    const cradle = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.095, 0.014, 8, 16)), metalMat));
    cradle.position.y = 1.06;
    const orb = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(0.072)),
      regMat(
        new THREE.MeshStandardMaterial({
          color: '#ffe082',
          emissive: '#e09d2c',
          emissiveIntensity: 1.0,
          roughness: 0.14,
          metalness: 0.55,
        })
      )
    );
    orb.position.y = 1.06;
    weaponGroup.add(shaft, cradle, orb);
  } else {
    const grip = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.15, 6)), leatherMat));
    const guard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.11, 0.022, 0.032)), metalMat));
    guard.position.y = 0.08;
    const blade = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.028, 0.36, 4)), steelMat));
    blade.position.y = 0.27;
    weaponGroup.add(grip, guard, blade);
  }
  rightArm.add(weaponGroup);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capePivot,
    shadowPlane,
    dispose: () => {
      geoCache.forEach((g) => g.dispose());
      matCache.forEach((m) => m.dispose());
    },
  };
}

export function animateCharacterRig(
  rig: RiggedCharacter,
  speed: number,
  time: number,
  dt: number,
  isSwimming = false,
  actionPulse = 0
): void {
  const damp = 1 - Math.exp(-12 * dt);

  if (isSwimming) {
    const stroke = time * (speed > 0.6 ? 5.6 : 2.6);
    const bodyPitch = speed > 0.6 ? 1.12 : 0.45;
    const bob = -0.35 + Math.sin(time * 2.8) * 0.08;
    const armL = -1.6 + Math.sin(stroke) * 0.95;
    const armR = -1.6 + Math.sin(stroke + Math.PI) * 0.95;
    const kick = Math.sin(stroke * 1.9) * (speed > 0.6 ? 0.55 : 0.22);

    rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, bodyPitch, damp * 0.7);
    rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bob, damp * 0.7);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, armL, damp);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, armR, damp);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, kick, damp);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -kick, damp);
    rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, -bodyPitch * 0.68, damp);
    rig.capePivot.rotation.x = THREE.MathUtils.lerp(rig.capePivot.rotation.x, 0.95 + Math.sin(time * 3.5) * 0.12, damp);
    if (rig.shadowPlane) rig.shadowPlane.visible = false;
    return;
  }

  if (rig.shadowPlane) rig.shadowPlane.visible = true;
  const moving = THREE.MathUtils.clamp(speed / 6.5, 0, 1.4);
  const stride = time * (moving > 0.1 ? 8.5 + moving * 3 : 2.1);

  const legTarget = moving > 0.1 ? Math.sin(stride) * 0.58 * moving : 0;
  const armTarget = moving > 0.1 ? -Math.sin(stride) * 0.48 * moving : Math.sin(stride) * 0.04;
  const rightSwing = actionPulse > 0.01 ? -1.45 * Math.sin(actionPulse * Math.PI) : -armTarget * 0.72;
  const bob = moving > 0.1 ? Math.abs(Math.sin(stride)) * 0.065 * moving : Math.sin(time * 2.2) * 0.015;
  const capeTarget = 0.12 + moving * 0.46 + Math.sin(time * 3.8) * (0.04 + moving * 0.08);
  const headSway = moving > 0.1 ? Math.sin(stride * 0.5) * 0.04 : Math.sin(time * 0.9) * 0.05;

  rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, 0, damp);
  rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, 0, damp);
  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, legTarget, damp);
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -legTarget, damp);
  rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, armTarget, damp);
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, rightSwing, damp);
  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bob, damp);
  rig.capePivot.rotation.x = THREE.MathUtils.lerp(rig.capePivot.rotation.x, capeTarget, damp);
  rig.headGroup.rotation.y = THREE.MathUtils.lerp(rig.headGroup.rotation.y, headSway, damp);
}

export function appearanceFromNpc(npc: NpcProfile): CharacterAppearance {
  const isRuler = npc.role === 'King' || npc.role === 'Sultan' || npc.role === 'High King' || npc.role === 'Arch-Marshal';
  return {
    name: npc.name,
    originKingdom: npc.kingdomId,
    build: isRuler || npc.role === 'Army General' ? 'broad' : 'balanced',
    heightScale: isRuler ? 1.06 : 0.98,
    skinColor: npc.skinColor,
    hairStyle: npc.hasHelm ? 'warrior_short' : npc.role === 'Royal Scholar' ? 'hooded' : 'noble_long',
    hairColor: npc.hairColor,
    hasBeard: npc.role === 'King' || npc.role === 'Sultan' || npc.role === 'Master Blacksmith',
    outfitPreset: isRuler ? 'monarch' : npc.role === 'Army General' ? 'general' : npc.role === 'Merchant Prince' ? 'merchant' : 'noble',
    primaryColor: npc.armorColor,
    secondaryColor: npc.cloakColor,
    cloakColor: npc.cloakColor,
    metalColor: isRuler ? '#f0ca60' : '#b8bdc2',
    headgear: isRuler
      ? npc.role === 'Sultan'
        ? 'turban'
        : 'crown'
      : npc.hasHelm
      ? 'helm'
      : npc.role === 'High Noble' || npc.role === 'City Lord'
      ? 'circlet'
      : 'none',
    weapon:
      npc.role === 'Army General' || npc.role === 'Guard Captain'
        ? 'waraxe'
        : npc.role === 'Royal Scholar'
        ? 'staff'
        : npc.role === 'Merchant Prince'
        ? 'dagger'
        : 'longsword',
  };
}
