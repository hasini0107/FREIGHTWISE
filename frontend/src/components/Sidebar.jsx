import React from 'react';
import {
  LayoutGrid, Compass, ClipboardList, Globe2, Radar, MapPinned,
} from 'lucide-react';
import FreightwiseLogo from './FreightwiseLogo.jsx';
import ShipIllustration from './ShipIllustration.jsx';

export const NAV_SECTIONS = [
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
      { id: 'recommendation', label: 'Executive Report', icon: ClipboardList },
    ],
  },
];

export default function Sidebar({ active, onChange }) {
  return (
    <aside className="hidden md:flex sticky top-0 z-20 h-screen w-64 shrink-0 flex-col bg-gradient-to-b from-[#f7fbff] to-[#eaf2fc] border-r border-[#d6e4f5] pt-5 px-3 select-none overflow-hidden print:hidden">
      {/* Brand Header */}
      <button
        type="button"
        onClick={() => onChange('dashboard')}
        className="w-full flex items-center gap-3 text-left px-2 py-2 mb-5 rounded-xl hover:bg-white/70 transition-colors"
        title="FREIGHTWISE — Freight Forecasting & Chartering"
      >
        <FreightwiseLogo size={48} className="shrink-0" />
        <div className="min-w-0">
          <div className="text-[18px] font-bold tracking-tight text-[#1b3a5c] font-sans leading-tight">
            FREIGHTWISE
          </div>
          <div className="text-[12.5px] font-semibold text-[#334155] mt-0.5 leading-snug">
            Freight Forecasting &amp; Chartering
          </div>
        </div>
      </button>

      {/* Navigation Sections */}
      <nav className="space-y-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <div className="px-2.5 text-[13px] font-bold text-[#0f2a4a] mb-1.5">
              {section.title}
            </div>
            <div className="space-y-1">
              {section.items.map(({ id, label, icon: Icon }) => {
                const isActive = active === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChange(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-2.5 h-10 rounded-lg text-[14.5px] font-semibold text-left transition-colors duration-150 border ${
                      isActive
                        ? 'bg-white text-[#1b3a5c] border-[#bcd5f2] shadow-sm'
                        : 'text-[#1e293b] hover:text-[#1b3a5c] hover:bg-white/70 border-transparent'
                    }`}
                  >
                    <Icon
                      size={18}
                      strokeWidth={1.9}
                      className={`shrink-0 ${isActive ? 'text-[#2563eb]' : 'text-[#3b82c4]'}`}
                    />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* System Status Card + light ship illustration */}
      <div className="mt-auto relative">
        <div className="relative z-10 rounded-xl border border-[#cfe3f6] bg-[#eefaf5]/90 px-3 py-2.5 mx-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#10b981] shrink-0" />
            <span className="text-[13.5px] font-bold text-[#0f2a4a]">Verified models active</span>
          </div>
          <div className="text-[12.5px] font-medium text-[#334155] mt-0.5 pl-4">
            Real-time insights
          </div>
        </div>
        <ShipIllustration className="block w-full h-[116px] -mt-1" />
      </div>
    </aside>
  );
}
