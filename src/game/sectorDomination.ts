import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import {
  DominationTeam,
  MapSectorConfig,
  SectorDominationState,
  SectorHUDInfo,
  SectorId,
  SectorNotification,
  SectorOwner,
  SectorPlacement,
  SectorStatus,
} from '../types/game';

interface SectorVisual {
  placement: SectorPlacement;
  group: THREE.Group;
  floorDisc: THREE.Mesh;
  floorMat: THREE.MeshBasicMaterial;
  borderRing: THREE.Mesh;
  borderMat: THREE.MeshBasicMaterial;
  progressDisc: THREE.Mesh;
  progressMat: THREE.MeshBasicMaterial;
  alarmRing: THREE.Mesh;
  alarmMat: THREE.MeshBasicMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  diamondMesh: THREE.Mesh;
  diamondMat: THREE.MeshLambertMaterial;
  pillarMat: THREE.MeshLambertMaterial;
  markerSprite: THREE.Sprite;
  markerMat: THREE.SpriteMaterial;
  shockwaveRing: THREE.Mesh;
  shockwaveMat: THREE.MeshBasicMaterial;
  shockwaveLife: number;
  colorBlend: number; // 0 = Blue (Defenders), 1 = Red (Invaders)
}

interface SectorInternal {
  id: SectorId;
  name: string;
  position: THREE.Vector3;
  radius: number;
  markerHeight: number;
  owner: SectorOwner;
  status: SectorStatus;
  captureProgress: number; // 0..100
  holdTimer: number; // 30s -> 0s
  holdDuration: number;
  invadersInZone: number;
  defendersInZone: number;
  visual: SectorVisual;
}

const BLUE_COLOR = new THREE.Color(0x2563eb);
const RED_COLOR = new THREE.Color(0xef4444);
const CONTESTED_COLOR = new THREE.Color(0xf59e0b);
const ALARM_COLOR = new THREE.Color(0xff2e4c);

export const SECTOR_ROUND_DURATION = 180; // 3 minutes
export const SECTOR_PREP_DURATION = 10; // 10 seconds prep
export const SECTOR_HOLD_DURATION = 30; // 30 seconds hold

export class SectorDominationManager {
  private scene: THREE.Scene;
  private config: MapSectorConfig;
  private playerTeam: DominationTeam;

  private sectors: SectorInternal[] = [];
  private baseBeaconsGroup: THREE.Group = new THREE.Group();
  private sharedGeometries: THREE.BufferGeometry[] = [];
  private sharedMaterials: THREE.Material[] = [];
  private sharedTextures: THREE.Texture[] = [];

  // Round & Score State
  private roundNumber: number = 1;
  private roundScores = { invaders: 0, defenders: 0 };
  private phase: 'prep' | 'active' | 'round_end' = 'prep';
  private prepTimeRemaining: number = SECTOR_PREP_DURATION;
  private roundTimeRemaining: number = SECTOR_ROUND_DURATION;
  private roundWinner: DominationTeam | null = null;
  private roundEndReason: string = '';

  // Notification & Audio throttling
  private notification: SectorNotification | null = null;
  private notificationTimer: number = 0;
  private alarmCooldown: number = 0;
  private elapsed: number = 0;
  private lastUiSyncTime: number = 0;

  constructor(
    scene: THREE.Scene,
    config: MapSectorConfig,
    playerTeam: DominationTeam
  ) {
    this.scene = scene;
    this.config = config;
    this.playerTeam = playerTeam;

    this.buildBaseBeacons();
    this.buildSectors();
    this.resetRound(true);
  }

  public getPlayerTeam(): DominationTeam {
    return this.playerTeam;
  }

  public isPrepPhase(): boolean {
    return this.phase === 'prep';
  }

  public isRoundOver(): boolean {
    return this.phase === 'round_end';
  }

  public getPhase(): 'prep' | 'active' | 'round_end' {
    return this.phase;
  }

  public getSectorsSnapshot(): SectorHUDInfo[] {
    return this.sectors.map((s) => ({
      id: s.id,
      name: s.name,
      owner: s.owner,
      status: s.status,
      captureProgress: Math.round(s.captureProgress),
      holdTimer: Math.max(0, Number(s.holdTimer.toFixed(1))),
      holdDuration: s.holdDuration,
      invadersInZone: s.invadersInZone,
      defendersInZone: s.defendersInZone,
      position: [s.position.x, s.position.y, s.position.z],
      radius: s.radius,
    }));
  }

  public getState(): SectorDominationState {
    return {
      roundNumber: this.roundNumber,
      roundScores: { ...this.roundScores },
      phase: this.phase,
      prepTimeRemaining: Math.max(0, Math.ceil(this.prepTimeRemaining)),
      roundTimeRemaining: Math.max(0, Math.ceil(this.roundTimeRemaining)),
      playerTeam: this.playerTeam,
      sectors: this.getSectorsSnapshot(),
      notification: this.notification,
      roundWinner: this.roundWinner,
      roundEndReason: this.roundEndReason,
    };
  }

  /**
   * Create crisp low-poly sprite label for SECTOR A / SECTOR B above buildings
   */
  private createSectorBadgeTexture(sectorId: SectorId): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 256, 128);

    // Outer hexagonal / angled tactical plate
    ctx.fillStyle = 'rgba(12, 16, 28, 0.9)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(14, 16, 228, 96, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OBJECTIVE', 128, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px monospace';
    ctx.fillText(`SECTOR ${sectorId}`, 128, 92);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this.sharedTextures.push(tex);
    return tex;
  }

  private buildBaseBeacons(): void {
    const postGeo = new THREE.BoxGeometry(0.45, 3.6, 0.45);
    const barGeo = new THREE.BoxGeometry(4.2, 0.45, 0.45);
    this.sharedGeometries.push(postGeo, barGeo);

    const redMat = new THREE.MeshLambertMaterial({ color: 0xef4444, flatShading: true });
    const blueMat = new THREE.MeshLambertMaterial({ color: 0x2563eb, flatShading: true });
    this.sharedMaterials.push(redMat, blueMat);

    const placeGate = (pos: [number, number, number], mat: THREE.MeshLambertMaterial) => {
      const gate = new THREE.Group();
      gate.position.set(pos[0], pos[1], pos[2]);
      const p1 = new THREE.Mesh(postGeo, mat);
      p1.position.set(-1.9, 1.8, 0);
      const p2 = new THREE.Mesh(postGeo, mat);
      p2.position.set(1.9, 1.8, 0);
      const top = new THREE.Mesh(barGeo, mat);
      top.position.set(0, 3.7, 0);
      gate.add(p1, p2, top);
      this.baseBeaconsGroup.add(gate);
    };

    if (this.config.invadersSpawns[2]) {
      placeGate(this.config.invadersSpawns[2], redMat);
    }
    if (this.config.defendersSpawns[2]) {
      placeGate(this.config.defendersSpawns[2], blueMat);
    }

    this.scene.add(this.baseBeaconsGroup);
  }

  private buildSectors(): void {
    const pillarGeo = new THREE.BoxGeometry(0.28, 0.9, 0.28);
    const diamondGeo = new THREE.OctahedronGeometry(0.95, 0);
    this.sharedGeometries.push(pillarGeo, diamondGeo);

    this.config.sectors.forEach((placement) => {
      const group = new THREE.Group();
      group.position.set(placement.position[0], placement.position[1], placement.position[2]);

      const r = placement.radius;

      // 1. Floor Hologram Disc
      const floorGeo = new THREE.CircleGeometry(r, 24);
      floorGeo.rotateX(-Math.PI / 2);
      this.sharedGeometries.push(floorGeo);
      const floorMat = new THREE.MeshBasicMaterial({
        color: BLUE_COLOR.clone(),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const floorDisc = new THREE.Mesh(floorGeo, floorMat);
      floorDisc.position.y = 0.03;

      // 2. Capture Progress Radial Fill Disc
      const progGeo = new THREE.CircleGeometry(r - 0.35, 24);
      progGeo.rotateX(-Math.PI / 2);
      this.sharedGeometries.push(progGeo);
      const progressMat = new THREE.MeshBasicMaterial({
        color: RED_COLOR.clone(),
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const progressDisc = new THREE.Mesh(progGeo, progressMat);
      progressDisc.position.y = 0.045;
      progressDisc.scale.set(0.01, 1, 0.01);

      // 3. Objective Perimeter Boundary Ring
      const borderGeo = new THREE.RingGeometry(r - 0.28, r, 24);
      borderGeo.rotateX(-Math.PI / 2);
      this.sharedGeometries.push(borderGeo);
      const borderMat = new THREE.MeshBasicMaterial({
        color: BLUE_COLOR.clone(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      const borderRing = new THREE.Mesh(borderGeo, borderMat);
      borderRing.position.y = 0.06;

      // 4. Outer Warning / Under-Attack Alarm Ring
      const alarmGeo = new THREE.RingGeometry(r + 0.15, r + 0.55, 24);
      alarmGeo.rotateX(-Math.PI / 2);
      this.sharedGeometries.push(alarmGeo);
      const alarmMat = new THREE.MeshBasicMaterial({
        color: ALARM_COLOR.clone(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
      });
      const alarmRing = new THREE.Mesh(alarmGeo, alarmMat);
      alarmRing.position.y = 0.07;

      // 5. Capture Shockwave Ring
      const shockGeo = new THREE.RingGeometry(r * 0.4, r * 0.6, 24);
      shockGeo.rotateX(-Math.PI / 2);
      this.sharedGeometries.push(shockGeo);
      const shockwaveMat = new THREE.MeshBasicMaterial({
        color: RED_COLOR.clone(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const shockwaveRing = new THREE.Mesh(shockGeo, shockwaveMat);
      shockwaveRing.position.y = 0.25;
      shockwaveRing.visible = false;

      // 6. 8 Low-Poly Corner Boundary Pillars
      const pillarMat = new THREE.MeshLambertMaterial({
        color: BLUE_COLOR.clone(),
        flatShading: true,
      });
      const pillarCount = 8;
      for (let i = 0; i < pillarCount; i++) {
        const ang = (i / pillarCount) * Math.PI * 2;
        const p = new THREE.Mesh(pillarGeo, pillarMat);
        p.position.set(Math.cos(ang) * r, 0.45, Math.sin(ang) * r);
        group.add(p);
      }

      // 7. Vertical Hologram Pillar rising above building
      const beamH = placement.markerHeight;
      const beamGeo = new THREE.CylinderGeometry(0.18, 0.42, beamH, 10, 1, true);
      this.sharedGeometries.push(beamGeo);
      const beamMat = new THREE.MeshBasicMaterial({
        color: BLUE_COLOR.clone(),
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.y = beamH * 0.5;

      // 8. Floating Rotating Geometric Marker Crystal above Building
      const diamondMat = new THREE.MeshLambertMaterial({
        color: BLUE_COLOR.clone(),
        flatShading: true,
      });
      const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
      diamondMesh.position.y = beamH + 1.2;

      // 9. SECTOR A / SECTOR B Sprite Billboard above Building
      const tex = this.createSectorBadgeTexture(placement.id);
      const markerMat = new THREE.SpriteMaterial({
        map: tex,
        color: 0x60a5fa,
        transparent: true,
        depthTest: false,
      });
      const markerSprite = new THREE.Sprite(markerMat);
      markerSprite.position.y = beamH + 3.6;
      markerSprite.scale.set(5.4, 2.7, 1);

      group.add(
        floorDisc,
        progressDisc,
        borderRing,
        alarmRing,
        shockwaveRing,
        beamMesh,
        diamondMesh,
        markerSprite
      );

      this.scene.add(group);
      this.sharedMaterials.push(
        floorMat,
        borderMat,
        progressMat,
        alarmMat,
        beamMat,
        diamondMat,
        pillarMat,
        markerMat,
        shockwaveMat
      );

      const visual: SectorVisual = {
        placement,
        group,
        floorDisc,
        floorMat,
        borderRing,
        borderMat,
        progressDisc,
        progressMat,
        alarmRing,
        alarmMat,
        beamMesh,
        beamMat,
        diamondMesh,
        diamondMat,
        pillarMat,
        markerSprite,
        markerMat,
        shockwaveRing,
        shockwaveMat,
        shockwaveLife: 0,
        colorBlend: 0,
      };

      this.sectors.push({
        id: placement.id,
        name: placement.name,
        position: new THREE.Vector3(...placement.position),
        radius: placement.radius,
        markerHeight: placement.markerHeight,
        owner: 'defenders',
        status: 'defenders',
        captureProgress: 0,
        holdTimer: 0,
        holdDuration: SECTOR_HOLD_DURATION,
        invadersInZone: 0,
        defendersInZone: 0,
        visual,
      });
    });
  }

  public resetRound(resetScores: boolean = false): void {
    if (resetScores) {
      this.roundNumber = 1;
      this.roundScores = { invaders: 0, defenders: 0 };
    }
    this.phase = 'prep';
    this.prepTimeRemaining = SECTOR_PREP_DURATION;
    this.roundTimeRemaining = SECTOR_ROUND_DURATION;
    this.roundWinner = null;
    this.roundEndReason = '';
    this.alarmCooldown = 0;

    this.sectors.forEach((s) => {
      s.owner = 'defenders';
      s.status = 'defenders';
      s.captureProgress = 0;
      s.holdTimer = 0;
      s.invadersInZone = 0;
      s.defendersInZone = 0;
      s.visual.colorBlend = 0;
      s.visual.shockwaveLife = 0;
      s.visual.shockwaveRing.visible = false;
      this.applyVisualColors(s, 0);
    });

    this.pushNotification({
      type: 'prep',
      title: `ROUND ${this.roundNumber} · PREP PHASE`,
      subtitle:
        this.playerTeam === 'invaders'
          ? 'Tim INVADERS (Merah): Siap serbu & kuasai Sector A atau B!'
          : 'Tim DEFENDERS (Biru): Pertahankan Sector A & Sector B!',
      teamColor: this.playerTeam === 'invaders' ? 'red' : 'blue',
    });
  }

  public startNextRound(): void {
    this.roundNumber++;
    this.resetRound(false);
  }

  private pushNotification(
    n: Omit<SectorNotification, 'id' | 'timestamp'>,
    duration: number = 3.2
  ): void {
    this.notification = {
      ...n,
      id: `${Date.now()}_${Math.random()}`,
      timestamp: Date.now(),
    };
    this.notificationTimer = duration;
  }

  private applyVisualColors(s: SectorInternal, dt: number): void {
    const v = s.visual;
    const targetBlend = s.owner === 'invaders' ? 1 : s.captureProgress / 100;
    v.colorBlend = dt > 0 ? THREE.MathUtils.damp(v.colorBlend, targetBlend, 6, dt) : targetBlend;

    const currentColor = new THREE.Color().lerpColors(BLUE_COLOR, RED_COLOR, v.colorBlend);
    if (s.status === 'contested') {
      currentColor.lerp(CONTESTED_COLOR, 0.55);
    }

    v.floorMat.color.copy(currentColor);
    v.borderMat.color.copy(currentColor);
    v.beamMat.color.copy(currentColor);
    v.diamondMat.color.copy(currentColor);
    v.pillarMat.color.copy(currentColor);

    // Marker sprite tint
    if (s.status === 'contested') {
      v.markerMat.color.setHex(0xfbbf24);
    } else if (s.owner === 'invaders') {
      v.markerMat.color.setHex(0xf87171);
    } else {
      v.markerMat.color.setHex(0x60a5fa);
    }

    // Progress fill circle inside zone
    const progFrac = Math.max(0.01, s.captureProgress / 100);
    v.progressDisc.scale.set(progFrac, 1, progFrac);
    v.progressMat.color.copy(s.owner === 'invaders' ? RED_COLOR : RED_COLOR);
    v.progressMat.opacity = s.captureProgress > 1 ? 0.32 : 0.0;
  }

  public update(
    delta: number,
    playerPos: THREE.Vector3,
    isPlayerAlive: boolean,
    participants: { position: THREE.Vector3; isAlive: boolean; team: DominationTeam }[],
    onSpawnCaptureBurst?: (pos: THREE.Vector3, colorHexNum: number) => void
  ): {
    phaseJustBecameActive: boolean;
    roundEndedWinner: DominationTeam | null;
    shouldNotifyHud: boolean;
  } {
    this.elapsed += delta;
    if (this.alarmCooldown > 0) this.alarmCooldown -= delta;

    if (this.notificationTimer > 0) {
      this.notificationTimer -= delta;
      if (this.notificationTimer <= 0) {
        this.notification = null;
      }
    }

    // Rotate 3D sector diamonds & animate shockwaves even during round_end
    for (const s of this.sectors) {
      const v = s.visual;
      v.diamondMesh.rotation.y += delta * 1.4;
      v.diamondMesh.position.y =
        s.markerHeight + 1.2 + Math.sin(this.elapsed * 2.4 + (s.id === 'A' ? 0 : 1.5)) * 0.35;
      v.markerSprite.position.y = v.diamondMesh.position.y + 2.3;

      if (v.shockwaveLife > 0) {
        v.shockwaveLife -= delta;
        const p = 1 - Math.max(0, v.shockwaveLife / 0.8);
        const sc = 1 + p * 1.8;
        v.shockwaveRing.scale.set(sc, 1, sc);
        v.shockwaveMat.opacity = (1 - p) * 0.85;
        if (v.shockwaveLife <= 0) {
          v.shockwaveRing.visible = false;
        }
      }
    }

    if (this.phase === 'round_end') {
      return { phaseJustBecameActive: false, roundEndedWinner: null, shouldNotifyHud: false };
    }

    let phaseJustBecameActive = false;

    // 1. 10-second Preparation Phase
    if (this.phase === 'prep') {
      this.prepTimeRemaining -= delta;
      if (this.prepTimeRemaining <= 0) {
        this.prepTimeRemaining = 0;
        this.phase = 'active';
        phaseJustBecameActive = true;
        soundEngine.playRoundStart();
        this.pushNotification({
          type: 'combat_live',
          title: 'COMBAT LIVE!',
          subtitle:
            this.playerTeam === 'invaders'
              ? 'Rebut SECTOR A atau SECTOR B sekarang!'
              : 'Pertahankan SECTOR A dan SECTOR B!',
          teamColor: 'amber',
        });
      }
      this.lastUiSyncTime += delta;
      const shouldSync = this.lastUiSyncTime >= 0.12 || phaseJustBecameActive;
      if (shouldSync) this.lastUiSyncTime = 0;
      return { phaseJustBecameActive, roundEndedWinner: null, shouldNotifyHud: shouldSync };
    }

    // 2. Active 3-minute Round Timer
    this.roundTimeRemaining -= delta;
    if (this.roundTimeRemaining <= 0) {
      this.roundTimeRemaining = 0;
      this.finishRound('defenders', 'Waktu ronde habis! Defenders sukses mempertahankan sektor.');
      return { phaseJustBecameActive: false, roundEndedWinner: 'defenders', shouldNotifyHud: true };
    }

    // 3. Evaluate Sector Occupancy, Captures & 30s Hold Countdown
    let anyAttackAlert = false;
    let attackSectorId: SectorId | undefined;
    let urgentHudSync = false;

    for (const s of this.sectors) {
      let invCount = 0;
      let defCount = 0;

      // Count player
      if (isPlayerAlive) {
        const dx = playerPos.x - s.position.x;
        const dz = playerPos.z - s.position.z;
        const dy = Math.abs(playerPos.y - s.position.y);
        if (dx * dx + dz * dz <= s.radius * s.radius && dy <= 4.5) {
          if (this.playerTeam === 'invaders') invCount++;
          else defCount++;
        }
      }

      // Count bots
      for (const p of participants) {
        if (!p.isAlive) continue;
        const dx = p.position.x - s.position.x;
        const dz = p.position.z - s.position.z;
        const dy = Math.abs(p.position.y - s.position.y);
        if (dx * dx + dz * dz <= s.radius * s.radius && dy <= 4.5) {
          if (p.team === 'invaders') invCount++;
          else defCount++;
        }
      }

      s.invadersInZone = invCount;
      s.defendersInZone = defCount;

      const prevStatus = s.status;

      if (s.owner === 'defenders') {
        if (invCount > 0 && defCount === 0) {
          s.status = 'capturing';
          const rate = 13 + Math.min(3, invCount) * 4.5; // ~5.5-7 seconds capture
          s.captureProgress = Math.min(100, s.captureProgress + rate * delta);
          anyAttackAlert = true;
          attackSectorId = s.id;

          if (s.captureProgress >= 100) {
            s.owner = 'invaders';
            s.status = 'invaders_holding';
            s.holdTimer = s.holdDuration;
            s.visual.shockwaveLife = 0.8;
            s.visual.shockwaveMat.color.copy(RED_COLOR);
            s.visual.shockwaveRing.scale.set(1, 1, 1);
            s.visual.shockwaveRing.visible = true;
            onSpawnCaptureBurst?.(s.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xef4444);
            soundEngine.playSectorCapture(true);
            urgentHudSync = true;

            this.pushNotification(
              {
                type: 'captured',
                title: `SECTOR ${s.id} CAPTURED!`,
                subtitle: 'Invaders harus mempertahankan sektor selama 30 detik!',
                sectorId: s.id,
                teamColor: 'red',
              },
              3.8
            );
          }
        } else if (invCount > 0 && defCount > 0) {
          s.status = 'contested';
          anyAttackAlert = true;
          attackSectorId = s.id;
        } else {
          s.status = 'defenders';
          if (s.captureProgress > 0) {
            s.captureProgress = Math.max(0, s.captureProgress - 7 * delta);
          }
        }
      } else {
        // Owned by Invaders -> 30s Defense Countdown
        if (defCount > 0 && invCount === 0) {
          // Defenders cleared Invaders & are reclaiming the sector!
          s.status = 'decapping';
          const recapRate = 15 + Math.min(3, defCount) * 4.5;
          s.captureProgress = Math.max(0, s.captureProgress - recapRate * delta);

          if (s.captureProgress <= 0) {
            s.owner = 'defenders';
            s.status = 'defenders';
            s.holdTimer = 0;
            s.visual.shockwaveLife = 0.8;
            s.visual.shockwaveMat.color.copy(BLUE_COLOR);
            s.visual.shockwaveRing.scale.set(1, 1, 1);
            s.visual.shockwaveRing.visible = true;
            onSpawnCaptureBurst?.(s.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x2563eb);
            soundEngine.playSectorCapture(false);
            urgentHudSync = true;

            this.pushNotification(
              {
                type: 'reclaimed',
                title: `SECTOR ${s.id} RECLAIMED!`,
                subtitle: 'Defenders berhasil merebut kembali wilayah!',
                sectorId: s.id,
                teamColor: 'blue',
              },
              3.5
            );
          }
        } else if (defCount > 0 && invCount > 0) {
          // Contested inside zone: hold countdown pauses while both teams fight
          s.status = 'contested';
        } else {
          // Only Invaders (or uncontested Invader control) -> hold timer ticks down!
          s.status = 'invaders_holding';
          s.captureProgress = Math.min(100, s.captureProgress + 12 * delta);
          s.holdTimer -= delta;

          if (s.holdTimer <= 0) {
            s.holdTimer = 0;
            this.finishRound(
              'invaders',
              `Invaders berhasil merebut dan mempertahankan Sector ${s.id} selama 30 detik!`
            );
            return {
              phaseJustBecameActive: false,
              roundEndedWinner: 'invaders',
              shouldNotifyHud: true,
            };
          }
        }
      }

      if (prevStatus !== s.status) {
        urgentHudSync = true;
      }

      // Visual colors & blinking Under-Attack alarm ring
      this.applyVisualColors(s, delta);

      const isUnderAttack =
        (s.owner === 'defenders' && (s.status === 'capturing' || s.status === 'contested')) ||
        (s.owner === 'invaders' && (s.status === 'decapping' || s.status === 'contested'));

      if (isUnderAttack) {
        const pulse = 0.35 + Math.abs(Math.sin(this.elapsed * 8)) * 0.65;
        s.visual.alarmMat.opacity = pulse;
        s.visual.alarmMat.color.copy(s.owner === 'defenders' ? ALARM_COLOR : CONTESTED_COLOR);
      } else {
        s.visual.alarmMat.opacity = 0;
      }
    }

    if (anyAttackAlert && this.alarmCooldown <= 0) {
      this.alarmCooldown = 4.0;
      soundEngine.playSectorAlarm();
      if (!this.notification || this.notification.type === 'under_attack') {
        this.pushNotification(
          {
            type: 'under_attack',
            title: `SECTOR ${attackSectorId} UNDER ATTACK!`,
            subtitle: 'Tim merah Invaders sedang memasuki zona objektif!',
            sectorId: attackSectorId,
            teamColor: 'red',
          },
          2.8
        );
      }
      urgentHudSync = true;
    }

    this.lastUiSyncTime += delta;
    const shouldNotifyHud = urgentHudSync || this.lastUiSyncTime >= 0.1;
    if (shouldNotifyHud) {
      this.lastUiSyncTime = 0;
    }

    return {
      phaseJustBecameActive: false,
      roundEndedWinner: null,
      shouldNotifyHud,
    };
  }

  private finishRound(winner: DominationTeam, reason: string): void {
    this.phase = 'round_end';
    this.roundWinner = winner;
    this.roundEndReason = reason;
    if (winner === 'invaders') {
      this.roundScores.invaders++;
    } else {
      this.roundScores.defenders++;
    }
    soundEngine.playRoundWin(winner === this.playerTeam);
  }

  public dispose(): void {
    this.scene.remove(this.baseBeaconsGroup);
    for (const s of this.sectors) {
      this.scene.remove(s.visual.group);
    }
    this.sectors = [];

    for (const g of this.sharedGeometries) g.dispose();
    for (const m of this.sharedMaterials) m.dispose();
    for (const t of this.sharedTextures) t.dispose();
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];
  }
}
