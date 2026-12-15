"""
FREIGHTWISE - Walk-forward backtest of the chartering decision policy, with costs.

Question answered: "If a charterer had followed this system's WAIT / CHARTER NOW / MONITOR call every day,
how much would they have paid compared with simply fixing immediately - after commissions and the cost of delay?"

Protocol (no look-ahead, no hyper-parameter tuning inside the test window)
-------------------------------------------------------------------------
* Test window starts after `first_test_day` days of history and runs to the end of the data.
* Every `refit_every` days the decision model is RE-FITTED from scratch using only rows whose outcome was already
  observable at the refit date (label at day d needs data through d+h, so training rows are d <= T-h).
* Between refits it is applied unchanged. Hyper-parameters (blend weight 0.7, margins) are fixed a priori.
* Every day and every route is a separate chartering request with a discretionary (non-urgent) cargo.

Cost model (cost_model.py; identical to what the live advisor uses)
-------------------------------------------------------------------
  CHARTER NOW : pay today's 7-day market level                         + commission
  WAIT        : pay the average rate of the following h days            + commission + delay cost
  MONITOR     : half now, half later (split parcel)
  delay cost  : 0.04% of the level per day of deferral, scaled by (1 + P(queue at the destination port))
A WAIT call is downgraded to MONITOR when the model's expected saving does not exceed that delay cost, and
WEAK-signal calls abstain to MONITOR - the live advisor's call rules. NOT replayed: the live guardrails (urgent / laycan <= 5 days /
composite risk >= 70) and the forecaster veto. `guardrail_downgrade_sensitivity` bounds their possible effect instead.

Baselines: fix-now, always-WAIT, always-MONITOR, random, a mean-reversion rule, a momentum rule, and the
hindsight oracle (cheapest option each day - unattainable, shown as the ceiling).

Uncertainty: 95% confidence intervals from a block bootstrap over dates (block = horizon, because the
outcome windows of neighbouring days overlap).
"""

from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

from cost_model import COMMISSION_PCT, DELAY_COST_PCT_PER_DAY, deferral_cost_pct
from decision_model import CharteringDecisionModel as DM, MONITOR, SECURE, WAIT
from port_constraint_engine import PortConstraintEngine

CARGO_MT = 100_000


def _port_queue_probability(destination: str) -> float:
    try:
        c = PortConstraintEngine.get_canonical_destination(destination)
        return float(PortConstraintEngine.get_port_operational_assessment(c)['probability_of_waiting_percent']) / 100.0
    except Exception:
        return 0.0


class WalkForwardBacktest:
    def __init__(self, data: pd.DataFrame, horizons=(7, 15, 30), first_test_day: int = 300,
                 refit_every: int = 30, destination: str = 'Visakhapatnam', n_boot: int = 400,
                 seed: int = 7, dataset_label: str = 'dataset'):
        self.data = data.copy()
        self.data['date'] = pd.to_datetime(self.data['date'])
        self.horizons = tuple(horizons)
        self.first_test_day = int(first_test_day)
        self.refit_every = int(refit_every)
        self.destination = destination
        self.n_boot = int(n_boot)
        self.seed = int(seed)
        self.label = dataset_label
        self.p_queue = _port_queue_probability(destination)

    # ------------------------------------------------------------------ collect walk-forward predictions
    def _collect(self, h: int) -> pd.DataFrame:
        frames = [DM.build_features(g, h) for _, g in self.data.groupby('route')]
        F = pd.concat(frames, ignore_index=True)
        feat_ok = F.dropna(subset=DM.FEATURES + ['market_level'])
        lab = feat_ok.dropna(subset=['change', 'label', 'future_avg']).sort_values('date').reset_index(drop=True)

        d0 = self.data['date'].min()
        test_start = d0 + pd.Timedelta(days=self.first_test_day)
        end = lab['date'].max()
        out = []
        T = test_start
        refits = 0
        while T < end:
            train = lab[lab['date'] <= T - pd.Timedelta(days=h)]
            test = lab[(lab['date'] > T) & (lab['date'] <= T + pd.Timedelta(days=self.refit_every))]
            if len(train) >= 400 and len(test) > 0:
                light = DM.fit_light(train)
                P, expc = DM.light_predict(light, test)
                t = test.copy()
                for i, c in enumerate(light['classes']):
                    t[f'p_{c}'] = P[:, i]
                t['exp_change_pct'] = expc
                t['refit_date'] = T
                out.append(t)
                refits += 1
            T = T + pd.Timedelta(days=self.refit_every)
        res = pd.concat(out, ignore_index=True)
        res.attrs['refits'] = refits
        return res

    # ------------------------------------------------------------------ policies and costs
    def _costs(self, R: pd.DataFrame, h: int, delay_mult: float) -> Dict[str, np.ndarray]:
        c = COMMISSION_PCT / 100.0
        now = R['market_level'].values
        fut = R['future_avg'].values
        delay_pct = deferral_cost_pct(h, self.p_queue, DELAY_COST_PCT_PER_DAY * delay_mult)
        cost_now = now * (1 + c)
        cost_wait = fut * (1 + c) + now * delay_pct / 100.0
        cost_mon = 0.5 * cost_now + 0.5 * cost_wait
        return {'now': cost_now, 'wait': cost_wait, 'mon': cost_mon, 'delay_pct': delay_pct}

    @staticmethod
    def _pick(decisions: np.ndarray, costs: Dict[str, np.ndarray]) -> np.ndarray:
        return np.where(decisions == SECURE, costs['now'], np.where(decisions == WAIT, costs['wait'], costs['mon']))

    def _model_decisions(self, R: pd.DataFrame, delay_pct: float) -> np.ndarray:
        P = R[[f'p_{MONITOR}', f'p_{SECURE}', f'p_{WAIT}']].values
        classes = np.array([MONITOR, SECURE, WAIT])
        dec = classes[P.argmax(axis=1)]
        srt = np.sort(P, axis=1)
        margin = srt[:, -1] - srt[:, -2]
        dec = np.where((margin < DM.MODERATE_MARGIN) & (dec != MONITOR), MONITOR, dec)           # weak-signal abstain
        wait_not_worth = (dec == WAIT) & ((-R['exp_change_pct'].values) < delay_pct)             # net-benefit check
        return np.where(wait_not_worth, MONITOR, dec)

    def _policies(self, R: pd.DataFrame, h: int, delay_mult: float) -> Dict[str, np.ndarray]:
        costs = self._costs(R, h, delay_mult)
        n = len(R)
        rng = np.random.default_rng(self.seed)
        cheapest = np.minimum(np.minimum(costs['now'], costs['wait']), costs['mon'])
        m7m90 = R['m7_vs_m90'].values
        mean_rev = np.where(m7m90 > 0.03, WAIT, np.where(m7m90 < -0.03, SECURE, MONITOR))
        momentum = np.where(R['mom14'].values > 0.03, SECURE, np.where(R['mom14'].values < -0.03, WAIT, MONITOR))
        return {
            'model (this system)': self._pick(self._model_decisions(R, costs['delay_pct']), costs),
            'fix now (baseline)': costs['now'],
            'always wait': costs['wait'],
            'always monitor (split)': costs['mon'],
            'random': self._pick(rng.choice([WAIT, SECURE, MONITOR], size=n), costs),
            'mean-reversion rule': self._pick(mean_rev, costs),
            'momentum rule': self._pick(momentum, costs),
            'hindsight oracle (ceiling)': cheapest,
        }, costs

    # ------------------------------------------------------------------ statistics
    def _block_bootstrap_ci(self, R: pd.DataFrame, saving: np.ndarray, h: int) -> List[float]:
        by_date = pd.Series(saving).groupby(R['date'].values).mean().sort_index()
        v = by_date.values
        n = len(v)
        if n < 3 * h:
            return [float('nan'), float('nan')]
        rng = np.random.default_rng(self.seed)
        nb = int(np.ceil(n / h))
        starts_max = max(n - h, 1)
        means = []
        for _ in range(self.n_boot):
            idx = np.concatenate([np.arange(s, min(s + h, n)) for s in rng.integers(0, starts_max, nb)])[:n]
            means.append(v[idx].mean())
        return [round(float(np.percentile(means, 2.5)), 2), round(float(np.percentile(means, 97.5)), 2)]

    def _evaluate(self, R: pd.DataFrame, h: int, delay_mult: float = 1.0, detail: bool = True) -> Dict[str, Any]:
        pol, costs = self._policies(R, h, delay_mult)
        base = costs['now']
        table = {}
        for name, c in pol.items():
            saving = (1.0 - c / base) * 100.0
            table[name] = {
                'avg_saving_vs_fix_now_pct': round(float(saving.mean()), 2),
                'avg_saving_usd_per_mt': round(float((base - c).mean()), 3),
                'saving_usd_per_100k_mt_cargo': round(float((base - c).mean() * CARGO_MT), 0),
                'beats_fix_now_pct_of_days': round(float((c < base - 1e-9).mean()) * 100.0, 1),
            }
        m = pol['model (this system)']
        sav_model = (1.0 - m / base) * 100.0
        orc = pol['hindsight oracle (ceiling)']
        table['model (this system)']['ci95_saving_pct'] = self._block_bootstrap_ci(R, sav_model, h)
        table['model (this system)']['share_of_oracle_pct'] = round(
            100.0 * float((base - m).mean()) / max(float((base - orc).mean()), 1e-9), 1)
        out = {'horizon_days': h, 'decisions_evaluated': int(len(R)), 'delay_cost_pct_of_level': round(costs['delay_pct'], 3),
               'policies': table}
        if detail:
            dec = self._model_decisions(R, costs['delay_pct'])
            out['model_decision_mix_pct'] = {k: round(float((dec == k).mean()) * 100.0, 1) for k in (WAIT, MONITOR, SECURE)}
            per_route = {}
            for rt in sorted(R['route'].unique()):
                msk = (R['route'] == rt).values
                per_route[rt] = {
                    'model_saving_pct': round(float(sav_model[msk].mean()), 2),
                    'always_wait_saving_pct': round(float(((1 - pol['always wait'] / base) * 100)[msk].mean()), 2),
                    'oracle_saving_pct': round(float(((1 - orc / base) * 100)[msk].mean()), 2),
                }
            out['per_route'] = per_route
            q = pd.Series(sav_model).groupby(R['date'].dt.to_period('Q').astype(str).values).agg(['mean', 'count'])
            out['per_quarter'] = {k: {'model_saving_pct': round(float(v['mean']), 2), 'decisions': int(v['count'])} for k, v in q.iterrows()}
            sens = {}
            for mult in (0.0, 1.0, 2.5, 5.0):
                pol2, costs2 = self._policies(R, h, mult)
                sens[f'delay_cost_x{mult:g}'] = {
                    'delay_cost_pct': round(costs2['delay_pct'], 3),
                    'model_saving_pct': round(float((1 - pol2['model (this system)'] / costs2['now']).mean() * 100), 2),
                    'always_wait_saving_pct': round(float((1 - pol2['always wait'] / costs2['now']).mean() * 100), 2),
                }
            out['delay_cost_sensitivity'] = sens
            # The live advisor adds guardrails this replay cannot reproduce (urgent/laycan, composite risk >= 70, and a
            # forecaster veto), all of which can only turn a WAIT / CHARTER NOW call into MONITOR (a 50/50 split).
            # Expected saving if a fraction f of the model's decisive calls were downgraded that way (outcome-independent).
            dec_all = self._model_decisions(R, costs['delay_pct'])
            decisive = dec_all != MONITOR
            gs = {}
            for f in (0.0, 0.25, 0.5, 1.0):
                blended = np.where(decisive, (1 - f) * m + f * costs['mon'], m)
                gs[f'{int(f * 100)}pct_of_decisive_calls_downgraded'] = round(float((1 - blended / base).mean() * 100), 2)
            out['guardrail_downgrade_sensitivity'] = {
                'note': 'Not a replay of the live guardrails: a what-if showing how the saving shrinks toward the always-monitor '
                        'split as more decisive calls are downgraded to MONITOR.',
                'model_saving_pct': gs,
            }
        return out

    def run(self) -> Dict[str, Any]:
        report: Dict[str, Any] = {
            'dataset': self.label,
            'destination': self.destination,
            'p_queue_at_destination': round(self.p_queue, 3),
            'assumptions': {
                'commission_pct': COMMISSION_PCT,
                'delay_cost_pct_per_day': DELAY_COST_PCT_PER_DAY,
                'cargo_mt_for_usd_figures': CARGO_MT,
                'first_test_day': self.first_test_day,
                'refit_every_days': self.refit_every,
                'hyperparameters': 'fixed a priori (logistic 0.7 / boosting 0.3, weak-signal margin 0.15); no tuning in the test window',
            },
            'horizons': {},
        }
        for h in self.horizons:
            R = self._collect(h)
            ev = self._evaluate(R, h)
            ev['refits'] = int(R.attrs.get('refits', 0))
            ev['test_window'] = f"{R['date'].min():%Y-%m-%d} to {R['date'].max():%Y-%m-%d}"
            report['horizons'][str(h)] = ev
        return report
