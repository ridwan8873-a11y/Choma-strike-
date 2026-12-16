import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import {
  CTFFlagInfo,
  CTFNotification,
  CTFState,
  FlagTeam,
  MapSectorConfig,
} from '../types/game';

interface FlagVisual {
  group: THREE.Group;
  pole: THREE.Mesh;
  cloth: THREE.Mesh;
  beacon: THREE.Mesh;
  pedestal: THREE.Mesh;
  baseRing: THREE.Mesh;
}

interface InternalFlag {
  team: FlagTeam;
  basePos: THREE.Vector3;
  position: THREE.Vector3;
  status: 'at_base' | 'carried' | 'dropped';
  carrierId: string | null;
  carrierName: string | null;
  returnTimer: number;
  visual: FlagVisual;
}

export interface CTFParticipant {
  id: string;
  name: string;
  team: FlagTeam;
  position: THREE.Vector3;
  isAlive: boolean;
}

export const CTF_TARGET_CAPTURES = 3;
export const CTF_MATCH_DURATION = 180; // 3 minutes
export const CTF_DROP_RETURN_TIME = 15; // seconds before dropped flag auto-returns

export class CaptureTheFlagManager {
  private scene: THREE.Scene;
  private playerTeam: FlagTeam;
  private flags: Record<FlagTeam, InternalFlag>;

  private redScore: number = 0;
  private blueScore: number = 0;
  private timeRemaining: number = CTF_MATCH_DURATION;
  private notification: CTFNotification | null = null;
  private notificationTimer: number = 0;
  private elapsed: number = 0;
  private lastHudSync: number = 0;

  private sharedGeometries: THREE.BufferGeometry[] = [];
  private sharedMaterials: THREE.Material[] = [];

  constructor(scene: THREE.Scene, sectorConfig: MapSectorConfig, playerTeam: FlagTeam) {
    this.scene = scene;
    this.playerTeam = playerTeam;

    const redSpawn = sectorConfig.invadersSpawns[2] || sectorConfig.invadersSpawns[0] || [0, 0.2, 32];
    const blueSpawn = sectorConfig.defendersSpawns[2] || sectorConfig.defendersSpawns[0] || [0, 0.2, -32];

    const redBase = new THREE.Vector3(redSpawn[0], Math.max(0, redSpawn[1] - 0.15), redSpawn[2]);
    const blueBase = new THREE.Vector3(blueSpawn[0], Math.max(0, blueSpawn[1] - 0.15), blueSpawn[2]);

    this.flags = {
      red: this.createFlag('red', redBase),
      blue: this.createFlag('blue', blueBase),
    };

    this.pushNotification({
      title: 'CAPTURE THE FLAG',
      subtitle:
        playerTeam === 'red'
          ? 'Ambil Bendera BIRU dan bawa pulang ke markas MERAH!'
          : 'Ambil Bendera MERAH dan bawa pulang ke markas BIRU!',
      teamColor: playerTeam,
    });
  }

  private createFlag(team: FlagTeam, basePos: THREE.Vector3): InternalFlag {
    const colorHex = team === 'red' ? 0xef4444 : 0x2563eb;
    const brightHex = team === 'red' ? 0xf87171 : 0x60a5fa;

    const group = new THREE.Group();
    group.position.copy(basePos);

    const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8);
    const clothGeo = new THREE.BoxGeometry(1.35, 0.85, 0.12);
    const beaconGeo = new THREE.OctahedronGeometry(0.45, 0);
    const ringGeo = new THREE.RingGeometry(1.8, 2.35, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const pedestalGeo = new THREE.CylinderGeometry(1.4, 1.7, 0.22, 12);

    this.sharedGeometries.push(poleGeo, clothGeo, beaconGeo, ringGeo, pedestalGeo);

    const poleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true });
    const clothMat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
    const beaconMat = new THREE.MeshBasicMaterial({ color: brightHex });
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const pedMat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });

    this.sharedMaterials.push(poleMat, clothMat, beaconMat, ringMat, pedMat);

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 1.6;

    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0.68, 2.55, 0);

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 3.8;

    group.add(pole, cloth, beacon);
    this.scene.add(group);

    const pedestal = new THREE.Mesh(pedestalGeo, pedMat);
    pedestal.position.copy(basePos).add(new THREE.Vector3(0, 0.11, 0));
    this.scene.add(pedestal);

    const baseRing = new THREE.Mesh(ringGeo, ringMat);
    baseRing.position.copy(basePos).add(new THREE.Vector3(0, 0.08, 0));
    this.scene.add(baseRing);

    return {
      team,
      basePos: basePos.clone(),
      position: basePos.clone(),
      status: 'at_base',
      carrierId: null,
      carrierName: null,
      returnTimer: 0,
      visual: {
        group,
        pole,
        cloth,
        beacon,
        pedestal,
        baseRing,
      },
    };
  }

  public reset(): void {
    this.redScore = 0;
    this.blueScore = 0;
    this.timeRemaining = CTF_MATCH_DURATION;
    this.returnFlagToBase('red', false);
    this.returnFlagToBase('blue', false);
    this.pushNotification({
      title: 'CAPTURE THE FLAG',
      subtitle:
        this.playerTeam === 'red'
          ? 'Ambil Bendera BIRU dan bawa ke markas MERAH!'
          : 'Ambil Bendera MERAH dan bawa ke markas BIRU!',
      teamColor: this.playerTeam,
    });
  }

  private pushNotification(
    n: Omit<CTFNotification, 'id' | 'timestamp'>,
    duration: number = 3.2
  ): void {
    this.notification = {
      ...n,
      id: `${Date.now()}_${Math.random()}`,
      timestamp: Date.now(),
    };
    this.notificationTimer = duration;
  }

  private returnFlagToBase(team: FlagTeam, notify: boolean = true): void {
    const f = this.flags[team];
    f.status = 'at_base';
    f.carrierId = null;
    f.carrierName = null;
    f.returnTimer = 0;
    f.position.copy(f.basePos);
    f.visual.group.visible = true;
    f.visual.group.position.copy(f.basePos);

    if (notify) {
      soundEngine.playFlagReturn();
      this.pushNotification({
        title: `${team === 'red' ? 'RED' : 'BLUE'} FLAG RETURNED`,
        subtitle: 'Bendera kembali ke markas utama.',
        teamColor: team,
      });
    }
  }

  public onCarrierEliminated(entityId: string): void {
    (['red', 'blue'] as FlagTeam[]).forEach((team) => {
      const f = this.flags[team];
      if (f.status === 'carried' && f.carrierId === entityId) {
        f.status = 'dropped';
        f.carrierId = null;
        f.carrierName = null;
        f.returnTimer = CTF_DROP_RETURN_TIME;
        f.visual.group.visible = true;
        f.visual.group.position.copy(f.position);
        this.pushNotification({
          title: `${team === 'red' ? 'RED' : 'BLUE'} FLAG DROPPED!`,
          subtitle: 'Sentuh untuk mengambil atau mengembalikan ke markas.',
          teamColor: 'amber',
        });
      }
    });
  }

  public getBasePosition(team: FlagTeam): THREE.Vector3 {
    return this.flags[team].basePos.clone();
  }

  public getFlagInfo(team: FlagTeam): CTFFlagInfo {
    const f = this.flags[team];
    return {
      team: f.team,
      status: f.status,
      carrierId: f.carrierId,
      carrierName: f.carrierName,
      position: [f.position.x, f.position.y, f.position.z],
      returnTimer: Math.max(0, Number(f.returnTimer.toFixed(1))),
    };
  }

  public getState(): CTFState {
    let playerCarryingFlag: FlagTeam | null = null;
    if (this.flags.red.status === 'carried' && this.flags.red.carrierId === 'player') {
      playerCarryingFlag = 'red';
    } else if (this.flags.blue.status === 'carried' && this.flags.blue.carrierId === 'player') {
      playerCarryingFlag = 'blue';
    }

    return {
      redScore: this.redScore,
      blueScore: this.blueScore,
      targetCaptures: CTF_TARGET_CAPTURES,
      timeRemaining: Math.max(0, Math.ceil(this.timeRemaining)),
      playerTeam: this.playerTeam,
      playerCarryingFlag,
      flags: {
        red: this.getFlagInfo('red'),
        blue: this.getFlagInfo('blue'),
      },
      notification: this.notification,
    };
  }

  public update(
    delta: number,
    participants: CTFParticipant[],
    onCapturePoints?: (team: FlagTeam, pos: THREE.Vector3) => void
  ): {
    matchEndedVictory: boolean | null;
    shouldNotifyHud: boolean;
  } {
    this.elapsed += delta;
    if (this.notificationTimer > 0) {
      this.notificationTimer -= delta;
      if (this.notificationTimer <= 0) {
        this.notification = null;
      }
    }

    this.timeRemaining -= delta;
    let urgentHud = false;

    const participantById = new Map<string, CTFParticipant>();
    for (const p of participants) {
      participantById.set(p.id, p);
    }

    // 1. Update dropped timers & carried flag positions
    (['red', 'blue'] as FlagTeam[]).forEach((team) => {
      const f = this.flags[team];

      if (f.status === 'carried' && f.carrierId) {
        const carrier = participantById.get(f.carrierId);
        if (!carrier || !carrier.isAlive) {
          this.onCarrierEliminated(f.carrierId);
          urgentHud = true;
        } else {
          f.position.copy(carrier.position);
          if (carrier.id === 'player') {
            f.visual.group.visible = false;
          } else {
            f.visual.group.visible = true;
            f.visual.group.position.set(
              carrier.position.x,
              carrier.position.y + 1.9,
              carrier.position.z
            );
          }
        }
      } else if (f.status === 'dropped') {
        f.returnTimer -= delta;
        if (f.returnTimer <= 0) {
          this.returnFlagToBase(team, true);
          urgentHud = true;
        }
      }

      // Animate visual cloth wave & spinning diamond beacon
      if (f.visual.group.visible) {
        f.visual.beacon.rotation.y += delta * 2.4;
        f.visual.beacon.position.y = 3.7 + Math.sin(this.elapsed * 3.2) * 0.2;
        f.visual.cloth.rotation.y = Math.sin(this.elapsed * 4.5 + (team === 'red' ? 0 : 1.5)) * 0.18;
      }
    });

    // 2. Check pickup, return, and capture collisions for all alive participants
    for (const p of participants) {
      if (!p.isAlive) continue;

      const enemyTeam: FlagTeam = p.team === 'red' ? 'blue' : 'red';
      const ownFlag = this.flags[p.team];
      const enemyFlag = this.flags[enemyTeam];

      // A. Recover own dropped flag
      if (ownFlag.status === 'dropped') {
        const dx = p.position.x - ownFlag.position.x;
        const dz = p.position.z - ownFlag.position.z;
        const dy = Math.abs(p.position.y - ownFlag.position.y);
        if (dx * dx + dz * dz <= 2.3 * 2.3 && dy <= 3.0) {
          this.returnFlagToBase(p.team, true);
          urgentHud = true;
        }
      }

      // B. Pick up enemy flag (at base or dropped)
      if (enemyFlag.status !== 'carried') {
        const dx = p.position.x - enemyFlag.position.x;
        const dz = p.position.z - enemyFlag.position.z;
        const dy = Math.abs(p.position.y - enemyFlag.position.y);
        if (dx * dx + dz * dz <= 2.4 * 2.4 && dy <= 3.0) {
          enemyFlag.status = 'carried';
          enemyFlag.carrierId = p.id;
          enemyFlag.carrierName = p.name;
          enemyFlag.returnTimer = 0;
          soundEngine.playFlagPickup();
          urgentHud = true;

          this.pushNotification({
            title: `${enemyTeam === 'red' ? 'RED' : 'BLUE'} FLAG TAKEN!`,
            subtitle: `${p.name} membawa bendera musuh!`,
            teamColor: p.team,
          });
        }
      }

      // C. Score Capture: carrying enemy flag & reaching own base (own flag must be at base)
      if (
        enemyFlag.status === 'carried' &&
        enemyFlag.carrierId === p.id &&
        ownFlag.status === 'at_base'
      ) {
        const dx = p.position.x - ownFlag.basePos.x;
        const dz = p.position.z - ownFlag.basePos.z;
        const dy = Math.abs(p.position.y - ownFlag.basePos.y);
        if (dx * dx + dz * dz <= 2.7 * 2.7 && dy <= 3.5) {
          if (p.team === 'red') this.redScore++;
          else this.blueScore++;

          soundEngine.playFlagCapture();
          onCapturePoints?.(p.team, ownFlag.basePos.clone().add(new THREE.Vector3(0, 1.4, 0)));
          this.returnFlagToBase(enemyTeam, false);
          urgentHud = true;

          this.pushNotification(
            {
              title: `${p.team === 'red' ? 'RED' : 'BLUE'} TEAM SCORED!`,
              subtitle: `${p.name} berhasil menangkap bendera! (${this.redScore} - ${this.blueScore})`,
              teamColor: p.team,
            },
            3.6
          );

          if (this.redScore >= CTF_TARGET_CAPTURES || this.blueScore >= CTF_TARGET_CAPTURES) {
            const winner: FlagTeam = this.redScore >= CTF_TARGET_CAPTURES ? 'red' : 'blue';
            return {
              matchEndedVictory: winner === this.playerTeam,
              shouldNotifyHud: true,
            };
          }
        }
      }
    }

    // 3. Time expiration check
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      const winner: FlagTeam | 'tie' =
        this.redScore > this.blueScore
          ? 'red'
          : this.blueScore > this.redScore
            ? 'blue'
            : 'tie';
      const playerWon = winner === 'tie' ? true : winner === this.playerTeam;
      return {
        matchEndedVictory: playerWon,
        shouldNotifyHud: true,
      };
    }

    this.lastHudSync += delta;
    const shouldNotifyHud = urgentHud || this.lastHudSync >= 0.15;
    if (shouldNotifyHud) {
      this.lastHudSync = 0;
    }

    return {
      matchEndedVictory: null,
      shouldNotifyHud,
    };
  }

  public dispose(): void {
    (['red', 'blue'] as FlagTeam[]).forEach((team) => {
      const v = this.flags[team].visual;
      this.scene.remove(v.group);
      this.scene.remove(v.pedestal);
      this.scene.remove(v.baseRing);
    });
    for (const g of this.sharedGeometries) g.dispose();
    for (const m of this.sharedMaterials) m.dispose();
    this.sharedGeometries = [];
    this.sharedMaterials = [];
  }
}
