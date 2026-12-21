import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  configureLobbyWeaponPose,
  createCharacterRig,
  updateLobbyCharacterPose,
} from '../game/character';
import {
  updateLegendaryAwpAnimation,
  updateLegendaryPistolAnimation,
  updateLegendaryRifleAnimation,
  updateLegendaryRocketAnimation,
  updateLegendaryShotgunAnimation,
} from '../game/weapons';
import { soundEngine } from '../audio/SoundEngine';
import { CharacterColor, CharacterSkinId } from '../types/game';

interface Lobby3DBackgroundProps {
  characterColor: CharacterColor;
  skinId?: CharacterSkinId;
  blurred?: boolean;
  interactive?: boolean;
  showcaseActive?: boolean;
  hasCrown?: boolean;
  hasPrismSkin?: boolean;
  hasLegendaryAwp?: boolean;
  hasLegendaryRifle?: boolean;
  hasLegendaryPistol?: boolean;
  hasLegendaryShotgun?: boolean;
  hasLegendaryRocket?: boolean;
  showcaseWeapon?: 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' | 'prism' | 'default';
}

/**
 * Interactive low-poly flat-shaded 3D arena showcase for Lobby & menu backgrounds.
 * Supports 360-degree touch & mouse orbit with smooth inertia around the character.
 */
export const Lobby3DBackground: React.FC<Lobby3DBackgroundProps> = ({
  characterColor,
  skinId = 'default',
  blurred = false,
  interactive = false,
  showcaseActive = false,
  hasCrown = false,
  hasPrismSkin = false,
  hasLegendaryAwp = false,
  hasLegendaryRifle = false,
  hasLegendaryPistol = false,
  hasLegendaryShotgun = false,
  hasLegendaryRocket = false,
  showcaseWeapon = 'rifle',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ReturnType<typeof createCharacterRig> | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const characterMountRef = useRef<THREE.Group | null>(null);
  const interactiveRef = useRef<boolean>(interactive);
  const isPrismShowcase = showcaseActive && showcaseWeapon === 'prism' && hasPrismSkin;
  const hasAnyLegendary =
    showcaseActive &&
    showcaseWeapon !== 'default' &&
    showcaseWeapon !== 'prism' &&
    (hasLegendaryAwp ||
      hasLegendaryRifle ||
      hasLegendaryPistol ||
      hasLegendaryShotgun ||
      hasLegendaryRocket);
  const hasAnyStageEffect = hasAnyLegendary || isPrismShowcase;
  const legendaryFlagRef = useRef<boolean>(hasAnyLegendary);
  const prismFlagRef = useRef<boolean>(isPrismShowcase);
  const legendaryStageRef = useRef<THREE.Group | null>(null);
  const legendaryAuraLightRef = useRef<THREE.PointLight | null>(null);
  const cycleTimeRef = useRef<number>(0);
  const audioCueFlagsRef = useRef<{
    lift: boolean;
    mid: boolean;
    charge: boolean;
    shotCount: number;
  }>({ lift: false, mid: false, charge: false, shotCount: 0 });

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  // Restart choreography cleanly from beat 1 when swapping between showcase weapons
  useEffect(() => {
    cycleTimeRef.current = 0;
    audioCueFlagsRef.current = { lift: false, mid: false, charge: false, shotCount: 0 };
  }, [
    showcaseActive,
    showcaseWeapon,
    hasPrismSkin,
    hasLegendaryAwp,
    hasLegendaryRifle,
    hasLegendaryPistol,
    hasLegendaryShotgun,
    hasLegendaryRocket,
  ]);

  useEffect(() => {
    legendaryFlagRef.current = hasAnyLegendary;
    prismFlagRef.current = isPrismShowcase;
    if (legendaryStageRef.current) legendaryStageRef.current.visible = hasAnyStageEffect;
    if (legendaryAuraLightRef.current) {
      legendaryAuraLightRef.current.intensity = hasAnyStageEffect ? 1.4 : 0;
    }
  }, [hasAnyLegendary, isPrismShowcase, hasAnyStageEffect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2386f8);
    scene.fog = new THREE.Fog(0x3a9bff, 44, 130);
    sceneRef.current = scene;

    const pivot = new THREE.Vector3(0.0, 1.32, 0.55);
    let orbitRadius = 5.85;
    let orbitYaw = 0.04;
    let orbitPitch = 0.14;
    let yawVelocity = 0;
    let pitchVelocity = 0;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 180);
    const updateCameraTransform = () => {
      const horiz = orbitRadius * Math.cos(orbitPitch);
      camera.position.set(
        pivot.x + horiz * Math.sin(orbitYaw),
        pivot.y + orbitRadius * Math.sin(orbitPitch),
        pivot.z + horiz * Math.cos(orbitYaw)
      );
      camera.lookAt(pivot);
    };
    updateCameraTransform();

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isTouch,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    container.innerHTML = '';
    renderer.domElement.style.filter = 'contrast(1.06) saturate(1.12)';
    container.appendChild(renderer.domElement);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const addBox = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      rotY: number = 0
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
      geometries.push(geo);
      materials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      scene.add(mesh);
      return mesh;
    };

    // Bright colorful daytime low-poly cartoon lighting matching Reference 1
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 0.68);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dir.position.set(10, 18, 12);
    scene.add(dir);
    const backRim = new THREE.DirectionalLight(0x60a5fa, 0.35);
    backRim.position.set(-8, 8, -10);
    scene.add(backRim);

    // Studio environment map for subtle crisp specular contrast on helmets & metal weapons
    let envTexture: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.42;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Fallback gracefully
    }

    // Clean soft lavender-slate courtyard floor (matches Reference 1 bright arena floor)
    addBox(0, -0.5, 0, 110, 1, 110, 0x8e95c4);
    addBox(0, 0.01, 0, 36, 0.04, 36, 0x9aa1cf);

    // === 360-DEGREE COLORFUL LOW-POLY ARENA STRUCTURES (Reference 1 Palette) ===
    // Front-left vibrant coral-red building with dark recessed windows
    addBox(-10.5, 3.2, -1.8, 5.2, 6.4, 9.2, 0xf2474b, 0.08);
    addBox(-8.0, 3.8, -1.2, 0.45, 1.7, 2.3, 0x88242a, 0.08);
    addBox(-8.0, 3.8, 2.1, 0.45, 1.7, 1.9, 0x88242a, 0.08);

    // Mid-front sunny amber tower & cobalt bridge
    addBox(-5.2, 2.6, -13.2, 4.8, 5.2, 4.8, 0xf5c144);
    addBox(-2.6, 2.4, -12.4, 0.9, 4.8, 0.9, 0x2979ff);
    addBox(0.6, 3.3, -14.2, 8.0, 0.75, 2.4, 0x3b82f6);

    // Front-right warm golden building, bright blue cover wall & mint-green block
    addBox(7.0, 2.7, -9.2, 5.8, 5.4, 5.0, 0xf7be47);
    addBox(7.0, 3.2, -6.65, 1.8, 1.2, 0.25, 0x9a6b1b);
    addBox(11.0, 1.7, -2.0, 6.2, 3.4, 5.2, 0x1b75f6, -0.08);
    addBox(6.2, 1.0, -5.6, 3.0, 2.0, 1.8, 0x3dd16e);

    // Backside (+Z) cohesive colorful arena structures
    addBox(8.8, 2.6, 11.8, 5.4, 5.2, 4.8, 0x2583f5, 0.14);
    addBox(8.8, 5.4, 11.8, 3.6, 0.7, 3.2, 0xf5c144, 0.14);
    addBox(-8.6, 2.3, 11.4, 5.6, 4.6, 4.6, 0xf2474b, -0.12);
    addBox(0.2, 1.4, 13.8, 7.6, 2.8, 2.4, 0xf7be47);
    addBox(-3.6, 1.1, 10.6, 2.4, 2.2, 1.5, 0x3dd16e, 0.22);

    // Warm golden wooden crates (Reference 1 crates)
    const addCrate = (cx: number, cz: number, rotY: number) => {
      addBox(cx, 0.65, cz, 1.35, 1.3, 1.35, 0xe8ab48, rotY);
      addBox(cx, 0.65, cz, 1.4, 0.18, 1.4, 0xc2862d, rotY);
    };
    addCrate(-4.6, -1.6, 0.14);
    addCrate(4.7, -1.2, -0.18);
    addCrate(-5.2, 7.6, 0.3);
    addCrate(5.1, 8.0, -0.25);

    // Ground shadow disc beneath character
    const shadowGeo = new THREE.CircleGeometry(1.02, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x3f4775,
      transparent: true,
      opacity: 0.48,
    });
    geometries.push(shadowGeo);
    materials.push(shadowMat);
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.set(0.0, 0.04, 0.55);
    scene.add(shadowDisc);

    // Crisp bright white low-poly cartoon clouds
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true });
    materials.push(cloudMat);
    const clouds: THREE.Group[] = [];
    const buildCloud = (cx: number, cy: number, cz: number, scale: number) => {
      const cg = new THREE.Group();
      const parts: [number, number, number, number, number, number][] = [
        [0, 0, 0, 2.6, 1.0, 1.3],
        [-1.1, -0.15, 0.1, 1.4, 0.75, 1.0],
        [1.1, -0.1, -0.1, 1.6, 0.8, 1.0],
        [0.2, 0.45, 0, 1.4, 0.7, 1.0],
      ];
      parts.forEach(([px, py, pz, w, h, d]) => {
        const g = new THREE.BoxGeometry(w, h, d);
        geometries.push(g);
        const m = new THREE.Mesh(g, cloudMat);
        m.position.set(px, py, pz);
        cg.add(m);
      });
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(scale);
      scene.add(cg);
      clouds.push(cg);
    };
    buildCloud(-2.4, 5.8, -14, 1.15);
    buildCloud(7.6, 6.4, -20, 0.95);
    buildCloud(-10.5, 6.8, -22, 0.85);
    buildCloud(3.5, 6.0, 17, 1.05);
    buildCloud(-8.0, 6.5, 20, 0.9);

    // Character Showcase Mount
    const mount = new THREE.Group();
    mount.position.set(0.0, 0.03, 0.55);
    mount.rotation.y = 0.14;
    scene.add(mount);
    characterMountRef.current = mount;

    const rig = createCharacterRig(
      characterColor,
      hasCrown,
      hasPrismSkin,
      hasLegendaryAwp,
      hasLegendaryRifle,
      showcaseWeapon,
      hasLegendaryPistol,
      hasLegendaryShotgun,
      hasLegendaryRocket,
      skinId,
      !showcaseActive
    );
    rig.root.scale.setScalar(1.38);
    configureLobbyWeaponPose(rig);

    mount.add(rig.root);
    rigRef.current = rig;

    // === EPIC & LEGENDARY WEAPON LOBBY SHOWCASE STAGE ===
    const legendaryStage = new THREE.Group();
    legendaryStage.position.set(0.0, 0.05, 0.55);
    legendaryStage.visible = hasAnyStageEffect;
    scene.add(legendaryStage);
    legendaryStageRef.current = legendaryStage;

    const legColorA = new THREE.Color(0x06b6d4);
    const legColorB = new THREE.Color(0xfbbf24);
    const legColorC = new THREE.Color(0xd946ef);
    const wyrmColorA = new THREE.Color(0xdc2626);
    const wyrmColorB = new THREE.Color(0xf97316);
    const wyrmColorC = new THREE.Color(0xfacc15);
    const venomColorA = new THREE.Color(0x10b981);
    const venomColorB = new THREE.Color(0x84cc16);
    const venomColorC = new THREE.Color(0xa855f7);
    const frostColorA = new THREE.Color(0x0284c7);
    const frostColorB = new THREE.Color(0x67e8f9);
    const frostColorC = new THREE.Color(0x818cf8);
    const singularityColorA = new THREE.Color(0x8b5cf6);
    const singularityColorB = new THREE.Color(0xf43f5e);
    const singularityColorC = new THREE.Color(0xf5d0fe);
    const legTemp = new THREE.Color();

    const addRingMat = (color: number, opacity: number) => {
      const m = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
      });
      materials.push(m);
      return m;
    };

    const floorRingOuterGeo = new THREE.TorusGeometry(2.38, 0.075, 6, 36);
    floorRingOuterGeo.rotateX(Math.PI / 2);
    geometries.push(floorRingOuterGeo);
    const floorRingOuterMat = addRingMat(0xfbbf24, 0.92);
    const floorRingOuter = new THREE.Mesh(floorRingOuterGeo, floorRingOuterMat);
    floorRingOuter.position.y = 0.06;
    legendaryStage.add(floorRingOuter);

    const floorRingInnerGeo = new THREE.TorusGeometry(1.92, 0.055, 6, 12);
    floorRingInnerGeo.rotateX(Math.PI / 2);
    geometries.push(floorRingInnerGeo);
    const floorRingInnerMat = addRingMat(0x00f5ff, 0.95);
    const floorRingInner = new THREE.Mesh(floorRingInnerGeo, floorRingInnerMat);
    floorRingInner.position.y = 0.14;
    legendaryStage.add(floorRingInner);

    // Rising charge energy pillar around podium
    const chargePillarGeo = new THREE.CylinderGeometry(1.95, 2.15, 5.2, 20, 1, true);
    geometries.push(chargePillarGeo);
    const chargePillarMat = addRingMat(0x00f5ff, 0.0);
    const chargePillar = new THREE.Mesh(chargePillarGeo, chargePillarMat);
    chargePillar.position.y = 2.6;
    legendaryStage.add(chargePillar);

    // Rotating celestial halo crown behind character shoulders
    const shoulderHaloGeo = new THREE.TorusGeometry(0.92, 0.048, 6, 24);
    geometries.push(shoulderHaloGeo);
    const shoulderHaloMat = addRingMat(0xfbbf24, 0.9);
    const shoulderHalo = new THREE.Mesh(shoulderHaloGeo, shoulderHaloMat);
    shoulderHalo.position.set(0, 1.95, -0.58);
    legendaryStage.add(shoulderHalo);

    const shoulderHaloInnerGeo = new THREE.TorusGeometry(0.68, 0.03, 6, 6);
    geometries.push(shoulderHaloInnerGeo);
    const shoulderHaloInner = new THREE.Mesh(shoulderHaloInnerGeo, floorRingInnerMat);
    shoulderHaloInner.position.copy(shoulderHalo.position);
    legendaryStage.add(shoulderHaloInner);

    // 24 Rising golden-cyan vortex embers spiraling around the character
    const vortexEmberGeo = new THREE.OctahedronGeometry(0.085, 0);
    geometries.push(vortexEmberGeo);
    const emberMatA = addRingMat(0x00f5ff, 0.95);
    const emberMatB = addRingMat(0xfbbf24, 0.95);
    const vortexEmbers: { mesh: THREE.Mesh; angle: number; height: number; speed: number; rad: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(vortexEmberGeo, i % 2 === 0 ? emberMatA : emberMatB);
      legendaryStage.add(m);
      vortexEmbers.push({
        mesh: m,
        angle: (i / 24) * Math.PI * 2,
        height: (i / 24) * 3.8,
        speed: 1.6 + (i % 4) * 0.35,
        rad: 1.45 + (i % 3) * 0.36,
      });
    }

    // Dynamic shifting PointLight with restrained intensity so armor stays richly saturated
    const legLight = new THREE.PointLight(0xf97316, hasAnyStageEffect ? 1.4 : 0, 7.5);
    legLight.position.set(0.6, 1.9, 1.8);
    scene.add(legLight);
    legendaryAuraLightRef.current = legLight;

    // Weapon-tracking floor halo ring & subtle glowing tether connecting character core to flying weapon
    const trackerRingGeo = new THREE.RingGeometry(0.42, 0.62, 20);
    trackerRingGeo.rotateX(-Math.PI / 2);
    geometries.push(trackerRingGeo);
    const trackerRingMat = addRingMat(0xf97316, 0.0);
    const trackerRing = new THREE.Mesh(trackerRingGeo, trackerRingMat);
    trackerRing.position.y = 0.16;
    scene.add(trackerRing);

    const tetherGeo = new THREE.CylinderGeometry(0.022, 0.042, 1, 6);
    tetherGeo.rotateX(Math.PI / 2);
    tetherGeo.translate(0, 0, 0.5);
    geometries.push(tetherGeo);
    const tetherMat = addRingMat(0xfacc15, 0.0);
    const tetherBeam = new THREE.Mesh(tetherGeo, tetherMat);
    tetherBeam.visible = false;
    scene.add(tetherBeam);

    // 3 orbiting weapon companion energy shards that fly around the floating weapon
    const companionShardGeo = new THREE.OctahedronGeometry(0.085, 0);
    geometries.push(companionShardGeo);
    const companionShards: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const sh = new THREE.Mesh(companionShardGeo, i === 1 ? emberMatB : emberMatA);
      sh.visible = false;
      scene.add(sh);
      companionShards.push(sh);
    }

    // Lobby muzzle discharge beam + twin shockwave rings + fiery star burst
    const dischargeGroup = new THREE.Group();
    dischargeGroup.visible = false;
    scene.add(dischargeGroup);

    const beamGeo = new THREE.CylinderGeometry(0.06, 0.09, 10, 8);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 5);
    geometries.push(beamGeo);
    const beamOuterMat = addRingMat(0xfbbf24, 0.92);
    const beamInnerMat = addRingMat(0x00f5ff, 1.0);
    const beamOuter = new THREE.Mesh(beamGeo, beamOuterMat);
    beamOuter.scale.set(2.1, 2.1, 1);
    const beamInner = new THREE.Mesh(beamGeo, beamInnerMat);
    dischargeGroup.add(beamOuter, beamInner);

    const blastConeGeo = new THREE.ConeGeometry(0.32, 1.35, 8);
    blastConeGeo.rotateX(Math.PI / 2);
    blastConeGeo.translate(0, 0, 0.68);
    geometries.push(blastConeGeo);
    const blastFlameMat = addRingMat(0xff6b00, 0.95);
    const blastCone = new THREE.Mesh(blastConeGeo, blastFlameMat);
    dischargeGroup.add(blastCone);

    const shockRingGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 18);
    geometries.push(shockRingGeo);
    const shockMat = addRingMat(0xe879f9, 0.95);
    const shockRing1 = new THREE.Mesh(shockRingGeo, shockMat);
    const shockRing2 = new THREE.Mesh(shockRingGeo, beamInnerMat);
    dischargeGroup.add(shockRing1, shockRing2);

    // Animated Cosmic Singularity Warhead launched across the Lobby during Bazooka climax!
    const lobbyRocketGroup = new THREE.Group();
    lobbyRocketGroup.visible = false;
    const lRocketBodyGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.42, 8);
    lRocketBodyGeo.rotateX(Math.PI / 2);
    const lRocketNoseGeo = new THREE.ConeGeometry(0.11, 0.24, 8);
    lRocketNoseGeo.rotateX(Math.PI / 2);
    const lRocketHaloGeo = new THREE.TorusGeometry(0.16, 0.02, 6, 14);
    const lRocketTailGeo = new THREE.ConeGeometry(0.12, 0.46, 6);
    lRocketTailGeo.rotateX(-Math.PI / 2);
    geometries.push(lRocketBodyGeo, lRocketNoseGeo, lRocketHaloGeo, lRocketTailGeo);
    const lRocketBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0a071a,
      metalness: 0.85,
      roughness: 0.25,
      flatShading: true,
    });
    const lRocketNoseMat = addRingMat(0xf43f5e, 0.98);
    const lRocketHaloMat = addRingMat(0xf5d0fe, 0.95);
    const lRocketTailMat = addRingMat(0x8b5cf6, 0.94);
    materials.push(lRocketBodyMat);
    const lrBody = new THREE.Mesh(lRocketBodyGeo, lRocketBodyMat);
    const lrNose = new THREE.Mesh(lRocketNoseGeo, lRocketNoseMat);
    lrNose.position.z = 0.32;
    const lrHalo = new THREE.Mesh(lRocketHaloGeo, lRocketHaloMat);
    lrHalo.position.z = 0.08;
    const lrTail = new THREE.Mesh(lRocketTailGeo, lRocketTailMat);
    lrTail.position.z = -0.36;
    lobbyRocketGroup.add(lrBody, lrNose, lrHalo, lrTail);
    scene.add(lobbyRocketGroup);

    const lobbyRocketOrigin = new THREE.Vector3();
    const lobbyRocketDir = new THREE.Vector3();
    let lobbyRocketActive = false;

    const muzzleWorldTmp = new THREE.Vector3();
    const muzzleDirTmp = new THREE.Vector3();
    const muzzleTargetTmp = new THREE.Vector3();
    const wepWorldTmp = new THREE.Vector3();
    const heroChestTmp = new THREE.Vector3();

    const smoothStep01 = (v: number) => {
      const c = Math.max(0, Math.min(1, v));
      return c * c * (3 - 2 * c);
    };

    // 360-degree Drag / Touch Orbit Controls
    let activePointerId: number | null = null;
    let lastClientX = 0;
    let lastClientY = 0;
    let lastMoveTime = performance.now();

    const handlePointerDown = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointerId = e.pointerId;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      lastMoveTime = performance.now();
      yawVelocity = 0;
      pitchVelocity = 0;
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unsupported
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId || !interactiveRef.current) return;
      const now = performance.now();
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      const dtMove = Math.max(0.008, (now - lastMoveTime) / 1000);

      lastClientX = e.clientX;
      lastClientY = e.clientY;
      lastMoveTime = now;

      const dYaw = -dx * 0.0085;
      const dPitch = dy * 0.0055;

      orbitYaw += dYaw;
      orbitPitch = Math.max(0.04, Math.min(0.62, orbitPitch + dPitch));

      yawVelocity = Math.max(-10, Math.min(10, dYaw / dtMove));
      pitchVelocity = Math.max(-4, Math.min(4, dPitch / dtMove));
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!interactiveRef.current) return;
      orbitRadius = Math.max(4.6, Math.min(7.8, orbitRadius + e.deltaY * 0.003));
    };

    container.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    container.addEventListener('wheel', handleWheel, { passive: true });

    let frameId = 0;
    let isDestroyed = false;
    let t = 0;
    let lastNow = performance.now();

    const animate = (now: number) => {
      if (isDestroyed) return;
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      t += dt;

      // Apply smooth rotational inertia after releasing drag
      if (activePointerId === null) {
        if (Math.abs(yawVelocity) > 0.002 || Math.abs(pitchVelocity) > 0.002) {
          orbitYaw += yawVelocity * dt;
          orbitPitch = Math.max(0.04, Math.min(0.62, orbitPitch + pitchVelocity * dt));
          const damping = Math.pow(0.04, dt);
          yawVelocity *= damping;
          pitchVelocity *= damping;
        }
      }

      updateCameraTransform();

      if (rigRef.current) {
        const legActive = Boolean(legendaryFlagRef.current && rigRef.current.legendaryWeapon);

        if (legActive && rigRef.current.legendaryWeapon) {
          const isRifleLeg = rigRef.current.legendaryWeaponType === 'rifle';
          const isPistolLeg = rigRef.current.legendaryWeaponType === 'pistol';
          const isShotgunLeg = rigRef.current.legendaryWeaponType === 'shotgun';
          const isRocketLeg = rigRef.current.legendaryWeaponType === 'rocket';
          const cycleDur = isRocketLeg
            ? 8.0
            : isShotgunLeg
              ? 7.2
              : isPistolLeg
                ? 5.6
                : isRifleLeg
                  ? 6.6
                  : 8.8;
          cycleTimeRef.current += dt;
          if (cycleTimeRef.current >= cycleDur) {
            cycleTimeRef.current -= cycleDur;
            audioCueFlagsRef.current = { lift: false, mid: false, charge: false, shotCount: 0 };
            lobbyRocketActive = false;
          }
          const cPos = cycleTimeRef.current / cycleDur;
          const cues = audioCueFlagsRef.current;
          const canCueAudio = interactiveRef.current;

          // Hold reference coordinates (rig.root local space)
          const holdPosX = isRocketLeg
            ? 0.24
            : isPistolLeg
              ? 0.22
              : Math.sin(t * (isRifleLeg ? 1.55 : 0.95)) * 0.025;
          const holdPosY =
            (isRocketLeg
              ? 1.24
              : isShotgunLeg
                ? 0.99
                : isPistolLeg
                  ? 1.06
                  : isRifleLeg
                    ? 1.0
                    : 1.04) +
            Math.sin(t * 2.15) * 0.022;
          const holdPosZ = isRocketLeg ? 0.14 : isPistolLeg ? 0.36 : 0.30;
          const holdRotX = isRocketLeg ? -0.06 : isPistolLeg ? -0.14 : -0.22 + Math.sin(t * 1.8) * 0.045;
          const holdRotY =
            (isRocketLeg ? -Math.PI * 0.48 : isPistolLeg ? -Math.PI * 0.42 : -Math.PI * 0.56) +
            Math.sin(t * 1.1) * 0.06;
          const holdRotZ = Math.sin(t * 1.4) * 0.03;

          // Floating shoulder-aim lock pose (aimed boldly diagonally forward across foreground)
          const hoverAimX = isRocketLeg
            ? 0.92
            : isShotgunLeg
              ? 0.94
              : isPistolLeg
                ? 0.72
                : isRifleLeg
                  ? 0.88
                  : 1.02;
          const hoverAimY = isRocketLeg
            ? 1.62
            : isShotgunLeg
              ? 1.38
              : isPistolLeg
                ? 1.48
                : isRifleLeg
                  ? 1.42
                  : 1.68;
          const hoverAimZ = isRocketLeg
            ? 0.74
            : isShotgunLeg
              ? 0.80
              : isPistolLeg
                ? 0.96
                : isRifleLeg
                  ? 0.72
                  : 0.54;
          const hoverAimRotX = isRocketLeg ? 0.04 : isShotgunLeg ? 0.04 : isPistolLeg ? 0.0 : isRifleLeg ? 0.02 : 0.05;
          const hoverAimRotY = isRocketLeg
            ? 3.74
            : isShotgunLeg
              ? 3.76
              : isPistolLeg
                ? 3.56
                : isRifleLeg
                  ? 3.74
                  : 3.88;
          const hoverAimRotZ = Math.PI * 2;
          const holdCatchRotY = holdRotY + Math.PI * 2;

          let wx = holdPosX;
          let wy = holdPosY;
          let wz = holdPosZ;
          let rx = holdRotX;
          let ry = holdRotY;
          let rz = holdRotZ;
          let levitateFactor = 0;
          let showcasePulse = 0.28 + Math.sin(t * 2.4) * 0.12;
          let firingProgress = -1;
          let pistolSlideKick = 0;
          let shotgunPumpPulse = 0;
          let rocketFirePulse = 0;

          if (isRocketLeg) {
            // =================================================================
            // NOVA-X · SINGULARITY ENGINE — "ORBITAL SINGULARITY SIEGE" (8.0s)
            // Hydraulic shoulder lock -> 360° Backward Vertical Flip Detach
            // -> High Planetary Satellite Orbit -> Artillery Siege Charge
            // -> SINGLE COLOSSAL SINGULARITY BLAST (launches cosmic rocket!)
            // -> Heavy Hydraulic Shoulder-Docking Return!
            // =================================================================
            if (cPos < 0.14) {
              const p = cPos / 0.14;
              if (canCueAudio && !cues.lift) {
                cues.lift = true;
                soundEngine.playRocketShowcaseLock();
              }
              levitateFactor = 0;
              wx = holdPosX;
              wy = holdPosY - Math.sin(p * Math.PI) * 0.04;
              wz = holdPosZ + Math.sin(p * Math.PI) * 0.05;
              rx = holdRotX;
              ry = holdRotY;
              rz = holdRotZ;
              showcasePulse = 0.34 + Math.sin(p * Math.PI) * 0.22;
            } else if (cPos < 0.32) {
              // 360° Backward Vertical Flip rising up above shoulder!
              const p = smoothStep01((cPos - 0.14) / 0.18);
              levitateFactor = p;
              wx = THREE.MathUtils.lerp(holdPosX, 0.35, p);
              wy = THREE.MathUtils.lerp(holdPosY, 2.48, p) + Math.sin(p * Math.PI) * 0.18;
              wz = THREE.MathUtils.lerp(holdPosZ, 0.22, p);
              rx = holdRotX - p * Math.PI * 2;
              ry = THREE.MathUtils.lerp(holdRotY, -Math.PI * 0.35, p);
              rz = Math.sin(p * Math.PI) * 0.28;
              showcasePulse = 0.5 + p * 0.35;
            } else if (cPos < 0.60) {
              // 360° High Planetary Satellite Orbit around hero's upper silhouette
              if (canCueAudio && !cues.mid) {
                cues.mid = true;
                soundEngine.playRocketShowcaseOrbit();
              }
              const rawP = (cPos - 0.32) / 0.28;
              const ang = rawP * Math.PI * 2;
              levitateFactor = 1.0;

              const ox = Math.sin(ang) * 1.52;
              const oz = Math.cos(ang) * 1.12 - 0.12;
              const oy = 2.15 + Math.sin(ang * 2) * 0.32;

              const startBlend = smoothStep01(Math.min(1, rawP / 0.18));
              const endBlend = smoothStep01(Math.max(0, (rawP - 0.76) / 0.24));

              wx = THREE.MathUtils.lerp(0.35, ox, startBlend);
              wy = THREE.MathUtils.lerp(2.48, oy, startBlend);
              wz = THREE.MathUtils.lerp(0.22, oz, startBlend);

              rx = THREE.MathUtils.lerp(holdRotX - Math.PI * 2, -Math.PI * 2 + Math.sin(ang) * 0.22, startBlend);
              ry = -Math.PI * 0.35 + ang;
              rz = Math.cos(ang) * 0.2;

              if (endBlend > 0) {
                wx = THREE.MathUtils.lerp(wx, hoverAimX, endBlend);
                wy = THREE.MathUtils.lerp(wy, hoverAimY, endBlend);
                wz = THREE.MathUtils.lerp(wz, hoverAimZ, endBlend);
                rx = THREE.MathUtils.lerp(rx, -Math.PI * 2 + hoverAimRotX, endBlend);
                ry = THREE.MathUtils.lerp(ry, hoverAimRotY, endBlend);
                rz = THREE.MathUtils.lerp(rz, 0, endBlend);
              }
              showcasePulse = 0.74 + Math.sin(rawP * Math.PI) * 0.22;
            } else if (cPos < 0.74) {
              // Artillery Siege Lock & Black-Hole Gravity Compression
              if (canCueAudio && !cues.charge) {
                cues.charge = true;
                soundEngine.playRocketShowcaseCharge();
              }
              const p = smoothStep01((cPos - 0.60) / 0.14);
              levitateFactor = 1.0;
              wx = hoverAimX + Math.sin(t * 16) * 0.012 * p;
              wy = hoverAimY - p * 0.04;
              wz = hoverAimZ + p * 0.08;
              rx = -Math.PI * 2 + hoverAimRotX;
              ry = hoverAimRotY;
              rz = 0;
              showcasePulse = 0.78 + p * 0.22;
            } else if (cPos < 0.88) {
              // SINGLE COLOSSAL SINGULARITY CANNON BLAST!
              firingProgress = (cPos - 0.74) / 0.14;
              if (canCueAudio && cues.shotCount === 0) {
                cues.shotCount = 1;
                soundEngine.playRocketShowcaseBlast();
              }
              levitateFactor = 1.0;
              const recoil = Math.sin(Math.min(1, firingProgress * 1.45) * Math.PI) * 0.46;
              rocketFirePulse = firingProgress < 0.65 ? Math.max(0, 1 - firingProgress * 1.4) : 0;
              wx = hoverAimX - recoil * 0.66;
              wy = hoverAimY + recoil * 0.28;
              wz = hoverAimZ - recoil * 0.76;
              rx = -Math.PI * 2 + hoverAimRotX - recoil * 0.48;
              ry = hoverAimRotY;
              rz = 0;
              showcasePulse = 1.0;
            } else {
              // Heavy Hydraulic Shoulder-Docking Return
              const p = smoothStep01((cPos - 0.88) / 0.12);
              levitateFactor = 1.0 - p;
              rocketFirePulse = 0;
              wx = THREE.MathUtils.lerp(hoverAimX, holdPosX, p);
              wy = THREE.MathUtils.lerp(hoverAimY, holdPosY, p) + Math.sin(p * Math.PI) * 0.22;
              wz = THREE.MathUtils.lerp(hoverAimZ, holdPosZ, p);
              rx = THREE.MathUtils.lerp(-Math.PI * 2 + hoverAimRotX, holdRotX - Math.PI * 2, p);
              ry = THREE.MathUtils.lerp(hoverAimRotY, holdCatchRotY, p);
              rz = THREE.MathUtils.lerp(0, holdRotZ, p);
              showcasePulse = Math.max(0.28, 1.0 - p * 0.72);
            }
          } else if (isShotgunLeg) {
            // =================================================================
            // SCATTER-9 · FROSTBORNE LEVIATHAN — "GLACIAL TITAN SLAM" (7.2s)
            // Heavy ready slam & cryo pump -> Titan overhead hoist
            // -> Authoritative pendulum/windmill orbital sweep -> Heavy lock brace
            // -> 2 Massive Frost-Nova Blasts + mid-rack -> Spin-catch to hands!
            // =================================================================
            if (cPos < 0.13) {
              const p = cPos / 0.13;
              levitateFactor = 0;
              shotgunPumpPulse = Math.sin(p * Math.PI) * 0.9;
              wx = holdPosX;
              wy = holdPosY - Math.sin(p * Math.PI) * 0.06;
              wz = holdPosZ + Math.sin(p * Math.PI) * 0.07;
              rx = holdRotX + Math.sin(p * Math.PI) * 0.12;
              ry = holdRotY;
              rz = holdRotZ;
              showcasePulse = 0.34 + Math.sin(p * Math.PI) * 0.24;
            } else if (cPos < 0.28) {
              // Heavy Titan vertical hoist up in front
              if (canCueAudio && !cues.lift) {
                cues.lift = true;
                soundEngine.playShotgunShowcasePump();
              }
              const p = smoothStep01((cPos - 0.13) / 0.15);
              levitateFactor = p;
              shotgunPumpPulse = Math.sin(p * Math.PI) * 0.45;
              wx = THREE.MathUtils.lerp(holdPosX, 0.26, p);
              wy = THREE.MathUtils.lerp(holdPosY, 2.34, p);
              wz = THREE.MathUtils.lerp(holdPosZ, 0.72, p);
              rx = THREE.MathUtils.lerp(holdRotX, 0.18, p);
              ry = THREE.MathUtils.lerp(holdRotY, -Math.PI * 0.25, p);
              rz = Math.sin(p * Math.PI) * -0.26;
              showcasePulse = 0.48 + p * 0.38;
            } else if (cPos < 0.58) {
              // Heavy Authoritative Windmill & Pendulum Arc around front/flanks!
              if (canCueAudio && !cues.mid) {
                cues.mid = true;
                soundEngine.playShotgunShowcaseSpin();
              }
              const rawP = (cPos - 0.28) / 0.30;
              const ang = rawP * Math.PI * 2;
              levitateFactor = 1.0;

              const ox = Math.sin(ang) * 1.42;
              const oz = Math.cos(ang) * 1.08 + 0.08;
              const oy = 1.62 + Math.cos(ang * 2) * 0.46;

              const startBlend = smoothStep01(Math.min(1, rawP / 0.16));
              const endBlend = smoothStep01(Math.max(0, (rawP - 0.78) / 0.22));

              wx = THREE.MathUtils.lerp(0.26, ox, startBlend);
              wy = THREE.MathUtils.lerp(2.34, oy, startBlend);
              wz = THREE.MathUtils.lerp(0.72, oz, startBlend);

              rx = Math.sin(ang) * 0.24;
              ry = -Math.PI * 0.25 + ang * 0.85;
              rz = -rawP * Math.PI * 2; // Heavy 1-turn windmill roll!

              if (endBlend > 0) {
                wx = THREE.MathUtils.lerp(wx, hoverAimX, endBlend);
                wy = THREE.MathUtils.lerp(wy, hoverAimY, endBlend);
                wz = THREE.MathUtils.lerp(wz, hoverAimZ, endBlend);
                rx = THREE.MathUtils.lerp(rx, hoverAimRotX, endBlend);
                ry = THREE.MathUtils.lerp(ry, hoverAimRotY, endBlend);
                rz = THREE.MathUtils.lerp(rz, -Math.PI * 2, endBlend);
              }
              showcasePulse = 0.76 + Math.abs(Math.sin(ang)) * 0.24;
            } else if (cPos < 0.68) {
              // Heavy Juggernaut brace & cryo core compression before firing
              const p = smoothStep01((cPos - 0.58) / 0.10);
              levitateFactor = 1.0;
              shotgunPumpPulse = Math.sin(p * Math.PI) * 0.65;
              wx = hoverAimX;
              wy = hoverAimY - p * 0.05;
              wz = hoverAimZ + p * 0.08;
              rx = hoverAimRotX;
              ry = hoverAimRotY;
              rz = -Math.PI * 2;
              showcasePulse = 0.82 + p * 0.18;
            } else if (cPos < 0.86) {
              // 2 Massive Earth-Shaking Frost-Nova Blasts with mid-shot pump rack!
              firingProgress = (cPos - 0.68) / 0.18;
              levitateFactor = 1.0;
              const shotIdx = Math.min(1, Math.floor(firingProgress * 2));
              if (canCueAudio && cues.shotCount <= shotIdx) {
                cues.shotCount = shotIdx + 1;
                soundEngine.playShotgunShowcaseShot();
              }
              const subPhase = (firingProgress * 2) % 1;
              const kick = Math.sin(Math.min(1, subPhase * 1.45) * Math.PI) * 0.36;
              shotgunPumpPulse = subPhase > 0.38 ? Math.sin(((subPhase - 0.38) / 0.62) * Math.PI) : 0;
              const sweepYaw = (shotIdx - 0.5) * 0.22;
              wx = hoverAimX - kick * 0.58;
              wy = hoverAimY + kick * 0.24;
              wz = hoverAimZ - kick * 0.7;
              rx = hoverAimRotX - kick * 0.48;
              ry = hoverAimRotY + sweepYaw;
              rz = -Math.PI * 2 + kick * 0.1;
              showcasePulse = 1.0;
            } else {
              // Authoritative spin-catch smoothly back to Titan's grip
              const p = smoothStep01((cPos - 0.86) / 0.14);
              levitateFactor = 1.0 - p;
              shotgunPumpPulse = (1 - p) * 0.25;
              wx = THREE.MathUtils.lerp(hoverAimX, holdPosX, p);
              wy = THREE.MathUtils.lerp(hoverAimY, holdPosY, p) + Math.sin(p * Math.PI) * 0.2;
              wz = THREE.MathUtils.lerp(hoverAimZ, holdPosZ, p);
              rx = THREE.MathUtils.lerp(hoverAimRotX, holdRotX, p);
              ry = THREE.MathUtils.lerp(hoverAimRotY, holdCatchRotY, p);
              rz = THREE.MathUtils.lerp(-Math.PI * 2, holdRotZ - Math.PI * 2, p);
              showcasePulse = Math.max(0.28, 1.0 - p * 0.72);
            }
          } else if (isPistolLeg) {
            // =================================================================
            // STINGER · NEON VENOM — "CYBER VIPER FLIP" (5.6s slick/agile)
            // Quick-draw side-flick -> Vertical 360° cartwheel flip toss
            // -> Tight crescent boomerang whip -> Sideways aim lock
            // -> 3-shot silenced plasma triple-tap -> Gun-twirl holster catch!
            // =================================================================
            if (cPos < 0.12) {
              const p = cPos / 0.12;
              levitateFactor = 0;
              wx = holdPosX + Math.sin(p * Math.PI) * 0.08;
              wy = holdPosY + Math.sin(p * Math.PI) * 0.06;
              wz = holdPosZ;
              rx = holdRotX - Math.sin(p * Math.PI) * 0.22;
              ry = holdRotY + p * 0.18;
              rz = holdRotZ - Math.sin(p * Math.PI) * 0.16;
              showcasePulse = 0.36 + p * 0.2;
            } else if (cPos < 0.28) {
              // Slick vertical cartwheel flip toss high into front-right air!
              if (canCueAudio && !cues.lift) {
                cues.lift = true;
                soundEngine.playPistolShowcaseDraw();
              }
              const p = smoothStep01((cPos - 0.12) / 0.16);
              levitateFactor = p;
              wx = THREE.MathUtils.lerp(holdPosX, 0.92, p);
              wy = THREE.MathUtils.lerp(holdPosY, 2.15, p) + Math.sin(p * Math.PI) * 0.28;
              wz = THREE.MathUtils.lerp(holdPosZ, 0.88, p);
              rx = holdRotX + p * Math.PI * 2; // Crisp forward vertical gun-flip!
              ry = THREE.MathUtils.lerp(holdRotY, -Math.PI * 0.15, p);
              rz = Math.sin(p * Math.PI) * 0.42;
              showcasePulse = 0.55 + p * 0.35;
            } else if (cPos < 0.58) {
              // Tight slick cyber-crescent boomerang whip spinning around hero waist/chest!
              if (canCueAudio && !cues.mid) {
                cues.mid = true;
                soundEngine.playPistolShowcaseFlip();
              }
              const rawP = (cPos - 0.28) / 0.30;
              const ang = rawP * Math.PI * 2;
              levitateFactor = 1.0;

              const bx = Math.sin(ang + 0.6) * 1.16;
              const bz = Math.cos(ang + 0.6) * 0.96;
              const by = 1.56 + Math.cos(ang * 2) * 0.28;

              const startBlend = smoothStep01(Math.min(1, rawP / 0.16));
              const endBlend = smoothStep01(Math.max(0, (rawP - 0.78) / 0.22));

              wx = THREE.MathUtils.lerp(0.92, bx, startBlend);
              wy = THREE.MathUtils.lerp(2.15, by, startBlend);
              wz = THREE.MathUtils.lerp(0.88, bz, startBlend);

              // Sleek gangster sideways-canted spin!
              rx = Math.sin(ang * 2) * 0.28;
              ry = ang + Math.PI * 0.4;
              rz = -Math.PI * 0.28 + Math.cos(ang) * 0.25;

              if (endBlend > 0) {
                wx = THREE.MathUtils.lerp(wx, hoverAimX, endBlend);
                wy = THREE.MathUtils.lerp(wy, hoverAimY, endBlend);
                wz = THREE.MathUtils.lerp(wz, hoverAimZ, endBlend);
                rx = THREE.MathUtils.lerp(rx, hoverAimRotX, endBlend);
                ry = THREE.MathUtils.lerp(ry, hoverAimRotY, endBlend);
                rz = THREE.MathUtils.lerp(rz, -0.42, endBlend); // Sideways assassin tilt!
              }
              showcasePulse = 0.75 + Math.abs(Math.sin(ang * 2)) * 0.25;
            } else if (cPos < 0.68) {
              // Cool sideways canted assassin aim lock (steady emerald laser sight)
              const p = smoothStep01((cPos - 0.58) / 0.10);
              levitateFactor = 1.0;
              wx = hoverAimX;
              wy = hoverAimY + Math.sin(t * 5.2) * 0.018;
              wz = hoverAimZ + p * 0.08;
              rx = hoverAimRotX;
              ry = hoverAimRotY;
              rz = THREE.MathUtils.lerp(-0.42, -0.34, p);
              showcasePulse = 0.8 + p * 0.2;
            } else if (cPos < 0.85) {
              // Razor-sharp 3-Round Silenced Plasma Triple-Tap!
              firingProgress = (cPos - 0.68) / 0.17;
              levitateFactor = 1.0;
              const shotIdx = Math.min(2, Math.floor(firingProgress * 3));
              if (canCueAudio && cues.shotCount <= shotIdx) {
                cues.shotCount = shotIdx + 1;
                soundEngine.playPistolShowcaseShot();
              }
              const subPhase = (firingProgress * 3) % 1;
              const kick = Math.sin(Math.min(1, subPhase * 1.55) * Math.PI);
              pistolSlideKick = kick;
              const flickYaw = (shotIdx - 1) * 0.14;
              wx = hoverAimX - kick * 0.12;
              wy = hoverAimY + kick * 0.09;
              wz = hoverAimZ - kick * 0.16;
              rx = hoverAimRotX - kick * 0.28;
              ry = hoverAimRotY + flickYaw;
              rz = -0.34 + kick * 0.12;
              showcasePulse = 1.0;
            } else {
              // Stylish backward gun-twirl catching pistol smoothly back in palm!
              const p = smoothStep01((cPos - 0.85) / 0.15);
              levitateFactor = 1.0 - p;
              wx = THREE.MathUtils.lerp(hoverAimX, holdPosX, p);
              wy = THREE.MathUtils.lerp(hoverAimY, holdPosY, p) + Math.sin(p * Math.PI) * 0.22;
              wz = THREE.MathUtils.lerp(hoverAimZ, holdPosZ, p);
              rx = hoverAimRotX - p * Math.PI * 2 + p * (holdRotX - hoverAimRotX);
              ry = THREE.MathUtils.lerp(hoverAimRotY, holdCatchRotY, p);
              rz = THREE.MathUtils.lerp(-0.34, holdRotZ, p);
              showcasePulse = Math.max(0.28, 1.0 - p * 0.72);
            }
          } else if (isRifleLeg) {
            // =================================================================
            // PULSE-4 · INFERNO WYRM — "DRAGON BERSERK STRIKE" (6.6s fast/fierce)
            // Low launch -> FAST horizontal Figure-8 swoop w/ double barrel roll
            // -> furious hover-stalk -> 4-round sweeping burst -> snap recall!
            // =================================================================
            if (cPos < 0.12) {
              const p = cPos / 0.12;
              levitateFactor = 0;
              wx = holdPosX;
              wy = holdPosY + Math.sin(p * Math.PI * 2) * 0.035;
              wz = holdPosZ + p * 0.06;
              rx = holdRotX - p * 0.08;
              ry = holdRotY + Math.sin(p * Math.PI * 3) * 0.1;
              rz = holdRotZ;
              showcasePulse = 0.34 + Math.sin(t * 7.0) * 0.12;
            } else if (cPos < 0.25) {
              // Low predator dart forward!
              if (canCueAudio && !cues.lift) {
                cues.lift = true;
                soundEngine.playRifleShowcaseIgnite();
              }
              const p = smoothStep01((cPos - 0.12) / 0.13);
              levitateFactor = p;
              wx = THREE.MathUtils.lerp(holdPosX, 0.0, p);
              wy = THREE.MathUtils.lerp(holdPosY, 1.18, p);
              wz = THREE.MathUtils.lerp(holdPosZ, 1.24, p);
              rx = THREE.MathUtils.lerp(holdRotX, -0.22, p);
              ry = THREE.MathUtils.lerp(holdRotY, -Math.PI * 0.5, p);
              rz = THREE.MathUtils.lerp(holdRotZ, 0, p);
              showcasePulse = 0.42 + p * 0.45;
            } else if (cPos < 0.59) {
              // FAST Figure-8 Infinity Dragon Swoop weaving left/right & behind!
              if (canCueAudio && !cues.mid) {
                cues.mid = true;
                soundEngine.playRifleShowcaseSwoop();
              }
              const rawP = (cPos - 0.25) / 0.34;
              const p = smoothStep01(rawP);
              levitateFactor = 1.0;

              const ang = rawP * Math.PI * 2;
              const figX = Math.sin(ang * 2) * 1.48; // Twin sideways infinity sweep!
              const figZ = Math.cos(ang) * 1.18;     // Front -> behind -> front!
              const figY = 1.38 + Math.sin(ang * 3) * 0.34;

              const startBlend = smoothStep01(Math.min(1, rawP / 0.12));
              const endBlend = smoothStep01(Math.max(0, (rawP - 0.80) / 0.20));

              wx = THREE.MathUtils.lerp(0.0, figX, startBlend);
              wy = THREE.MathUtils.lerp(1.18, figY, startBlend);
              wz = THREE.MathUtils.lerp(1.24, figZ, startBlend);

              // Aggressive banking nose-first along figure-8 velocity tangent + double roll!
              const velX = Math.cos(ang * 2) * 2.96;
              const velZ = -Math.sin(ang) * 1.18;
              rx = Math.cos(ang * 3) * 0.32;
              ry = Math.atan2(-velX, -velZ);
              rz = p * Math.PI * 4; // Fierce DOUBLE barrel roll!

              if (endBlend > 0) {
                wx = THREE.MathUtils.lerp(wx, hoverAimX, endBlend);
                wy = THREE.MathUtils.lerp(wy, hoverAimY, endBlend);
                wz = THREE.MathUtils.lerp(wz, hoverAimZ, endBlend);
                rx = THREE.MathUtils.lerp(rx, hoverAimRotX, endBlend);
                ry = THREE.MathUtils.lerp(ry, hoverAimRotY, endBlend);
                rz = THREE.MathUtils.lerp(rz, Math.PI * 4, endBlend);
              }
              showcasePulse = 0.78 + Math.abs(Math.sin(ang * 2)) * 0.22;
            } else if (cPos < 0.70) {
              // Furious close hover-stalk shaking with volcanic heat
              const p = smoothStep01((cPos - 0.59) / 0.11);
              levitateFactor = 1.0;
              wx = hoverAimX + Math.sin(t * 28) * 0.018;
              wy = hoverAimY + Math.cos(t * 24) * 0.025;
              wz = hoverAimZ + p * 0.12;
              rx = hoverAimRotX;
              ry = hoverAimRotY;
              rz = hoverAimRotZ + Math.sin(t * 22) * 0.03;
              showcasePulse = 0.8 + p * 0.2;
            } else if (cPos < 0.88) {
              // 4-Round Rapid Staccato Dragon-Fire Spray sweeping left-to-right!
              firingProgress = (cPos - 0.70) / 0.18;
              levitateFactor = 1.0;
              const shotIdx = Math.min(3, Math.floor(firingProgress * 4));
              if (canCueAudio && cues.shotCount <= shotIdx) {
                cues.shotCount = shotIdx + 1;
                soundEngine.playRifleShowcaseShot();
              }
              const subPhase = (firingProgress * 4) % 1;
              const recoilKick = Math.sin(Math.min(1, subPhase * 1.4) * Math.PI) * 0.2;
              const sprayYaw = (firingProgress - 0.5) * 0.34;
              wx = hoverAimX - recoilKick * 0.65;
              wy = hoverAimY + recoilKick * 0.12;
              wz = hoverAimZ - recoilKick * 0.72;
              rx = hoverAimRotX - recoilKick * 0.4;
              ry = hoverAimRotY + sprayYaw;
              rz = hoverAimRotZ + Math.sin(firingProgress * Math.PI * 16) * 0.05;
              showcasePulse = 1.0;
            } else {
              // Snappy tactical magnetic catch
              const p = smoothStep01((cPos - 0.88) / 0.12);
              levitateFactor = 1.0 - p;
              wx = THREE.MathUtils.lerp(hoverAimX, holdPosX, p);
              wy = THREE.MathUtils.lerp(hoverAimY, holdPosY, p) + Math.sin(p * Math.PI) * 0.18;
              wz = THREE.MathUtils.lerp(hoverAimZ, holdPosZ, p);
              rx = THREE.MathUtils.lerp(hoverAimRotX, holdRotX, p);
              ry = THREE.MathUtils.lerp(hoverAimRotY, holdCatchRotY, p);
              rz = THREE.MathUtils.lerp(hoverAimRotZ, holdRotZ + Math.PI * 2, p);
              showcasePulse = Math.max(0.3, 1.0 - p * 0.7);
            }
          } else {
            // =================================================================
            // AWP · CELESTIAL SOVEREIGN — "ROYAL ASCENSION" (8.8s majestic/calm)
            // Salute hold -> Vertical sky ascent overhead -> High crown spin
            // -> Sleek precision dive into flank lock -> ONE huge railgun shot!
            // =================================================================
            if (cPos < 0.16) {
              const p = cPos / 0.16;
              levitateFactor = 0;
              wx = holdPosX;
              wy = holdPosY + Math.sin(p * Math.PI) * 0.03;
              wz = holdPosZ;
              rx = holdRotX;
              ry = holdRotY + Math.sin(p * Math.PI) * 0.08;
              rz = holdRotZ;
              showcasePulse = 0.24 + Math.sin(t * 2.0) * 0.08;
            } else if (cPos < 0.34) {
              // Slow vertical ascension straight overhead like a floating crown sword!
              if (canCueAudio && !cues.lift) {
                cues.lift = true;
                soundEngine.playAwpShowcaseLift();
              }
              const p = smoothStep01((cPos - 0.16) / 0.18);
              levitateFactor = p;
              wx = THREE.MathUtils.lerp(holdPosX, 0.0, p);
              wy = THREE.MathUtils.lerp(holdPosY, 2.72, p);
              wz = THREE.MathUtils.lerp(holdPosZ, 0.18, p);
              rx = THREE.MathUtils.lerp(holdRotX, 0.0, p);
              ry = THREE.MathUtils.lerp(holdRotY, -Math.PI * 0.5, p);
              rz = THREE.MathUtils.lerp(holdRotZ, 0.0, p);
              showcasePulse = 0.3 + p * 0.45;
            } else if (cPos < 0.62) {
              // Majestic high sovereign halo orbit spinning gracefully overhead
              const rawP = (cPos - 0.34) / 0.28;
              levitateFactor = 1.0;

              const ang = rawP * Math.PI * 2;
              const startBlend = smoothStep01(Math.min(1, rawP / 0.18));
              const endBlend = smoothStep01(Math.max(0, (rawP - 0.72) / 0.28));

              const ox = Math.sin(ang) * 1.18;
              const oz = Math.cos(ang) * 0.85 - 0.08;
              const oy = 2.66 + Math.cos(ang) * 0.24;

              wx = THREE.MathUtils.lerp(0.0, ox, startBlend);
              wy = THREE.MathUtils.lerp(2.72, oy, startBlend);
              wz = THREE.MathUtils.lerp(0.18, oz, startBlend);

              // Serene slow majestic yaw spin (1 full royal presentation turn, zero frantic tumbling)
              rx = Math.sin(ang) * 0.14;
              ry = -Math.PI * 0.5 + ang;
              rz = Math.sin(ang) * 0.16;

              if (endBlend > 0) {
                wx = THREE.MathUtils.lerp(wx, hoverAimX, endBlend);
                wy = THREE.MathUtils.lerp(wy, hoverAimY, endBlend);
                wz = THREE.MathUtils.lerp(wz, hoverAimZ, endBlend);
                rx = THREE.MathUtils.lerp(rx, hoverAimRotX, endBlend);
                ry = THREE.MathUtils.lerp(ry, hoverAimRotY, endBlend);
                rz = THREE.MathUtils.lerp(rz, hoverAimRotZ - Math.PI * 2, endBlend);
              }
              showcasePulse = 0.72 + Math.sin(rawP * Math.PI) * 0.22;
            } else if (cPos < 0.78) {
              // Razor-still Astral Railgun Charge Lock!
              if (canCueAudio && !cues.charge) {
                cues.charge = true;
                soundEngine.playAwpShowcaseCharge();
              }
              const p = smoothStep01((cPos - 0.62) / 0.16);
              levitateFactor = 1.0;
              wx = hoverAimX;
              wy = hoverAimY + Math.sin(t * 2.8) * 0.025;
              wz = hoverAimZ + p * 0.06;
              rx = hoverAimRotX;
              ry = hoverAimRotY;
              rz = 0;
              showcasePulse = 0.66 + p * 0.34;
            } else if (cPos < 0.90) {
              // ONE Single Cataclysmic Celestial Railgun Discharge!
              firingProgress = (cPos - 0.78) / 0.12;
              if (canCueAudio && cues.shotCount === 0) {
                cues.shotCount = 1;
                soundEngine.playAwpShowcaseShot();
              }
              levitateFactor = 1.0;
              const recoilKick = Math.sin(Math.min(1, firingProgress * 1.45) * Math.PI) * 0.42;
              wx = hoverAimX - recoilKick * 0.68;
              wy = hoverAimY + recoilKick * 0.26;
              wz = hoverAimZ - recoilKick * 0.74;
              rx = hoverAimRotX - recoilKick * 0.52;
              ry = hoverAimRotY;
              rz = 0;
              showcasePulse = 1.0;
            } else {
              // Serene royal descent floating smoothly back into the hero's grip
              const p = smoothStep01((cPos - 0.90) / 0.10);
              levitateFactor = 1.0 - p;
              wx = THREE.MathUtils.lerp(hoverAimX, holdPosX, p);
              wy = THREE.MathUtils.lerp(hoverAimY, holdPosY, p) + Math.sin(p * Math.PI) * 0.28;
              wz = THREE.MathUtils.lerp(hoverAimZ, holdPosZ, p);
              rx = THREE.MathUtils.lerp(hoverAimRotX, holdRotX, p);
              ry = THREE.MathUtils.lerp(hoverAimRotY, holdCatchRotY, p);
              rz = THREE.MathUtils.lerp(0, holdRotZ, p);
              showcasePulse = Math.max(0.24, 1.0 - p * 0.76);
            }
          }

          rigRef.current.weaponHolder.position.set(wx, wy, wz);
          rigRef.current.weaponHolder.rotation.set(rx, ry, rz);

          // Animate character with distinct Rocket, Shotgun, Pistol, Rifle, or AWP pose!
          const fireFactor = firingProgress >= 0 ? Math.sin(firingProgress * Math.PI) : 0;
          updateLobbyCharacterPose(
            rigRef.current,
            t,
            levitateFactor,
            fireFactor,
            wx,
            isRocketLeg
              ? 'rocket'
              : isShotgunLeg
                ? 'shotgun'
                : isPistolLeg
                  ? 'pistol'
                  : isRifleLeg
                    ? 'rifle'
                    : 'awp'
          );

          // Subtle root sway toward the action
          rigRef.current.root.rotation.y = Math.sin(t * 0.65) * 0.1 + (firingProgress >= 0 ? -0.1 : 0);

          if (isRocketLeg) {
            updateLegendaryRocketAnimation(
              rigRef.current.legendaryWeapon,
              t,
              dt,
              showcasePulse,
              0,
              false,
              rocketFirePulse
            );
          } else if (isShotgunLeg) {
            updateLegendaryShotgunAnimation(
              rigRef.current.legendaryWeapon,
              t,
              dt,
              showcasePulse,
              0,
              false,
              shotgunPumpPulse
            );
          } else if (isPistolLeg) {
            updateLegendaryPistolAnimation(
              rigRef.current.legendaryWeapon,
              t,
              dt,
              showcasePulse,
              0,
              false,
              pistolSlideKick
            );
          } else if (isRifleLeg) {
            updateLegendaryRifleAnimation(
              rigRef.current.legendaryWeapon,
              t,
              dt,
              showcasePulse,
              0,
              false
            );
          } else {
            updateLegendaryAwpAnimation(
              rigRef.current.legendaryWeapon,
              t,
              dt,
              showcasePulse,
              0,
              false
            );
          }

          // Animate podium arcane rings, halo crown, rising vortex embers & shifting aura light
          const cA = isRocketLeg
            ? singularityColorA
            : isShotgunLeg
              ? frostColorA
              : isPistolLeg
                ? venomColorA
                : isRifleLeg
                  ? wyrmColorA
                  : legColorA;
          const cB = isRocketLeg
            ? singularityColorB
            : isShotgunLeg
              ? frostColorB
              : isPistolLeg
                ? venomColorB
                : isRifleLeg
                  ? wyrmColorB
                  : legColorB;
          const cC = isRocketLeg
            ? singularityColorC
            : isShotgunLeg
              ? frostColorC
              : isPistolLeg
                ? venomColorC
                : isRifleLeg
                  ? wyrmColorC
                  : legColorC;
          const phase =
            (t * (isRocketLeg ? 0.95 : isShotgunLeg ? 1.05 : isPistolLeg ? 1.55 : isRifleLeg ? 1.25 : 0.9)) %
            3;
          if (phase < 1) legTemp.lerpColors(cA, cB, phase);
          else if (phase < 2) legTemp.lerpColors(cB, cC, phase - 1);
          else legTemp.lerpColors(cC, cA, phase - 2);

          floorRingOuter.rotation.y += dt * (0.9 + showcasePulse * 3.8 + levitateFactor * 1.4);
          floorRingInner.rotation.y -= dt * (1.4 + showcasePulse * 5.2 + levitateFactor * 2.0);
          const ringScale = 1 + showcasePulse * 0.18;
          floorRingInner.scale.set(ringScale, 1, ringScale);
          floorRingOuterMat.color.copy(legTemp);
          floorRingInnerMat.color
            .copy(isRocketLeg || isShotgunLeg || isPistolLeg || isRifleLeg ? cC : legTemp)
            .lerp(cB, 0.35);

          shoulderHalo.rotation.z += dt * (0.8 + showcasePulse * 4.0);
          shoulderHaloInner.rotation.z -= dt * (1.3 + showcasePulse * 6.5);
          const haloS = 0.95 + showcasePulse * 0.35 + levitateFactor * 0.18;
          shoulderHalo.scale.setScalar(haloS);
          shoulderHaloInner.scale.setScalar(haloS);
          shoulderHaloMat.color.copy(legTemp).lerp(cB, 0.45);

          emberMatA.color.copy(cA);
          emberMatB.color.copy(cC);
          beamOuterMat.color.copy(cA);
          beamInnerMat.color.copy(isRocketLeg || isShotgunLeg || isPistolLeg ? cB : cC);
          blastFlameMat.color.copy(cB);
          shockMat.color.copy(isRocketLeg || isShotgunLeg || isPistolLeg ? cC : isRifleLeg ? cB : cC);

          chargePillar.rotation.y += dt * 1.4;
          chargePillarMat.color.copy(legTemp);
          chargePillarMat.opacity = Math.max(0, (showcasePulse - 0.32) * 0.28);

          legLight.color.copy(legTemp);
          legLight.intensity = 1.2 + showcasePulse * 1.35 + (firingProgress >= 0 ? 2.1 * (1 - firingProgress) : 0);

          // Move dynamic floor tracking halo, energy tether & companion shards with the flying weapon!
          rigRef.current.weaponHolder.getWorldPosition(wepWorldTmp);
          legLight.position.set(wepWorldTmp.x, wepWorldTmp.y + 0.3, wepWorldTmp.z + 0.6);

          trackerRing.position.set(wepWorldTmp.x, 0.15, wepWorldTmp.z);
          trackerRing.scale.setScalar(0.85 + levitateFactor * 0.55 + Math.sin(t * 6) * 0.08);
          trackerRingMat.color.copy(legTemp);
          trackerRingMat.opacity = levitateFactor * 0.78;

          if (levitateFactor > 0.08) {
            heroChestTmp.set(0.1, 1.55 + levitateFactor * 0.2, 0.6);
            const distToWep = heroChestTmp.distanceTo(wepWorldTmp);
            tetherBeam.visible = true;
            tetherBeam.position.copy(heroChestTmp);
            tetherBeam.lookAt(wepWorldTmp);
            tetherBeam.scale.set(0.75 + showcasePulse * 0.6, 0.75 + showcasePulse * 0.6, distToWep);
            tetherMat.color.copy(legTemp);
            tetherMat.opacity = levitateFactor * 0.55;
          } else {
            tetherBeam.visible = false;
          }

          companionShards.forEach((sh, i) => {
            sh.visible = levitateFactor > 0.05;
            const ang = t * (2.8 + i * 0.45) + (i / 3) * Math.PI * 2;
            const sr = 0.55 + levitateFactor * 0.28;
            sh.position.set(
              wepWorldTmp.x + Math.cos(ang) * sr,
              wepWorldTmp.y + Math.sin(ang * 1.4 + i) * 0.28,
              wepWorldTmp.z + Math.sin(ang) * sr
            );
            sh.rotation.x += dt * 4.5;
            sh.rotation.y += dt * 5.8;
            sh.scale.setScalar(0.65 + levitateFactor * 0.55);
          });

          vortexEmbers.forEach((em) => {
            em.angle += dt * em.speed * (1 + showcasePulse * 1.8);
            em.height += dt * (1.2 + showcasePulse * 2.2);
            if (em.height > 4.2) em.height = 0.05;
            const r = em.rad * (0.95 + Math.sin(t * 2.2 + em.angle) * 0.14);
            em.mesh.position.set(Math.cos(em.angle) * r, em.height, Math.sin(em.angle) * r);
            em.mesh.rotation.x += dt * 4.2;
            em.mesh.rotation.y += dt * 5.5;
            const es = 0.65 + (1 - em.height / 4.2) * 0.65 + showcasePulse * 0.4;
            em.mesh.scale.setScalar(es);
          });

          // Show blazing muzzle discharge beam / rapid-fire burst / rocket blast & cosmic missile!
          const burstFreq = isShotgunLeg ? 4 : isPistolLeg ? 6 : 8;
          const burstVisible =
            isShotgunLeg || isPistolLeg || isRifleLeg
              ? firingProgress >= 0 && Math.sin(firingProgress * Math.PI * burstFreq) > -0.1
              : firingProgress >= 0;
          if (burstVisible && rigRef.current.legendaryWeapon) {
            const muzzleObj = rigRef.current.legendaryWeapon.getObjectByName('muzzle');
            if (muzzleObj) {
              muzzleObj.getWorldPosition(muzzleWorldTmp);
              rigRef.current.legendaryWeapon.getWorldDirection(muzzleDirTmp);
              muzzleDirTmp.negate().normalize();
              muzzleTargetTmp.copy(muzzleWorldTmp).add(muzzleDirTmp);

              dischargeGroup.visible = true;
              dischargeGroup.position.copy(muzzleWorldTmp);
              dischargeGroup.lookAt(muzzleTargetTmp);

              if (isRocketLeg && !lobbyRocketActive) {
                lobbyRocketActive = true;
                lobbyRocketOrigin.copy(muzzleWorldTmp);
                lobbyRocketDir.copy(muzzleDirTmp);
                lobbyRocketGroup.visible = true;
                lobbyRocketGroup.position.copy(lobbyRocketOrigin);
                lobbyRocketGroup.lookAt(lobbyRocketOrigin.clone().add(lobbyRocketDir));
              }

              const fade =
                isShotgunLeg || isPistolLeg || isRifleLeg
                  ? Math.max(0.25, Math.sin(firingProgress * Math.PI * burstFreq) * 0.85 + 0.3) *
                    (1 - firingProgress * 0.35)
                  : Math.max(0, 1 - firingProgress);
              beamOuterMat.opacity = fade * 0.92;
              beamInnerMat.opacity = fade * 0.98;
              blastFlameMat.opacity = fade * 0.96;
              shockMat.opacity = fade * 0.92;

              const bThick = isRocketLeg
                ? 0.9 + Math.sin(firingProgress * Math.PI) * 1.85
                : isShotgunLeg
                  ? 0.72 + Math.abs(Math.sin(firingProgress * Math.PI * 4)) * 1.35
                  : isPistolLeg
                    ? 0.45 + Math.abs(Math.sin(firingProgress * Math.PI * 6)) * 0.95
                    : isRifleLeg
                      ? 0.55 + Math.abs(Math.sin(firingProgress * Math.PI * 8)) * 1.15
                      : 0.65 + Math.sin(firingProgress * Math.PI) * 1.65;
              beamOuter.scale.set(
                bThick * (isRocketLeg ? 2.3 : isShotgunLeg ? 2.15 : isPistolLeg ? 1.45 : 1.8),
                bThick * (isRocketLeg ? 2.3 : isShotgunLeg ? 2.15 : isPistolLeg ? 1.45 : 1.8),
                isRocketLeg ? 0.92 : isShotgunLeg ? 0.88 : isPistolLeg ? 0.95 : isRifleLeg ? 1.0 : 1.2
              );
              beamInner.scale.set(
                bThick * 0.85,
                bThick * 0.85,
                isRocketLeg ? 0.92 : isShotgunLeg ? 0.88 : isPistolLeg ? 0.95 : isRifleLeg ? 1.0 : 1.2
              );
              blastCone.scale.set(
                (isRocketLeg ? 1.75 : isShotgunLeg ? 1.55 : isPistolLeg ? 0.95 : 1.15) +
                  firingProgress * 1.3,
                (isRocketLeg ? 1.75 : isShotgunLeg ? 1.55 : isPistolLeg ? 0.95 : 1.15) +
                  firingProgress * 1.3,
                (isRocketLeg ? 1.45 : isShotgunLeg ? 1.35 : isPistolLeg ? 1.05 : 1.25) +
                  firingProgress * 1.4
              );

              const rMult = isRocketLeg ? 1.5 : isShotgunLeg ? 2 : isPistolLeg ? 2.5 : isRifleLeg ? 3 : 1;
              shockRing1.position.z = 0.3 + ((firingProgress * rMult) % 1) * 3.1;
              shockRing1.scale.setScalar(
                (isRocketLeg || isShotgunLeg ? 0.95 : 0.7) + ((firingProgress * rMult) % 1) * 2.5
              );
              shockRing2.position.z = 0.1 + firingProgress * 1.7;
              shockRing2.scale.setScalar(
                (isRocketLeg || isShotgunLeg ? 0.8 : 0.55) + firingProgress * 2.1
              );
            }
          } else {
            dischargeGroup.visible = false;
          }

          if (isRocketLeg && firingProgress >= 0 && lobbyRocketActive) {
            const distFly = firingProgress * 16.5;
            lobbyRocketGroup.visible = firingProgress < 0.92;
            lobbyRocketGroup.position.copy(lobbyRocketOrigin).addScaledVector(lobbyRocketDir, distFly);
            lobbyRocketGroup.rotateZ(dt * 12);
          } else {
            lobbyRocketActive = false;
            lobbyRocketGroup.visible = false;
          }
        } else if (prismFlagRef.current && rigRef.current.prismWeapon) {
          // EPIC PRISM PULSE-4 SHOWCASE: Neon spectrum aura + smooth floating crystal swirl
          const prismA = legColorA;
          const prismB = legColorC;
          const prismC = singularityColorA;
          const phase = (t * 1.15) % 3;
          if (phase < 1) legTemp.lerpColors(prismA, prismB, phase);
          else if (phase < 2) legTemp.lerpColors(prismB, prismC, phase - 1);
          else legTemp.lerpColors(prismC, prismA, phase - 2);

          const pulse = 0.55 + Math.sin(t * 2.6) * 0.18;
          const hoverX = Math.sin(t * 1.4) * 0.12;
          const hoverY = 1.06 + Math.sin(t * 2.5) * 0.08;
          const hoverZ = 0.34 + Math.cos(t * 1.8) * 0.05;

          updateLobbyCharacterPose(rigRef.current, t, 0.25, 0, hoverX, 'rifle');
          rigRef.current.weaponHolder.position.set(hoverX, hoverY, hoverZ);
          rigRef.current.weaponHolder.rotation.set(
            -0.2 + Math.sin(t * 2.0) * 0.06,
            -Math.PI * 0.52 + Math.sin(t * 1.2) * 0.16,
            Math.cos(t * 1.9) * 0.06
          );
          rigRef.current.root.rotation.y = Math.sin(t * 0.7) * 0.14;

          floorRingOuter.rotation.y += dt * 1.8;
          floorRingInner.rotation.y -= dt * 2.6;
          floorRingInner.scale.set(1 + pulse * 0.1, 1, 1 + pulse * 0.1);
          floorRingOuterMat.color.copy(legTemp);
          floorRingInnerMat.color.copy(prismB).lerp(prismA, 0.4);

          shoulderHalo.rotation.z += dt * 1.6;
          shoulderHaloInner.rotation.z -= dt * 2.4;
          shoulderHalo.scale.setScalar(1.0 + pulse * 0.18);
          shoulderHaloInner.scale.setScalar(1.0 + pulse * 0.18);
          shoulderHaloMat.color.copy(legTemp);

          emberMatA.color.copy(prismA);
          emberMatB.color.copy(prismC);
          chargePillar.rotation.y += dt * 1.0;
          chargePillarMat.color.copy(legTemp);
          chargePillarMat.opacity = 0.08 + Math.sin(t * 3.0) * 0.04;

          legLight.color.copy(legTemp);
          legLight.intensity = 1.25 + pulse * 0.55;

          rigRef.current.weaponHolder.getWorldPosition(wepWorldTmp);
          trackerRing.position.set(wepWorldTmp.x, 0.15, wepWorldTmp.z);
          trackerRing.scale.setScalar(0.95 + Math.sin(t * 4) * 0.08);
          trackerRingMat.color.copy(legTemp);
          trackerRingMat.opacity = 0.55;
          tetherBeam.visible = false;

          companionShards.forEach((sh, i) => {
            sh.visible = true;
            const ang = t * (2.4 + i * 0.35) + (i / 3) * Math.PI * 2;
            const sr = 0.58;
            sh.position.set(
              wepWorldTmp.x + Math.cos(ang) * sr,
              wepWorldTmp.y + Math.sin(ang * 1.3 + i) * 0.22,
              wepWorldTmp.z + Math.sin(ang) * sr
            );
            sh.rotation.x += dt * 4.0;
            sh.rotation.y += dt * 5.0;
            sh.scale.setScalar(0.75);
          });

          vortexEmbers.forEach((em) => {
            em.angle += dt * em.speed * 1.35;
            em.height += dt * 1.35;
            if (em.height > 4.0) em.height = 0.08;
            const r = em.rad * (0.92 + Math.sin(t * 2 + em.angle) * 0.12);
            em.mesh.position.set(Math.cos(em.angle) * r, em.height, Math.sin(em.angle) * r);
            em.mesh.rotation.x += dt * 3.8;
            em.mesh.rotation.y += dt * 4.8;
            em.mesh.scale.setScalar(0.6 + (1 - em.height / 4.0) * 0.55);
          });

          dischargeGroup.visible = false;
          lobbyRocketGroup.visible = false;
          lobbyRocketActive = false;
        } else {
          updateLobbyCharacterPose(rigRef.current, t, 0, 0, 0);
          rigRef.current.root.rotation.y = Math.sin(t * 0.55) * 0.1;
          dischargeGroup.visible = false;
          lobbyRocketGroup.visible = false;
          lobbyRocketActive = false;
          tetherBeam.visible = false;
          trackerRingMat.opacity = 0;
          companionShards.forEach((sh) => {
            sh.visible = false;
          });
        }
      }

      // Drifting clouds
      clouds.forEach((c, idx) => {
        c.position.x += dt * (0.25 + idx * 0.08);
        if (c.position.x > 20) c.position.x = -20;
      });

      try {
        if (!renderer.getContext().isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {
        // Ignore transient WebGL frame errors
      }
    };
    frameId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (isDestroyed || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      isDestroyed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      container.removeEventListener('wheel', handleWheel);

      if (rigRef.current) {
        rigRef.current.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else if (obj.material) obj.material.dispose();
          }
        });
        rigRef.current = null;
      }

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (envTexture) {
        scene.environment = null;
        envTexture.dispose();
      }
      renderer.dispose();
    };
  }, []);

  // Swap live 3D character color or skin without recreating WebGL context
  useEffect(() => {
    const mount = characterMountRef.current;
    if (!mount) return;

    if (rigRef.current) {
      mount.remove(rigRef.current.root);
      rigRef.current.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else if (obj.material) obj.material.dispose();
        }
      });
    }

    const nextRig = createCharacterRig(
      characterColor,
      hasCrown,
      hasPrismSkin,
      hasLegendaryAwp,
      hasLegendaryRifle,
      showcaseWeapon,
      hasLegendaryPistol,
      hasLegendaryShotgun,
      hasLegendaryRocket,
      skinId,
      !showcaseActive
    );
    nextRig.root.scale.setScalar(1.38);
    configureLobbyWeaponPose(nextRig);

    mount.add(nextRig.root);
    rigRef.current = nextRig;
  }, [
    characterColor,
    skinId,
    showcaseActive,
    hasCrown,
    hasPrismSkin,
    hasLegendaryAwp,
    hasLegendaryRifle,
    hasLegendaryPistol,
    hasLegendaryShotgun,
    hasLegendaryRocket,
    showcaseWeapon,
  ]);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 w-full h-full transition-all duration-300 ${
        interactive ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      } ${blurred ? 'blur-[4px] scale-[1.03] brightness-90' : ''}`}
    />
  );
};
