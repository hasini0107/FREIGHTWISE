import React from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * When `onClick` is passed, this renders as a real toggle button (not just
 * a styled div) so the card is actually interactive — previously these
 * cards showed a data-driven number but had no onClick at all, so nothing
 * happened when a person tapped one.
 */
export default function StatTile({ icon: Icon, label, value, sub, tone = 'cyan', onClick, active = false }) {
  const toneColor = {
    cyan: 'text-sky-400',
    amber: 'text-amber-400',
    coral: 'text-rose-400',
    frost: 'text-frost',
  }[tone] || 'text-sky-400';

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-expanded={onClick ? active : undefined}
      className={`w-full text-left bg-[#131722] border rounded-xl px-4 py-3.5 flex items-start gap-3.5 shadow-card transition-colors
        ${active ? 'border-sky-500/50 bg-[#1b212f]' : 'border-hairline'}
        ${onClick ? 'cursor-pointer hover:border-hairlineStrong hover:bg-[#1b212f]' : ''}`}
    >
      <div className={`w-9 h-9 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center shrink-0 ${toneColor}`}>
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-mist mb-0.5 truncate">{label}</div>
        <div className="text-lg font-semibold font-mono text-frost truncate tabular-nums">{value}</div>
        {sub && <div className="text-xs text-dim mt-0.5 truncate">{sub}</div>}
      </div>
      {onClick && (
        <ChevronDown size={14} className={`text-dim shrink-0 mt-1 transition-transform ${active ? 'rotate-180' : ''}`} />
      )}
    </Wrapper>
  );
}
