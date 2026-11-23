import React, { useId } from 'react';

/**
 * Kio Health Botanical Leaf Emblem — lush emerald gradient leaf mark (#075E4D -> #079E7D -> #18B88D).
 */
export const KioLeafMark: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const dims =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`${dims} shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`kioLeafGrad-${uid}`} x1="6" y1="34" x2="35" y2="5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#075E4D" />
          <stop offset="50%" stopColor="#079E7D" />
          <stop offset="100%" stopColor="#35D0A2" />
        </linearGradient>
        <linearGradient id={`kioLeafSheen-${uid}`} x1="10" y1="28" x2="32" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {/* Main organic leaf silhouette */}
      <path
        d="M8.5 31.5C8.5 18 17 7.5 32.5 6.5C32 22 22.5 31.5 8.5 31.5Z"
        fill={`url(#kioLeafGrad-${uid})`}
      />
      {/* Upper soft botanical sheen */}
      <path
        d="M9.5 30.5C11 19 19 10.5 31.5 7.5C24.5 13 17.5 21 9.5 30.5Z"
        fill={`url(#kioLeafSheen-${uid})`}
      />
      {/* Central vein & stem */}
      <path
        d="M6.5 33.5C12.5 27.5 19.5 20 27.5 12"
        stroke="#FFFFFF"
        strokeOpacity="0.82"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M15.5 24.5C15.5 20.5 17 17.8 19.2 16"
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M19.8 20.2C22.8 19.8 25.2 18.4 26.8 16.5"
        stroke="#FFFFFF"
        strokeOpacity="0.48"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Translucent watercolor botanical leaf illustration for hero corners (adapts to Light & Dark themes).
 */
export const BotanicalLeafBackdrop: React.FC<{ className?: string }> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id={`kioHalo-${uid}`} cx="65%" cy="38%" r="60%">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`kioLeaf1-${uid}`} x1="80" y1="20" x2="210" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6AD5A2" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#079E7D" stopOpacity="0.24" />
        </linearGradient>
        <linearGradient id={`kioLeaf2-${uid}`} x1="120" y1="10" x2="215" y2="135" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94E2BA" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#087D65" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <circle cx="140" cy="86" r="82" fill={`url(#kioHalo-${uid})`} />
      {/* Graceful stem */}
      <path
        d="M188 188C178 145 162 96 135 45"
        stroke="var(--accent-primary)"
        strokeOpacity="0.26"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Upper-right upright leaf */}
      <path
        d="M158 95C154 55 174 22 204 10C208 48 190 80 158 95Z"
        fill={`url(#kioLeaf2-${uid})`}
      />
      {/* Mid-left graceful leaf */}
      <path
        d="M156 108C122 106 96 84 88 54C120 56 146 76 156 108Z"
        fill={`url(#kioLeaf1-${uid})`}
      />
      {/* Lower-left soft leaf */}
      <path
        d="M168 145C130 148 100 132 82 104C118 102 150 116 168 145Z"
        fill={`url(#kioLeaf2-${uid})`}
      />
      {/* Lower-right accent leaf */}
      <path
        d="M174 134C182 104 202 82 220 74C220 105 202 126 174 134Z"
        fill={`url(#kioLeaf1-${uid})`}
      />
    </svg>
  );
};

/**
 * Illustrated translucent water glass filling proportionally to daily hydration progress.
 */
export const WaterGlassVisual: React.FC<{ percent: number; size?: 'sm' | 'lg' }> = ({
  percent,
  size = 'sm',
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, percent));
  const fillHeight = Math.round((clamped / 100) * 42);
  const waterY = 56 - fillHeight;
  const dims = size === 'lg' ? 'w-16 h-20' : 'w-10 h-13';

  return (
    <svg viewBox="0 0 48 64" fill="none" aria-hidden="true" className={`${dims} shrink-0`}>
      <defs>
        <clipPath id={`glassClip-${uid}`}>
          <path d="M8 9 L40 9 L36 56 C35.8 58 34 59 32 59 L16 59 C14 59 12.2 58 12 56 Z" />
        </clipPath>
        <linearGradient id={`waterGrad-${uid}`} x1="24" y1="14" x2="24" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#63C2FF" />
          <stop offset="100%" stopColor="#168EEB" />
        </linearGradient>
      </defs>
      {/* Glass body backdrop */}
      <path
        d="M8 9 L40 9 L36 56 C35.8 58 34 59 32 59 L16 59 C14 59 12.2 58 12 56 Z"
        fill="var(--hydration-soft)"
      />
      {/* Water fill */}
      <g clipPath={`url(#glassClip-${uid})`}>
        {clamped > 0 && (
          <>
            <rect
              x="4"
              y={waterY}
              width="40"
              height={fillHeight + 8}
              fill={`url(#waterGrad-${uid})`}
              style={{ transition: 'y 0.45s cubic-bezier(0.22, 1, 0.36, 1), height 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <ellipse
              cx="24"
              cy={waterY}
              rx="16"
              ry="2.6"
              fill="#97D6FF"
              fillOpacity="0.88"
            />
          </>
        )}
      </g>
      {/* Glass rim & reflection */}
      <path
        d="M8 9 L40 9 L36 56 C35.8 58 34 59 32 59 L16 59 C14 59 12.2 58 12 56 Z"
        stroke="var(--hydration-blue)"
        strokeOpacity="0.55"
        strokeWidth="1.6"
      />
      <ellipse cx="24" cy="9" rx="16" ry="2.5" stroke="var(--hydration-blue)" strokeOpacity="0.4" strokeWidth="1.2" fill="none" />
      <path d="M13 17 L15 51" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

/**
 * 5-bar rising emerald activity graph visual matching the reference Activity card.
 */
export const ActivityBarsVisual: React.FC<{ ratio: number; className?: string }> = ({
  ratio,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(1, ratio));
  const heights = [10, 15, 21, 27, 34];
  const litBars = clamped === 0 ? 0 : Math.max(1, Math.round(clamped * 5));

  return (
    <div className={`flex items-end gap-1 h-9 ${className}`} aria-hidden="true">
      {heights.map((h, idx) => {
        const isLit = idx < litBars;
        const opacity = isLit ? 0.42 + idx * 0.14 : 0.16;
        return (
          <span
            key={idx}
            className="w-1.5 rounded-full transition-all duration-300"
            style={{
              height: `${h}px`,
              backgroundColor: 'var(--accent-primary)',
              opacity: Math.min(1, opacity),
            }}
          />
        );
      })}
    </div>
  );
};

/**
 * Reusable editorial serif screen header with subtle botanical leaf framing.
 */
export const WellnessPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
  rightSlot?: React.ReactNode;
}> = ({ title, subtitle, eyebrow, rightSlot }) => (
  <div className="relative overflow-hidden rounded-3xl px-1 pt-1 pb-2 flex flex-wrap items-end justify-between gap-3">
    <BotanicalLeafBackdrop className="w-36 h-32 absolute -right-6 -top-8 opacity-75" />
    <div className="relative z-10 min-w-0">
      {eyebrow && (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-text block mb-0.5">
          {eyebrow}
        </span>
      )}
      <h1 className="font-serif-display text-2xl sm:text-[28px] font-bold text-ink tracking-tight leading-tight">
        {title}
      </h1>
      {subtitle && <p className="text-xs sm:text-[13px] text-ink-muted mt-1">{subtitle}</p>}
    </div>
    {rightSlot && <div className="relative z-10 shrink-0">{rightSlot}</div>}
  </div>
);
