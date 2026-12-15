import * as THREE from 'three';
import { MapBlock } from '../types/game';

export interface BoundingBox3D {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export class PhysicsEngine {
  private blocks: MapBlock[] = [];
  private colliders: { box: THREE.Box3; block: MapBlock }[] = [];

  public setMapBlocks(blocks: MapBlock[]): void {
    this.blocks = blocks;
    this.colliders = blocks.map((b) => {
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

  /**
   * Moves a player or bot box with collision resolution against map blocks.
   * Returns: { newPosition, newVelocity, isGrounded, hitJumpPad }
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

    // Entity bounding box dimensions
    const getEntityBox = (pos: THREE.Vector3) => {
      return new THREE.Box3(
        new THREE.Vector3(pos.x - halfWidth, pos.y, pos.z - halfWidth),
        new THREE.Vector3(pos.x + halfWidth, pos.y + height, pos.z + halfWidth)
      );
    };

    // 1. Move X axis
    newPos.x += newVel.x * delta;
    let boxX = getEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxX.intersectsBox(c.box)) {
        if (newVel.x > 0) {
          newPos.x = c.box.min.x - halfWidth - 0.001;
        } else if (newVel.x < 0) {
          newPos.x = c.box.max.x + halfWidth + 0.001;
        }
        newVel.x = 0;
        boxX = getEntityBox(newPos);
      }
    }

    // 2. Move Z axis
    newPos.z += newVel.z * delta;
    let boxZ = getEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxZ.intersectsBox(c.box)) {
        if (newVel.z > 0) {
          newPos.z = c.box.min.z - halfWidth - 0.001;
        } else if (newVel.z < 0) {
          newPos.z = c.box.max.z + halfWidth + 0.001;
        }
        newVel.z = 0;
        boxZ = getEntityBox(newPos);
      }
    }

    // 3. Move Y axis
    newPos.y += newVel.y * delta;
    let boxY = getEntityBox(newPos);
    for (const c of this.colliders) {
      if (boxY.intersectsBox(c.box)) {
        if (newVel.y < 0) {
          // Landing on surface
          newPos.y = c.box.max.y;
          newVel.y = 0;
          isGrounded = true;

          if (c.block.isJumpPad) {
            jumpPadHit = c.block;
          }
        } else if (newVel.y > 0) {
          // Head hit ceiling
          newPos.y = c.box.min.y - height - 0.001;
          newVel.y = 0;
        }
        boxY = getEntityBox(newPos);
      }
    }

    // Hard ground safety net
    if (newPos.y < 0) {
      newPos.y = 0;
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
   * Check line of sight between two positions (ray vs AABB blocks)
   */
  public hasLineOfSight(origin: THREE.Vector3, target: THREE.Vector3): boolean {
    const ray = new THREE.Ray(origin, target.clone().sub(origin).normalize());
    const maxDist = origin.distanceTo(target);

    for (const c of this.colliders) {
      const intersection = ray.intersectBox(c.box, new THREE.Vector3());
      if (intersection && origin.distanceTo(intersection) < maxDist - 0.2) {
        return false;
      }
    }
    return true;
  }
}
