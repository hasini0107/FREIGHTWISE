import React from 'react';
import IconChip from './IconChip.jsx';

/**
 * Shared dark-navy page header used on every page. Optional icon medallion,
 * eyebrow, title, subtitle, meta pill and action buttons.
 */
export default function OceanPageBanner({ icon, eyebrow, title, subtitle, meta, actions }) {
  return (
    <div className="relative overflow-hidden rounded-2xl px-5 py-4 sm:px-7 sm:py-5 flex flex-wrap items-center justify-between gap-4 shadow-card bg-[#072a3e] text-white">
      <svg
        aria-hidden="true"
        viewBox="0 0 400 120"
        className="pointer-events-none absolute right-4 bottom-0 h-28 w-auto text-white opacity-[0.08] print:hidden"
      >
        <path fill="currentColor" d="M20 70h300l-26 34H52z" />
        <rect x="90" y="40" width="46" height="30" fill="currentColor" />
        <rect x="140" y="50" width="38" height="20" fill="currentColor" />
        <rect x="236" y="34" width="14" height="36" fill="currentColor" />
        <path d="M0 112c26 0 26-8 52-8s26 8 52 8 26-8 52-8 26 8 52 8 26-8 52-8 26 8 52 8 26-8 52-8 26 8 52 8" fill="none" stroke="currentColor" strokeWidth="5" />
      </svg>

      <div className="relative z-10 flex items-center gap-4 min-w-0 max-w-3xl">
        {icon && (
          <IconChip icon={icon} tone="sky" size="lg" className="!bg-white/15 !text-[#7dd3fc] !border-white/25" />
        )}
        <div className="min-w-0">
          {eyebrow && (
            <div className="inline-flex items-center gap-2 text-[12px] font-mono mb-1 font-medium text-[#9bdcfd]">
              <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
              <span>{eyebrow}</span>
            </div>
          )}
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight leading-snug text-white/95">{title}</h2>
          {subtitle && <p className="text-[13.5px] mt-1 leading-relaxed font-normal text-white/80">{subtitle}</p>}
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-3">
        {meta && (
          <span className="text-[12px] font-mono font-medium px-3 py-1 rounded-full border border-white/30 bg-white/10 text-white">
            {meta}
          </span>
        )}
        {actions}
      </div>
    </div>
  );
}
