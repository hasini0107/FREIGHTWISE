import React, { useState } from 'react';
import {
  CheckCircle2, Eye, Clock, AlertTriangle, Ship, TrendingUp, TrendingDown,
  ShieldAlert, DollarSign, ArrowRight, Anchor, Download, Printer, FileText,
  ChevronRight, ChevronLeft, BarChart3, Scale, Info, Layers,
} from 'lucide-react';
import RiskGauge from '../components/RiskGauge.jsx';
import OceanPageBanner from '../components/OceanPageBanner.jsx';
import FreightwiseLogo from '../components/FreightwiseLogo.jsx';
import IconChip from '../components/IconChip.jsx';
import { API_BASE } from '../config.js';

const ACTION_META = {
  'SECURE TONNAGE': { icon: CheckCircle2, label: 'CHARTER NOW — Secure tonnage, upward rates expected ahead' },
  'CHARTER_NOW': { icon: CheckCircle2, label: 'CHARTER NOW — Secure tonnage, upward rates expected ahead' },
  'WAIT': { icon: Clock, label: 'WAIT — Market softening expected ahead' },
  'MONITOR': { icon: Eye, label: 'MONITOR — Balanced market / high volatility' },
  'WATCH': { icon: AlertTriangle, label: 'MONITOR — High risk / caution advised' },
};

const STRATEGY_LABEL = {
  spot: 'Single Voyage Spot Charter',
  short_term: 'Short-Term Time Charter (1–3 mo)',
  multi_voyage: 'Multi-Voyage Contract of Affreightment (COA)',
  medium_term: 'Medium-Term Period Charter (6–12 mo)',
};

const RISK_ROWS = [
  { key: 'forecast_risk', label: 'Forecast spread risk' },
  { key: 'volatility_risk', label: 'Historical volatility' },
  { key: 'port_risk', label: 'Port congestion risk' },
  { key: 'demand_risk', label: 'Demand variance risk' },
];

const riskBarColor = (v) => (v >= 70 ? '#ef4444' : v >= 40 ? '#f59e0b' : '#2563eb');

export default function ReportPage({ recommendation, formData, originInfo, portInfo, apiBase = API_BASE, onNavigate }) {
  const [downloading, setDownloading] = useState(false);
  const [view, setView] = useState('summary'); // 'summary' | 'contracts'

  if (!recommendation) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center bg-white rounded-2xl border border-[#d6e4f5] shadow-card">
        <IconChip icon={FileText} tone="blue" size="lg" className="mx-auto mb-3" />
        <h3 className="text-lg font-bold text-[#1b3a5c]">No active report generated</h3>
        <p className="text-[14.5px] font-medium text-[#475569] mt-1.5">
          Configure your cargo parameters in the Chartering Advisor to generate an executive procurement dossier.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0a2a66] hover:bg-[#0c3280] text-white text-[14.5px] font-semibold transition-colors"
          >
            Open Chartering Advisor <ArrowRight size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>
    );
  }

  const actionKey = recommendation.action || 'MONITOR';
  const action = ACTION_META[actionKey] || ACTION_META.MONITOR;
  const ActionIcon = action.icon;
  const changePct = recommendation.forecast?.expected_change_percent || 0;

  const voyagesRequired = recommendation.voyages_required || 1;
  const voyageAllocations = recommendation.voyage_allocations || [];
  const isMultiVoyage = voyagesRequired > 1 || recommendation.multi_voyage_required;

  const marketEntry = recommendation.market_entry || {};
  const risk = recommendation.risk_assessment || {};
  const cost = recommendation.cost_breakdown || {};
  const strategies = Object.entries(recommendation.contract_strategy?.strategies || {});
  const recKey = recommendation.contract_strategy?.recommended_strategy || recommendation.contract_strategy?.recommended;
  const overallRisk = risk.overall_risk || 35;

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

  const printAndExport = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleDownloadCsv}
        disabled={downloading}
        className="flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 px-4 py-2 text-[13.5px] font-semibold text-white transition-colors"
        title="Download CSV spreadsheet of this assessment"
      >
        <Download size={15} strokeWidth={2} className="text-[#7dd3fc]" />
        <span>{downloading ? 'Exporting…' : 'Export CSV'}</span>
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="flex items-center gap-1.5 rounded-full bg-white hover:bg-[#eaf4fb] text-[#1b3a5c] px-4 py-2 text-[13.5px] font-semibold transition-colors shadow-sm"
      >
        <Printer size={15} strokeWidth={2} />
        <span>Print / Save PDF</span>
      </button>
    </div>
  );

  return (
    <>
    <div className="screen-only max-w-6xl mx-auto space-y-5 animate-rise">
      {view === 'summary' ? (
        <>
          <OceanPageBanner
            icon={FileText}
            tone="blue"
            title="Executive Chartering & Port Compatibility Report"
            subtitle={`${formData.origin} → ${formData.destination} · ${formData.cargo_qty.toLocaleString()} MT bulk cargo audit dossier.`}
            actions={printAndExport}
          />

          {/* Physical feasibility */}
          <div className="bg-white border border-[#d6e4f5] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-card">
            <div className="flex items-center gap-3.5">
              <IconChip icon={CheckCircle2} tone="teal" size="lg" />
              <div>
                <span className="text-[16px] font-bold text-[#1b3a5c] block">Physical feasibility: time-series convergence</span>
                <span className="text-[14px] font-medium text-[#475569]">
                  Parameters evaluated for {formData.origin} → {formData.destination} ({formData.cargo_qty.toLocaleString()} MT).
                </span>
              </div>
            </div>
            <span className="text-[13.5px] font-semibold px-4 py-2 rounded-xl border border-[#cfe0f2] bg-[#eef5fd] text-[#1b3a5c]">
              Holdout-calibrated ensemble
            </span>
          </div>

          {/* Commercial action */}
          <div className="bg-[#eaf3fd] border border-[#bcd5f2] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-card">
            <div className="w-12 h-12 rounded-full bg-[#143272] flex items-center justify-center shrink-0 text-white">
              <ActionIcon size={24} strokeWidth={1.9} />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-[#1b3a5c] leading-snug">
                {marketEntry.title || action.label}
              </h2>
              <p className="text-[14.5px] font-medium text-[#334155] mt-0.5 leading-relaxed">
                {marketEntry.explanation || `Projected freight rate change: ${changePct.toFixed(2)}% over 30-day horizon.`}
              </p>
            </div>
          </div>

          {/* ML decision model: probabilities + evidence */}
          {marketEntry.decision_probabilities && (
            <div className="bg-white border border-[#d6e4f5] rounded-2xl p-4 md:p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-[17px] font-bold text-[#1b3a5c]">
                  Decision model: {marketEntry.decision_label || action.label}
                </h3>
                <span className="text-[13px] font-semibold px-3 py-1 rounded-full border border-[#cfe0f2] bg-[#eef5fd] text-[#1b3a5c]">
                  {marketEntry.decision_horizon_days || marketEntry.effective_horizon_days}-day window · confidence {(Number(marketEntry.decision_confidence || 0) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="space-y-2.5">
                {[['WAIT', 'Wait', '#f59e0b'], ['MONITOR', 'Monitor', '#64748b'], ['SECURE TONNAGE', 'Charter now', '#2563eb']].map(([k, label, color]) => {
                  const pct = Math.round((marketEntry.decision_probabilities[k] || 0) * 100);
                  return (
                    <div key={k}>
                      <div className="flex justify-between text-[13.5px] font-medium text-[#334155] mb-1 tabular-nums">
                        <span>{label}</span><span className="font-bold text-[#1b3a5c]">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e2eaf4] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(2, pct)}%`, background: color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              {marketEntry.forecast_conflict && (
                <p className="mt-3 text-[13px] font-medium text-[#9a3412]">
                  Note: the single-day point forecast points the other way. The decision model&apos;s strong signal has a validated out-of-sample record, so it is the component used for timing.
                </p>
              )}
              {marketEntry.horizon_note && (
                <p className="mt-3 text-[13px] font-medium text-[#9a3412]">{marketEntry.horizon_note}</p>
              )}
              {(marketEntry.primary_reasons || []).length > 0 && (
                <ul className="mt-3 list-disc pl-5 space-y-1 text-[13.5px] font-medium text-[#334155]">
                  {marketEntry.primary_reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              )}
              {marketEntry.model_evidence?.blocked_cv && (
                <p className="mt-3 text-[12.5px] text-[#475569] leading-relaxed">
                  Out-of-sample evidence: {marketEntry.model_evidence.blocked_cv.accuracy_pct}% correct vs {marketEntry.model_evidence.blocked_cv.majority_class_accuracy_pct}% for always guessing the most common outcome;
                  average saving vs fixing immediately {marketEntry.model_evidence.blocked_cv.avg_saving_vs_fix_now_pct.model}% (hindsight-perfect: {marketEntry.model_evidence.blocked_cv.avg_saving_vs_fix_now_pct.hindsight_oracle}%).
                  Trained on simulated benchmark data; a decision aid, not a guarantee.
                </p>
              )}
            </div>
          )}

          {/* Route & cargo summary */}
          <div className="bg-white border border-[#d6e4f5] rounded-2xl px-5 py-4 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-4 items-center shadow-card">
            <RouteBadge label="Loading origin" value={formData.origin} sub={originInfo[formData.origin]?.vessel} />
            <div className="md:border-l md:border-[#d6e4f5] md:pl-6">
              <RouteBadge label="Discharge port" value={formData.destination} sub={`Draft: ${portInfo[formData.destination]?.draft || '11.0m'}`} />
            </div>
            <div className="md:text-right">
              <span className="text-[17px] font-bold text-[#1b3a5c] block tabular-nums">{formData.cargo_qty.toLocaleString()} MT</span>
              <span className="text-[13.5px] font-medium text-[#475569] capitalize">{recommendation.contract_type?.replace('_', ' ')}</span>
            </div>
          </div>

          {/* KPI grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Kpi
              icon={Ship}
              tone="blue"
              value={recommendation.recommended_vessel || 'Feasible class'}
              label="Recommended class"
              sub={recommendation.recommended_vessel
                ? `${Number(recommendation.vessel_capacity || 80000).toLocaleString()} MT · ${voyagesRequired} voyage(s)`
                : 'Review draft constraints'}
            />
            <Kpi
              icon={changePct <= -2 ? TrendingDown : TrendingUp}
              tone={changePct <= -2 ? 'rose' : 'teal'}
              value={`${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`}
              label={`Rate direction (${recommendation.forecast?.horizon_days || 30}d)`}
              sub={`Market: ${changePct >= 2 ? 'Firming' : (changePct <= -2 ? 'Softening' : 'Stable')}`}
              visual={<TrendLine from={recommendation.current_rate} to={recommendation.forecast?.prediction} down={changePct < 0} />}
            />
            <Kpi
              icon={ShieldAlert}
              tone="amber"
              value={`${Number(overallRisk).toFixed(1)} / 100`}
              label="Composite risk index"
              sub={<LevelPill level={risk.level || 'MEDIUM'} />}
              visual={<RiskBars score={overallRisk} />}
            />
            <Kpi
              icon={DollarSign}
              tone="teal"
              value={`$${cost.cost_per_mt?.toFixed(2) || '28.50'}`}
              label="Delivered freight unit"
              sub="USD per metric tonne"
            />
          </div>

          {/* Multi-voyage analysis */}
          {isMultiVoyage && (
            <div className="bg-white border border-[#d6e4f5] rounded-2xl p-4 md:p-5 shadow-card">
              <div className="flex items-center gap-3 mb-3.5">
                <IconChip icon={Layers} tone="blue" size="md" />
                <div>
                  <h3 className="text-[17px] font-bold text-[#1b3a5c]">Consecutive multi-voyage required</h3>
                  <p className="text-[14px] font-medium text-[#475569]">
                    Consignment volume ({formData.cargo_qty.toLocaleString()} MT) exceeds single-vessel parcel limit; requires {voyagesRequired} voyages.
                  </p>
                </div>
              </div>

              {voyageAllocations.length > 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-stretch gap-2.5">
                  {voyageAllocations.map((v, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && (
                        <div className="hidden sm:flex items-center text-[#2563eb]">
                          <ChevronRight size={22} strokeWidth={2.4} />
                        </div>
                      )}
                      <div className="flex-1 rounded-xl border border-[#d6e4f5] bg-[#f4f8fd] px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-[#2563eb] text-white text-[14px] font-bold flex items-center justify-center shrink-0">
                            {v.voyage || i + 1}
                          </span>
                          <div className="leading-tight">
                            <div className="text-[15.5px] font-bold text-[#1b3a5c]">Voyage #{v.voyage || i + 1}</div>
                            <div className="text-[13px] font-medium text-[#475569]">Lift allocation</div>
                          </div>
                        </div>
                        <span className="text-[18px] font-bold text-[#1b3a5c] tabular-nums">{Number(v.cargo_mt || 0).toLocaleString()} MT</span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <p className="text-[14.5px] font-medium text-[#334155]">{recommendation.multi_voyage_note}</p>
              )}
            </div>
          )}

          {/* Berth clearance warning */}
          {recommendation.vessel_warning && (
            <div className="bg-[#fff7ed] border border-[#fed7aa] rounded-2xl p-4 flex items-start gap-3 shadow-card">
              <IconChip icon={Anchor} tone="amber" size="md" />
              <div>
                <h4 className="text-[15.5px] font-bold text-[#9a3412]">Physical berth clearance warning</h4>
                <p className="text-[14px] font-medium text-[#334155] mt-0.5">{recommendation.vessel_warning}</p>
                {recommendation.vessel_alternative_ports && recommendation.vessel_alternative_ports.length > 0 && (
                  <p className="text-[13.5px] text-[#1b3a5c] font-semibold mt-1">
                    Feasible deepwater alternatives: {recommendation.vessel_alternative_ports.join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Forecast & risk */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel icon={BarChart3} tone="blue" title="Freight rate forecast analysis">
              <DetailRow label="7-day market benchmark" value={`$${recommendation.current_rate?.toFixed(2) || '120.00'}/MT`} />
              <DetailRow label={`${recommendation.forecast?.horizon_days || 30}-day ensemble forecast`} value={`$${recommendation.forecast?.prediction?.toFixed(2) || '101.50'}/MT`} />
              <DetailRow label="Uncertainty bound method" value="Empirical residual quantile" />
              <DetailRow
                label="90% prediction range"
                value={`$${recommendation.forecast?.lower_bound?.toFixed(2) ?? 'n/a'} – $${recommendation.forecast?.upper_bound?.toFixed(2) ?? 'n/a'}`}
              />
              <DetailRow label="Interval hit-rate (out-of-sample)" value={recommendation.forecast?.confidence != null ? `${recommendation.forecast.confidence}%` : 'n/a'} last />

              <button
                type="button"
                onClick={() => setView('contracts')}
                className="mt-4 w-full flex items-center justify-between gap-3 rounded-xl border border-[#cfe0f2] bg-[#eef5fd] hover:bg-[#e2eefb] px-4 py-3 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-[14.5px] font-bold text-[#1b3a5c]">
                  <TrendingUp size={18} strokeWidth={2.1} className="text-[#2563eb]" />
                  Contract duration &amp; structure analysis
                </span>
                <ChevronRight size={18} strokeWidth={2.3} className="text-[#1b3a5c]" />
              </button>
            </Panel>

            <Panel icon={ShieldAlert} tone="amber" title="Composite maritime risk profile">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <RiskGauge score={overallRisk} level={risk.level || 'MEDIUM'} />
                <div className="flex-1 w-full space-y-3">
                  {RISK_ROWS.map(({ key, label }) => {
                    const val = risk[key] != null ? risk[key] : 30;
                    return (
                      <div key={key}>
                        <div className="flex justify-between text-[13.5px] font-medium text-[#334155] mb-1 tabular-nums">
                          <span>{label}</span>
                          <span className="text-[#1b3a5c] font-bold">{Number(val).toFixed(0)}/100</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#e2eaf4] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.min(100, Math.max(3, val))}%`, background: riskBarColor(val) }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Panel>
          </div>

        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setView('summary')}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1b3a5c] hover:text-[#2563eb] transition-colors"
          >
            <ChevronLeft size={18} strokeWidth={2.3} />
            Back to executive report
          </button>

          <OceanPageBanner
            icon={BarChart3}
            tone="blue"
            title="Contract Duration & Structure Analysis"
            subtitle="Evaluate contract structures, duration strategies, and market impact on chartering decisions."
            actions={printAndExport}
          />

          <div className="bg-white border border-[#d6e4f5] rounded-2xl p-4 md:p-5 shadow-card">
            <h3 className="text-[17px] font-bold text-[#1b3a5c] mb-3">Contract Duration &amp; Structure Analysis</h3>
            {strategies.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-[#d6e4f5]">
                <table className="w-full text-[14px] min-w-[640px]">
                  <thead>
                    <tr className="text-left bg-[#e6f0fc] text-[#1b3a5c]">
                      <th className="px-4 py-3 font-bold">Contract Strategy</th>
                      <th className="px-4 py-3 font-bold">Nominal Time</th>
                      <th className="px-4 py-3 font-bold">Market Exposure</th>
                      <th className="px-4 py-3 font-bold">Operational Fit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2ebf5]">
                    {strategies.map(([key, s]) => {
                      const isRec = key === recKey;
                      return (
                        <tr key={key} className={isRec ? 'bg-[#f1f7fe]' : 'bg-white'}>
                          <td className="px-4 py-3.5 font-semibold text-[#1e293b] align-top">
                            {STRATEGY_LABEL[key] || s.name || key}
                            {isRec && (
                              <span className="ml-2 px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#2563eb] text-white align-middle">
                                Recommended
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#334155] align-top">{s.duration}</td>
                          <td className="px-4 py-3.5 font-medium text-[#334155] align-top">{s.rate_exposure || s.risk}</td>
                          <td className="px-4 py-3.5 font-medium text-[#334155] align-top">{s.suitable_for || s.flexibility}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[14.5px] font-medium text-[#475569]">No contract strategy breakdown was returned for this assessment.</p>
            )}
          </div>

          <div className="bg-white border border-[#d6e4f5] rounded-2xl p-4 md:p-5 shadow-card">
            <h3 className="flex items-center gap-2 text-[17px] font-bold text-[#1b3a5c] mb-3">
              <Scale size={19} strokeWidth={2.1} className="text-[#2563eb]" />
              Derived Indicative Cost Economics
            </h3>
            <DetailRow label={`Ocean freight (${formData.cargo_qty.toLocaleString()} MT)`} value={`$${cost.freight_cost?.toLocaleString() || '0.00'}`} />
            <DetailRow label="Estimated bunker/handling/ops" value={`$${cost.bunker_cost?.toLocaleString() || '0.00'}`} last />
            <div className="flex justify-between items-center mt-3 px-4 py-3 rounded-xl bg-[#e6f0fc] tabular-nums">
              <span className="text-[15px] font-bold text-[#1b3a5c]">Estimated total landed freight</span>
              <span className="text-[19px] font-bold text-[#1b3a5c]">${cost.total_cost?.toLocaleString() || '0.00'} USD</span>
            </div>
          </div>
        </>
      )}
    </div>
    <PrintDoc
      recommendation={recommendation}
      formData={formData}
      originInfo={originInfo}
      portInfo={portInfo}
      action={marketEntry.title || action.label}
      actionText={marketEntry.explanation || `Projected freight rate change: ${changePct.toFixed(2)}% over 30-day horizon.`}
      changePct={changePct}
      voyageAllocations={voyageAllocations}
    />
    </>
  );
}

const NAVY = '#0c2d42';
const fmt = (n, d = 2) => (n == null || Number.isNaN(Number(n)) ? 'n/a' : Number(n).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));

function PrintDoc({ recommendation: r, formData, originInfo, portInfo, action, actionText, changePct, voyageAllocations }) {
  const risk = r.risk_assessment || {};
  const strategies = Object.entries(r.contract_strategy?.strategies || {});
  const recKey = r.contract_strategy?.recommended_strategy || r.contract_strategy?.recommended;
  const cost = r.cost_breakdown || {};
  const th = { textAlign: 'left', padding: '8px 10px', background: '#eaf3fc', color: NAVY, fontSize: 11, fontWeight: 700, borderBottom: `2px solid ${NAVY}` };
  const td = { padding: '8px 10px', fontSize: 11.5, borderBottom: '1px solid #dbe5ef', color: '#0b1220', verticalAlign: 'top' };
  const h = { fontSize: 13, fontWeight: 800, color: NAVY, margin: '22px 0 8px', paddingBottom: 5, borderBottom: '1px solid #cbd5e1', letterSpacing: '.04em', textTransform: 'uppercase' };
  const kpis = [
    ['Recommended class', r.recommended_vessel || 'Feasible class', `${Number(r.vessel_capacity || 80000).toLocaleString()} MT · ${r.voyages_required || 1} voyage(s)`],
    ['Rate direction (30d)', `${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`, changePct <= -2 ? 'Market softening' : changePct >= 2 ? 'Upward pressure' : 'Stable band'],
    ['Composite risk index', `${fmt(risk.overall_risk ?? 35, 1)} / 100`, risk.level || 'MEDIUM'],
    ['Delivered freight', `$${fmt(cost.cost_per_mt)}`, 'USD per metric tonne'],
  ];
  return (
    <div className="print-only" style={{ fontFamily: "'Plus Jakarta Sans', Inter, Arial, sans-serif", color: '#0b1220', background: '#fff' }}>
      <div style={{ background: `linear-gradient(120deg, #072a3e, #0c354c 60%, #11506f)`, color: '#fff', padding: '26px 34px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: '6px 9px', display: 'flex' }}><FreightwiseLogo size={46} /></div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '.06em' }}>FREIGHTWISE</div>
            <div style={{ fontSize: 11, opacity: 0.85 }}>Freight Forecasting &amp; Chartering</div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 10.5, letterSpacing: '.18em', textTransform: 'uppercase', color: '#7dd3fc', fontWeight: 700 }}>Procurement dossier</div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 3 }}>Executive Chartering &amp; Port Compatibility Report</div>
        </div>
      </div>
      <div style={{ height: 5, background: 'linear-gradient(90deg,#38bdf8,#0c2d42)' }} />

      <div style={{ padding: '20px 34px 26px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #cfe0f2', background: '#f5f9fd', borderRadius: 10, padding: '14px 18px' }}>
          <div>
            <div style={{ fontSize: 10, color: '#475569', fontWeight: 700, textTransform: 'uppercase' }}>Loading origin</div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{formData.origin}</div>
            <div style={{ fontSize: 11, color: '#334155' }}>{originInfo[formData.origin]?.vessel}</div>
          </div>
          <div style={{ fontSize: 22, color: NAVY, fontWeight: 800 }}>→</div>
          <div>
            <div style={{ fontSize: 10, color: '#475569', fontWeight: 700, textTransform: 'uppercase' }}>Discharge port</div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{formData.destination}</div>
            <div style={{ fontSize: 11, color: '#334155' }}>Draft limit: {portInfo[formData.destination]?.draft || '11.0m'}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#475569', fontWeight: 700, textTransform: 'uppercase' }}>Cargo parcel</div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{formData.cargo_qty.toLocaleString()} MT</div>
            <div style={{ fontSize: 11, color: '#334155' }}>{r.contract_type?.replace('_', ' ')}</div>
          </div>
        </div>

        <div style={{ margin: '16px 0', borderLeft: `6px solid ${NAVY}`, background: '#eef5fc', borderRadius: 8, padding: '13px 18px' }}>
          <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#475569', fontWeight: 700 }}>Commercial recommendation</div>
          <div style={{ fontSize: 17, fontWeight: 800, color: NAVY, margin: '3px 0' }}>{action}</div>
          <div style={{ fontSize: 12, lineHeight: 1.5, color: '#1e293b' }}>{actionText}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {kpis.map(([l, v, sub]) => (
            <div key={l} style={{ border: '1px solid #cfe0f2', borderTop: `4px solid ${NAVY}`, borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ fontSize: 10, color: '#475569', fontWeight: 700, textTransform: 'uppercase' }}>{l}</div>
              <div style={{ fontSize: 18, fontWeight: 800, margin: '3px 0 1px' }}>{v}</div>
              <div style={{ fontSize: 10.5, color: '#334155' }}>{sub}</div>
            </div>
          ))}
        </div>

        {voyageAllocations.length > 0 && (
          <>
            <div style={h}>Multi-voyage lift allocation</div>
            <div style={{ display: 'flex', gap: 10 }}>
              {voyageAllocations.map((v, i) => (
                <div key={i} style={{ flex: 1, border: '1px solid #cfe0f2', borderRadius: 8, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <b>Voyage #{v.voyage || i + 1}</b><b>{Number(v.cargo_mt || 0).toLocaleString()} MT</b>
                </div>
              ))}
            </div>
          </>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, breakInside: 'avoid' }}>
          <div>
            <div style={h}>Freight rate forecast</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
              {[['7-day market benchmark', `$${fmt(r.current_rate)}/MT`], [`${r.forecast?.horizon_days || 30}-day ensemble forecast`, `$${fmt(r.forecast?.prediction)}/MT`], ['Uncertainty bound method', 'Empirical residual quantile'], ['90% prediction range', `$${fmt(r.forecast?.lower_bound)} – $${fmt(r.forecast?.upper_bound)}`], ['Interval fill-rate', r.forecast?.confidence != null ? `${r.forecast.confidence}%` : 'n/a']].map(([a, b]) => (
                <tr key={a}><td style={td}>{a}</td><td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>{b}</td></tr>
              ))}
            </tbody></table>
          </div>
          <div>
            <div style={h}>Composite maritime risk</div>
            {RISK_ROWS.map(({ key, label }) => {
              const val = Math.round(risk[key] ?? 25);
              return (
                <div key={key} style={{ marginBottom: 9 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}><span>{label}</span><b>{val}/100</b></div>
                  <div style={{ height: 7, background: '#e2e8f0', borderRadius: 4 }}><div style={{ height: 7, width: `${Math.max(3, Math.min(100, val))}%`, background: val >= 66 ? '#b91c1c' : val >= 33 ? '#d97706' : NAVY, borderRadius: 4 }} /></div>
                </div>
              );
            })}
          </div>
        </div>

        {strategies.length > 0 && (
          <div style={{ breakInside: 'avoid' }}>
            <div style={h}>Contract duration &amp; structure analysis</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>Strategy</th><th style={th}>Term</th><th style={th}>Market exposure</th><th style={th}>Operational fit</th></tr></thead>
              <tbody>
                {strategies.map(([key, st]) => (
                  <tr key={key} style={key === recKey ? { background: '#eef5fc' } : undefined}>
                    <td style={{ ...td, fontWeight: 700 }}>{STRATEGY_LABEL[key] || st.name || key}{key === recKey && <span style={{ marginLeft: 6, background: NAVY, color: '#fff', borderRadius: 10, padding: '1px 7px', fontSize: 9.5 }}>Recommended</span>}</td>
                    <td style={td}>{st.duration}</td><td style={td}>{st.rate_exposure || st.risk}</td><td style={td}>{st.suitable_for || st.flexibility}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ breakInside: 'avoid', paddingTop: 28 }}>
          <div style={h}>Delivered landed cost economics</div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
            <tr><td style={td}>Ocean freight ({formData.cargo_qty.toLocaleString()} MT)</td><td style={{ ...td, textAlign: 'right' }}>${fmt(cost.freight_cost, 0)}</td></tr>
            <tr><td style={td}>Estimated bunker fuel surcharge</td><td style={{ ...td, textAlign: 'right' }}>${fmt(cost.bunker_cost, 0)}</td></tr>
            <tr><td style={{ ...td, fontWeight: 800, background: '#eaf3fc' }}>Estimated total landed freight</td><td style={{ ...td, textAlign: 'right', fontWeight: 800, fontSize: 14, background: '#eaf3fc' }}>${fmt(cost.total_cost, 0)} USD</td></tr>
          </tbody></table>
        </div>

        {r.vessel_warning && (
          <div style={{ marginTop: 14, border: '1px solid #fed7aa', background: '#fff7ed', borderRadius: 8, padding: '10px 14px', fontSize: 11.5 }}>
            <b style={{ color: '#9a3412' }}>Berth clearance warning: </b>{r.vessel_warning}
          </div>
        )}

        <div style={{ marginTop: 20, paddingTop: 10, borderTop: '1px solid #cbd5e1', fontSize: 9.5, color: '#475569', lineHeight: 1.5 }}>
          Simulated benchmark rates · Operational decision support only, not a binding fixture. — FREIGHTWISE
        </div>
      </div>
    </div>
  );
}

function RouteBadge({ label, value, sub }) {
  return (
    <div>
      <div className="text-[13.5px] font-medium text-[#475569]">{label}</div>
      <div className="text-[19px] font-bold text-[#1b3a5c] leading-tight">{value}</div>
      {sub && <div className="text-[14px] font-medium text-[#334155]">{sub}</div>}
    </div>
  );
}

function LevelPill({ level }) {
  const styles = {
    LOW: 'bg-[#d8f5ec] text-[#0d7a5f]',
    MEDIUM: 'bg-[#d9f2e4] text-[#1c7a4a]',
    HIGH: 'bg-[#ffe9cc] text-[#b45309]',
    CRITICAL: 'bg-[#fee2e2] text-[#b91c1c]',
  };
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-bold tracking-wide ${styles[level] || styles.MEDIUM}`}>
      {level}
    </span>
  );
}

function TrendLine({ from, to, down }) {
  const a = Number(from);
  const b = Number(to);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const color = down ? '#e11d48' : '#0d9373';
  const y1 = down ? 8 : 26;
  const y2 = down ? 26 : 8;
  return (
    <svg aria-hidden="true" viewBox="0 0 80 34" className="w-20 h-9">
      <path d={`M2 ${y1} C 26 ${y1}, 40 ${(y1 + y2) / 2}, 78 ${y2}`} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M2 ${y1} C 26 ${y1}, 40 ${(y1 + y2) / 2}, 78 ${y2} L78 34 L2 34Z`} fill={color} opacity="0.1" />
    </svg>
  );
}

function RiskBars({ score }) {
  const filled = Math.max(1, Math.round((Math.min(100, score) / 100) * 6));
  return (
    <div aria-hidden="true" className="flex items-end gap-1 h-9">
      {[10, 14, 18, 22, 27, 33].map((h, i) => (
        <span
          key={i}
          className="w-2 rounded-sm"
          style={{ height: h, background: i < filled ? '#2563eb' : '#d6e4f5' }}
        />
      ))}
    </div>
  );
}

function Kpi({ icon, tone, label, value, sub, visual }) {
  return (
    <div className="p-4 rounded-2xl border border-[#d6e4f5] bg-white shadow-card flex flex-col justify-between min-h-[132px]">
      <div className="flex items-start justify-between gap-2">
        <IconChip icon={icon} tone={tone} size="md" />
        {visual}
      </div>
      <div className="mt-3">
        <div className="text-[21px] font-bold text-[#1b3a5c] tabular-nums truncate leading-tight">{value}</div>
        <div className="text-[13.5px] font-medium text-[#475569] mt-0.5">{label}</div>
        {sub && <div className="text-[13.5px] font-semibold text-[#1e293b] mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

function Panel({ title, icon, tone = 'blue', children }) {
  return (
    <div className="bg-white border border-[#d6e4f5] rounded-2xl p-4 md:p-5 shadow-card">
      <h3 className="flex items-center gap-2.5 text-[17px] font-bold text-[#1b3a5c] mb-3.5 pb-3 border-b border-[#e2ebf5]">
        {icon && <IconChip icon={icon} tone={tone} size="sm" />}
        {title}
      </h3>
      {children}
    </div>
  );
}

function DetailRow({ label, value, last = false }) {
  return (
    <div className={`flex justify-between items-center gap-4 py-2.5 text-[14.5px] ${last ? '' : 'border-b border-[#e2ebf5]'}`}>
      <span className="font-medium text-[#334155]">{label}</span>
      <span className="font-bold text-[#1e293b] tabular-nums text-right">{value}</span>
    </div>
  );
}
