import * as THREE from 'three';
import { MapBlock } from '../types/game';

export interface BoundingBox3D {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export class PhysicsEngine {
  private blocks: MapBlock[] = [];
  private colliders: { box: THREE.Box3; block: MapBlock }[] = [];
  private floorClampY: number = 0;

  public setFloorClampY(y: number): void {
    this.floorClampY = y;
  }

  public setMapBlocks(blocks: MapBlock[]): void {
    this.blocks = blocks.filter((b) => !b.noCollision);
    this.colliders = this.blocks.map((b) => {
      const halfX = b.size[0] / 2;
      const halfY = b.size[1] / 2;
      const halfZ = b.size[2] / 2;
      const min = new THREE.Vector3(
        b.position[0] - halfX,
        b.position[1] - halfY,
        b.position[2] - halfZ
      );
      const max = new THREE.Vector3(
        b.position[0] + halfX,
        b.position[1] + halfY,
        b.position[2] + halfZ
      );
      return { box: new THREE.Box3(min, max), block: b };
    });
  }

  public getBlocks(): MapBlock[] {
    return this.blocks;
  }

  private isHeadroomClear(x: number, y: number, z: number, halfWidth: number, height: number): boolean {
    const testBox = new THREE.Box3(
      new THREE.Vector3(x - halfWidth, y + 0.02, z - halfWidth),
      new THREE.Vector3(x + halfWidth, y + height - 0.02, z + halfWidth)
    );
    for (const c of this.colliders) {
      if (testBox.intersectsBox(c.box)) {
        return false;
      }
    }
    return true;
  }

  public canStandUp(position: THREE.Vector3, halfWidth: number, fullHeight: number): boolean {
    return this.isHeadroomClear(position.x, position.y, position.z, halfWidth, fullHeight);
  }

  /**
   * Moves a player or bot box with collision resolution against map blocks.
   * Supports smooth auto step-up (stairs/ramps) without breaking floor or wall collision.
   * Returns: { newPosition, newVelocity, isGrounded, jumpPadHit }
   */
  public moveEntity(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    halfWidth: number,
    height: number,
    delta: number,
    gravity: number = 28
  ): {
    newPosition: THREE.Vector3;
    newVelocity: THREE.Vector3;
    isGrounded: boolean;
    jumpPadHit: MapBlock | null;
  } {
    // Apply gravity
    velocity.y -= gravity * delta;

    const newPos = position.clone();
    const newVel = velocity.clone();
    let isGrounded = false;
    let jumpPadHit: MapBlock | null = null;

    // [Bug #1] Toleransi vertikal kecil pada min.y (dan max.y) saat cek sumbu X/Z
    // agar entitas yang berdiri di lantai/blok tidak dianggap menabrak permukaan tempatnya berpijak.
    const Y_TOLERANCE = 0.015;
    const STEP_UP_MAX = 0.45; // Auto step-up for stairs & low curbs

    const getHorizontalEntityBox = (pos: THREE.Vector3) => {
      return new THREE.Box3(
        new THREE.Vector3(pos.x - halfWidth, pos.y + Y_TOLERANCE, pos.z - halfWidth),
        new THREE.Vector3(pos.x + halfWidth, pos.y + height - Y_TOLERANCE, pos.z + halfWidth)
      );
    };

    const getEntityBox = (pos: THREE.Vector3) => {
      return new THREE.Box3(
        new THREE.Vector3(pos.x - halfWidth, pos.y, pos.z - halfWidth),
        new THREE.Vector3(pos.x + halfWidth, pos.y + height, pos.z + halfWidth)
      );
    };

    // 1. Move X axis
    const prevX = newPos.x;
    newPos.x += newVel.x * delta;
    let boxX = getHorizontalEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxX.intersectsBox(c.box)) {
        // Check if obstacle is a low step/stair we can smoothly step up onto
        const rise = c.box.max.y - newPos.y;
        if (
          rise > 0 &&
          rise <= STEP_UP_MAX &&
          newVel.y <= 1.5 &&
          this.isHeadroomClear(newPos.x, c.box.max.y, newPos.z, halfWidth, height)
        ) {
          newPos.y = c.box.max.y;
          newVel.y = Math.max(0, newVel.y);
          isGrounded = true;
          boxX = getHorizontalEntityBox(newPos);
          continue;
        }

        const pushLeft = c.box.min.x - halfWidth - 0.001;
        const pushRight = c.box.max.x + halfWidth + 0.001;
        if (Math.abs(newVel.x) > 1e-4 && prevX <= pushLeft + 0.02) {
          newPos.x = pushLeft;
        } else if (Math.abs(newVel.x) > 1e-4 && prevX >= pushRight - 0.02) {
          newPos.x = pushRight;
        } else {
          newPos.x = Math.abs(newPos.x - pushLeft) < Math.abs(newPos.x - pushRight) ? pushLeft : pushRight;
        }
        newVel.x = 0;
        boxX = getHorizontalEntityBox(newPos);
      }
    }

    // 2. Move Z axis
    const prevZ = newPos.z;
    newPos.z += newVel.z * delta;
    let boxZ = getHorizontalEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxZ.intersectsBox(c.box)) {
        const rise = c.box.max.y - newPos.y;
        if (
          rise > 0 &&
          rise <= STEP_UP_MAX &&
          newVel.y <= 1.5 &&
          this.isHeadroomClear(newPos.x, c.box.max.y, newPos.z, halfWidth, height)
        ) {
          newPos.y = c.box.max.y;
          newVel.y = Math.max(0, newVel.y);
          isGrounded = true;
          boxZ = getHorizontalEntityBox(newPos);
          continue;
        }

        const pushFront = c.box.min.z - halfWidth - 0.001;
        const pushBack = c.box.max.z + halfWidth + 0.001;
        if (Math.abs(newVel.z) > 1e-4 && prevZ <= pushFront + 0.02) {
          newPos.z = pushFront;
        } else if (Math.abs(newVel.z) > 1e-4 && prevZ >= pushBack - 0.02) {
          newPos.z = pushBack;
        } else {
          newPos.z = Math.abs(newPos.z - pushFront) < Math.abs(newPos.z - pushBack) ? pushFront : pushBack;
        }
        newVel.z = 0;
        boxZ = getHorizontalEntityBox(newPos);
      }
    }

    // 3. Move Y axis (full box without tolerance so floor/block/jumpPad landing works accurately)
    const prevY = newPos.y;
    newPos.y += newVel.y * delta;
    let boxY = getEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxY.intersectsBox(c.box)) {
        if (newVel.y <= 0 && prevY >= c.box.max.y - 0.3) {
          // Landing on surface
          newPos.y = c.box.max.y;
          newVel.y = 0;
          isGrounded = true;

          if (c.block.isJumpPad) {
            jumpPadHit = c.block;
          }
        } else if (newVel.y > 0 && prevY + height <= c.box.min.y + 0.3) {
          // Head hit ceiling
          newPos.y = c.box.min.y - height - 0.001;
          newVel.y = 0;
        }
        boxY = getEntityBox(newPos);
      }
    }

    // Hard ground safety net (configurable so chasm maps can allow falling below y=0)
    if (newPos.y < this.floorClampY) {
      newPos.y = this.floorClampY;
      newVel.y = 0;
      isGrounded = true;
    }

    return {
      newPosition: newPos,
      newVelocity: newVel,
      isGrounded,
      jumpPadHit,
    };
  }

  /**
   * [Bug #6] Check if a 3D movement segment (e.g. rocket path) intersects any map block AABB.
   * Returns the closest intersection point along the segment, or null if clear.
   */
  public checkSegmentCollision(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null {
    const delta = to.clone().sub(from);
    const dist = delta.length();
    if (dist < 1e-6) return null;

    const dir = delta.divideScalar(dist);
    const ray = new THREE.Ray(from, dir);
    const hitPoint = new THREE.Vector3();
    let closestPoint: THREE.Vector3 | null = null;
    let closestDist = dist;

    for (const c of this.colliders) {
      if (c.block.bulletPassable) continue;
      if (c.box.containsPoint(from)) {
        return from.clone();
      }
      const intersection = ray.intersectBox(c.box, hitPoint);
      if (intersection) {
        const d = from.distanceTo(intersection);
        if (d <= closestDist) {
          closestDist = d;
          closestPoint = intersection.clone();
        }
      }
    }

    return closestPoint;
  }

  /**
   * Check line of sight between two positions (ray vs AABB blocks)
   */
  public hasLineOfSight(origin: THREE.Vector3, target: THREE.Vector3): boolean {
    const delta = target.clone().sub(origin);
    const maxDist = delta.length();
    if (maxDist < 1e-6) return true;

    const ray = new THREE.Ray(origin, delta.divideScalar(maxDist));

    for (const c of this.colliders) {
      if (c.block.bulletPassable) continue;
      const intersection = ray.intersectBox(c.box, new THREE.Vector3());
      if (intersection && origin.distanceTo(intersection) < maxDist - 0.2) {
        return false;
      }
    }
    return true;
  }
}
