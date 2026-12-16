import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  configureLobbyWeaponPose,
  createCharacterRig,
  updateLobbyCharacterPose,
} from '../game/character';
import { CharacterColor } from '../types/game';

interface Lobby3DBackgroundProps {
  characterColor: CharacterColor;
  blurred?: boolean;
  interactive?: boolean;
  hasCrown?: boolean;
  hasPrismSkin?: boolean;
}

/**
 * Interactive low-poly flat-shaded 3D arena showcase for Lobby & menu backgrounds.
 * Supports 360-degree touch & mouse orbit with smooth inertia around the character.
 */
export const Lobby3DBackground: React.FC<Lobby3DBackgroundProps> = ({
  characterColor,
  blurred = false,
  interactive = false,
  hasCrown = false,
  hasPrismSkin = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ReturnType<typeof createCharacterRig> | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const characterMountRef = useRef<THREE.Group | null>(null);
  const interactiveRef = useRef<boolean>(interactive);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2e9afe);
    scene.fog = new THREE.Fog(0x2e9afe, 36, 120);
    sceneRef.current = scene;

    const pivot = new THREE.Vector3(0.1, 1.35, 0.6);
    let orbitRadius = 6.27;
    let orbitYaw = 0.016;
    let orbitPitch = 0.144;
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
    renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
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

    // Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x64748b, 0.98);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.05);
    dir.position.set(8, 16, 10);
    scene.add(dir);
    const backRim = new THREE.DirectionalLight(0xbae6fd, 0.45);
    backRim.position.set(-8, 10, -12);
    scene.add(backRim);

    // Arena floor (centered cleanly around showcase pivot for 360-degree view)
    addBox(0, -0.5, 0, 100, 1, 100, 0x94a3c4);
    addBox(0, 0.01, 0, 32, 0.04, 32, 0x9ca9cb);

    // Subtle circular showcase plinth beneath character
    const plinthGeo = new THREE.CylinderGeometry(1.75, 1.95, 0.08, 16);
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x64748b, flatShading: true });
    geometries.push(plinthGeo);
    materials.push(plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0.1, 0.02, 0.6);
    scene.add(plinth);

    // === 360-DEGREE PERIMETER ARENA BUILDINGS (outside 8.5m orbit clear zone) ===
    // Front-left crimson building
    addBox(-11.4, 3.1, -1.5, 5.2, 6.2, 9.0, 0xef4444, 0.08);
    addBox(-8.9, 3.5, -1.1, 0.4, 1.6, 2.4, 0x991b1b, 0.08);
    addBox(-8.9, 3.5, 2.2, 0.4, 1.6, 1.8, 0x991b1b, 0.08);

    // Mid-front yellow tower & blue pillar bridge
    addBox(-5.2, 2.6, -13.2, 4.8, 5.2, 4.8, 0xfbbf24);
    addBox(-2.6, 2.4, -12.4, 0.9, 4.8, 0.9, 0x2563eb);
    addBox(0.6, 3.3, -14.2, 8.0, 0.75, 2.4, 0x60a5fa);

    // Front-right warm-yellow tower, cobalt wall & green cover
    addBox(7.2, 2.7, -9.2, 5.8, 5.4, 5.0, 0xf59e0b);
    addBox(7.2, 3.2, -6.65, 1.8, 1.2, 0.25, 0x78350f);
    addBox(11.4, 1.7, -2.0, 6.2, 3.4, 5.2, 0x2563eb, -0.08);
    addBox(6.4, 1.0, -5.8, 2.8, 2.0, 1.6, 0x22c55e);

    // Backside (+Z) vibrant arena structures so full 360 rotation looks complete!
    addBox(8.8, 2.6, 11.8, 5.4, 5.2, 4.8, 0x06b6d4, 0.14);
    addBox(8.8, 5.4, 11.8, 3.6, 0.7, 3.2, 0xfacc15, 0.14);
    addBox(-8.6, 2.3, 11.4, 5.6, 4.6, 4.6, 0x2563eb, -0.12);
    addBox(-8.6, 2.9, 9.0, 2.0, 1.2, 0.25, 0x1e3a8a, -0.12);
    addBox(0.2, 1.4, 13.8, 7.6, 2.8, 2.4, 0xf43f5e);
    addBox(-3.6, 1.1, 10.6, 2.4, 2.2, 1.5, 0x22c55e, 0.22);

    // Wooden supply crates distributed around the arena
    const addCrate = (cx: number, cz: number, rotY: number) => {
      addBox(cx, 0.65, cz, 1.3, 1.3, 1.3, 0xd99b52, rotY);
      addBox(cx, 0.65, cz, 1.36, 0.18, 1.36, 0xb47b38, rotY);
    };
    addCrate(-4.8, -1.6, 0.14);
    addCrate(4.9, -1.4, -0.18);
    addCrate(-5.2, 7.6, 0.3);
    addCrate(5.1, 8.0, -0.25);

    // Ground shadow disc beneath character
    const shadowGeo = new THREE.CircleGeometry(0.95, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.42,
    });
    geometries.push(shadowGeo);
    materials.push(shadowMat);
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.set(0.1, 0.065, 0.6);
    scene.add(shadowDisc);

    // Fluffy low-poly white clouds in all sky directions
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
    buildCloud(-2.4, 5.5, -14, 1.15);
    buildCloud(7.6, 6.4, -20, 0.95);
    buildCloud(-10.5, 6.8, -22, 0.85);
    buildCloud(3.5, 6.0, 17, 1.05);
    buildCloud(-8.0, 6.5, 20, 0.9);

    // Character Showcase Mount
    const mount = new THREE.Group();
    mount.position.set(0.1, 0.06, 0.6);
    mount.rotation.y = 0.15;
    scene.add(mount);
    characterMountRef.current = mount;

    const rig = createCharacterRig(characterColor, hasCrown, hasPrismSkin);
    rig.root.scale.setScalar(1.38);
    configureLobbyWeaponPose(rig);

    mount.add(rig.root);
    rigRef.current = rig;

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

      // Gentle idle breathing & sideways two-handed rifle presentation
      if (rigRef.current) {
        updateLobbyCharacterPose(rigRef.current, t);
        rigRef.current.root.rotation.y = Math.sin(t * 0.55) * 0.1;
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

    const nextRig = createCharacterRig(characterColor, hasCrown, hasPrismSkin);
    nextRig.root.scale.setScalar(1.38);
    configureLobbyWeaponPose(nextRig);

    mount.add(nextRig.root);
    rigRef.current = nextRig;
  }, [characterColor, hasCrown, hasPrismSkin]);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 w-full h-full transition-all duration-300 ${
        interactive ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      } ${blurred ? 'blur-[4px] scale-[1.03] brightness-90' : ''}`}
    />
  );
};
