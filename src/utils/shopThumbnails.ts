import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  configureLobbyWeaponPose,
  createCharacterRig,
  updateLobbyCharacterPose,
} from '../game/character';
import { SHOP_ITEMS, ShopItemDef } from '../game/shopSystem';
import { createWeaponModel } from '../game/weapons';
import { CharacterColor } from '../types/game';

const thumbnailCache = new Map<string, string>();
let isBaking = false;

function disposeHierarchy(root: THREE.Object3D): void {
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
 * Generates crisp 3D studio-lit PNG dataURL thumbnails for all Shop items
 * using a SINGLE shared offscreen WebGLRenderer that immediately disposes itself.
 * Zero persistent extra WebGL contexts, zero FPS impact on mobile/Android!
 */
export function bakeShopThumbnails(
  playerColor: CharacterColor = 'red'
): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof document === 'undefined') return result;

  // Return cached immediately if all items exist for this color
  const cachePrefix = `${playerColor}::`;
  let allCached = true;
  for (const item of SHOP_ITEMS) {
    const key = cachePrefix + item.id;
    const hit = thumbnailCache.get(key);
    if (hit) {
      result[item.id] = hit;
    } else {
      allCached = false;
    }
  }
  if (allCached || isBaking) return result;

  isBaking = true;
  try {
    const size = 220;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);

    for (const item of SHOP_ITEMS) {
      const cacheKey = cachePrefix + item.id;
      if (thumbnailCache.has(cacheKey)) {
        result[item.id] = thumbnailCache.get(cacheKey)!;
        continue;
      }

      const subject = buildShopSubjectMesh(item, playerColor);
      scene.add(subject);

      if (item.category === 'weapons') {
        camera.position.set(0.35, 0.42, 2.35);
        camera.lookAt(0, 0.06, 0);
      } else {
        camera.position.set(0.28, 1.48, 4.1);
        camera.lookAt(0, 1.06, 0);
      }

      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      thumbnailCache.set(cacheKey, url);
      result[item.id] = url;

      scene.remove(subject);
      disposeHierarchy(subject);
    }

    scene.environment = null;
    envTex.dispose();
    renderer.dispose();
  } catch {
    // Graceful fallback to styled cards if software WebGL refuses offscreen context
  } finally {
    isBaking = false;
  }

  return result;
}

export function buildShopSubjectMesh(
  item: ShopItemDef,
  playerColor: CharacterColor = 'red'
): THREE.Group {
  if (item.category === 'weapons') {
    const group = new THREE.Group();
    const wep = createWeaponModel(
      item.weaponType || 'rifle',
      item.weaponStyle === 'prism_rifle',
      item.weaponStyle === 'legendary_awp',
      item.weaponStyle === 'legendary_rifle',
      item.weaponStyle === 'legendary_pistol',
      item.weaponStyle === 'legendary_shotgun',
      item.weaponStyle === 'legendary_rocket'
    );
    wep.rotation.set(0.08, -Math.PI * 0.34, 0.06);
    const scale =
      item.weaponStyle === 'legendary_awp'
        ? 0.92
        : item.weaponStyle === 'legendary_pistol'
          ? 1.75
          : item.weaponStyle === 'legendary_rocket'
            ? 1.05
            : 1.25;
    wep.scale.setScalar(scale);
    group.add(wep);
    return group;
  }

  const rig = createCharacterRig(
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
  updateLobbyCharacterPose(rig, 0.4, 0, 0, 0);
  rig.root.rotation.y = 0.22;
  rig.root.scale.setScalar(1.08);
  return rig.root;
}
