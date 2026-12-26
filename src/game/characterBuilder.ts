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
  contactShadowTex?: THREE.Texture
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

  const skinMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.skinColor, roughness: 0.62, metalness: 0.02 })
  );
  const primaryMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.primaryColor, roughness: 0.72, metalness: 0.14 })
  );
  const secondaryMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.secondaryColor, roughness: 0.8, metalness: 0.06 })
  );
  const cloakMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.cloakColor,
      roughness: 0.86,
      metalness: 0.02,
      sheen: 0.5,
      sheenRoughness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  const metalMat = regMat(
    new THREE.MeshStandardMaterial({
      color: appearance.metalColor,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const bootMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#261e1a', roughness: 0.76, metalness: 0.08 })
  );
  const hairMat = regMat(
    new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.85, metalness: 0.02 })
  );
  const eyeMat = regMat(new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.2, metalness: 0.1 }));

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Optional grounding contact shadow
  let shadowPlane: THREE.Mesh | undefined;
  if (contactShadowTex) {
    const sGeo = regGeo(new THREE.PlaneGeometry(1.15, 1.15));
    const sMat = regMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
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
    pivot.position.set(side * 0.13, 0.86, 0);
    const thigh = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.09, 0.075, 0.42, 10)), secondaryMat));
    thigh.position.y = -0.21;
    pivot.add(thigh);
    const shin = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.075, 0.064, 0.36, 10)), bootMat));
    shin.position.y = -0.58;
    pivot.add(shin);
    const knee = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.072, 8, 8)), metalMat));
    knee.position.set(0, -0.4, 0.03);
    pivot.add(knee);
    const foot = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.13, 0.1, 0.24)), bootMat));
    foot.position.set(0, -0.81, 0.045);
    pivot.add(foot);
    return pivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // ---- TORSO / ARMOR / TUNIC ----
  const pelvis = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.18, 12)), secondaryMat));
  pelvis.position.y = 0.92;
  bodyGroup.add(pelvis);

  // Layered skirt/tunic flap
  const skirt = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.20, 0.26, 0.32, 12, 1, true)), primaryMat));
  skirt.material = cloakMat;
  skirt.position.y = 0.78;
  bodyGroup.add(skirt);

  // Chest cuirass / doublet
  const torso = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.23, 0.18, 0.48, 12)), primaryMat));
  torso.scale.set(1.08, 1, 0.78);
  torso.position.y = 1.24;
  bodyGroup.add(torso);

  // Central metal chest crest/trim
  const chestPlate = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.32, 0.16)), metalMat));
  chestPlate.position.set(0, 1.28, 0.11);
  chestPlate.scale.set(0.95, 1, 0.65);
  bodyGroup.add(chestPlate);

  // Sash/Belt with brass buckle
  const belt = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.19, 0.032, 8, 16)), bootMat));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.05, 0.85, 1);
  belt.position.y = 0.98;
  bodyGroup.add(belt);
  const buckle = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.075, 0.04)), metalMat));
  buckle.position.set(0, 0.98, 0.17);
  bodyGroup.add(buckle);

  // Collar / scarf
  const collar = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.145, 0.042, 8, 16)), secondaryMat));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.48;
  bodyGroup.add(collar);

  // Neck
  const neck = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.068, 0.078, 0.12, 10)), skinMat));
  neck.position.y = 1.54;
  bodyGroup.add(neck);

  // ---- BILLOWING CAPE ----
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.47, -0.15);
  const capeGeo = regGeo(new THREE.BoxGeometry(0.46, 0.98, 0.032));
  const capeMesh = enableShadows(new THREE.Mesh(capeGeo, cloakMat));
  capeMesh.position.set(0, -0.49, -0.02);
  capePivot.rotation.x = 0.12;
  capePivot.add(capeMesh);
  bodyGroup.add(capePivot);

  // ---- HEAD GROUP ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.69, 0);
  bodyGroup.add(headGroup);

  const cranium = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.155, 16, 14)), skinMat));
  cranium.scale.set(0.92, 1.06, 0.98);
  headGroup.add(cranium);

  // Subtle jaw & nose
  const nose = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.026, 0.062, 6)), skinMat));
  nose.rotation.x = Math.PI / 2 - 0.15;
  nose.position.set(0, -0.015, 0.152);
  headGroup.add(nose);

  const leftEye = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.017, 6, 6)), eyeMat);
  leftEye.position.set(-0.052, 0.025, 0.132);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.052;
  headGroup.add(leftEye, rightEye);

  // Hair styles
  if (appearance.hairStyle !== 'shaven') {
    const hairCap = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat));
    hairCap.scale.set(0.94, 1.05, 1.0);
    hairCap.position.y = 0.018;
    headGroup.add(hairCap);
  }
  if (appearance.hairStyle === 'noble_long') {
    const backHair = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.34, 0.11)), hairMat));
    backHair.position.set(0, -0.1, -0.1);
    headGroup.add(backHair);
  } else if (appearance.hairStyle === 'crowned_braid') {
    const braid = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.045, 0.032, 0.36, 8)), hairMat));
    braid.position.set(0, -0.14, -0.14);
    braid.rotation.x = 0.18;
    headGroup.add(braid);
  } else if (appearance.hairStyle === 'hooded') {
    const hood = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.185, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72)), cloakMat));
    hood.position.set(0, 0.02, -0.025);
    hood.rotation.x = -0.25;
    headGroup.add(hood);
  }

  if (appearance.hasBeard) {
    const beard = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.11, 0.16, 8)), hairMat));
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.13, 0.075);
    headGroup.add(beard);
  }

  // Headgear
  if (appearance.headgear === 'circlet') {
    const band = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.148, 0.016, 8, 20)), metalMat));
    band.rotation.x = Math.PI / 2 - 0.1;
    band.position.y = 0.075;
    headGroup.add(band);
  } else if (appearance.headgear === 'crown') {
    const band = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.155, 0.145, 0.065, 12, 1, true)), metalMat));
    band.position.y = 0.135;
    headGroup.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.025, 0.07, 4)), metalMat));
      spire.position.set(Math.cos(a) * 0.145, 0.195, Math.sin(a) * 0.145);
      headGroup.add(spire);
    }
  } else if (appearance.headgear === 'helm') {
    const helm = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.172, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), metalMat));
    helm.position.y = 0.025;
    headGroup.add(helm);
    const crest = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.032, 0.11, 0.24)), cloakMat));
    crest.position.set(0, 0.175, -0.02);
    headGroup.add(crest);
  } else if (appearance.headgear === 'turban') {
    const wrap = enableShadows(new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.145, 0.062, 10, 18)), secondaryMat));
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.115;
    headGroup.add(wrap);
    const gem = enableShadows(new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.035)), metalMat));
    gem.position.set(0, 0.12, 0.175);
    headGroup.add(gem);
  }

  // ---- ARMS & PAULDRONS ----
  const buildArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.29, 1.44, 0);

    // Sculpted pauldron
    const pauldron = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.105, 10, 8)), metalMat));
    pauldron.scale.set(1.1, 0.72, 1.0);
    pauldron.position.y = 0.02;
    pivot.add(pauldron);

    const upper = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.30, 8)), primaryMat));
    upper.position.y = -0.15;
    pivot.add(upper);

    const bracer = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.06, 0.052, 0.28, 8)), metalMat));
    bracer.position.y = -0.40;
    pivot.add(bracer);

    const hand = enableShadows(new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.055, 8, 8)), skinMat));
    hand.position.y = -0.57;
    pivot.add(hand);

    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // ---- EQUIPPED WEAPON (Right Hand) ----
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.56, 0.05);
  weaponGroup.rotation.x = Math.PI * 0.44;
  if (appearance.weapon === 'longsword') {
    const grip = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 6)), bootMat));
    const guard = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.20, 0.032, 0.042)), metalMat));
    guard.position.y = 0.11;
    const blade = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.052, 0.86, 0.018)), metalMat));
    blade.position.y = 0.54;
    weaponGroup.add(grip, guard, blade);
  } else if (appearance.weapon === 'waraxe') {
    const shaft = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6)), bootMat));
    shaft.position.y = 0.34;
    const head = enableShadows(new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 0.19, 0.04)), metalMat));
    head.position.set(0.09, 0.72, 0);
    weaponGroup.add(shaft, head);
  } else if (appearance.weapon === 'staff') {
    const shaft = enableShadows(new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.024, 0.022, 1.48, 8)), secondaryMat));
    shaft.position.y = 0.28;
    const orb = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(0.085)),
      regMat(
        new THREE.MeshStandardMaterial({
          color: '#f2ca63',
          emissive: '#d99930',
          emissiveIntensity: 0.9,
          roughness: 0.15,
          metalness: 0.6,
        })
      )
    );
    orb.position.y = 1.06;
    weaponGroup.add(shaft, orb);
  } else {
    const blade = enableShadows(new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.032, 0.38, 4)), metalMat));
    blade.position.y = 0.26;
    weaponGroup.add(blade);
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

export function animateCharacterRig(rig: RiggedCharacter, speed: number, time: number, dt: number): void {
  const moving = THREE.MathUtils.clamp(speed / 6.5, 0, 1.4);
  const stride = time * (moving > 0.1 ? 8.5 + moving * 3 : 2.1);

  const legTarget = moving > 0.1 ? Math.sin(stride) * 0.58 * moving : 0;
  const armTarget = moving > 0.1 ? -Math.sin(stride) * 0.48 * moving : Math.sin(stride) * 0.04;
  const bob = moving > 0.1 ? Math.abs(Math.sin(stride)) * 0.065 * moving : Math.sin(time * 2.2) * 0.015;
  const capeTarget = 0.12 + moving * 0.46 + Math.sin(time * 3.8) * (0.04 + moving * 0.08);

  const damp = 1 - Math.exp(-12 * dt);
  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, legTarget, damp);
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -legTarget, damp);
  rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, armTarget, damp);
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -armTarget * 0.72, damp);
  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bob, damp);
  rig.capePivot.rotation.x = THREE.MathUtils.lerp(rig.capePivot.rotation.x, capeTarget, damp);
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
