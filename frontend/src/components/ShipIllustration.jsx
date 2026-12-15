import React, { useId } from 'react';

/**
 * Soft, light-coloured container-ship illustration that sits at the bottom of
 * the sidebar on every page (pale hull and stacked containers over gentle waves).
 * Purely decorative.
 */
export default function ShipIllustration({ className = '' }) {
  const id = `ship${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 120"
      preserveAspectRatio="xMidYMax meet"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-hull`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9dcf5" />
          <stop offset="1" stopColor="#b3cdee" />
        </linearGradient>
        <linearGradient id={`${id}-wave`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfe2f8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#e6f0fc" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* bridge + mast */}
      <rect x="30" y="38" width="22" height="26" rx="2" fill="#d8e6f8" />
      <rect x="34" y="43" width="14" height="4" rx="1" fill="#eef5fd" />
      <rect x="40" y="26" width="2.4" height="13" fill="#c3d6f0" />
      <path d="M41.2 26l8 3.2-8 3.2z" fill="#bcd1ee" />

      {/* containers */}
      <g>
        <rect x="58" y="46" width="28" height="18" rx="1.5" fill="#d3e3f7" />
        <rect x="88" y="46" width="28" height="18" rx="1.5" fill="#c4d9f2" />
        <rect x="118" y="46" width="28" height="18" rx="1.5" fill="#d3e3f7" />
        <rect x="148" y="46" width="28" height="18" rx="1.5" fill="#c4d9f2" />
        <rect x="178" y="46" width="28" height="18" rx="1.5" fill="#d3e3f7" />
        <rect x="73" y="30" width="28" height="15" rx="1.5" fill="#c9dcf4" />
        <rect x="103" y="30" width="28" height="15" rx="1.5" fill="#dbe8f9" />
        <rect x="133" y="30" width="28" height="15" rx="1.5" fill="#c9dcf4" />
        <rect x="163" y="30" width="28" height="15" rx="1.5" fill="#dbe8f9" />
      </g>

      {/* hull */}
      <path d="M14 64h222l-20 26H34z" fill={`url(#${id}-hull)`} />
      <path d="M22 72h206" stroke="#e8f1fc" strokeWidth="1.6" opacity="0.8" />

      {/* waves */}
      <path
        d="M0 92c18 0 18-6 36-6s18 6 36 6 18-6 36-6 18 6 36 6 18-6 36-6 18 6 36 6 18-6 36-6 18 6 36 6v28H0z"
        fill={`url(#${id}-wave)`}
      />
      <path
        d="M0 104c18 0 18-5 36-5s18 5 36 5 18-5 36-5 18 5 36 5 18-5 36-5 18 5 36 5 18-5 36-5 18 5 36 5v16H0z"
        fill="#eaf2fc"
        opacity="0.95"
      />
    </svg>
  );
}
