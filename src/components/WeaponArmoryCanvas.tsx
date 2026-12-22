import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createWeaponModel,
  updateLegendaryAwpAnimation,
  updateLegendaryPistolAnimation,
  updateLegendaryRifleAnimation,
  updateLegendaryRocketAnimation,
  updateLegendaryShotgunAnimation,
} from '../game/weapons';
import { WeaponSkinDef } from '../game/weaponArmoryData';
import { WeaponType } from '../types/game';

interface WeaponArmoryCanvasProps {
  weaponType: WeaponType;
  skin: WeaponSkinDef;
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

export const WeaponArmoryCanvas: React.FC<WeaponArmoryCanvasProps> = ({
  weaponType,
  skin,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    const isEpic = skin.rarity === 'epic';
    const isLegendary = skin.rarity === 'legendary';

    const pivot = new THREE.Vector3(0, 0.34, 0);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0, 0.72, 2.75);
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
    renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    let envTexture: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.65;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Ignore if PMREM not supported
    }

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.38);
    keyLight.position.set(4, 7, 6);
    const rimColor = isLegendary ? 0xfacc15 : isEpic ? 0xc084fc : 0x38bdf8;
    const rimLight = new THREE.DirectionalLight(rimColor, 0.85);
    rimLight.position.set(-4, 4, -5);
    scene.add(hemi, keyLight, rimLight);

    // Circular Glowing Armory Pedestal
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.28, 0);
    scene.add(pedestalGroup);

    const baseGeo = new THREE.CylinderGeometry(1.08, 1.2, 0.14, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f2554,
      metalness: 0.4,
      roughness: 0.35,
    });
    const topGeo = new THREE.CylinderGeometry(0.98, 1.0, 0.04, 32);
    const accentHex = isLegendary ? 0xfacc15 : isEpic ? 0xa855f7 : 0x38bdf8;
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: accentHex,
      emissiveIntensity: isLegendary || isEpic ? 0.45 : 0.28,
      roughness: 0.25,
    });
    const ringGeo = new THREE.TorusGeometry(1.03, 0.04, 8, 36);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.9,
    });
    const shadowGeo = new THREE.CircleGeometry(0.8, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.42,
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

    const auraParticles: { mesh: THREE.Mesh; angle: number; height: number; speed: number }[] = [];
    if (isEpic || isLegendary) {
      const shardGeo = new THREE.OctahedronGeometry(0.05, 0);
      const shardMat = new THREE.MeshBasicMaterial({
        color: isLegendary ? 0xfde047 : 0xd8b4fe,
        transparent: true,
        opacity: 0.88,
      });
      geometries.push(shardGeo);
      materials.push(shardMat);
      const count = isLegendary ? 12 : 8;
      for (let i = 0; i < count; i++) {
        const sh = new THREE.Mesh(shardGeo, shardMat);
        scene.add(sh);
        auraParticles.push({
          mesh: sh,
          angle: (i / count) * Math.PI * 2,
          height: 0.0 + (i / count) * 1.15,
          speed: (isLegendary ? 1.5 : 1.1) + (i % 3) * 0.22,
        });
      }
    }

    const subjectMount = new THREE.Group();
    scene.add(subjectMount);

    const isPrism = skin.style === 'prism' && weaponType === 'rifle';
    const isLeg = skin.style === 'legendary';

    const weaponMesh = createWeaponModel(
      weaponType,
      isPrism,
      isLeg && weaponType === 'sniper',
      isLeg && weaponType === 'rifle',
      isLeg && weaponType === 'pistol',
      isLeg && weaponType === 'shotgun',
      isLeg && weaponType === 'rocket'
    );

    const targetScale =
      weaponType === 'sniper'
        ? 0.96
        : weaponType === 'pistol'
          ? 1.72
          : weaponType === 'rocket'
            ? 1.06
            : 1.26;

    weaponMesh.scale.setScalar(targetScale * 0.72);
    weaponMesh.position.set(0, 0.44, 0);
    weaponMesh.rotation.set(0.06, -Math.PI * 0.36, 0.03);
    subjectMount.add(weaponMesh);

    let targetYaw = 0.2;
    let targetPitch = 0.04;
    let yawVelocity = 0;
    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastMoveTime = performance.now();

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      lastMoveTime = performance.now();
      yawVelocity = 0;
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dtMove = Math.max(0.008, (now - lastMoveTime) / 1000);
      lastX = e.clientX;
      lastY = e.clientY;
      lastMoveTime = now;

      const dYaw = dx * 0.013;
      targetYaw += dYaw;
      targetPitch = Math.max(-0.42, Math.min(0.42, targetPitch + dy * 0.007));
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
    let popProgress = 0;

    const animate = (now: number) => {
      if (isDestroyed) return;
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      t += dt;

      if (popProgress < 1) {
        popProgress = Math.min(1, popProgress + dt * 3.4);
        const eased = 1 - Math.pow(1 - popProgress, 3);
        weaponMesh.scale.setScalar(targetScale * (0.72 + 0.28 * eased));
      }

      if (activePointerId === null) {
        if (Math.abs(yawVelocity) > 0.005) {
          targetYaw += yawVelocity * dt;
          yawVelocity *= Math.pow(0.04, dt);
        } else {
          targetYaw += dt * 0.38;
        }
        targetPitch *= Math.pow(0.25, dt);
      }

      subjectMount.rotation.y = targetYaw;
      subjectMount.rotation.x = targetPitch;

      weaponMesh.position.y = 0.44 + Math.sin(t * 2.3) * 0.045;

      if (isLeg) {
        if (weaponType === 'sniper') {
          updateLegendaryAwpAnimation(weaponMesh, t, dt, 0.45, 0, false);
        } else if (weaponType === 'rifle') {
          updateLegendaryRifleAnimation(weaponMesh, t, dt, 0.45, 0, false);
        } else if (weaponType === 'pistol') {
          updateLegendaryPistolAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        } else if (weaponType === 'shotgun') {
          updateLegendaryShotgunAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        } else if (weaponType === 'rocket') {
          updateLegendaryRocketAnimation(weaponMesh, t, dt, 0.45, 0, false, 0);
        }
      }

      if (auraParticles.length > 0) {
        const pulse = 0.88 + Math.sin(t * 3.1) * 0.12;
        ringMesh.scale.setScalar(pulse * 0.08 + 0.95);
        auraParticles.forEach((p) => {
          p.angle += dt * p.speed;
          p.height += dt * 0.72;
          if (p.height > 1.25) p.height = -0.1;
          const r = 0.88 + Math.sin(t * 2 + p.angle) * 0.08;
          p.mesh.position.set(Math.cos(p.angle) * r, p.height, Math.sin(p.angle) * r);
          p.mesh.rotation.x += dt * 2.8;
          p.mesh.rotation.y += dt * 3.6;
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

      disposeObjectTree(weaponMesh);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (envTexture) {
        scene.environment = null;
        envTexture.dispose();
      }
      renderer.dispose();
    };
  }, [weaponType, skin.id, skin.rarity, skin.style]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
    />
  );
};
