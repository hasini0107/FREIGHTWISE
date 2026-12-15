import React from 'react';
import { ChevronDown } from 'lucide-react';
import IconChip from './IconChip.jsx';

export default function StatTile({ icon: Icon, label, value, sub, onClick, active = false, tone = 'blue' }) {
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-expanded={onClick ? active : undefined}
      className={`w-full text-left border rounded-xl px-4 py-3.5 flex items-start gap-3.5 shadow-card transition-colors
        ${onClick
          ? active
            ? 'border-[#0c2d42] bg-[#eaf4fb] text-[#0c2d42] cursor-pointer'
            : 'border-hairline bg-white hover:bg-[#f8fafc] text-frost cursor-pointer'
          : 'border-hairline bg-white text-frost'
        }`}
    >
      <IconChip icon={Icon} tone={tone} size="md" />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-dim mb-0.5 truncate">{label}</div>
        <div className="text-lg font-semibold font-mono text-frost truncate tabular-nums">{value}</div>
        {sub && <div className="text-xs text-mist mt-0.5 truncate">{sub}</div>}
      </div>
      {onClick && (
        <ChevronDown size={14} strokeWidth={1.5} className={`text-dim shrink-0 mt-1 transition-transform ${active ? 'rotate-180 text-[#0c2d42]' : ''}`} />
      )}
    </Wrapper>
  );
}
