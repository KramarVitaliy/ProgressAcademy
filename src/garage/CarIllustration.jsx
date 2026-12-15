import React, { useId } from 'react';
import {
  PAINT_OPTIONS,
  WHEEL_OPTIONS,
  NEON_OPTIONS,
} from './carsData';

// Геометрія 8 оригінальних силуетів (viewBox 0 0 360 150, авто дивиться праворуч)
const CAR_SHAPES = {
  // Культовий японський 4-дверний спорт-седан 90-х (у стилі MK-II JZX90/100)
  'samurai-mk2': {
    body: 'M 36 106 L 34 86 L 44 74 L 94 71 L 126 44 L 220 44 L 254 71 L 316 76 Q 326 78 328 89 L 328 106 Q 328 112 318 112 L 44 112 Q 36 112 36 106 Z',
    windows: 'M 103 70 L 130 49 L 216 49 L 245 70 Z',
    pillarX: 174,
    frontWheel: { x: 268, y: 112, r: 21 },
    rearWheel: { x: 92, y: 112, r: 21 },
    spoilerBase: { x: 46, y: 74 },
    headlight: 'M 314 79 L 327 81 L 326 90 L 312 89 Z',
    taillight: 'M 35 77 L 51 77 L 50 88 L 35 88 Z',
    grille: 'M 318 94 L 328 94 L 328 102 L 317 102 Z',
    decalY: 88,
    trimLine: 'M 52 91 L 308 92',
    exhaust: { x: 28, y: 105 },
  },
  // Компактний міський хетчбек
  'city-spark': {
    body: 'M 64 106 L 62 84 Q 65 54 100 46 L 194 45 Q 218 46 238 71 L 288 78 Q 298 81 300 92 L 300 106 Q 300 112 290 112 L 72 112 Q 64 112 64 106 Z',
    windows: 'M 86 71 Q 92 52 108 51 L 192 51 Q 210 52 228 71 Z',
    pillarX: 158,
    frontWheel: { x: 248, y: 112, r: 20 },
    rearWheel: { x: 112, y: 112, r: 20 },
    spoilerBase: { x: 80, y: 50 },
    headlight: 'M 284 80 L 298 83 L 297 92 L 283 90 Z',
    taillight: 'M 63 75 L 74 75 L 74 88 L 63 88 Z',
    grille: 'M 290 96 L 300 96 L 300 103 L 289 103 Z',
    decalY: 88,
    trimLine: 'M 82 92 L 278 92',
    exhaust: { x: 56, y: 106 },
  },
  // Ралійний седан із повітрозабірником на капоті
  'rally-subi': {
    body: 'M 38 106 L 38 84 L 46 72 L 96 70 L 128 43 L 214 43 L 248 70 L 314 75 Q 324 78 326 89 L 326 106 Q 326 112 316 112 L 46 112 Q 38 112 38 106 Z',
    windows: 'M 104 69 L 132 48 L 210 48 L 240 69 Z',
    pillarX: 174,
    hoodScoop: 'M 262 71 L 276 64 L 288 64 L 286 73 Z',
    frontWheel: { x: 266, y: 112, r: 21 },
    rearWheel: { x: 94, y: 112, r: 21 },
    spoilerBase: { x: 48, y: 72 },
    headlight: 'M 312 78 L 325 81 L 324 90 L 311 89 Z',
    taillight: 'M 38 76 L 52 76 L 52 88 L 38 88 Z',
    grille: 'M 316 94 L 326 94 L 326 103 L 315 103 Z',
    decalY: 88,
    trimLine: 'M 54 91 L 306 91',
    exhaust: { x: 30, y: 105 },
  },
  // Японське спорткупе
  'horizon-gt': {
    body: 'M 34 106 L 34 83 L 44 71 L 100 68 L 136 42 L 220 43 L 256 69 L 322 76 Q 332 79 332 90 L 332 106 Q 332 112 320 112 L 42 112 Q 34 112 34 106 Z',
    windows: 'M 112 67 L 140 47 L 216 48 L 246 68 Z',
    pillarX: 194,
    frontWheel: { x: 272, y: 112, r: 22 },
    rearWheel: { x: 92, y: 112, r: 22 },
    spoilerBase: { x: 46, y: 71 },
    headlight: 'M 316 79 L 331 82 L 330 90 L 315 89 Z',
    taillight: 'M 34 75 L 48 75 L 48 89 L 34 89 Z',
    grille: 'M 320 95 L 332 95 L 332 103 L 318 103 Z',
    decalY: 87,
    trimLine: 'M 54 90 L 312 91',
    exhaust: { x: 26, y: 105 },
  },
  // Класичний фастбек масл-кар
  'thunder-v8': {
    body: 'M 32 106 L 34 82 L 48 72 L 96 67 L 138 43 L 214 43 L 246 68 L 320 71 Q 332 73 332 88 L 330 106 Q 330 112 318 112 L 40 112 Q 32 112 32 106 Z',
    windows: 'M 108 67 L 142 48 L 210 48 L 238 67 Z',
    pillarX: 186,
    hoodScoop: 'M 254 69 L 274 61 L 296 63 L 296 70 Z',
    frontWheel: { x: 270, y: 112, r: 22 },
    rearWheel: { x: 90, y: 112, r: 22 },
    spoilerBase: { x: 48, y: 72 },
    headlight: 'M 322 76 L 332 78 L 331 88 L 321 87 Z',
    taillight: 'M 33 77 L 44 77 L 43 90 L 33 90 Z',
    grille: 'M 322 93 L 332 93 L 331 103 L 321 103 Z',
    decalY: 87,
    trimLine: 'M 50 89 L 316 89',
    exhaust: { x: 24, y: 105 },
  },
  // Квадратний позашляховик 4×4 із запасним колесом
  'titan-4x4': {
    body: 'M 56 102 L 56 44 Q 56 38 64 38 L 216 38 Q 226 38 232 48 L 244 68 L 310 70 Q 320 72 320 84 L 320 102 Q 320 108 310 108 L 64 108 Q 56 108 56 102 Z',
    windows: 'M 68 68 L 68 46 L 216 46 L 234 68 Z',
    pillarX: 152,
    spareTire: true,
    frontWheel: { x: 266, y: 108, r: 24 },
    rearWheel: { x: 108, y: 108, r: 24 },
    spoilerBase: { x: 64, y: 38 },
    headlight: 'M 308 74 L 320 75 L 320 86 L 308 86 Z',
    taillight: 'M 56 76 L 64 76 L 64 90 L 56 90 Z',
    grille: 'M 312 90 L 320 90 L 320 100 L 312 100 Z',
    decalY: 86,
    trimLine: 'M 68 88 L 304 88',
    exhaust: { x: 48, y: 102 },
  },
  // Футуристичний клиноподібний електропікап
  'cyber-wedge': {
    body: 'M 36 105 L 36 70 L 182 36 L 326 76 L 326 105 Q 326 111 316 111 L 46 111 Q 36 111 36 105 Z',
    windows: 'M 118 65 L 182 43 L 266 67 Z',
    pillarX: 184,
    frontWheel: { x: 268, y: 110, r: 23 },
    rearWheel: { x: 96, y: 110, r: 23 },
    spoilerBase: { x: 44, y: 70 },
    headlight: 'M 306 76 L 326 78 L 326 84 L 305 83 Z',
    taillight: 'M 36 72 L 56 72 L 56 78 L 36 78 Z',
    grille: 'M 316 95 L 326 95 L 326 103 L 316 103 Z',
    decalY: 87,
    trimLine: 'M 42 86 L 320 88',
    exhaust: null,
  },
  // Низький гіперкар
  'hyper-nova': {
    body: 'M 28 108 L 32 82 L 54 68 L 116 64 L 166 42 L 236 44 L 274 69 L 330 82 Q 338 86 336 96 L 334 108 Q 332 114 320 114 L 38 114 Q 28 114 28 108 Z',
    windows: 'M 134 65 L 172 47 L 232 49 L 262 69 Z',
    pillarX: 212,
    sideIntake: 'M 148 82 L 188 78 L 176 102 L 142 100 Z',
    frontWheel: { x: 276, y: 114, r: 21 },
    rearWheel: { x: 90, y: 114, r: 22 },
    spoilerBase: { x: 42, y: 70 },
    headlight: 'M 314 82 L 334 86 L 332 93 L 312 90 Z',
    taillight: 'M 30 80 L 48 78 L 48 88 L 30 89 Z',
    grille: 'M 322 98 L 335 98 L 334 105 L 320 105 Z',
    decalY: 91,
    trimLine: 'M 52 94 L 312 95',
    exhaust: { x: 22, y: 108 },
  },
};

function WheelSvg({ cx, cy, r, styleId }) {
  const wheelOpt = WHEEL_OPTIONS.find((w) => w.id === styleId) || WHEEL_OPTIONS[0];
  return (
    <g>
      {/* Шина */}
      <circle cx={cx} cy={cy} r={r} fill="#0f172a" stroke="#1e293b" strokeWidth="2.5" />
      <circle cx={cx} cy={cy} r={r - 4} fill="#1e293b" />
      {/* Ободок диска */}
      <circle cx={cx} cy={cy} r={r - 6} fill={wheelOpt.rimColor} stroke={wheelOpt.accent} strokeWidth="2" />

      {styleId === 'classic' && (
        <>
          <circle cx={cx} cy={cy} r={r - 11} fill="#94a3b8" />
          <circle cx={cx} cy={cy} r="3.5" fill="#1e293b" />
        </>
      )}

      {styleId === 'sport5' && (
        <g stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round">
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos(rad) * (r - 8)}
                y2={cy + Math.sin(rad) * (r - 8)}
              />
            );
          })}
          <circle cx={cx} cy={cy} r="4" fill={wheelOpt.accent} stroke="none" />
        </g>
      )}

      {styleId === 'gold-drift' && (
        <g>
          <circle cx={cx} cy={cy} r={r - 9} fill="#1e293b" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos(rad) * (r - 7)}
                y2={cy + Math.sin(rad) * (r - 7)}
                stroke="#fbbf24"
                strokeWidth="2.2"
              />
            );
          })}
          <circle cx={cx} cy={cy} r="4.5" fill="#fde68a" />
        </g>
      )}

      {styleId === 'cyber-turbo' && (
        <g>
          <circle cx={cx} cy={cy} r={r - 8} fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos(rad) * (r - 8)}
                y2={cy + Math.sin(rad) * (r - 8)}
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
            );
          })}
          <circle cx={cx} cy={cy} r="4.5" fill="#a855f7" />
        </g>
      )}
    </g>
  );
}

function SpoilerSvg({ base, styleId, paintHex }) {
  if (!styleId || styleId === 'none') return null;
  const { x, y } = base;

  if (styleId === 'lip') {
    return (
      <path
        d={`M ${x - 8} ${y - 4} L ${x + 14} ${y} L ${x + 12} ${y + 3} L ${x - 9} ${y} Z`}
        fill="#0f172a"
        stroke={paintHex}
        strokeWidth="1.2"
      />
    );
  }
  if (styleId === 'sport') {
    return (
      <g>
        <path d={`M ${x + 2} ${y} L ${x - 4} ${y - 12} L ${x + 4} ${y - 12} L ${x + 9} ${y} Z`} fill="#1e293b" />
        <path
          d={`M ${x - 16} ${y - 14} L ${x + 16} ${y - 10} L ${x + 14} ${y - 6} L ${x - 18} ${y - 10} Z`}
          fill={paintHex}
          stroke="#0f172a"
          strokeWidth="1.4"
        />
      </g>
    );
  }
  // gt-wing
  return (
    <g>
      <path d={`M ${x} ${y} L ${x - 7} ${y - 22} L ${x - 1} ${y - 22} L ${x + 6} ${y} Z`} fill="#0f172a" />
      <path
        d={`M ${x - 24} ${y - 25} L ${x + 16} ${y - 19} L ${x + 14} ${y - 14} L ${x - 26} ${y - 20} Z`}
        fill="#0f172a"
        stroke="#fbbf24"
        strokeWidth="1.5"
      />
      <rect x={x - 26} y={y - 27} width="5" height="12" rx="1.5" fill={paintHex} />
    </g>
  );
}

function DecalSvg({ decalId, y, clipId }) {
  if (!decalId || decalId === 'none') return null;
  return (
    <g clipPath={`url(#${clipId})`}>
      {decalId === 'stripe' && (
        <>
          <rect x="20" y={y - 5} width="320" height="5" fill="#ffffff" opacity="0.88" />
          <rect x="20" y={y + 2} width="320" height="2.5" fill="#fbbf24" opacity="0.9" />
        </>
      )}
      {decalId === 'bolt' && (
        <path
          d={`M 110 ${y + 6} L 165 ${y - 10} L 158 ${y - 1} L 218 ${y - 12} L 162 ${y + 8} L 169 ${y - 1} Z`}
          fill="#facc15"
          stroke="#ffffff"
          strokeWidth="1.5"
        />
      )}
      {decalId === 'stars' && (
        <g fill="#fde047" opacity="0.95">
          {[125, 160, 195, 228].map((sx, idx) => (
            <text key={sx} x={sx} y={y + (idx % 2 === 0 ? 4 : -4)} fontSize={idx % 2 === 0 ? '14' : '10'}>
              ★
            </text>
          ))}
        </g>
      )}
      {decalId === 'dragon' && (
        <g>
          <path
            d={`M 90 ${y + 10} Q 130 ${y - 18} 175 ${y - 4} T 260 ${y - 10} L 235 ${y + 8} Q 185 ${y + 2} 145 ${y + 12} Z`}
            fill="#fb923c"
            opacity="0.88"
          />
          <path
            d={`M 110 ${y + 8} Q 145 ${y - 10} 185 ${y} T 248 ${y - 4} L 228 ${y + 6} Z`}
            fill="#fef08a"
            opacity="0.9"
          />
        </g>
      )}
    </g>
  );
}

export default function CarIllustration({
  carId = 'samurai-mk2',
  paint = 'pearl',
  wheels = 'classic',
  spoiler = 'none',
  neon = 'none',
  decal = 'none',
  className = 'w-full h-36',
}) {
  const uid = useId().replace(/:/g, '');
  const shape = CAR_SHAPES[carId] || CAR_SHAPES['samurai-mk2'];
  const paintOpt = PAINT_OPTIONS.find((p) => p.id === paint) || PAINT_OPTIONS[0];
  const neonOpt = NEON_OPTIONS.find((n) => n.id === neon) || NEON_OPTIONS[0];

  const gradId = `paint_${uid}`;
  const glassId = `glass_${uid}`;
  const clipId = `bodyclip_${uid}`;
  const neonGlowId = `neon_${uid}`;

  return (
    <svg viewBox="0 0 360 150" className={className} role="img" aria-label={carId}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={paintOpt.hex} />
          <stop offset="68%" stopColor={paintOpt.hex} />
          <stop offset="100%" stopColor={paintOpt.darkHex} />
        </linearGradient>

        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#1e293b" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.98" />
        </linearGradient>

        <clipPath id={clipId}>
          <path d={shape.body} />
        </clipPath>

        {neonOpt.hex && (
          <filter id={neonGlowId} x="-25%" y="-80%" width="150%" height="260%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        )}
      </defs>

      {/* Тінь під авто */}
      <ellipse cx="182" cy="133" rx="146" ry="8" fill="#020617" opacity="0.55" />

      {/* Неонове підсвічування днища */}
      {neonOpt.hex && (
        <g>
          <ellipse
            cx="182"
            cy="126"
            rx="126"
            ry="7"
            fill={neonOpt.hex}
            opacity="0.7"
            filter={`url(#${neonGlowId})`}
          />
          <rect x="78" y="114" width="206" height="3.5" rx="2" fill={neonOpt.hex} opacity="0.95" />
        </g>
      )}

      {/* Запасне колесо позашляховика */}
      {shape.spareTire && (
        <rect x="42" y="64" width="15" height="34" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="2" />
      )}

      {/* Вихлопна труба */}
      {shape.exhaust && (
        <rect
          x={shape.exhaust.x}
          y={shape.exhaust.y}
          width="11"
          height="5"
          rx="2"
          fill="#94a3b8"
          stroke="#475569"
          strokeWidth="1"
        />
      )}

      {/* Спойлер */}
      <SpoilerSvg base={shape.spoilerBase} styleId={spoiler} paintHex={paintOpt.hex} />

      {/* Основний кузов */}
      <path d={shape.body} fill={`url(#${gradId})`} stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Глянцевий відблиск уздовж верхньої лінії */}
      <path d={shape.body} fill="#ffffff" opacity="0.12" clipPath={`url(#${clipId})`} transform="translate(0,-14)" />

      {/* Вініл / наліпка на кузові */}
      <DecalSvg decalId={decal} y={shape.decalY} clipId={clipId} />

      {/* Бокова лінія-молдинг */}
      {shape.trimLine && (
        <path d={shape.trimLine} stroke="#0f172a" strokeOpacity="0.28" strokeWidth="2" fill="none" />
      )}

      {/* Повітрозабірник на капоті (ралі / масл-кар) */}
      {shape.hoodScoop && (
        <path d={shape.hoodScoop} fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
      )}

      {/* Боковий повітрозабірник (гіперкар) */}
      {shape.sideIntake && (
        <path d={shape.sideIntake} fill="#0f172a" opacity="0.85" />
      )}

      {/* Вікна + стійка дверей */}
      <path d={shape.windows} fill={`url(#${glassId})`} stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
      {shape.pillarX && (
        <line
          x1={shape.pillarX}
          y1="45"
          x2={shape.pillarX - 3}
          y2="71"
          stroke="#0f172a"
          strokeWidth="3.5"
        />
      )}

      {/* Фари, ліхтарі, решітка */}
      <path d={shape.headlight} fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
      <path d={shape.taillight} fill="#ef4444" stroke="#991b1b" strokeWidth="1" />
      <path d={shape.grille} fill="#0f172a" />

      {/* Колісні арки */}
      <circle cx={shape.rearWheel.x} cy={shape.rearWheel.y} r={shape.rearWheel.r + 3.5} fill="#020617" />
      <circle cx={shape.frontWheel.x} cy={shape.frontWheel.y} r={shape.frontWheel.r + 3.5} fill="#020617" />

      {/* Колеса */}
      <WheelSvg cx={shape.rearWheel.x} cy={shape.rearWheel.y} r={shape.rearWheel.r} styleId={wheels} />
      <WheelSvg cx={shape.frontWheel.x} cy={shape.frontWheel.y} r={shape.frontWheel.r} styleId={wheels} />
    </svg>
  );
}
