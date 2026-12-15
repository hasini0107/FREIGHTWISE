import React from 'react';
import FreightwiseLogo from './FreightwiseLogo.jsx';

/** Slim, single-line footer — takes minimal space on every page. */
export default function Footer() {
  return (
    <footer className="mt-8 px-4 py-2.5 rounded-xl border border-[#d6e4f5] bg-white/85 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12.5px] font-semibold text-[#334155]">
        <div className="flex items-center gap-2">
          <FreightwiseLogo size={20} />
          <span>
            &copy; 2026 <span className="font-bold text-[#1b3a5c]">FREIGHTWISE</span> · All rights reserved
          </span>
        </div>
        <span className="text-[#475569]">Decision support system</span>
      </div>
    </footer>
  );
}
