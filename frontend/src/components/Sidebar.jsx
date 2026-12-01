import React from 'react';
import {
  LayoutGrid, Compass, ClipboardList, Anchor, Globe2, Radar, MapPinned,
  ShieldAlert, Bot
} from 'lucide-react';

const NAV_SECTIONS = [
  {
    title: 'Operations',
    items: [
      { id: 'dashboard', label: 'Command Centre', icon: LayoutGrid },
      { id: 'global', label: 'Route Explorer', icon: Globe2 },
      { id: 'tracking', label: 'Fleet Feasibility', icon: Radar },
      { id: 'ports', label: 'Port Constraints', icon: MapPinned },
    ],
  },
  {
    title: 'Decision Support',
    items: [
      { id: 'advisor', label: 'Chartering Advisor', icon: Compass },
      { id: 'disaster', label: 'Contingency Rerouting', icon: ShieldAlert },
      { id: 'recommendation', label: 'Executive Report', icon: ClipboardList, requiresReport: true },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { id: 'copilot', label: 'Maritime Assistant', icon: Bot },
    ],
  },
];

export default function Sidebar({ active, onChange, hasReport }) {
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col bg-[#090b10] border-r border-hairline py-5 px-3 select-none">
      {/* Brand Header */}
      <div
        onClick={() => onChange('dashboard')}
        className="cursor-pointer px-3 mb-6 group"
        title="FREIGHTWISE - Maritime Freight Decision Support Platform"
      >
        <div className="text-sm font-bold tracking-tight text-white font-sans leading-tight">
          FREIGHTWISE
        </div>
        <div className="text-[11px] font-medium mt-0.5" style={{ color: '#38d9f5' }}>
          See the Market. Read the Ocean. Move Ahead.
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 space-y-6">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(
            (item) => !item.requiresReport || hasReport
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title} className="space-y-1">
              <div className="px-3 text-[11px] font-medium text-dim uppercase tracking-wider mb-2">
                {section.title}
              </div>
              <div className="space-y-0.5">
                {visibleItems.map(({ id, label, icon: Icon }) => {
                  const isActive = active === id;
                  return (
                    <button
                      key={id}
                      onClick={() => onChange(id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#1b212f] text-frost border border-hairline'
                          : 'text-mist hover:text-frost hover:bg-[#131722]'
                      }`}
                    >
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        className={isActive ? 'text-sky-400' : 'text-dim'}
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* System Status Footer */}
      <div className="mt-auto pt-4 border-t border-hairline px-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#4cc38a]" />
          <span className="text-[11px] font-mono text-mist">
            Verified Models Active
          </span>
        </div>
        <div className="text-[10px] text-dim mt-0.5 font-mono">
          Multi-Horizon
        </div>
      </div>
    </aside>
  );
}
