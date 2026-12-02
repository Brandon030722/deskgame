import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { OJO_SPRING } from './ojoMotion';
import type { TooltipTheme } from './GameTooltip';

export type TactileTheme = 'walnut' | 'splendor' | 'lifeboat' | 'avalon' | 'uno' | 'catan';

/**
 * Chamfered Octagonal Guild Plaque Button with SVG Metallic Bevel & 4 Brass Rivets.
 * Active state illuminates an inset cabochon indicator gem instead of a flat ring.
 */
export function BrassPlaqueButton({
  children,
  theme = 'splendor',
  active = false,
  onClick,
  icon,
  tipTitle,
  tipDesc,
  tipBadge,
  className = '',
}: {
  children: ReactNode;
  theme?: TactileTheme;
  active?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  tipTitle: string;
  tipDesc: string;
  tipBadge?: string;
  className?: string;
}) {
  const isLifeboat = theme === 'lifeboat';
  const strokeMain = isLifeboat
    ? active
      ? '#FFFFFF'
      : '#93C5FD'
    : active
      ? '#FDE68A'
      : '#B45309';

  const bgGradient = isLifeboat
    ? active
      ? 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 65%, #BAE6FD 100%)'
      : 'linear-gradient(180deg, #0D3E6D 0%, #072340 100%)'
    : active
      ? 'linear-gradient(180deg, #7C441B 0%, #4A250C 68%, #2E1505 100%)'
      : 'linear-gradient(180deg, #2B190E 0%, #170D07 100%)';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ y: 1, scale: 0.97 }}
      transition={OJO_SPRING.click}
      data-tip-title={tipTitle}
      data-tip-desc={tipDesc}
      data-tip-badge={tipBadge}
      data-tip-theme={theme as TooltipTheme}
      aria-label={tipTitle}
      style={{
        filter: active
          ? isLifeboat
            ? 'drop-shadow(0 6px 12px rgba(56,189,248,0.45)) drop-shadow(0 3px 0 #075985)'
            : 'drop-shadow(0 6px 12px rgba(245,158,11,0.35)) drop-shadow(0 3px 0 #451A03)'
          : 'drop-shadow(0 3px 0 rgba(0,0,0,0.75))',
      }}
      className={`group relative inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black transition-transform focus-visible:outline-none ${
        isLifeboat
          ? active
            ? 'text-sky-950'
            : 'text-sky-100'
          : active
            ? 'text-amber-100'
            : 'text-amber-200/75 hover:text-amber-100'
      } ${className}`}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath:
            'polygon(7px 0%, calc(100% - 7px) 0%, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0% calc(100% - 7px), 0% 7px)',
          background: bgGradient,
        }}
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 120 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon
          points="7,1 113,1 119,7 119,33 113,39 7,39 1,33 1,7"
          fill="none"
          stroke={strokeMain}
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points="9,4 111,4 116,9 116,31 111,36 9,36 4,31 4,9"
          fill="none"
          stroke={isLifeboat ? '#E0F2FE' : '#FDE68A'}
          strokeOpacity={active ? '0.5' : '0.18'}
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx="8" cy="8" r="1.4" fill={strokeMain} opacity="0.85" />
        <circle cx="112" cy="8" r="1.4" fill={strokeMain} opacity="0.85" />
        <circle cx="8" cy="32" r="1.4" fill={strokeMain} opacity="0.85" />
        <circle cx="112" cy="32" r="1.4" fill={strokeMain} opacity="0.85" />
      </svg>

      {/* Inset Glowing Cabochon Jewel Indicator */}
      <span
        className={`relative z-10 h-2.5 w-2.5 shrink-0 rounded-full border ${
          active
            ? isLifeboat
              ? 'border-sky-800 bg-sky-500 shadow-[0_0_6px_#0ea5e9]'
              : 'border-amber-200 bg-emerald-400 shadow-[0_0_7px_#34d399]'
            : 'border-white/20 bg-black/55'
        }`}
      />
      {icon && <span className="relative z-10">{icon}</span>}
      <span className="relative z-10 flex items-center gap-1.5">{children}</span>
    </motion.button>
  );
}

/**
 * Custom V-Notched Swallowtail Pennant Navigation Button (燕尾旗铭牌按钮)
 */
export function SwallowtailButton({
  children,
  theme = 'splendor',
  onClick,
  icon,
  tipTitle,
  tipDesc,
}: {
  children: ReactNode;
  theme?: TactileTheme;
  onClick?: () => void;
  icon?: ReactNode;
  tipTitle: string;
  tipDesc: string;
}) {
  const isLifeboat = theme === 'lifeboat';
  const isAvalon = theme === 'avalon';
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ x: -2 }}
      whileTap={{ scale: 0.96 }}
      transition={OJO_SPRING.click}
      data-tip-title={tipTitle}
      data-tip-desc={tipDesc}
      data-tip-theme={theme}
      aria-label={tipTitle}
      style={{
        filter: isLifeboat
          ? 'drop-shadow(0 4px 10px rgba(2,16,34,0.6))'
          : isAvalon
            ? 'drop-shadow(0 4px 12px rgba(4,12,38,0.8))'
            : 'drop-shadow(0 4px 10px rgba(0,0,0,0.85))',
      }}
      className={`relative inline-flex items-center gap-1.5 py-1.5 pl-4 pr-6 text-xs font-black focus-visible:outline-none ${
        isLifeboat ? 'text-sky-950' : isAvalon ? 'text-amber-100' : 'text-amber-100'
      }`}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath: 'polygon(10px 0%, 100% 0%, calc(100% - 10px) 50%, 100% 100%, 10px 100%, 0% 50%)',
          background: isLifeboat
            ? 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 100%)'
            : isAvalon
              ? 'linear-gradient(180deg, #1E3A8A 0%, #0F172A 100%)'
              : 'linear-gradient(180deg, #4B2C16 0%, #241309 100%)',
        }}
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 36"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon
          points="9,1 98,1 89,18 98,35 9,35 1,18"
          fill="none"
          stroke={isLifeboat ? '#0284C7' : isAvalon ? '#FBBF24' : '#F59E0B'}
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="relative z-10 flex items-center gap-1.5">
        {icon}
        <span>{children}</span>
      </span>
    </motion.button>
  );
}

/**
 * Pointed Heraldic Heater Shield Badge (尖底纹章盾牌徽记)
 */
export function HeaterShieldBadge({
  children,
  variant = 'gold',
  className = '',
}: {
  children: ReactNode;
  variant?: 'gold' | 'navy' | 'crimson' | 'sapphire';
  className?: string;
}) {
  const palette =
    variant === 'navy'
      ? { top: '#0E487B', bot: '#06203B', stroke: '#E0F2FE', text: 'text-white' }
      : variant === 'sapphire'
        ? { top: '#1D4ED8', bot: '#172554', stroke: '#FDE68A', text: 'text-amber-100' }
        : variant === 'crimson'
          ? { top: '#9F1239', bot: '#4C0519', stroke: '#FDE68A', text: 'text-amber-100' }
          : { top: '#FBBF24', bot: '#B45309', stroke: '#FEF3C7', text: 'text-stone-950' };

  return (
    <div
      className={`relative inline-flex items-center justify-center ${palette.text} ${className}`}
      style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))' }}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 40 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`sh_${variant}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.top} />
            <stop offset="100%" stopColor={palette.bot} />
          </linearGradient>
        </defs>
        <path
          d="M4,3 H36 V22 C36,33 20,41 20,41 C20,41 4,33 4,22 Z"
          fill={`url(#sh_${variant})`}
          stroke={palette.stroke}
          strokeWidth="2.2"
        />
      </svg>
      <span className="relative z-10 flex items-center justify-center font-mono font-black">
        {children}
      </span>
    </div>
  );
}

/**
 * Ornate Filigree Brass / Nautical Corner Guards for Boxes, Coffers, and Trays
 */
export function OrnateCornerBrackets({
  variant = 'brass',
  size = 20,
}: {
  variant?: 'brass' | 'nautical' | 'avalon';
  size?: number;
}) {
  const stroke =
    variant === 'nautical' ? '#BAE6FD' : variant === 'avalon' ? '#FBBF24' : '#F59E0B';
  const dot =
    variant === 'nautical' ? '#FFFFFF' : variant === 'avalon' ? '#93C5FD' : '#FDE68A';

  const Corner = ({ className }: { className: string }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`pointer-events-none absolute z-30 ${className}`}
      aria-hidden="true"
    >
      <path d="M2 16V4C2 2.9 2.9 2 4 2H16" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5.5 11.5V6.5C5.5 5.9 5.9 5.5 6.5 5.5H11.5" stroke={dot} strokeOpacity="0.65" strokeWidth="1.1" />
      <circle cx="5" cy="5" r="1.5" fill={dot} />
    </svg>
  );

  return (
    <>
      <Corner className="left-1 top-1" />
      <Corner className="right-1 top-1 rotate-90" />
      <Corner className="bottom-1 right-1 rotate-180" />
      <Corner className="bottom-1 left-1 -rotate-90" />
    </>
  );
}

/**
 * 8-Lugged Antique Brass Ship's Compass / Telegraph Medallion Button
 */
export function CompassLugMedallion({
  icon,
  label,
  active = false,
  accent = 'sky',
  onClick,
  tipTitle,
  tipDesc,
  tipBadge,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  accent?: 'sky' | 'amber' | 'rose';
  onClick: () => void;
  tipTitle: string;
  tipDesc: string;
  tipBadge?: string;
}) {
  const dialColors = active
    ? 'from-amber-200 via-amber-400 to-amber-600 text-stone-950'
    : accent === 'rose'
      ? 'from-white via-rose-50 to-rose-100 text-rose-800'
      : accent === 'amber'
        ? 'from-white via-amber-50 to-amber-100 text-amber-900'
        : 'from-white via-sky-50 to-sky-100 text-sky-950';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -3, scale: 1.05 }}
      whileTap={{ y: 1, scale: 0.94 }}
      transition={OJO_SPRING.click}
      data-tip-title={tipTitle}
      data-tip-desc={tipDesc}
      data-tip-badge={tipBadge}
      data-tip-theme="lifeboat"
      aria-label={tipTitle}
      style={{ filter: 'drop-shadow(0 6px 12px rgba(2,14,32,0.8))' }}
      className="group relative flex flex-col items-center focus-visible:outline-none"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        {/* 8-Lugged Brushed Brass Bezel SVG */}
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="lugBrass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={active ? '#FEF08A' : '#FDE68A'} />
              <stop offset="48%" stopColor={active ? '#F59E0B' : '#D97706'} />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
          </defs>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 32 32)`}>
              <rect x="29" y="1" width="6" height="7" rx="2" fill="url(#lugBrass)" stroke="#451A03" strokeWidth="0.9" />
            </g>
          ))}
          <circle cx="32" cy="32" r="26" fill="url(#lugBrass)" stroke="#FEF3C7" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="22" fill="#072340" />
        </svg>

        {/* Sunken Porcelain Enamel Dial */}
        <div
          className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_2px_4px_rgba(0,0,0,0.65)] ${dialColors}`}
        >
          {icon}
        </div>
      </div>

      {/* Riveted Brass Nameplate Ribbon Under Dial */}
      <span
        className={`relative -mt-2 z-20 px-2.5 py-0.5 text-[10px] font-black tracking-wide shadow ${
          active ? 'bg-amber-300 text-stone-950' : 'bg-[#093259] text-sky-100'
        }`}
        style={{
          clipPath: 'polygon(4px 0%, calc(100% - 4px) 0%, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0% 50%)',
        }}
      >
        {label}
      </span>
    </motion.button>
  );
}
