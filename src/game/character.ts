import * as THREE from 'three';
import { CharacterColor, CHARACTER_COLORS, CharacterSkinId } from '../types/game';
import { createWeaponModel } from './weapons';

export interface CharacterRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Mesh;
  visor: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponHolder: THREE.Group;
  color: CharacterColor;
  skinId: CharacterSkinId;
  hitMeshes: THREE.Mesh[];
  legendaryWeapon?: THREE.Group;
  legendaryWeaponType?: 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket';
  prismWeapon?: THREE.Group;
}

export interface RagdollPart {
  mesh: THREE.Mesh | THREE.Group;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  life: number;
}

/**
 * Creates a stylized low-poly 3D humanoid character with optional full Shop skin
 * geometry while preserving clean core hitMeshes for fair gameplay.
 */
export function createCharacterRig(
  color: CharacterColor,
  hasCrown: boolean = false,
  hasPrismSkin: boolean = false,
  hasLegendaryAwp: boolean = false,
  hasLegendaryRifle: boolean = false,
  showcaseWeapon: 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' | 'prism' | 'default' = 'rifle',
  hasLegendaryPistol: boolean = false,
  hasLegendaryShotgun: boolean = false,
  hasLegendaryRocket: boolean = false,
  skinId: CharacterSkinId = 'default',
  forcePlainRifle: boolean = false
): CharacterRig {
  const root = new THREE.Group();
  root.name = `character_${color}_${skinId}`;

  const colorDef = CHARACTER_COLORS[color];
  const makeMat = (hex: number, metalness = 0.08, roughness = 0.65) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      metalness,
      roughness,
      flatShading: true,
    });

  // Resolve primary torso/head/limb colors based on equipped Shop skin
  let primaryBodyHex = colorDef.num;
  let secondaryHex = colorDef.num;
  let headHex = colorDef.num;
  let limbHex = colorDef.num;
  let visorHex = 0x0f172a;

  if (skinId === 'blue_soldier') {
    primaryBodyHex = 0x2563eb;
    secondaryHex = 0x1e3a8a;
    headHex = 0x3b82f6;
    limbHex = 0x1d4ed8;
    visorHex = 0xfacc15;
  } else if (skinId === 'white_storm') {
    primaryBodyHex = 0xf8fafc;
    secondaryHex = 0x1e293b;
    headHex = 0xf8fafc;
    limbHex = 0xe2e8f0;
    visorHex = 0x0f172a;
  } else if (skinId === 'ninja_red') {
    primaryBodyHex = 0x18181b;
    secondaryHex = 0xef4444;
    headHex = 0x18181b;
    limbHex = 0x27272a;
    visorHex = 0xfdba74;
  } else if (skinId === 'king') {
    primaryBodyHex = 0xf8fafc;
    secondaryHex = 0xdc2626;
    headHex = 0xfdba74;
    limbHex = 0x334155;
    visorHex = 0x0f172a;
  } else if (skinId === 'camo_soldier') {
    primaryBodyHex = 0x4d7c0f;
    secondaryHex = 0x365314;
    headHex = 0x65a30d;
    limbHex = 0x3f6212;
    visorHex = 0x0f172a;
  } else if (skinId === 'pumpkin') {
    primaryBodyHex = 0xea580c;
    secondaryHex = 0x7c2d12;
    headHex = 0xf97316;
    limbHex = 0x9a3412;
    visorHex = 0x0f172a;
  } else if (skinId === 'astronaut') {
    primaryBodyHex = 0xf8fafc;
    secondaryHex = 0x38bdf8;
    headHex = 0xf1f5f9;
    limbHex = 0xe2e8f0;
    visorHex = 0x0f172a;
  }

  const bodyMat = makeMat(primaryBodyHex, 0.08, 0.6);
  const secondaryMat = makeMat(secondaryHex, 0.14, 0.55);
  const headMat = makeMat(headHex, 0.08, 0.58);
  const limbMat = makeMat(limbHex, 0.08, 0.62);
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    metalness: skinId === 'blue_soldier' || skinId === 'astronaut' ? 0.45 : 0.2,
    roughness: skinId === 'astronaut' || skinId === 'blue_soldier' ? 0.18 : 0.4,
    flatShading: true,
  });

  const hitMeshes: THREE.Mesh[] = [];

  // 1. Torso
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.05, 0);
  root.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.28), bodyMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoMesh.userData = { hitType: 'body' };
  torsoGroup.add(torsoMesh);
  hitMeshes.push(torsoMesh);

  // Chest plate accent (simple geometric relief)
  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.42, 0.04),
    skinId === 'default' ? bodyMat : secondaryMat
  );
  chestPlate.position.set(0, 0.05, 0.15);
  torsoGroup.add(chestPlate);

  // Skin-specific Torso Attachments
  if (skinId === 'blue_soldier') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.1, 0.31), secondaryMat);
    belt.position.set(0, -0.22, 0);
    torsoGroup.add(belt);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.1, 0.04),
      makeMat(0xfacc15, 0.5, 0.3)
    );
    buckle.position.set(0, -0.22, 0.16);
    torsoGroup.add(buckle);
  } else if (skinId === 'white_storm') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.3), secondaryMat);
    belt.position.set(0, -0.23, 0);
    torsoGroup.add(belt);
    const chestDetail = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.03),
      makeMat(0xe2e8f0, 0.2, 0.4)
    );
    chestDetail.position.set(0, 0.1, 0.175);
    torsoGroup.add(chestDetail);
  } else if (skinId === 'ninja_red') {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), secondaryMat);
    sash.position.set(0, -0.2, 0);
    torsoGroup.add(sash);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.64, 0.31), secondaryMat);
    strap.rotation.z = 0.48;
    torsoGroup.add(strap);
  } else if (skinId === 'king') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 0.08), secondaryMat);
    cape.position.set(0, -0.14, -0.19);
    cape.rotation.x = 0.08;
    torsoGroup.add(cape);
    const furCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.14, 0.34),
      makeMat(0xf8fafc, 0.05, 0.8)
    );
    furCollar.position.set(0, 0.26, -0.02);
    torsoGroup.add(furCollar);
    const goldBelt = new THREE.Mesh(
      new THREE.BoxGeometry(0.51, 0.1, 0.31),
      makeMat(0xfacc15, 0.7, 0.25)
    );
    goldBelt.position.set(0, -0.22, 0);
    torsoGroup.add(goldBelt);
  } else if (skinId === 'camo_soldier') {
    const camoMatA = makeMat(0x365314, 0.05, 0.8);
    const camoMatB = makeMat(0x84cc16, 0.05, 0.75);
    const camoMatC = makeMat(0x78350f, 0.05, 0.8);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), camoMatA);
    p1.position.set(-0.1, 0.14, 0.155);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), camoMatB);
    p2.position.set(0.12, -0.04, 0.155);
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.05), camoMatC);
    p3.position.set(-0.04, -0.18, 0.155);
    const vestBelt = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.1, 0.31), camoMatC);
    vestBelt.position.set(0, -0.22, 0);
    torsoGroup.add(p1, p2, p3, vestBelt);
  } else if (skinId === 'pumpkin') {
    const tunicBelt = new THREE.Mesh(
      new THREE.BoxGeometry(0.51, 0.12, 0.31),
      makeMat(0x4c1d95, 0.15, 0.55)
    );
    tunicBelt.position.set(0, -0.2, 0);
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.11, 0.32),
      makeMat(0x16a34a, 0.1, 0.65)
    );
    collar.position.set(0, 0.28, 0);
    torsoGroup.add(tunicBelt, collar);
  } else if (skinId === 'astronaut') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.52, 0.2),
      makeMat(0xe2e8f0, 0.2, 0.45)
    );
    pack.position.set(0, 0.06, -0.22);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.03), secondaryMat);
    stripe.position.set(0, 0.18, 0.17);
    const redBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.03),
      makeMat(0xef4444, 0.2, 0.4)
    );
    redBtn.position.set(-0.1, 0.04, 0.175);
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.09, 0.3),
      makeMat(0x475569, 0.3, 0.5)
    );
    belt.position.set(0, -0.22, 0);
    torsoGroup.add(pack, stripe, redBtn, belt);
  }

  // 2. Head & Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, 0);
  torsoGroup.add(headGroup);

  const headGeo =
    skinId === 'pumpkin'
      ? new THREE.BoxGeometry(0.38, 0.35, 0.36)
      : skinId === 'astronaut'
        ? new THREE.BoxGeometry(0.37, 0.36, 0.36)
        : new THREE.BoxGeometry(0.3, 0.32, 0.3);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.castShadow = true;
  headMesh.userData = { hitType: 'head' };
  headGroup.add(headMesh);
  hitMeshes.push(headMesh);

  // Primary Visor / Eyes strip
  const visorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(
      skinId === 'astronaut' ? 0.28 : 0.24,
      skinId === 'astronaut' ? 0.16 : skinId === 'blue_soldier' ? 0.11 : 0.08,
      0.05
    ),
    visorMat
  );
  visorMesh.position.set(
    0,
    skinId === 'ninja_red' ? 0.04 : skinId === 'pumpkin' ? 0.05 : 0.02,
    skinId === 'astronaut' || skinId === 'pumpkin' ? 0.18 : 0.15
  );
  if (skinId === 'king' || skinId === 'pumpkin') {
    visorMesh.visible = false;
  }
  headGroup.add(visorMesh);

  // Skin-specific Headgear & Facial Details
  if (skinId === 'blue_soldier') {
    const helmetTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.35), secondaryMat);
    helmetTop.position.set(0, 0.14, 0);
    const helmetSideL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.32), secondaryMat);
    helmetSideL.position.set(-0.165, 0.04, 0);
    const helmetSideR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.32), secondaryMat);
    helmetSideR.position.set(0.165, 0.04, 0);
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.06, 0.26),
      makeMat(0xfacc15, 0.4, 0.3)
    );
    crest.position.set(0, 0.22, -0.02);
    headGroup.add(helmetTop, helmetSideL, helmetSideR, crest);
  } else if (skinId === 'white_storm') {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.32), secondaryMat);
    brow.position.set(0, 0.09, 0.01);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.05), secondaryMat);
    vent.position.set(0, -0.09, 0.15);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.12), secondaryMat);
    earL.position.set(-0.16, 0, 0);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.12), secondaryMat);
    earR.position.set(0.16, 0, 0);
    headGroup.add(brow, vent, earL, earR);
  } else if (skinId === 'ninja_red') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.08, 0.33), secondaryMat);
    band.position.set(0, 0.11, 0);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.04), secondaryMat);
    tail1.position.set(-0.08, 0.06, -0.2);
    tail1.rotation.set(0.35, 0, -0.25);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.04), secondaryMat);
    tail2.position.set(0.07, 0.05, -0.2);
    tail2.rotation.set(0.45, 0, 0.3);
    const eyeMat = makeMat(0x0f172a, 0.2, 0.3);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeMat);
    eyeL.position.set(-0.06, 0.04, 0.175);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeMat);
    eyeR.position.set(0.06, 0.04, 0.175);
    headGroup.add(band, tail1, tail2, eyeL, eyeR);
  } else if (skinId === 'king') {
    const beardMat = makeMat(0xb45309, 0.05, 0.75);
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), beardMat);
    beard.position.set(0, -0.09, 0.14);
    const eyeMat = makeMat(0x0f172a, 0.2, 0.3);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.03), eyeMat);
    eyeL.position.set(-0.06, 0.04, 0.15);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.03), eyeMat);
    eyeR.position.set(0.06, 0.04, 0.15);
    headGroup.add(beard, eyeL, eyeR);
  } else if (skinId === 'camo_soldier') {
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), secondaryMat);
    helmet.position.set(0, 0.13, 0);
    const goggleL = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, 0.06),
      makeMat(0x22c55e, 0.4, 0.25)
    );
    goggleL.position.set(-0.065, 0.03, 0.155);
    const goggleR = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, 0.06),
      makeMat(0x22c55e, 0.4, 0.25)
    );
    goggleR.position.set(0.065, 0.03, 0.155);
    headGroup.add(helmet, goggleL, goggleR);
  } else if (skinId === 'pumpkin') {
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.13, 0.08),
      makeMat(0x16a34a, 0.05, 0.7)
    );
    stem.position.set(0, 0.22, 0);
    stem.rotation.z = 0.18;
    const carveMat = makeMat(0x0f172a, 0.1, 0.5);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), carveMat);
    eyeL.position.set(-0.08, 0.05, 0.175);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), carveMat);
    eyeR.position.set(0.08, 0.05, 0.175);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.04), carveMat);
    mouth.position.set(0, -0.07, 0.175);
    headGroup.add(stem, eyeL, eyeR, mouth);
  } else if (skinId === 'astronaut') {
    const visorGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.04, 0.02),
      makeMat(0x38bdf8, 0.5, 0.2)
    );
    visorGlow.position.set(0, 0.07, 0.2);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.14), secondaryMat);
    earL.position.set(-0.2, 0, 0);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.14), secondaryMat);
    earR.position.set(0.2, 0, 0);
    headGroup.add(visorGlow, earL, earR);
  }

  // Optional Color King Golden Crown (for King skin OR Color King event reward)
  if (hasCrown || skinId === 'king') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.65,
      roughness: 0.25,
      flatShading: true,
    });
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.26), crownMat);
    crownBase.position.set(0, 0.195, 0);
    headGroup.add(crownBase);

    const tipOffsets: [number, number][] = [
      [-0.09, 0.09],
      [0.09, 0.09],
      [-0.09, -0.09],
      [0.09, -0.09],
      [0, 0],
    ];
    tipOffsets.forEach(([tx, tz]) => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.055), crownMat);
      tip.position.set(tx, 0.265, tz);
      headGroup.add(tip);
    });
  }

  // 3. Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.22, 0);
  torsoGroup.add(leftArm);

  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), limbMat);
  leftArmMesh.position.set(0, -0.24, 0);
  leftArmMesh.userData = { hitType: 'body' };
  leftArm.add(leftArmMesh);
  hitMeshes.push(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.22, 0);
  torsoGroup.add(rightArm);

  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), limbMat);
  rightArmMesh.position.set(0, -0.24, 0);
  rightArmMesh.userData = { hitType: 'body' };
  rightArm.add(rightArmMesh);
  hitMeshes.push(rightArmMesh);

  if (skinId === 'blue_soldier' || skinId === 'white_storm' || skinId === 'astronaut') {
    const padL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.2), secondaryMat);
    padL.position.set(0, -0.04, 0);
    leftArm.add(padL);
    const padR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.2), secondaryMat);
    padR.position.set(0, -0.04, 0);
    rightArm.add(padR);
  }

  // Weapon holder attached to right arm
  const weaponHolder = new THREE.Group();
  weaponHolder.position.set(0, -0.42, 0.18);
  rightArm.add(weaponHolder);

  // 4. Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.74, 0);
  root.add(leftLeg);

  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.18), limbMat);
  leftLegMesh.position.set(0, -0.34, 0);
  leftLegMesh.userData = { hitType: 'body' };
  leftLeg.add(leftLegMesh);
  hitMeshes.push(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.74, 0);
  root.add(rightLeg);

  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.18), limbMat);
  rightLegMesh.position.set(0, -0.34, 0);
  rightLegMesh.userData = { hitType: 'body' };
  rightLeg.add(rightLegMesh);
  hitMeshes.push(rightLegMesh);

  // Default weapon on character
  if (forcePlainRifle || showcaseWeapon === 'default') {
    const plainWep = createWeaponModel('rifle', false, false, false, false, false, false);
    plainWep.scale.setScalar(0.88);
    weaponHolder.add(plainWep);
    return {
      root,
      torso: torsoGroup,
      head: headMesh,
      visor: visorMesh,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      weaponHolder,
      color,
      skinId,
      hitMeshes,
    };
  }

  if (showcaseWeapon === 'prism' && hasPrismSkin) {
    const prismWep = createWeaponModel('rifle', true, false, false, false, false, false);
    prismWep.scale.setScalar(0.94);
    weaponHolder.add(prismWep);
    return {
      root,
      torso: torsoGroup,
      head: headMesh,
      visor: visorMesh,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      weaponHolder,
      color,
      skinId,
      hitMeshes,
      prismWeapon: prismWep,
    };
  }

  const showRocketLeg =
    hasLegendaryRocket &&
    (showcaseWeapon === 'rocket' ||
      (!hasLegendaryShotgun && !hasLegendaryPistol && !hasLegendaryRifle && !hasLegendaryAwp));
  const showShotgunLeg =
    hasLegendaryShotgun &&
    !showRocketLeg &&
    (showcaseWeapon === 'shotgun' || (!hasLegendaryPistol && !hasLegendaryRifle && !hasLegendaryAwp));
  const showPistolLeg =
    hasLegendaryPistol &&
    !showRocketLeg &&
    !showShotgunLeg &&
    (showcaseWeapon === 'pistol' || (!hasLegendaryRifle && !hasLegendaryAwp));
  const showRifleLeg =
    hasLegendaryRifle &&
    !showRocketLeg &&
    !showShotgunLeg &&
    !showPistolLeg &&
    (showcaseWeapon === 'rifle' || !hasLegendaryAwp);
  const showAwpLeg =
    hasLegendaryAwp && !showRocketLeg && !showShotgunLeg && !showPistolLeg && !showRifleLeg;
  const defaultWep = showRocketLeg
    ? createWeaponModel('rocket', false, false, false, false, false, true)
    : showShotgunLeg
      ? createWeaponModel('shotgun', false, false, false, false, true, false)
      : showPistolLeg
        ? createWeaponModel('pistol', false, false, false, true, false, false)
        : showRifleLeg
          ? createWeaponModel('rifle', false, false, true, false, false, false)
          : showAwpLeg
            ? createWeaponModel('sniper', false, true, false, false, false, false)
            : createWeaponModel('rifle', hasPrismSkin, false, false, false, false, false);
  defaultWep.scale.setScalar(
    showRocketLeg
      ? 0.92
      : showShotgunLeg
        ? 0.98
        : showPistolLeg
          ? 1.42
          : showAwpLeg
            ? 0.78
            : showRifleLeg
              ? 0.96
              : 0.9
  );
  weaponHolder.add(defaultWep);

  const hasAnyLeg =
    showRocketLeg || showShotgunLeg || showPistolLeg || showRifleLeg || showAwpLeg;

  return {
    root,
    torso: torsoGroup,
    head: headMesh,
    visor: visorMesh,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponHolder,
    color,
    skinId,
    hitMeshes,
    legendaryWeapon: hasAnyLeg ? defaultWep : undefined,
    legendaryWeaponType: showRocketLeg
      ? 'rocket'
      : showShotgunLeg
        ? 'shotgun'
        : showPistolLeg
          ? 'pistol'
          : showRifleLeg
            ? 'rifle'
            : showAwpLeg
              ? 'awp'
              : undefined,
    prismWeapon: !hasAnyLeg && hasPrismSkin ? defaultWep : undefined,
  };
}

/**
 * Updates character running, idle, and aiming animations
 */
export function updateCharacterAnimation(
  rig: CharacterRig,
  speed: number,
  isGrounded: boolean,
  aimPitch: number,
  animTime: number,
  hitFlinch: number = 0,
  isLaunched: boolean = false
): void {
  if (isLaunched) {
    // Dramatic explosion knockback launch: torso arched back, arms thrown high overhead, legs flailing
    const wave = Math.sin(animTime * 16) * 0.35;
    const kick = Math.sin(animTime * 19) * 0.95;
    rig.torso.position.y = 1.16;
    rig.torso.rotation.x = -0.58;
    rig.leftArm.rotation.x = -2.45 + wave;
    rig.leftArm.rotation.z = 0.42;
    rig.rightArm.rotation.x = -2.25 - wave;
    rig.rightArm.rotation.z = -0.42;
    rig.leftLeg.rotation.x = kick;
    rig.rightLeg.rotation.x = -kick;
    return;
  }

  if (hitFlinch > 0) {
    // Upward shot reaction ("animasi atas"): snappy pop upward & recoil tilt back
    const f = Math.min(1, hitFlinch);
    rig.torso.position.y = 1.05 + f * 0.16;
    rig.torso.rotation.x = -f * 0.46;
    rig.leftArm.rotation.x = -f * 0.95;
    rig.leftArm.rotation.z = f * 0.25;
    rig.rightArm.rotation.x = -Math.PI / 3 + aimPitch - f * 0.65;
    rig.rightArm.rotation.z = -0.15 - f * 0.22;
    rig.leftLeg.rotation.x = isGrounded ? -f * 0.22 : -0.45;
    rig.rightLeg.rotation.x = isGrounded ? f * 0.22 : 0.52;
    return;
  }

  // Reset flinch/launch tilts
  rig.torso.rotation.x = 0;
  rig.leftArm.rotation.z = 0;

  if (!isGrounded) {
    // Jump pose
    rig.leftLeg.rotation.x = -0.4;
    rig.rightLeg.rotation.x = 0.5;
    rig.leftArm.rotation.x = 0.3;
    rig.rightArm.rotation.x = -Math.PI / 3 + aimPitch;
    rig.rightArm.rotation.z = -0.15;
    rig.torso.position.y = 1.08;
    return;
  }

  if (speed > 0.4) {
    // Walk / Run cycle
    const freq = speed * 4.2;
    const swing = Math.sin(animTime * freq) * 0.7;

    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;

    rig.leftArm.rotation.x = -swing * 0.8;
    // Right arm holds gun and aims forward with aim pitch
    rig.rightArm.rotation.x = -Math.PI / 3 + aimPitch + Math.sin(animTime * freq) * 0.05;
    rig.rightArm.rotation.z = -0.15;

    // Subtle torso bobbing
    rig.torso.position.y = 1.05 + Math.abs(Math.sin(animTime * freq)) * 0.06;
  } else {
    // Idle pose with subtle breathing
    const breath = Math.sin(animTime * 2) * 0.02;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0.1 + breath;
    rig.rightArm.rotation.x = -Math.PI / 3 + aimPitch + breath;
    rig.rightArm.rotation.z = -0.15;
    rig.torso.position.y = 1.05 + breath;
  }
}

/**
 * Reparents the weapon holder onto the character root at chest height so the Lobby
 * weapon can smoothly transition between two-handed hold and full 360° orbital flight.
 */
export function configureLobbyWeaponPose(rig: CharacterRig): void {
  rig.root.add(rig.weaponHolder);
  rig.weaponHolder.position.set(0.0, 1.02, 0.30);
  rig.weaponHolder.rotation.order = 'YXZ';
  rig.weaponHolder.rotation.set(-0.24, -Math.PI * 0.56, 0);
}

/**
 * Updates the lively, dynamic Lobby character pose:
 * - 'awp': Regal levitating sovereign pose raising hand to sky while commanding floating sniper
 * - 'rifle': Aggressive forward-leaning dragon-tamer battle stance tracking fast swoops
 * - 'pistol': Slick cyberpunk gunslinger pivot-lean with casual whip-hand control
 * - 'shotgun': Heavy Juggernaut Titan wide-braced stance absorbing massive cryo recoil
 * - 'rocket': Heavy Orbital Siege Commander stance bracing shoulder gravity cannon blast
 */
export function updateLobbyCharacterPose(
  rig: CharacterRig,
  animTime: number,
  levitateFactor: number = 0,
  firingFactor: number = 0,
  weaponLocalX: number = 0,
  weaponArchetype: 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' = 'awp'
): void {
  const isRifle = weaponArchetype === 'rifle';
  const isPistol = weaponArchetype === 'pistol';
  const isShotgun = weaponArchetype === 'shotgun';
  const isRocket = weaponArchetype === 'rocket';
  const breath =
    Math.sin(animTime * (isRocket ? 1.65 : isShotgun ? 1.8 : isPistol ? 2.9 : isRifle ? 2.6 : 1.9)) *
    (isRocket ? 0.026 : isShotgun ? 0.028 : isRifle ? 0.025 : 0.02);
  const sway =
    Math.sin(animTime * (isRocket ? 0.82 : isShotgun ? 0.9 : isPistol ? 2.1 : isRifle ? 1.55 : 0.95)) *
    (isRocket ? 0.036 : isShotgun ? 0.04 : isPistol ? 0.095 : isRifle ? 0.075 : 0.045);
  const lev = THREE.MathUtils.clamp(levitateFactor, 0, 1);
  const fire = THREE.MathUtils.clamp(firingFactor, 0, 1);

  // Rocket & Shotgun stay grounded/commander-planted; AWP hovers high; Rifle athletic; Pistol bouncy
  const floatLift = isRocket
    ? lev * (0.04 + Math.sin(animTime * 2.1) * 0.015)
    : isShotgun
      ? lev * (0.015 + Math.sin(animTime * 2.8) * 0.012)
      : isPistol
        ? lev * (0.08 + Math.sin(animTime * 5.8) * 0.03)
        : isRifle
          ? lev * (0.04 + Math.sin(animTime * 4.8) * 0.025)
          : lev * (0.24 + Math.sin(animTime * 2.6) * 0.055);

  rig.leftLeg.rotation.order = 'XYZ';
  rig.rightLeg.rotation.order = 'XYZ';
  if (isRocket) {
    // Heavy Orbital Artillery Commander wide planted stance
    rig.leftLeg.rotation.set(
      THREE.MathUtils.lerp(-0.18, -0.30, lev) + fire * 0.12,
      0,
      THREE.MathUtils.lerp(-0.16, -0.26, lev)
    );
    rig.rightLeg.rotation.set(
      THREE.MathUtils.lerp(0.18, 0.34, lev) - fire * 0.10,
      0,
      THREE.MathUtils.lerp(0.16, 0.26, lev)
    );
  } else if (isShotgun) {
    // Heavy Juggernaut Titan wide planted power stance
    rig.leftLeg.rotation.set(
      THREE.MathUtils.lerp(-0.16, -0.34, lev) + fire * 0.08,
      0,
      THREE.MathUtils.lerp(-0.18, -0.32, lev)
    );
    rig.rightLeg.rotation.set(
      THREE.MathUtils.lerp(0.14, 0.28, lev) - fire * 0.08,
      0,
      THREE.MathUtils.lerp(0.18, 0.32, lev)
    );
  } else if (isPistol) {
    // Slick gunslinger side-pivot stance (one foot back ready to dodge)
    rig.leftLeg.rotation.set(
      THREE.MathUtils.lerp(-0.18, -0.34 + Math.sin(animTime * 4.8) * 0.08, lev),
      0,
      THREE.MathUtils.lerp(-0.12, -0.22, lev)
    );
    rig.rightLeg.rotation.set(
      THREE.MathUtils.lerp(0.16, 0.30 + Math.cos(animTime * 4.8) * 0.08, lev),
      0,
      THREE.MathUtils.lerp(0.08, 0.14, lev)
    );
  } else if (isRifle) {
    // Low aggressive combat split stance
    rig.leftLeg.rotation.set(
      THREE.MathUtils.lerp(-0.14, -0.28 + Math.sin(animTime * 3.8) * 0.06, lev),
      0,
      THREE.MathUtils.lerp(-0.1, -0.18, lev)
    );
    rig.rightLeg.rotation.set(
      THREE.MathUtils.lerp(0.14, 0.24 + Math.cos(animTime * 3.8) * 0.06, lev),
      0,
      THREE.MathUtils.lerp(0.1, 0.16, lev)
    );
  } else {
    // Regal weightless hovering legs
    rig.leftLeg.rotation.set(
      THREE.MathUtils.lerp(-0.08, 0.20 + Math.sin(animTime * 2.2) * 0.04, lev),
      0,
      THREE.MathUtils.lerp(-0.06, -0.10, lev)
    );
    rig.rightLeg.rotation.set(
      THREE.MathUtils.lerp(0.08, -0.32 + Math.cos(animTime * 2.0) * 0.04, lev),
      0,
      THREE.MathUtils.lerp(0.06, 0.10, lev)
    );
  }
  rig.leftLeg.position.y = 0.74 + floatLift;
  rig.rightLeg.position.y = 0.74 + floatLift;

  // Fluid torso rotation, tilt & breathing lift
  rig.torso.position.y =
    (isRocket ? 1.01 : isShotgun ? 0.99 : isPistol ? 1.03 : isRifle ? 1.02 : 1.06) +
    breath +
    floatLift;
  const trackYaw =
    THREE.MathUtils.clamp(
      weaponLocalX * (isRocket ? 0.24 : isShotgun ? 0.28 : isPistol ? 0.42 : isRifle ? 0.34 : 0.2),
      -0.52,
      0.52
    ) * lev;
  rig.torso.rotation.order = 'YXZ';
  rig.torso.rotation.y =
    sway * (1 - lev * 0.35) +
    trackYaw +
    (isPistol ? 0.22 * lev : isRocket ? -0.14 * lev : 0) -
    fire * (isRocket ? 0.32 : isShotgun ? 0.28 : isPistol ? 0.18 : isRifle ? 0.12 : 0.22);
  rig.torso.rotation.x = isRocket
    ? THREE.MathUtils.lerp(-0.04, -0.09, lev) - fire * 0.22
    : isShotgun
      ? THREE.MathUtils.lerp(0.04, -0.05, lev) - fire * 0.16
      : isPistol
        ? THREE.MathUtils.lerp(0.02, -0.06, lev) + fire * 0.06
        : isRifle
          ? THREE.MathUtils.lerp(0.05, 0.14, lev) + fire * 0.10
          : THREE.MathUtils.lerp(0.0, -0.12, lev) + fire * 0.08;
  rig.torso.rotation.z = isPistol
    ? THREE.MathUtils.lerp(0, -0.12, lev) + Math.sin(animTime * 3.0) * 0.045
    : Math.sin(animTime * (isRocket ? 1.15 : isShotgun ? 1.3 : isRifle ? 2.1 : 1.2)) *
      (isRifle ? 0.04 : 0.025);

  // Distinct arm choreography!
  rig.leftArm.rotation.order = 'XYZ';
  rig.rightArm.rotation.order = 'XYZ';
  const idleLeftX = (isRocket ? -0.86 : -0.78) + breath * 1.4;
  const idleLeftZ = isRocket ? 0.36 : 0.46;
  const idleRightX = (isRocket ? -1.16 : -0.92) + breath * 1.2;
  const idleRightZ = isRocket ? -0.24 : -0.36;

  // Rocket: Right arm points skyward commanding orbital cannon strike, left braced across chest
  const flyLeftX = isRocket
    ? -0.88 - fire * 0.32 + Math.sin(animTime * 2.1) * 0.10
    : isShotgun
      ? -0.74 - fire * 0.35 + Math.sin(animTime * 2.6) * 0.14
      : isPistol
        ? -0.32 + Math.sin(animTime * 5.2) * 0.18
        : isRifle
          ? -0.95 + Math.sin(animTime * 4.5) * 0.28 - fire * 0.2
          : -0.62 + Math.sin(animTime * 2.2) * 0.08;
  const flyLeftZ = isRocket
    ? 0.72 + Math.cos(animTime * 1.9) * 0.08 + fire * 0.18
    : isShotgun
      ? 0.96 + Math.cos(animTime * 2.2) * 0.1 + fire * 0.22
      : isPistol
        ? 0.72 + Math.cos(animTime * 4.4) * 0.14
        : isRifle
          ? 0.55 + Math.cos(animTime * 4.0) * 0.22
          : 0.92 + Math.sin(animTime * 1.8) * 0.08;

  const flyRightX = isRocket
    ? -1.68 - fire * 0.38 + Math.cos(animTime * 2.2) * 0.12
    : isShotgun
      ? -1.28 - fire * 0.42 + Math.cos(animTime * 2.8) * 0.12
      : isPistol
        ? -1.55 - fire * 0.3 + Math.sin(animTime * 6.0) * 0.2
        : isRifle
          ? -1.42 - fire * 0.36 + Math.cos(animTime * 4.8) * 0.24
          : -1.85 - fire * 0.25 + Math.sin(animTime * 2.2) * 0.09;
  const flyRightZ = isRocket
    ? -0.78 - fire * 0.2
    : isShotgun
      ? -0.68 - fire * 0.18
      : isPistol
        ? -0.62 + Math.cos(animTime * 5.5) * 0.18 + fire * 0.2
        : isRifle
          ? -0.35 + Math.sin(animTime * 4.2) * 0.2 + fire * 0.16
          : -0.45 + fire * 0.14;

  rig.leftArm.rotation.set(
    THREE.MathUtils.lerp(idleLeftX, flyLeftX, lev),
    0,
    THREE.MathUtils.lerp(idleLeftZ, flyLeftZ, lev)
  );
  rig.rightArm.rotation.set(
    THREE.MathUtils.lerp(idleRightX, flyRightX, lev),
    0,
    THREE.MathUtils.lerp(idleRightZ, flyRightZ, lev)
  );

  // Head tracks weapon dramatically
  if (rig.head.parent) {
    rig.head.parent.rotation.order = 'YXZ';
    rig.head.parent.rotation.y =
      sway * 0.7 + trackYaw * 0.55 - (isPistol ? 0.12 * lev : isRocket ? -0.1 * lev : 0);
    rig.head.parent.rotation.x = isRocket
      ? THREE.MathUtils.lerp(0.0, -0.14, lev) - fire * 0.12
      : isShotgun
        ? THREE.MathUtils.lerp(0.02, -0.06, lev) - fire * 0.08
        : isPistol
          ? THREE.MathUtils.lerp(0.0, -0.08, lev) + fire * 0.05
          : isRifle
            ? THREE.MathUtils.lerp(0.02, 0.06, lev) + fire * 0.06
            : THREE.MathUtils.lerp(-0.02, -0.22, lev) + fire * 0.08;
  }

  // Keep non-legendary weapon gently breathing when held
  if (!rig.legendaryWeapon) {
    rig.weaponHolder.position.set(
      Math.sin(animTime * 1.1) * 0.025,
      1.02 + breath * 0.9,
      0.30
    );
    rig.weaponHolder.rotation.set(
      -0.24 + Math.sin(animTime * 1.8) * 0.04,
      -Math.PI * 0.56 + sway * 0.45,
      Math.sin(animTime * 1.4) * 0.03
    );
  }
}

/**
 * Creates tumbling geometric ragdoll blocks when an enemy is eliminated
 */
export function createEliminationRagdoll(
  characterRoot: THREE.Object3D,
  color: CharacterColor,
  impactForce: THREE.Vector3
): RagdollPart[] {
  const parts: RagdollPart[] = [];
  const colorDef = CHARACTER_COLORS[color];
  const mat = new THREE.MeshLambertMaterial({
    color: colorDef.num,
    flatShading: true,
  });

  const worldPos = new THREE.Vector3();
  characterRoot.getWorldPosition(worldPos);

  // Geometric limb definitions: [sizeX, sizeY, sizeZ, offsetY, offsetX]
  const limbDefs = [
    { size: [0.3, 0.32, 0.3], pos: [0, 1.55, 0] }, // Head
    { size: [0.48, 0.62, 0.28], pos: [0, 1.05, 0] }, // Torso
    { size: [0.14, 0.52, 0.16], pos: [-0.34, 1.05, 0] }, // Left Arm
    { size: [0.14, 0.52, 0.16], pos: [0.34, 1.05, 0] }, // Right Arm
    { size: [0.16, 0.68, 0.18], pos: [-0.16, 0.45, 0] }, // Left Leg
    { size: [0.16, 0.68, 0.18], pos: [0.16, 0.45, 0] }, // Right Leg
  ];

  limbDefs.forEach((def) => {
    const geo = new THREE.BoxGeometry(def.size[0], def.size[1], def.size[2]);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      worldPos.x + def.pos[0] + (Math.random() - 0.5) * 0.1,
      worldPos.y + def.pos[1],
      worldPos.z + def.pos[2] + (Math.random() - 0.5) * 0.1
    );

    const vel = new THREE.Vector3(
      impactForce.x * 0.3 + (Math.random() - 0.5) * 6,
      Math.random() * 5 + 3,
      impactForce.z * 0.3 + (Math.random() - 0.5) * 6
    );

    const angVel = new THREE.Vector3(
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 12
    );

    parts.push({ mesh, velocity: vel, angularVelocity: angVel, life: 3.5 });
  });

  return parts;
}
