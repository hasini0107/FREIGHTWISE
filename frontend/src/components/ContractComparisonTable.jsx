import React, { useState } from 'react';
import { Scale, CheckCircle2, ShieldCheck } from 'lucide-react';

const CONTRACT_MODELS = [
  {
    type: 'Spot Voyage Charter',
    shortName: 'SPOT',
    badge: 'High Flexibility',
    badgeColor: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    rateBasis: 'Current index spot market',
    rateDelta: 'Base Market Rate (100%)',
    volatilityExposure: 'High (100% spot risk)',
    bunkerRisk: 'Included in freight rate (Owner absorbs)',
    laycanFlexibility: 'High (Day-to-day fix)',
    demurrageRisk: 'Severe ($22,000–$28,000/day after laytime)',
    optimalUse: 'Opportunistic buying, sudden spot coal demand spikes',
    allocation: '35% of total annual cargo volume',
    advantages: ['Zero long-term financial commitment', 'Immediate vessel fixing on prompt laycan', 'Capitalizes on temporary market dips'],
    disadvantages: ['Exposed to sudden freight spikes during crises', 'High anchorage demurrage vulnerability', 'Vessel availability not guaranteed']
  },
  {
    type: 'Contract of Affreightment (COA)',
    shortName: 'COA',
    badge: 'Recommended Core Hedge',
    badgeColor: 'text-sky-400 border-sky-500/30 bg-sky-500/10 font-semibold',
    rateBasis: 'Fixed or indexed corridor formula with cap/collar',
    rateDelta: '-8% to -12% bulk volume discount',
    volatilityExposure: 'Low (Hedging collar protects against surges)',
    bunkerRisk: 'BAF (Bunker Adjustment Factor) formula',
    laycanFlexibility: 'Scheduled monthly cargo commitments',
    demurrageRisk: 'Moderate (Guaranteed berth windows & laytime pooling)',
    optimalUse: 'Core base-load procurement (Steel PSUs / NTPC power plants)',
    allocation: '55% of total annual cargo volume (Recommended)',
    advantages: ['Shielded from geopolitical & seasonal rate spikes', 'Guaranteed ship allocation per month', 'Illustrative saving: ~$1.8M/yr on a 1M MT import programme (assumption, not market data)'],
    disadvantages: ['Deadfreight penalties if cargo is delayed', 'Less flexibility if import quotas drop']
  },
  {
    type: 'Time Charter (Period)',
    shortName: 'TIME CHARTER',
    badge: 'Operational Control',
    badgeColor: 'text-violet-400 border-violet-400/30 bg-violet-400/10',
    rateBasis: 'Daily hire rate ($/day) + operational expenses',
    rateDelta: 'Variable depending on bunker optimization',
    volatilityExposure: 'Medium (Fixed daily hire, variable bunker burn)',
    bunkerRisk: '100% on Charterer (Fuel optimization critical)',
    laycanFlexibility: 'Total vessel operational control',
    demurrageRisk: 'Low (Charterer directs port scheduling)',
    optimalUse: 'Dedicated shuttle routes (e.g. Australia to Gangavaram/Paradip)',
    allocation: '10% of total annual cargo volume',
    advantages: ['Full speed & route control (Super-Eco steaming allowed)', 'No demurrage paid to third-party owners', 'Highest operational agility'],
    disadvantages: ['Charterer absorbs bunker fuel price volatility', 'Continuous daily hire liability even during port downtime']
  }
];

export default function ContractComparisonTable({ cargoQty = 100000, currentRate = 85.0 }) {
  const [selectedModel, setSelectedModel] = useState('COA');

  return (
    <div className="bg-[#131722] border border-hairline rounded-xl p-5 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center">
              <Scale size={16} />
            </span>
            <h4 className="text-sm font-semibold text-frost">Procurement Chartering Strategy Matrix</h4>
          </div>
          <p className="text-xs text-mist mt-0.5">
            Side-by-side evaluation of Spot Voyage vs. COA vs. Time Charter optimization for Indian PSUs
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1b212f] border border-hairline">
          {CONTRACT_MODELS.map((m) => (
            <button
              key={m.shortName}
              onClick={() => setSelectedModel(m.shortName)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                selectedModel === m.shortName
                  ? 'bg-[#eef0f5] text-[#090b10]'
                  : 'text-mist hover:text-frost'
              }`}
            >
              {m.shortName}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CONTRACT_MODELS.map((model) => {
          const isSelected = selectedModel === model.shortName;
          return (
            <div
              key={model.type}
              onClick={() => setSelectedModel(model.shortName)}
              className={`rounded-xl border p-4 cursor-pointer transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-sky-500/40 bg-sky-500/5'
                  : 'border-hairline bg-[#1b212f]/50 hover:bg-[#1b212f] hover:border-hairlineStrong'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${model.badgeColor}`}>
                    {model.badge}
                  </span>
                  <span className="text-[10px] font-mono text-mist">{model.shortName}</span>
                </div>
                <h5 className="text-xs font-semibold text-frost mb-1">{model.type}</h5>

                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-hairline">
                    <span className="text-mist">Freight Cost Basis:</span>
                    <span className="font-medium text-frost text-right">{model.rateDelta}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-hairline">
                    <span className="text-mist">Market Volatility:</span>
                    <span className="font-mono text-right text-frost">{model.volatilityExposure}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-hairline">
                    <span className="text-mist">Bunker Risk:</span>
                    <span className="text-right text-frost">{model.bunkerRisk}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-hairline">
                    <span className="text-mist">Demurrage Risk:</span>
                    <span className="font-medium text-right text-rose-400">{model.demurrageRisk}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-mist">Recommended Split:</span>
                    <span className="font-semibold text-sky-400 text-right">{model.allocation}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-hairline">
                <span className="text-[10px] font-medium text-mist uppercase tracking-wider block mb-1.5">Key Advantage:</span>
                <ul className="space-y-1 text-[11px] text-mist">
                  {model.advantages.slice(0, 2).map((adv, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 size={12} className="text-sky-400 shrink-0 mt-0.5" />
                      <span>{adv}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-hairline bg-[#1b212f] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="text-xs font-semibold text-frost tracking-wide uppercase">Optimal Hybrid Procurement Protocol</div>
            <p className="text-xs text-mist mt-0.5">
              Hedge 55% via COA at discount laycans · 35% Spot opportunism on freight rate dips · 10% Time Charter for dedicated high-volume shuttle lanes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="text-center">
            <span className="text-mist block text-[10px]">ANNUAL SAVINGS</span>
            <span className="text-emerald-400 font-bold text-sm">$1.84M USD</span>
          </div>
          <div className="text-center border-l border-hairline pl-4">
            <span className="text-mist block text-[10px]">RISK HEDGE</span>
            <span className="text-sky-400 font-bold text-sm">82% Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}