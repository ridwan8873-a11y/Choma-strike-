import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  configureLobbyWeaponPose,
  createCharacterRig,
  updateLobbyCharacterPose,
} from '../game/character';
import { ShopItemDef } from '../game/shopSystem';
import {
  createWeaponModel,
  updateLegendaryAwpAnimation,
  updateLegendaryPistolAnimation,
  updateLegendaryRifleAnimation,
  updateLegendaryRocketAnimation,
  updateLegendaryShotgunAnimation,
} from '../game/weapons';
import { CharacterColor } from '../types/game';

interface ShopPreviewCanvasProps {
  item: ShopItemDef;
  playerColor: CharacterColor;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else if (obj.material) {
        obj.material.dispose();
      }
    }
  });
}

/**
 * Interactive 360-degree 3D WebGL Shop Preview Viewport.
 * Renders actual low-poly 3D character skins or weapons on a glowing pedestal
 * with drag/swipe orbit rotation, idle animation, and Epic/Legendary aura effects.
 */
export const ShopPreviewCanvas: React.FC<ShopPreviewCanvasProps> = ({
  item,
  playerColor,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    const isWeapon = item.category === 'weapons';
    const isEpic = item.rarity === 'epic';
    const isLegendary = item.rarity === 'legendary';

    const pivot = isWeapon
      ? new THREE.Vector3(0, 0.25, 0)
      : new THREE.Vector3(0, 1.05, 0);
    const camera = new THREE.PerspectiveCamera(
      isWeapon ? 34 : 36,
      width / height,
      0.1,
      60
    );
    camera.position.set(0, isWeapon ? 0.65 : 1.55, isWeapon ? 2.85 : 4.25);
    camera.lookAt(pivot);

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isTouch,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Studio RoomEnvironment for crisp highlights on helmets, gold crowns, and weapons
    let envTexture: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.62;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Fallback gracefully
    }

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.78);
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.32);
    keyLight.position.set(4, 7, 6);
    const rimColor = isLegendary ? 0xfacc15 : isEpic ? 0xc084fc : 0x38bdf8;
    const rimLight = new THREE.DirectionalLight(rimColor, 0.72);
    rimLight.position.set(-4, 4, -5);
    scene.add(hemi, keyLight, rimLight);

    // Glowing Pedestal Base (matches Reference 2 circular blue neon pedestal)
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.04, 0);
    scene.add(pedestalGroup);

    const baseGeo = new THREE.CylinderGeometry(1.12, 1.24, 0.14, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      metalness: 0.35,
      roughness: 0.4,
    });
    const topGeo = new THREE.CylinderGeometry(1.02, 1.04, 0.04, 32);
    const pedestalAccentHex = isLegendary
      ? 0xfacc15
      : isEpic
        ? 0xa855f7
        : 0x38bdf8;
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: pedestalAccentHex,
      emissiveIntensity: isLegendary || isEpic ? 0.42 : 0.25,
      roughness: 0.28,
    });
    const ringGeo = new THREE.TorusGeometry(1.08, 0.045, 8, 36);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: pedestalAccentHex,
      transparent: true,
      opacity: isLegendary || isEpic ? 0.95 : 0.85,
    });
    const shadowGeo = new THREE.CircleGeometry(0.75, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.4,
    });

    geometries.push(baseGeo, topGeo, ringGeo, shadowGeo);
    materials.push(baseMat, topMat, ringMat, shadowMat);

    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.05;
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = 0.03;
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.055;
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.058;
    pedestalGroup.add(baseMesh, topMesh, ringMesh, shadowMesh);

    // Optional Epic / Legendary Orbit Aura Shards
    const auraParticles: { mesh: THREE.Mesh; angle: number; height: number; speed: number }[] = [];
    if (isEpic || isLegendary) {
      const shardGeo = new THREE.OctahedronGeometry(0.06, 0);
      const shardMat = new THREE.MeshBasicMaterial({
        color: isLegendary ? 0xfde047 : 0xd8b4fe,
        transparent: true,
        opacity: 0.9,
      });
      geometries.push(shardGeo);
      materials.push(shardMat);
      const count = isLegendary ? 14 : 9;
      for (let i = 0; i < count; i++) {
        const sh = new THREE.Mesh(shardGeo, shardMat);
        scene.add(sh);
        auraParticles.push({
          mesh: sh,
          angle: (i / count) * Math.PI * 2,
          height: 0.25 + (i / count) * 1.9,
          speed: (isLegendary ? 1.5 : 1.1) + (i % 3) * 0.25,
        });
      }
    }

    // Subject Mount for 360° Drag Rotation
    const subjectMount = new THREE.Group();
    scene.add(subjectMount);

    let rig: ReturnType<typeof createCharacterRig> | null = null;
    let weaponMesh: THREE.Group | null = null;

    if (isWeapon) {
      weaponMesh = createWeaponModel(
        item.weaponType || 'rifle',
        item.weaponStyle === 'prism_rifle',
        item.weaponStyle === 'legendary_awp',
        item.weaponStyle === 'legendary_rifle',
        item.weaponStyle === 'legendary_pistol',
        item.weaponStyle === 'legendary_shotgun',
        item.weaponStyle === 'legendary_rocket'
      );
      const scale =
        item.weaponStyle === 'legendary_awp'
          ? 0.96
          : item.weaponStyle === 'legendary_pistol'
            ? 1.75
            : item.weaponStyle === 'legendary_rocket'
              ? 1.08
              : 1.28;
      weaponMesh.scale.setScalar(scale);
      weaponMesh.position.set(0, 0.72, 0);
      weaponMesh.rotation.set(0.08, -Math.PI * 0.34, 0.04);
      subjectMount.add(weaponMesh);
    } else {
      rig = createCharacterRig(
        playerColor,
        item.skinId === 'king',
        item.bundleIncludes?.includes('wep_prism_pulse4') ?? false,
        false,
        false,
        'rifle',
        false,
        false,
        false,
        item.skinId || 'default',
        true
      );
      configureLobbyWeaponPose(rig);
      rig.root.scale.setScalar(1.08);
      subjectMount.add(rig.root);
    }

    // 360° Drag / Swipe Orbit State
    let targetYaw = isWeapon ? 0.12 : 0.24;
    let yawVelocity = 0;
    let activePointerId: number | null = null;
    let lastX = 0;
    let lastMoveTime = performance.now();

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastMoveTime = performance.now();
      yawVelocity = 0;
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dtMove = Math.max(0.008, (now - lastMoveTime) / 1000);
      lastX = e.clientX;
      lastMoveTime = now;

      const dYaw = dx * 0.012;
      targetYaw += dYaw;
      yawVelocity = Math.max(-10, Math.min(10, dYaw / dtMove));
    };

    const onPointerEnd = (e: PointerEvent) => {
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

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);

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

      if (activePointerId === null) {
        if (Math.abs(yawVelocity) > 0.005) {
          targetYaw += yawVelocity * dt;
          yawVelocity *= Math.pow(0.04, dt);
        } else if (isWeapon) {
          targetYaw += dt * 0.35;
        }
      }

      subjectMount.rotation.y = targetYaw;

      if (rig) {
        updateLobbyCharacterPose(rig, t, 0, 0, 0, 'rifle');
      }
      if (weaponMesh) {
        weaponMesh.position.y = 0.72 + Math.sin(t * 2.4) * 0.05;
        if (item.weaponStyle === 'legendary_awp') {
          updateLegendaryAwpAnimation(weaponMesh, t, dt, 0.45, 0, false);
        } else if (item.weaponStyle === 'legendary_rifle') {
          updateLegendaryRifleAnimation(weaponMesh, t, dt, 0.45, 0, false);
        } else if (item.weaponStyle === 'legendary_pistol') {
          updateLegendaryPistolAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        } else if (item.weaponStyle === 'legendary_shotgun') {
          updateLegendaryShotgunAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        } else if (item.weaponStyle === 'legendary_rocket') {
          updateLegendaryRocketAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        }
      }

      if (auraParticles.length > 0) {
        const pulse = 0.85 + Math.sin(t * 3.2) * 0.15;
        ringMesh.scale.setScalar(pulse * 0.1 + 0.94);
        auraParticles.forEach((p) => {
          p.angle += dt * p.speed;
          p.height += dt * 0.85;
          if (p.height > 2.25) p.height = 0.2;
          const r = 0.92 + Math.sin(t * 2 + p.angle) * 0.1;
          p.mesh.position.set(Math.cos(p.angle) * r, p.height, Math.sin(p.angle) * r);
          p.mesh.rotation.x += dt * 3;
          p.mesh.rotation.y += dt * 4;
          p.mesh.scale.setScalar(0.6 + (1 - p.height / 2.25) * 0.6);
        });
      }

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
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      if (rig) disposeObjectTree(rig.root);
      if (weaponMesh) disposeObjectTree(weaponMesh);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (envTexture) {
        scene.environment = null;
        envTexture.dispose();
      }
      renderer.dispose();
    };
  }, [item, playerColor]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
    />
  );
};
