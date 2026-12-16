import * as THREE from 'three';
import { CharacterColor, CHARACTER_COLORS } from '../types/game';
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
  hitMeshes: THREE.Mesh[];
}

export interface RagdollPart {
  mesh: THREE.Mesh | THREE.Group;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  life: number;
}

/**
 * Creates a simple humanoid 3D character with one dominant solid color.
 * Clean geometric shapes: head, visor, torso, arms, legs.
 */
export function createCharacterRig(
  color: CharacterColor,
  hasCrown: boolean = false,
  hasPrismSkin: boolean = false
): CharacterRig {
  const root = new THREE.Group();
  root.name = `character_${color}`;

  const colorDef = CHARACTER_COLORS[color];
  const bodyMat = new THREE.MeshLambertMaterial({
    color: colorDef.num,
    flatShading: true,
  });

  // Contrasting visor material (dark slate sunglasses style)
  const visorMat = new THREE.MeshBasicMaterial({
    color: 0x0F172A,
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
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.04), bodyMat);
  chestPlate.position.set(0, 0.05, 0.15);
  torsoGroup.add(chestPlate);

  // 2. Head & Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, 0);
  torsoGroup.add(headGroup);

  // Rounded low-poly box head
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), bodyMat);
  headMesh.castShadow = true;
  headMesh.userData = { hitType: 'head' };
  headGroup.add(headMesh);
  hitMeshes.push(headMesh);

  // Sleek geometric visor strip
  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.05), visorMat);
  visorMesh.position.set(0, 0.02, 0.15);
  headGroup.add(visorMesh);

  // Optional Color King Golden Crown
  if (hasCrown) {
    const crownMat = new THREE.MeshLambertMaterial({ color: 0xFACC15, flatShading: true });
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.24), crownMat);
    crownBase.position.set(0, 0.195, 0);
    headGroup.add(crownBase);

    const tipOffsets: [number, number][] = [
      [-0.08, 0.08],
      [0.08, 0.08],
      [-0.08, -0.08],
      [0.08, -0.08],
      [0, 0],
    ];
    tipOffsets.forEach(([tx, tz]) => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.055), crownMat);
      tip.position.set(tx, 0.26, tz);
      headGroup.add(tip);
    });
  }

  // 3. Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.22, 0);
  torsoGroup.add(leftArm);

  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), bodyMat);
  leftArmMesh.position.set(0, -0.24, 0);
  leftArmMesh.userData = { hitType: 'body' };
  leftArm.add(leftArmMesh);
  hitMeshes.push(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.22, 0);
  torsoGroup.add(rightArm);

  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), bodyMat);
  rightArmMesh.position.set(0, -0.24, 0);
  rightArmMesh.userData = { hitType: 'body' };
  rightArm.add(rightArmMesh);
  hitMeshes.push(rightArmMesh);

  // Weapon holder attached to right arm
  const weaponHolder = new THREE.Group();
  weaponHolder.position.set(0, -0.42, 0.18);
  rightArm.add(weaponHolder);

  // 4. Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.74, 0);
  root.add(leftLeg);

  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.18), bodyMat);
  leftLegMesh.position.set(0, -0.34, 0);
  leftLegMesh.userData = { hitType: 'body' };
  leftLeg.add(leftLegMesh);
  hitMeshes.push(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.74, 0);
  root.add(rightLeg);

  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.18), bodyMat);
  rightLegMesh.position.set(0, -0.34, 0);
  rightLegMesh.userData = { hitType: 'body' };
  rightLeg.add(rightLegMesh);
  hitMeshes.push(rightLegMesh);

  // Default weapon on character
  const defaultWep = createWeaponModel('rifle', hasPrismSkin);
  defaultWep.scale.set(0.85, 0.85, 0.85);
  weaponHolder.add(defaultWep);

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
    hitMeshes,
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
  animTime: number
): void {
  if (!isGrounded) {
    // Jump pose
    rig.leftLeg.rotation.x = -0.4;
    rig.rightLeg.rotation.x = 0.5;
    rig.leftArm.rotation.x = 0.3;
    rig.rightArm.rotation.x = -Math.PI / 3 + aimPitch;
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
 * Reparents the weapon holder onto the torso and angles the rifle sideways
 * across the chest so the Lobby character holds it naturally with both hands.
 */
export function configureLobbyWeaponPose(rig: CharacterRig): void {
  rig.torso.add(rig.weaponHolder);
  rig.weaponHolder.position.set(0.0, -0.03, 0.30);
  rig.weaponHolder.rotation.order = 'YXZ';
  rig.weaponHolder.rotation.set(-0.28, -Math.PI * 0.58, 0);
}

/**
 * Updates the two-handed sideways rifle-ready idle animation for the Lobby character.
 */
export function updateLobbyCharacterPose(rig: CharacterRig, animTime: number): void {
  const breath = Math.sin(animTime * 2) * 0.018;
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);

  // Left arm (viewer's left) holds the rear grip / receiver
  rig.leftArm.rotation.order = 'XYZ';
  rig.leftArm.rotation.set(-0.78 + breath, 0, 0.48);

  // Right arm (viewer's right) reaches inward to support the handguard
  rig.rightArm.rotation.order = 'XYZ';
  rig.rightArm.rotation.set(-0.92 + breath, 0, -0.38);

  rig.torso.position.y = 1.05 + breath;
  rig.weaponHolder.position.y = -0.03 + breath * 0.7;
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
