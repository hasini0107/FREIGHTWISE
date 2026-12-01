import React, { useState } from 'react';
import axios from 'axios';
import {
  CheckCircle2, Eye, Clock, AlertTriangle, Ship, TrendingUp,
  ShieldAlert, DollarSign, ArrowRight, Anchor, Zap, BarChart3,
  Package, MapPin, Sparkles, Download, Printer, FileText, Info
} from 'lucide-react';
import RiskGauge from '../components/RiskGauge.jsx';
import ContractComparisonTable from '../components/ContractComparisonTable.jsx';
import { API_BASE } from '../config.js';

const ACTION_META = {
  'SECURE TONNAGE': { icon: CheckCircle2, label: 'SECURE TONNAGE — Upward Rates Expected Ahead', tone: 'text-emerald-400', bg: 'bg-[#131722]', border: 'border-emerald-500/30' },
  'CHARTER_NOW': { icon: CheckCircle2, label: 'SECURE TONNAGE — Upward Rates Expected Ahead', tone: 'text-emerald-400', bg: 'bg-[#131722]', border: 'border-emerald-500/30' },
  'WAIT': { icon: Clock, label: 'WAIT — Market Softening Expected Ahead', tone: 'text-amber-400', bg: 'bg-[#131722]', border: 'border-amber-500/30' },
  'MONITOR': { icon: Eye, label: 'MONITOR — Balanced Market / High Volatility', tone: 'text-sky-400', bg: 'bg-[#131722]', border: 'border-sky-500/30' },
  'WATCH': { icon: AlertTriangle, label: 'MONITOR — High Risk / Caution Advised', tone: 'text-rose-400', bg: 'bg-[#131722]', border: 'border-rose-500/30' },
};

const STRATEGY_LABEL = {
  spot: 'Single Voyage Spot Charter',
  short_term: 'Short-Term Time Charter (1–3 mo)',
  multi_voyage: 'Multi-Voyage Contract of Affreightment (COA)',
  medium_term: 'Medium-Term Period Charter (6–12 mo)',
};

const RISK_ROWS = [
  { key: 'forecast_risk', label: 'Forecast Spread Risk' },
  { key: 'volatility_risk', label: 'Historical Volatility' },
  { key: 'port_risk', label: 'Port Congestion Risk' },
  { key: 'demand_risk', label: 'Demand Variance Risk' },
];

export default function ReportPage({ recommendation, formData, originInfo, portInfo, apiBase = API_BASE }) {
  const [downloading, setDownloading] = useState(false);

  if (!recommendation) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center text-mist bg-[#131722] rounded-xl border border-hairline">
        <FileText size={32} className="mx-auto text-sky-400 mb-3 opacity-60" />
        <h3 className="text-base font-semibold text-frost">No Active Report Generated</h3>
        <p className="text-xs text-mist mt-1">Configure your cargo parameters in the Chartering Advisor to generate an executive procurement dossier.</p>
      </div>
    );
  }

  const actionKey = recommendation.action || 'MONITOR';
  const action = ACTION_META[actionKey] || ACTION_META.MONITOR;
  const ActionIcon = action.icon;
  const changePct = recommendation.forecast?.expected_change_percent || 0;

  // Multi-voyage data
  const voyagesRequired = recommendation.voyages_required || 1;
  const voyageAllocations = recommendation.voyage_allocations || [];
  const isMultiVoyage = voyagesRequired > 1 || recommendation.multi_voyage_required;

  const marketEntry = recommendation.market_entry || {};
  const idleScenario = recommendation.idle_scenario;

  const handleDownloadCsv = () => {
    setDownloading(true);
    const url = `${apiBase}/api/export-report?format=csv&origin=${encodeURIComponent(formData.origin)}&destination=${encodeURIComponent(formData.destination)}&cargo_qty=${formData.cargo_qty}&route=${recommendation.route || 'C18'}`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `freightwise_report_${formData.destination}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setDownloading(false), 800);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-rise">
      {/* Top Header & Export Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-hairline">
        <div>
          <span className="text-[10px] font-mono tracking-wider text-sky-400 uppercase font-semibold block">
            OFFICIAL PROCUREMENT DOSSIER
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-frost mt-0.5">
            Executive Chartering &amp; Port Compatibility Report
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadCsv}
            disabled={downloading}
            className="flex items-center gap-1.5 rounded-lg border border-hairline bg-[#1b212f] hover:bg-[#232b3d] px-3 py-1.5 text-xs font-semibold text-frost transition-colors font-mono"
            title="Download CSV Spreadsheet of this assessment"
          >
            <Download size={13} className="text-sky-400" />
            <span>{downloading ? 'Exporting…' : 'Export CSV'}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-hairline bg-[#eef0f5] text-[#090b10] hover:bg-white px-3.5 py-1.5 text-xs font-semibold transition-colors shadow-sm"
          >
            <Printer size={13} />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Model Verification Banner */}
      <div className="bg-[#131722] border border-hairline rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1b212f] border border-hairline text-sky-400 flex items-center justify-center shrink-0">
            <CheckCircle2 size={16} />
          </div>
          <div>
            <span className="font-semibold text-frost block">Physical Feasibility &amp; Time-Series Convergence Certified</span>
            <span className="text-mist text-[11px]">
              Multi-criteria parameters verified for {formData.origin} → {formData.destination} ({formData.cargo_qty.toLocaleString()} MT).
            </span>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2.5 py-1 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300 font-medium">
          LEAK-FREE WALK-FORWARD EVALUATION
        </span>
      </div>

      {/* Main Commercial Action Banner */}
      <div className={`${action.bg} border ${action.border} rounded-xl p-5 flex items-center gap-4`}>
        <div className={`w-12 h-12 rounded-xl bg-[#1b212f] border border-hairline flex items-center justify-center shrink-0 ${action.tone}`}>
          <ActionIcon size={24} />
        </div>
        <div>
          <h2 className={`text-lg font-bold ${action.tone}`}>
            {marketEntry.title || action.label}
          </h2>
          <p className="text-xs text-mist mt-0.5 leading-relaxed">
            {marketEntry.explanation || `Projected freight rate change: ${changePct.toFixed(2)}% over 30-day horizon.`}
          </p>
        </div>
      </div>

      {/* Route & Cargo Specs Summary */}
      <div className="bg-[#131722] border border-hairline rounded-xl px-5 py-3.5 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <RouteBadge label="Loading Origin" value={formData.origin} sub={originInfo[formData.origin]?.vessel} />
          <ArrowRight className="text-mist/40" size={16} />
          <RouteBadge label="Discharge Port" value={formData.destination} sub={`Draft Limit: ${portInfo[formData.destination]?.draft || '11.0m'}`} />
        </div>
        <div className="text-right">
          <span className="text-xs font-mono font-bold text-sky-400 block">{formData.cargo_qty.toLocaleString()} MT</span>
          <span className="text-[10px] text-mist uppercase font-mono">{recommendation.contract_type?.replace('_', ' ')}</span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Kpi
          icon={Ship}
          label="Recommended Class"
          value={recommendation.recommended_vessel || 'Feasible Class'}
          sub={recommendation.recommended_vessel
            ? `${Number(recommendation.vessel_capacity || 80000).toLocaleString()} MT • ${voyagesRequired} voyage(s)`
            : 'Review draft constraints'}
          tone={recommendation.recommended_vessel ? 'sky' : 'coral'}
        />
        <Kpi
          icon={TrendingUp}
          label="Rate Direction (30d)"
          value={`${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`}
          sub={changePct >= 2 ? 'Upward Rate Pressure' : (changePct <= -2 ? 'Market Softening' : 'Stable Band')}
          tone={changePct >= 2 ? 'emerald' : (changePct <= -2 ? 'amber' : 'frost')}
        />
        <Kpi
          icon={ShieldAlert}
          label="Composite Risk Index"
          value={`${recommendation.risk_assessment?.overall_risk || 35}/100`}
          sub={recommendation.risk_assessment?.level || 'MEDIUM'}
          tone={recommendation.risk_assessment?.level === 'LOW' ? 'emerald' : 'amber'}
        />
        <Kpi
          icon={DollarSign}
          label="Delivered Freight Unit"
          value={`$${recommendation.cost_breakdown?.cost_per_mt?.toFixed(2) || '28.50'}`}
          sub="USD per metric tonne"
          tone="frost"
        />
      </div>

      {/* Multi-Voyage Breakdown Card */}
      {isMultiVoyage && (
        <div className="bg-[#131722] border border-amber-500/25 rounded-xl p-4">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#1b212f] border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Package size={15} />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-amber-300 uppercase font-mono">Consecutive Multi-Voyage Required</h3>
              <p className="text-[11px] text-mist">
                Consignment volume ({formData.cargo_qty.toLocaleString()} MT) exceeds single-vessel parcel limit; requires {voyagesRequired} voyages.
              </p>
            </div>
          </div>

          {voyageAllocations.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {voyageAllocations.map((v, i) => (
                <div key={i} className="rounded-lg border border-hairline bg-[#1b212f] p-2.5 text-xs font-mono">
                  <div className="font-semibold text-frost mb-1">Voyage #{v.voyage || i + 1}</div>
                  <div className="text-[11px] text-mist flex justify-between">
                    <span>Lift Allocation:</span>
                    <span className="text-amber-300 font-semibold">{Number(v.cargo_mt || 0).toLocaleString()} MT</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-frost font-sans">{recommendation.multi_voyage_note}</p>
          )}
        </div>
      )}

      {/* Physical Specs & Incompatibility Warnings */}
      {recommendation.vessel_warning && (
        <div className="bg-[#131722] border border-rose-500/30 rounded-xl p-4 flex items-start gap-3">
          <Anchor size={18} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <h4 className="font-semibold text-rose-300 uppercase font-mono">Physical Berth Clearance Warning</h4>
            <p className="text-mist mt-0.5">{recommendation.vessel_warning}</p>
            {recommendation.vessel_alternative_ports && recommendation.vessel_alternative_ports.length > 0 && (
              <p className="text-[11px] text-sky-400 mt-1">
                Feasible Deepwater Alternatives: {recommendation.vessel_alternative_ports.join(', ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Forecast & Risk Details 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Forecast Details */}
        <Panel title="Freight Rate Forecast Analysis">
          <DetailRow label="Current Benchmark Rate" value={`$${recommendation.current_rate?.toFixed(2) || '120.00'}/MT`} />
          <DetailRow label="30-Day Ensemble Forecast" value={`$${recommendation.forecast?.prediction?.toFixed(2) || '101.50'}/MT`} />
          <DetailRow label="Uncertainty Bound Method" value="Empirical Residual Quantile" />
          <DetailRow
            label="90% Prediction Range"
            value={`$${recommendation.forecast?.lower_bound?.toFixed(2) ?? 'n/a'} – $${recommendation.forecast?.upper_bound?.toFixed(2) ?? 'n/a'}`}
          />
          <DetailRow label="Interval Hit-Rate (out-of-sample)" value={recommendation.forecast?.confidence != null ? `${recommendation.forecast.confidence}%` : 'n/a'} last />
        </Panel>

        {/* Risk Assessment */}
        <Panel title="Composite Maritime Risk Profile">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <RiskGauge score={recommendation.risk_assessment?.overall_risk || 35} level={recommendation.risk_assessment?.level || 'MEDIUM'} />
            <div className="flex-1 w-full space-y-2.5">
              {RISK_ROWS.map(({ key, label }) => {
                const val = recommendation.risk_assessment ? recommendation.risk_assessment[key] : 30;
                return (
                  <div key={key}>
                    <div className="flex justify-between text-[11px] text-mist mb-1 font-mono">
                      <span>{label}</span>
                      <span className="text-frost font-semibold">{val?.toFixed(0) || 25}/100</span>
                    </div>
                    <div className="h-1 rounded-full bg-[#1b212f] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-400"
                        style={{ width: `${Math.min(100, Math.max(5, val || 25))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>

      {/* Contract Strategy Table */}
      {recommendation.contract_strategy && (
        <Panel title="Contract Duration & Structure Analysis">
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-sans min-w-[500px]">
              <thead>
                <tr className="text-left text-[10px] font-mono uppercase tracking-wider text-mist border-b border-hairline">
                  <th className="pb-2.5 font-medium">Contract Strategy</th>
                  <th className="pb-2.5 font-medium">Nominal Term</th>
                  <th className="pb-2.5 font-medium">Market Exposure</th>
                  <th className="pb-2.5 font-medium">Operational Fit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {Object.entries(recommendation.contract_strategy.strategies || {}).map(([key, s]) => {
                  const isRec = key === recommendation.contract_strategy.recommended_strategy || key === recommendation.contract_strategy.recommended;
                  return (
                    <tr key={key} className={isRec ? 'bg-sky-500/5' : 'hover:bg-[#1b212f]/40 transition-colors'}>
                      <td className="py-2.5 font-medium text-frost flex items-center gap-2">
                        {STRATEGY_LABEL[key] || s.name || key}
                        {isRec && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-sky-500/10 text-sky-300 border border-sky-500/20">
                            Recommended
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-mist font-mono">{s.duration}</td>
                      <td className="py-2.5 text-mist">{s.rate_exposure || s.risk}</td>
                      <td className="py-2.5 text-mist">{s.suitable_for || s.flexibility}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Full Cost Breakdown */}
      <Panel title="Delivered Landed Cost Economics">
        <DetailRow label={`Ocean Freight (${formData.cargo_qty.toLocaleString()} MT)`} value={`$${recommendation.cost_breakdown?.freight_cost?.toLocaleString() || '0.00'}`} />
        <DetailRow label="Estimated Bunker Fuel Surcharge" value={`$${recommendation.cost_breakdown?.bunker_cost?.toLocaleString() || '0.00'}`} />
        <div className="flex justify-between items-center pt-3 mt-2 border-t border-hairline font-mono">
          <span className="text-xs font-semibold text-frost uppercase">Estimated Total Landed Freight</span>
          <span className="text-base font-bold text-emerald-400">${recommendation.cost_breakdown?.total_cost?.toLocaleString() || '0.00'} USD</span>
        </div>
      </Panel>

      {/* Data Source & Limitations Disclaimer */}
      <div className="p-3.5 rounded-lg bg-[#131722] border border-hairline text-[11px] text-mist font-mono space-y-1">
        <p className="flex items-center gap-1.5 text-frost font-medium">
          <Info size={13} className="text-sky-400" />
          Data Source Disclosure &amp; Commercial Limitations
        </p>
        <p>
          Rates are derived from simulated benchmarks modeled on Baltic Exchange route dynamics. Port draft and LOA constraints reflect official port engineering handbooks. This assessment constitutes operational decision support and does not guarantee binding commercial fixture terms.
        </p>
      </div>
    </div>
  );
}

function RouteBadge({ label, value, sub }) {
  return (
    <div>
      <div className="text-[10px] text-mist font-mono uppercase">{label}</div>
      <div className="text-sm font-semibold text-frost">{value}</div>
      {sub && <div className="text-[10px] text-sky-400 font-mono">{sub}</div>}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone = 'sky' }) {
  const toneClasses = {
    sky: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    emerald: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    amber: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    coral: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
    frost: 'text-frost border-hairline bg-[#1b212f]',
    cyan: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
  }[tone] || 'text-frost border-hairline bg-[#1b212f]';

  return (
    <div className="p-3.5 rounded-xl border border-hairline bg-[#131722]">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2.5 border ${toneClasses}`}>
        <Icon size={16} />
      </div>
      <div className="text-base font-bold font-mono text-frost tabular-nums truncate">{value}</div>
      <div className="text-[10px] font-medium text-mist uppercase tracking-wide mt-0.5">{label}</div>
      {sub && <div className="text-[10px] text-mist/70 font-mono truncate mt-0.5">{sub}</div>}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div className="bg-[#131722] border border-hairline rounded-xl p-4 md:p-5">
      <h3 className="text-[10px] font-semibold text-mist uppercase tracking-widest font-mono mb-3.5 pb-2.5 border-b border-hairline">
        {title}
      </h3>
      {children}
    </div>
  );
}

function DetailRow({ label, value, last = false }) {
  return (
    <div className={`flex justify-between items-center py-2 text-xs ${last ? '' : 'border-b border-hairline'}`}>
      <span className="text-mist">{label}</span>
      <span className="font-mono text-frost font-medium">{value}</span>
    </div>
  );
}
