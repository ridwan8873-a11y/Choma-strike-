import * as THREE from 'three';

export interface PlaneRoute {
  start: THREE.Vector3;
  end: THREE.Vector3;
  direction: THREE.Vector3;
  yaw: number;
  duration: number;
}

/**
 * Low-poly colorful military cargo airplane + parachute canopy builders for Battle Royale drop phase.
 */
export class BattleRoyaleDropPlane {
  public group: THREE.Group;
  public route: PlaneRoute;
  public progress = 0; // 0..1
  public position = new THREE.Vector3();
  public active = true;

  private propellers: THREE.Object3D[] = [];
  private disposedMats: THREE.Material[] = [];
  private disposedGeos: THREE.BufferGeometry[] = [];

  constructor(private scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'br_drop_plane';
    this.route = this.generateRandomRoute();
    this.buildAirplaneMesh();
    this.position.copy(this.route.start);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.route.yaw;
    this.scene.add(this.group);
  }

  private generateRandomRoute(): PlaneRoute {
    // Random diagonal or straight flight crossing over Chroma Island at altitude y = 76
    const angle = Math.random() * Math.PI * 2;
    const dist = 128;
    const offset = (Math.random() - 0.5) * 32;
    const perpX = -Math.sin(angle);
    const perpZ = Math.cos(angle);
    const start = new THREE.Vector3(
      Math.cos(angle) * dist + perpX * offset,
      76,
      Math.sin(angle) * dist + perpZ * offset
    );
    const end = new THREE.Vector3(
      -Math.cos(angle) * dist + perpX * offset,
      76,
      -Math.sin(angle) * dist + perpZ * offset
    );
    const direction = end.clone().sub(start).normalize();
    // Forward of mesh points along -Z
    const yaw = Math.atan2(-direction.x, -direction.z);
    return {
      start,
      end,
      direction,
      yaw,
      duration: 24, // 24s full flight crossing
    };
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposedMats.push(m);
    return m;
  }

  private buildAirplaneMesh(): void {
    const bodyMat = this.trackMat(new THREE.MeshLambertMaterial({ color: 0x1d4ed8, flatShading: true }));
    const stripeMat = this.trackMat(new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true }));
    const darkMat = this.trackMat(new THREE.MeshLambertMaterial({ color: 0x0f172a, flatShading: true }));
    const glassMat = this.trackMat(new THREE.MeshLambertMaterial({ color: 0x38bdf8, flatShading: true }));
    const redLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const greenLightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    const rampMat = this.trackMat(new THREE.MeshLambertMaterial({ color: 0x334155, flatShading: true }));

    // Fuselage (length along Z, nose toward -Z)
    const fuselage = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 4.4, 20)), bodyMat);
    this.group.add(fuselage);

    // Nose cone
    const nose = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 3.0, 4.0)), bodyMat);
    nose.position.set(0, -0.4, -11.6);
    this.group.add(nose);

    // Cockpit visor
    const cockpit = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 1.3, 2.2)), glassMat);
    cockpit.position.set(0, 1.25, -10.1);
    this.group.add(cockpit);

    // Yellow racing stripe along fuselage
    const stripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.35, 0.7, 19.6)), stripeMat);
    stripe.position.set(0, 0.4, 0);
    this.group.add(stripe);

    // Open rear cargo jump ramp
    const ramp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.35, 4.6)), rampMat);
    ramp.position.set(0, -2.1, 11.4);
    ramp.rotation.x = 0.45;
    this.group.add(ramp);

    // High main wings
    const wings = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 0.75, 5.2)), bodyMat);
    wings.position.set(0, 2.1, -1.0);
    this.group.add(wings);

    const wingTipStripeL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.5, 0.82, 5.3)), stripeMat);
    wingTipStripeL.position.set(-12.5, 2.1, -1.0);
    this.group.add(wingTipStripeL);

    const wingTipStripeR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.5, 0.82, 5.3)), stripeMat);
    wingTipStripeR.position.set(12.5, 2.1, -1.0);
    this.group.add(wingTipStripeR);

    // Wingtip nav beacons
    const navL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 0.6, 0.6)), redLightMat);
    navL.position.set(-14.1, 2.2, -1.0);
    this.group.add(navL);

    const navR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 0.6, 0.6)), greenLightMat);
    navR.position.set(14.1, 2.2, -1.0);
    this.group.add(navR);

    // Tail stabilizer & tall vertical fin
    const tailH = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.5, 0.55, 3.0)), bodyMat);
    tailH.position.set(0, 1.5, 9.2);
    this.group.add(tailH);

    const tailV = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.7, 5.8, 4.2)), stripeMat);
    tailV.position.set(0, 4.4, 9.0);
    this.group.add(tailV);

    // Twin engine pods + spinning propellers
    const engineXs = [-7.2, 7.2];
    for (const ex of engineXs) {
      const pod = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 1.8, 4.4)), darkMat);
      pod.position.set(ex, 1.15, -2.1);
      this.group.add(pod);

      const propHub = new THREE.Group();
      propHub.position.set(ex, 1.15, -4.5);
      const blade1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.6, 0.35, 0.16)), stripeMat);
      const blade2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 4.6, 0.16)), stripeMat);
      propHub.add(blade1, blade2);
      this.group.add(propHub);
      this.propellers.push(propHub);
    }
  }

  public update(delta: number): void {
    if (!this.active) return;
    this.progress = Math.min(1, this.progress + delta / this.route.duration);
    this.position.lerpVectors(this.route.start, this.route.end, this.progress);
    // Gentle aerial bobbing
    this.group.position.set(
      this.position.x,
      this.position.y + Math.sin(this.progress * Math.PI * 10) * 0.45,
      this.position.z
    );
    // Spin propellers fast
    for (const p of this.propellers) {
      p.rotation.z += delta * 28;
    }
    if (this.progress >= 1) {
      this.active = false;
      this.group.visible = false;
    }
  }

  public getMinimapInfo() {
    return {
      startX: this.route.start.x,
      startZ: this.route.start.z,
      endX: this.route.end.x,
      endZ: this.route.end.z,
      currentX: this.position.x,
      currentZ: this.position.z,
      yaw: this.route.yaw,
    };
  }

  public dispose(): void {
    this.scene.remove(this.group);
    this.disposedGeos.forEach((g) => g.dispose());
    this.disposedMats.forEach((m) => m.dispose());
    this.disposedGeos = [];
    this.disposedMats = [];
    this.propellers = [];
  }
}

/**
 * Creates a vibrant low-poly parachute canopy mesh to mount above skydiving player or bots.
 */
export function createParachuteCanopy(colorHex: number = 0xfacc15): THREE.Group {
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'br_parachute_canopy';

  const mainMat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
  const accentMat = new THREE.MeshLambertMaterial({ color: 0x0ea5e9, flatShading: true });
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Segmented low-poly arch canopy
  const center = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 2.8), mainMat);
  center.position.y = 3.6;
  canopyGroup.add(center);

  const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.32, 2.6), accentMat);
  leftPanel.position.set(-2.1, 3.2, 0);
  leftPanel.rotation.z = 0.38;
  canopyGroup.add(leftPanel);

  const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.32, 2.6), accentMat);
  rightPanel.position.set(2.1, 3.2, 0);
  rightPanel.rotation.z = -0.38;
  canopyGroup.add(rightPanel);

  // 4 suspension lines
  const corners: [number, number][] = [
    [-2.7, -1.0],
    [-2.7, 1.0],
    [2.7, -1.0],
    [2.7, 1.0],
  ];
  for (const [cx, cz] of corners) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.06), ropeMat);
    line.position.set(cx * 0.55, 2.1, cz * 0.45);
    line.rotation.z = cx > 0 ? 0.52 : -0.52;
    canopyGroup.add(line);
  }

  return canopyGroup;
}

export function disposeParachuteCanopy(group: THREE.Group): void {
  const mats = new Set<THREE.Material>();
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => mats.add(m));
      else if (child.material) mats.add(child.material);
    }
  });
  mats.forEach((m) => m.dispose());
}
