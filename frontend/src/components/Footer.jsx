import React from 'react';
import { Anchor, ArrowRight, ShieldCheck, Globe2, Ship, Mail, Linkedin, Twitter, Youtube, Github } from 'lucide-react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="mt-16 pt-10 pb-8 border-t border-hairline bg-[#090b10] text-mist">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        {/* Top Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-hairline">
          
          {/* Brand & Mission Column */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#141822] border border-hairline flex items-center justify-center text-sky-400">
                <Anchor size={16} strokeWidth={2} />
              </div>
              <span className="text-sm font-semibold tracking-tight text-frost font-sans">
                FREIGHTWISE
              </span>
            </div>

            <p className="text-xs text-mist leading-relaxed max-w-md">
              Intelligent maritime freight forecasting and vessel chartering decision-support platform. Unifying time-series ML models, physical port draft constraints, and multi-criteria optimization for dry bulk procurement into East Coast India.
            </p>

            <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
              <ShieldCheck size={14} />
              <span>Decision Support System</span>
            </div>
          </div>

          {/* Nav Links Column 1: Platform */}
          <div className="lg:col-span-3 space-y-2.5">
            <h4 className="text-xs font-medium tracking-wider text-frost uppercase font-mono">Platform Modules</h4>
            <ul className="space-y-1.5 text-xs">
              <li>
                <button onClick={() => onNavigate('dashboard')} className="hover:text-frost text-mist transition-colors">
                  Maritime Command Centre
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('global')} className="hover:text-frost text-mist transition-colors">
                  Global Navigational Corridors
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('tracking')} className="hover:text-frost text-mist transition-colors">
                  Fleet Registry &amp; Feasibility
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('ports')} className="hover:text-frost text-mist transition-colors">
                  Port Draft &amp; Berth Intelligence
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('advisor')} className="hover:text-frost text-mist transition-colors">
                  Chartering Advisor &amp; Optimizer
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('disaster')} className="hover:text-frost text-mist transition-colors">
                  Contingency Disaster Simulator
                </button>
              </li>
            </ul>
          </div>

          {/* Solutions Column */}
          <div className="lg:col-span-4 space-y-2.5">
            <h4 className="text-xs font-medium tracking-wider text-frost uppercase font-mono">
              Maritime Domain Coverage
            </h4>
            <ul className="space-y-1.5 text-xs text-dim">
              <li>• Steel Producers: Coking Coal &amp; Iron Ore Parcels (SAIL, RINL)</li>
              <li>• Thermal Power Utilities: Bulk Coal Import Logistics (NTPC)</li>
              <li>• Shallow Harbor Mitigation: Sagar-Sandheads STS Lightering</li>
              <li>• Commercial Hedging: Spot vs Time Charter vs Multi-Voyage COA</li>
              <li>• Berth Turnaround: M/M/c (Erlang-C) Queue Estimates &amp; Demurrage Minimization</li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-dim font-mono">
          <div>
            &copy; 2026 <span className="text-mist font-medium">FREIGHTWISE</span>. All rights reserved.
          </div>

          <div className="flex items-center gap-4 text-dim">
            <span>Ensemble ML: Leak-Free</span>
            <span>•</span>
            <span className="text-sky-400">Holdout Coverage: ~90%</span>
            <span>•</span>
            <span>Verified Naval Specs</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
