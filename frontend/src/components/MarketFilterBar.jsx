import React from 'react';
import { RotateCcw } from 'lucide-react';

/**
 * Chip-style multi-select filter group. An empty `selected` array means
 * "All" (no filtering applied) — this is the default/reset state, so the
 * Market Board always starts by showing every available record instead
 * of one hardcoded route.
 */
function ChipGroup({ title, allLabel, options, selected, onToggle, onSelectAll }) {
  const isAll = selected.length === 0;
  return (
    <div className="min-w-0">
      <div className="text-[10px] font-semibold tracking-[0.12em] text-mist mb-1.5">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onSelectAll}
          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors
            ${isAll ? 'bg-[#eef0f5] text-[#090b10] border-transparent' : 'bg-[#1b212f] text-mist border-hairline hover:text-frost'}`}
        >
          {allLabel}
        </button>
        {options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onToggle(opt)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors
                ${active ? 'bg-azure/20 text-frost border-azure/50' : 'bg-panel2 text-mist border-hairline hover:text-frost'}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function MarketFilterBar({
  origins, ports, vesselClasses, ranges,
  filters, onToggle, onSelectAll, onRangeChange, onReset,
}) {
  return (
    <div className="bg-[#131722] border border-hairline rounded-xl p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 min-w-0">
          <ChipGroup
            title="ORIGIN"
            allLabel="All Origins"
            options={origins}
            selected={filters.origins}
            onToggle={(v) => onToggle('origins', v)}
            onSelectAll={() => onSelectAll('origins')}
          />
          <ChipGroup
            title="DESTINATION PORT"
            allLabel="All Ports"
            options={ports}
            selected={filters.ports}
            onToggle={(v) => onToggle('ports', v)}
            onSelectAll={() => onSelectAll('ports')}
          />
          <ChipGroup
            title="VESSEL CLASS"
            allLabel="All Classes"
            options={vesselClasses}
            selected={filters.vessels}
            onToggle={(v) => onToggle('vessels', v)}
            onSelectAll={() => onSelectAll('vessels')}
          />
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-mist hover:text-frost border border-hairline rounded-full px-3 py-1.5 shrink-0"
        >
          <RotateCcw size={12} /> Reset Filters
        </button>
      </div>

      <div className="flex items-center gap-1.5 pt-3 border-t border-hairline">
        <span className="text-[10px] font-semibold tracking-[0.12em] text-mist mr-1">TIME RANGE</span>
        {ranges.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => onRangeChange(r.key)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors
              ${filters.range === r.key ? 'bg-[#eef0f5] text-[#090b10] border-transparent' : 'bg-[#1b212f] text-mist border-hairline hover:text-frost'}`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
