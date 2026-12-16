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

    const size = isMobile ? 104 : 138;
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
    <div className="bg-black/75 border border-white/20 rounded-xl p-1 shadow-xl backdrop-blur-sm">
      <canvas
        ref={canvasRef}
        style={{
          width: isMobile ? 104 : 138,
          height: isMobile ? 104 : 138,
        }}
        className="rounded-lg block"
      />
      <div className="flex items-center justify-between px-1 pt-0.5 text-[9px] font-mono font-bold text-gray-400">
        <span>RADAR</span>
        {snapshot.sectors.length > 0 ? (
          <span className="text-cyan-300">A / B</span>
        ) : snapshot.ctfFlags && snapshot.ctfFlags.length > 0 ? (
          <span className="text-amber-300">FLAGS</span>
        ) : null}
      </div>
    </div>
  );
};
