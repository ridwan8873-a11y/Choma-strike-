import React, { useEffect, useRef } from 'react';

/**
 * Custom low-poly, flat-shaded colorful cartoon battle scene for the Color Clash Event banner.
 * Replicates the red vs blue soldier shootout over a wooden crate with arena blocks behind.
 */
export const ColorClashBannerCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const W = 520;
    const H = 310;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Vibrant Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.68);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.55, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Soft flat-shaded clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const cloud = (cx: number, cy: number, s: number) => {
      ctx.beginPath();
      ctx.roundRect(cx - 28 * s, cy - 8 * s, 56 * s, 16 * s, 8 * s);
      ctx.roundRect(cx - 14 * s, cy - 17 * s, 28 * s, 14 * s, 7 * s);
      ctx.fill();
    };
    cloud(95, 42, 0.9);
    cloud(435, 36, 1.05);

    // 2. Arena Ground
    const ground = ctx.createLinearGradient(0, H * 0.62, 0, H);
    ground.addColorStop(0, '#94a3c4');
    ground.addColorStop(1, '#64748b');
    ctx.fillStyle = ground;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);

    // Subtle ground court stripes
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.72);
    ctx.lineTo(W, H * 0.66);
    ctx.lineTo(W, H * 0.76);
    ctx.lineTo(0, H * 0.85);
    ctx.closePath();
    ctx.fill();

    // Helper for isometric/flat-shaded 3D blocks
    const drawBlock = (
      x: number,
      y: number,
      w: number,
      h: number,
      d: number,
      front: string,
      side: string,
      top: string
    ) => {
      // Front face
      ctx.fillStyle = front;
      ctx.fillRect(x, y, w, h);
      // Right side face
      ctx.fillStyle = side;
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w + d, y - d * 0.4);
      ctx.lineTo(x + w + d, y + h - d * 0.4);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      // Top face
      ctx.fillStyle = top;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d, y - d * 0.4);
      ctx.lineTo(x + w + d, y - d * 0.4);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
    };

    // 3. Colorful Low-Poly Arena Buildings
    // Far left yellow tower with dark window cutout
    drawBlock(-10, 92, 118, 125, 28, '#facc15', '#eab308', '#fde047');
    ctx.fillStyle = '#a16207';
    ctx.fillRect(28, 126, 26, 36);
    ctx.fillRect(68, 126, 22, 36);

    // Mid-left blue cover & skyway bridge
    drawBlock(110, 148, 62, 65, 16, '#2563eb', '#1d4ed8', '#60a5fa');
    drawBlock(145, 120, 75, 28, 12, '#f59e0b', '#d97706', '#fbbf24');

    // Center-right green & yellow & crimson structures
    drawBlock(278, 145, 58, 62, 16, '#22c55e', '#16a34a', '#4ade80');
    drawBlock(315, 110, 68, 92, 22, '#f59e0b', '#d97706', '#fcd34d');
    drawBlock(395, 118, 64, 88, 22, '#3b82f6', '#1d4ed8', '#60a5fa');
    drawBlock(452, 85, 76, 125, 24, '#ec4899', '#be185d', '#f472b6');

    // Foreground left crimson wall corner
    drawBlock(-18, 165, 65, 95, 18, '#ef4444', '#dc2626', '#f87171');

    // Diagonal bright yellow accent beam top-left
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(72, 62);
    ctx.lineTo(0, 56);
    ctx.closePath();
    ctx.fill();

    // 4. Center Wooden Supply Crate
    const drawCrate = (cx: number, cy: number, size: number) => {
      drawBlock(cx, cy, size, size, 16, '#d99b52', '#b47b38', '#eab364');
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx + 4, cy + 4, size - 8, size - 8);
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy + 5);
      ctx.lineTo(cx + size - 5, cy + size - 5);
      ctx.stroke();
    };
    drawCrate(210, 198, 56);

    // 5. Blue Fighter (Right Midground)
    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(420, 268, 42, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    drawBlock(398, 212, 16, 48, 7, '#1d4ed8', '#1e40af', '#3b82f6');
    drawBlock(424, 210, 16, 46, 7, '#2563eb', '#1d4ed8', '#60a5fa');
    // Torso
    drawBlock(396, 164, 42, 50, 12, '#2563eb', '#1d4ed8', '#60a5fa');
    // Head & visor
    drawBlock(403, 124, 30, 34, 12, '#3b82f6', '#2563eb', '#93c5fd');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(403, 134, 16, 9);
    // Blue Rifle pointing left
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(352, 178, 52, 13);
    ctx.fillRect(374, 190, 9, 14);
    ctx.fillStyle = '#475569';
    ctx.fillRect(344, 181, 14, 6);

    // Blue fighter muzzle flash (pointing left)
    const drawMuzzle = (mx: number, my: number, scale: number, dir: 1 | -1) => {
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(dir * scale, scale);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(28, -22);
      ctx.lineTo(18, -4);
      ctx.lineTo(44, 0);
      ctx.lineTo(18, 6);
      ctx.lineTo(26, 22);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(20, -12);
      ctx.lineTo(14, -2);
      ctx.lineTo(32, 0);
      ctx.lineTo(14, 4);
      ctx.lineTo(20, 12);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawMuzzle(342, 184, 0.85, -1);

    // 6. Red Hero Fighter (Left Foreground - larger hero silhouette matching reference)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(98, 294, 72, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso & shoulders (Red low-poly)
    drawBlock(38, 178, 92, 132, 24, '#ef4444', '#dc2626', '#f87171');
    // Left arm supporting rifle
    drawBlock(104, 212, 46, 30, 14, '#f87171', '#ef4444', '#fca5a5');
    // Head
    drawBlock(54, 102, 62, 66, 22, '#ef4444', '#dc2626', '#f87171');
    // Dark cool visor
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(92, 122, 24, 14);

    // Dark heavy Rifle held by Red Hero
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(108, 198, 98, 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(114, 192, 54, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(142, 222, 16, 28); // magazine
    ctx.fillRect(204, 203, 24, 10); // barrel

    // Big bright cartoon muzzle flash!
    drawMuzzle(230, 208, 1.35, 1);

    // Flying yellow bullet streak
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(272, 204, 28, 4);

    ctx.restore();
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-cover block"
    />
  );
};

export const CoinsStackSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none">
    <ellipse cx="18" cy="36" rx="11" ry="4.5" fill="#d97706" />
    <ellipse cx="18" cy="33" rx="11" ry="4.5" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" />
    <ellipse cx="18" cy="27" rx="11" ry="4.5" fill="#d97706" />
    <ellipse cx="18" cy="24" rx="11" ry="4.5" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
    <ellipse cx="30" cy="30" rx="10" ry="4" fill="#b45309" />
    <ellipse cx="30" cy="27" rx="10" ry="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" />
    <ellipse cx="30" cy="21" rx="10" ry="4" fill="#d97706" />
    <ellipse cx="30" cy="18" rx="10" ry="4" fill="#fef08a" stroke="#92400e" strokeWidth="1.5" />
    <circle cx="24" cy="12" r="7" fill="#fde047" stroke="#b45309" strokeWidth="1.8" />
    <text x="24" y="15.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#92400e">$</text>
  </svg>
);

export const PrismWeaponSvg: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 64 40" className={className} fill="none">
    <defs>
      <linearGradient id="prismGrad" x1="0" y1="0" x2="64" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ec4899" />
        <stop offset="50%" stopColor="#8b5cf6" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
    </defs>
    <path
      d="M8 14h38l8 3v5h-6l-4 3H34l-3 10h-7l2-10H18l-5 10H6l4-14-3-4 1-3z"
      fill="url(#prismGrad)"
      stroke="#1e1b4b"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <rect x="20" y="16" width="16" height="4" rx="1" fill="#f8fafc" fillOpacity="0.45" />
    <rect x="48" y="18" width="10" height="3" rx="1" fill="#38bdf8" />
  </svg>
);

export const GoldCrownSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 40" className={className} fill="none">
    <path
      d="M6 31L4 12l12 9 8-14 8 14 12-9-2 19H6z"
      fill="#facc15"
      stroke="#92400e"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <rect x="7" y="31" width="34" height="5" rx="2" fill="#eab308" stroke="#92400e" strokeWidth="2" />
    <circle cx="24" cy="6" r="2.8" fill="#fef08a" stroke="#92400e" strokeWidth="1.5" />
    <circle cx="4" cy="11" r="2.2" fill="#fef08a" stroke="#92400e" strokeWidth="1.5" />
    <circle cx="44" cy="11" r="2.2" fill="#fef08a" stroke="#92400e" strokeWidth="1.5" />
  </svg>
);

export const ColorKingPortraitSvg: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 88" className={className} fill="none">
    {/* Torso */}
    <rect x="16" y="54" width="48" height="34" rx="10" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" />
    {/* Head */}
    <rect x="21" y="22" width="38" height="36" rx="11" fill="#f87171" stroke="#7f1d1d" strokeWidth="2.5" />
    {/* Sunglasses */}
    <rect x="24" y="32" width="14" height="10" rx="2.5" fill="#0f172a" />
    <rect x="42" y="32" width="14" height="10" rx="2.5" fill="#0f172a" />
    <rect x="37" y="35" width="6" height="3" fill="#0f172a" />
    <rect x="26" y="34" width="5" height="2" fill="#f8fafc" fillOpacity="0.6" />
    <rect x="44" y="34" width="5" height="2" fill="#f8fafc" fillOpacity="0.6" />
    {/* Golden Crown */}
    <path
      d="M23 24L19 8l11 7 10-12 10 12 11-7-4 16H23z"
      fill="#facc15"
      stroke="#92400e"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <rect x="23" y="21" width="34" height="4.5" rx="1.5" fill="#eab308" stroke="#92400e" strokeWidth="1.8" />
  </svg>
);
