import React from 'react';
import { RotateCcw } from 'lucide-react';

function ChipGroup({ title, allLabel, options, selected, onToggle, onSelectAll }) {
  const isAll = selected.length === 0;
  return (
    <div className="min-w-0">
      <div className="text-xs font-medium text-mist mb-1.5">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onSelectAll}
          className={`px-2.5 py-1 rounded-lg text-[12.5px] font-medium border transition-colors
            ${isAll ? 'bg-[#0c2d42] text-white border-[#0c2d42]' : 'bg-[#eaf4fb] text-[#0c2d42] border-[#cde5f5] hover:bg-[#dbeeff]'}`}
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
              className={`px-2.5 py-1 rounded-lg text-[12.5px] font-medium border transition-colors
                ${active ? 'bg-[#0c2d42] text-white border-[#0c2d42]' : 'bg-[#eaf4fb] text-[#0c2d42] border-[#cde5f5] hover:bg-[#dbeeff]'}`}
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
    <div className="bg-white border border-hairline rounded-xl p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 min-w-0">
          <ChipGroup
            title="Origin"
            allLabel="All origins"
            options={origins}
            selected={filters.origins}
            onToggle={(v) => onToggle('origins', v)}
            onSelectAll={() => onSelectAll('origins')}
          />
          <ChipGroup
            title="Destination port"
            allLabel="All ports"
            options={ports}
            selected={filters.ports}
            onToggle={(v) => onToggle('ports', v)}
            onSelectAll={() => onSelectAll('ports')}
          />
          <ChipGroup
            title="Vessel class"
            allLabel="All classes"
            options={vesselClasses}
            selected={filters.vessels}
            onToggle={(v) => onToggle('vessels', v)}
            onSelectAll={() => onSelectAll('vessels')}
          />
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#eaf4fb] hover:bg-[#dbeeff] text-[#0c2d42] border border-[#cde5f5] rounded-lg px-3 py-1.5 shrink-0 transition-colors"
        >
          <RotateCcw size={12} strokeWidth={1.5} /> Reset filters
        </button>
      </div>

      <div className="flex items-center gap-1.5 pt-3 border-t border-hairline">
        <span className="text-xs font-medium text-mist mr-1">Time range</span>
        {ranges.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => onRangeChange(r.key)}
            className={`px-2.5 py-1 rounded-lg text-[12.5px] font-medium border transition-colors
              ${filters.range === r.key ? 'bg-[#0c2d42] text-white border-[#0c2d42]' : 'bg-[#eaf4fb] text-[#0c2d42] border-[#cde5f5] hover:bg-[#dbeeff]'}`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
