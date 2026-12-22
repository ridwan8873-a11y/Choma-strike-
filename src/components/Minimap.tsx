import React, { useEffect, useRef } from 'react';
import { MAPS } from '../game/maps';
import { MinimapSnapshot } from '../types/game';

interface MinimapProps {
  mapId: string;
  snapshot: MinimapSnapshot | null;
  isMobile: boolean;
}

export const Minimap: React.FC<MinimapProps> = ({ mapId, snapshot, isMobile }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !snapshot) return;

    const size = isMobile ? 76 : 138;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const map = MAPS[mapId] || MAPS.prism;
    const { minX, maxX, minZ, maxZ } = map.bounds;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const pad = 6;
    const drawW = size - pad * 2;
    const drawH = size - pad * 2;

    const toCanvasX = (wx: number) => pad + ((wx - minX) / spanX) * drawW;
    const toCanvasY = (wz: number) => pad + ((wz - minZ) / spanZ) * drawH;

    // 1. Background plate
    ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
    ctx.fillRect(0, 0, size, size);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gx = (size / 4) * i;
      const gy = (size / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(size, gy);
      ctx.stroke();
    }

    // 2. Map structure footprints (skip giant ground planes & non-solid decor)
    for (const block of map.blocks) {
      if (block.noCollision) continue;
      if (block.size[0] >= spanX * 0.8 && block.size[2] >= spanZ * 0.8) continue;
      if (block.position[1] > 10) continue;

      const x0 = toCanvasX(block.position[0] - block.size[0] * 0.5);
      const y0 = toCanvasY(block.position[2] - block.size[2] * 0.5);
      const w = Math.max(1.5, (block.size[0] / spanX) * drawW);
      const h = Math.max(1.5, (block.size[2] / spanZ) * drawH);

      ctx.fillStyle = block.isJumpPad
        ? 'rgba(56, 189, 248, 0.7)'
        : 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(x0, y0, w, h);
    }

    // 3. Sector A & B Zones
    const pulse = 0.55 + Math.sin(Date.now() * 0.01) * 0.45;
    for (const sec of snapshot.sectors) {
      const cx = toCanvasX(sec.x);
      const cy = toCanvasY(sec.z);
      const rPx = Math.max(8, (sec.radius / spanX) * drawW);
      const isInv = sec.owner === 'invaders';

      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = isInv ? 'rgba(239, 68, 68, 0.35)' : 'rgba(37, 99, 235, 0.35)';
      ctx.fill();

      ctx.lineWidth = sec.underAttack ? 2.2 : 1.5;
      ctx.strokeStyle = sec.underAttack
        ? `rgba(251, 191, 36, ${pulse})`
        : isInv
          ? '#F87171'
          : '#60A5FA';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${isMobile ? 9 : 11}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sec.id, cx, cy);
    }

    // 3b. Capture The Flag Markers (Red & Blue Flags)
    if (snapshot.ctfFlags) {
      for (const fl of snapshot.ctfFlags) {
        const fx = toCanvasX(fl.x);
        const fy = toCanvasY(fl.z);
        const flagColor = fl.team === 'red' ? '#EF4444' : '#3B82F6';

        // Outer halo if dropped or carried
        if (fl.status !== 'at_base') {
          ctx.beginPath();
          ctx.arc(fx, fy, isMobile ? 6.5 : 8, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Flag pole + triangular pennant
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx - 2, fy + 4.5);
        ctx.lineTo(fx - 2, fy - 5);
        ctx.stroke();

        ctx.fillStyle = flagColor;
        ctx.beginPath();
        ctx.moveTo(fx - 1.5, fy - 5);
        ctx.lineTo(fx + 5.5, fy - 2.5);
        ctx.lineTo(fx - 1.5, fy + 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3c. Battle Royale Safe Zone, Next Zone, Loot Dots & POI Labels
    if (snapshot.safeZone) {
      const sz = snapshot.safeZone;
      const sx = toCanvasX(sz.centerX);
      const sy = toCanvasY(sz.centerZ);
      const sr = Math.max(2, (sz.radius / spanX) * drawW);

      // Tint area outside the active safe zone
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.arc(sx, sy, sr, 0, Math.PI * 2, true);
      ctx.fillStyle = sz.isShrinking
        ? 'rgba(239, 68, 68, 0.28)'
        : 'rgba(14, 165, 233, 0.24)';
      ctx.fill();
      ctx.restore();

      // Active safe zone ring
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.strokeStyle = sz.isShrinking ? '#EF4444' : '#38BDF8';
      ctx.lineWidth = isMobile ? 1.5 : 2;
      ctx.stroke();

      // Next safe zone dashed guide ring
      if (sz.nextRadius > 1) {
        const nx = toCanvasX(sz.nextCenterX);
        const ny = toCanvasY(sz.nextCenterZ);
        const nr = Math.max(2, (sz.nextRadius / spanX) * drawW);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (snapshot.nearbyLootDots) {
      for (const dot of snapshot.nearbyLootDots) {
        const lx = toCanvasX(dot.x);
        const ly = toCanvasY(dot.z);
        ctx.fillStyle = dot.color;
        ctx.fillRect(lx - 1.2, ly - 1.2, 2.4, 2.4);
      }
    }

    if (snapshot.poiLabels && !isMobile) {
      ctx.font = '700 6.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (const poi of snapshot.poiLabels) {
        const pxLabel = toCanvasX(poi.x);
        const pyLabel = toCanvasY(poi.z);
        ctx.fillText(poi.name.split(' ')[0], pxLabel, pyLabel);
      }
    }

    // 3d. Battle Royale Cargo Plane Flight Route & Moving Plane Icon
    if (snapshot.planeRoute) {
      const pr = snapshot.planeRoute;
      const sx = toCanvasX(pr.startX);
      const sy = toCanvasY(pr.startZ);
      const ex = toCanvasX(pr.endX);
      const ey = toCanvasY(pr.endZ);
      const cx = toCanvasX(pr.currentX);
      const cy = toCanvasY(pr.currentZ);

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = isMobile ? 1.2 : 1.6;
      ctx.stroke();
      ctx.restore();

      // Rotated airplane icon oriented along flight direction
      const angle = Math.atan2(ey - sy, ex - sx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const s = isMobile ? 0.75 : 1.05;
      ctx.scale(s, s);

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#0B1D47';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(1, 2);
      ctx.lineTo(-1, 6.5);
      ctx.lineTo(-3, 6.5);
      ctx.lineTo(-1.8, 1.8);
      ctx.lineTo(-5.5, 1.4);
      ctx.lineTo(-6.8, 3.6);
      ctx.lineTo(-7.8, 3.6);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-7.8, -3.6);
      ctx.lineTo(-6.8, -3.6);
      ctx.lineTo(-5.5, -1.4);
      ctx.lineTo(-1.8, -1.8);
      ctx.lineTo(-3, -6.5);
      ctx.lineTo(-1, -6.5);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Bots (Teammates & Enemies)
    for (const ent of snapshot.entities) {
      const ex = toCanvasX(ent.x);
      const ey = toCanvasY(ent.z);
      ctx.beginPath();
      ctx.arc(ex, ey, isMobile ? 2.4 : 3, 0, Math.PI * 2);

      if (ent.team === 'invaders') {
        ctx.fillStyle = '#EF4444';
      } else if (ent.team === 'defenders') {
        ctx.fillStyle = '#3B82F6';
      } else if (ent.team === 'ally') {
        ctx.fillStyle = '#22D3EE';
      } else {
        ctx.fillStyle = '#FB923C';
      }
      ctx.fill();
    }

    // 5. Player Arrow Indicator
    const px = toCanvasX(snapshot.playerX);
    const py = toCanvasY(snapshot.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snapshot.playerYaw);

    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#000000';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [mapId, snapshot, isMobile]);

  if (!snapshot) return null;

  return (
    <div className="bg-black/75 border border-white/20 rounded-xl p-1 shadow-xl">
      <canvas
        ref={canvasRef}
        style={{
          width: isMobile ? 76 : 138,
          height: isMobile ? 76 : 138,
        }}
        className="rounded-lg block"
      />
      <div className="flex items-center justify-between px-1 pt-0.5 text-[9px] font-mono font-bold text-gray-400">
        <span>RADAR</span>
        {snapshot.safeZone ? (
          <span className={snapshot.safeZone.isShrinking ? 'text-rose-400' : 'text-sky-300'}>
            {snapshot.safeZone.isShrinking ? 'SHRINK' : 'ZONE'}
          </span>
        ) : snapshot.sectors.length > 0 ? (
          <span className="text-cyan-300">A / B</span>
        ) : snapshot.ctfFlags && snapshot.ctfFlags.length > 0 ? (
          <span className="text-amber-300">FLAGS</span>
        ) : null}
      </div>
    </div>
  );
};
