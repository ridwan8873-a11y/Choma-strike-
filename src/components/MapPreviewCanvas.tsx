import React, { useEffect, useRef } from 'react';
import { MapBlock, MapData } from '../types/game';

interface MapPreviewCanvasProps {
  map: MapData;
}

function shadeHexColor(hexNum: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((hexNum >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hexNum >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hexNum & 0xff) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Renders an authentic 3D perspective architectural preview directly from map.blocks
 * using HTML5 Canvas (zero extra WebGL contexts to keep Android WebGL stable).
 */
export const MapPreviewCanvas: React.FC<MapPreviewCanvasProps> = ({ map }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = 420;
    const height = 180;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Vibrant sky gradient matching the map's skyColor
    const skyTop = shadeHexColor(map.skyColor, 0.85);
    const skyMid = `#${map.skyColor.toString(16).padStart(6, '0')}`;
    const skyBot = shadeHexColor(map.skyColor, 1.15);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.6);
    skyGrad.addColorStop(0, skyTop);
    skyGrad.addColorStop(0.65, skyMid);
    skyGrad.addColorStop(1, skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cartoon clouds in sky
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    const drawCloud = (cx: number, cy: number, s: number) => {
      ctx.beginPath();
      ctx.roundRect(cx - 22 * s, cy - 6 * s, 44 * s, 12 * s, 6 * s);
      ctx.roundRect(cx - 12 * s, cy - 13 * s, 24 * s, 11 * s, 5 * s);
      ctx.fill();
    };
    drawCloud(78, 28, 0.9);
    drawCloud(285, 22, 1.1);
    drawCloud(365, 36, 0.7);

    // Ground horizon fill matching map groundColor
    const groundGrad = ctx.createLinearGradient(0, height * 0.42, 0, height);
    groundGrad.addColorStop(0, shadeHexColor(map.groundColor, 1.05));
    groundGrad.addColorStop(1, shadeHexColor(map.groundColor, 0.75));
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, height * 0.42, width, height * 0.58);

    // 2. Elevated 3D Perspective Camera looking across the actual map blocks
    const centerX = (map.bounds.minX + map.bounds.maxX) * 0.5;
    const centerZ = (map.bounds.minZ + map.bounds.maxZ) * 0.5;
    const spanX = Math.max(40, map.bounds.maxX - map.bounds.minX);
    const spanZ = Math.max(40, map.bounds.maxZ - map.bounds.minZ);
    const distScale = Math.max(spanX, spanZ);

    const camX = centerX - distScale * 0.58;
    const camY = distScale * 0.34;
    const camZ = centerZ + distScale * 0.62;

    const targetX = centerX;
    const targetY = 1.5;
    const targetZ = centerZ;

    // Camera basis vectors
    let fx = targetX - camX;
    let fy = targetY - camY;
    let fz = targetZ - camZ;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl;
    fy /= fl;
    fz /= fl;

    // Right = forward x worldUp(0,1,0)
    let rx = -fz;
    const ry = 0;
    let rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;

    // Up = right x forward
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    const focal = width * 0.92;

    const project = (wx: number, wy: number, wz: number) => {
      const dx = wx - camX;
      const dy = wy - camY;
      const dz = wz - camZ;
      const cz = dx * fx + dy * fy + dz * fz;
      if (cz <= 1.2) return null;
      const cx = dx * rx + dy * ry + dz * rz;
      const cy = dx * ux + dy * uy + dz * uz;
      return {
        x: width * 0.5 + (cx / cz) * focal,
        y: height * 0.52 - (cy / cz) * focal,
        depth: cz,
      };
    };

    // Sort blocks back-to-front (painter's algorithm)
    const sortedBlocks: { block: MapBlock; distSq: number }[] = map.blocks
      .map((b) => {
        const dx = b.position[0] - camX;
        const dy = b.position[1] - camY;
        const dz = b.position[2] - camZ;
        return { block: b, distSq: dx * dx + dy * dy + dz * dz };
      })
      .sort((a, b) => b.distSq - a.distSq);

    const drawQuad = (
      p1: { x: number; y: number } | null,
      p2: { x: number; y: number } | null,
      p3: { x: number; y: number } | null,
      p4: { x: number; y: number } | null,
      fill: string,
      alpha: number = 1
    ) => {
      if (!p1 || !p2 || !p3 || !p4) return;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    for (const { block } of sortedBlocks) {
      const [bx, by, bz] = block.position;
      const [sx, sy, sz] = block.size;
      const hx = sx * 0.5;
      const hy = sy * 0.5;
      const hz = sz * 0.5;

      // Skip huge boundary walls if they block foreground view too closely
      const alpha = block.opacity ?? 1;

      const c000 = project(bx - hx, by - hy, bz - hz);
      const c100 = project(bx + hx, by - hy, bz - hz);
      const c101 = project(bx + hx, by - hy, bz + hz);
      const c001 = project(bx - hx, by - hy, bz + hz);

      const c010 = project(bx - hx, by + hy, bz - hz);
      const c110 = project(bx + hx, by + hy, bz - hz);
      const c111 = project(bx + hx, by + hy, bz + hz);
      const c011 = project(bx - hx, by + hy, bz + hz);

      const topColor = shadeHexColor(block.color, 1.12);
      const sideA = shadeHexColor(block.color, 0.92);
      const sideB = shadeHexColor(block.color, 0.76);

      // Draw visible faces based on camera relative side
      if (camZ > bz + hz) {
        drawQuad(c001, c101, c111, c011, sideA, alpha);
      } else if (camZ < bz - hz) {
        drawQuad(c000, c100, c110, c010, sideA, alpha);
      }

      if (camX < bx - hx) {
        drawQuad(c000, c001, c011, c010, sideB, alpha);
      } else if (camX > bx + hx) {
        drawQuad(c100, c101, c111, c110, sideB, alpha);
      }

      if (camY > by + hy) {
        drawQuad(c010, c110, c111, c011, topColor, alpha);
      }
    }

    // Bottom vignette so white map label has crisp contrast
    const labelGrad = ctx.createLinearGradient(0, height * 0.58, 0, height);
    labelGrad.addColorStop(0, 'rgba(10, 15, 30, 0)');
    labelGrad.addColorStop(1, 'rgba(10, 15, 30, 0.72)');
    ctx.fillStyle = labelGrad;
    ctx.fillRect(0, height * 0.58, width, height * 0.42);

    ctx.restore();
  }, [map]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-cover block"
    />
  );
};
