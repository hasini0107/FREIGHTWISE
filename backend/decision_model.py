"""
FREIGHTWISE - Chartering Decision Model (ML)

Predicts the commercially best market-entry decision for a bulk charterer:

    SECURE TONNAGE  (charter now)  - fixing today beats fixing later
    WAIT                           - rates are expected to soften; defer the fixture
    MONITOR                        - no edge either way; keep a standard schedule

How the target is defined (hindsight labelling, no leakage into features)
-------------------------------------------------------------------------
For every historical day t and horizon h in {7, 15, 30}:

    now_level  = mean freight rate over the 7 days up to and including t   (market benchmark)
    future_avg = mean freight rate over days t+1 ... t+h                  (what waiting would cost)
    change     = future_avg / now_level - 1

    change >= +BAND  -> SECURE TONNAGE  (waiting would have cost more)
    change <= -BAND  -> WAIT            (waiting would have saved money)
    otherwise        -> MONITOR         (difference smaller than typical chartering transaction costs)

BAND = 2.5%, which is about the usual combined brokerage + address commission on a fixture.

Features at time t use ONLY data up to and including t (ratios of trailing means, dispersion,
momentum, calendar phase, BDI momentum). They are ratios, so one pooled model serves all six routes
and the model never has to extrapolate a trending price level.

Models: multinomial Logistic Regression (primary) blended with a shallow Gradient Boosting
classifier. The blend weight and the minimum-confidence threshold are chosen on out-of-fold
predictions, never on the data the final model is fitted to.

Evaluation (stored with the model and exposed by the API)
---------------------------------------------------------
* Blocked time-series cross-validation across ALL seasons (6 contiguous date blocks, with a purge gap
  of h+1 days on both sides of each held-out block).
* A strict forward hold-out (train on the first 80% of dates, test on the last 20%).
* Baselines: majority class, "always WAIT", "always MONITOR", and the hindsight oracle.
* An economic metric: average % saved versus fixing immediately.

This is a statistical decision aid trained on SIMULATED benchmark data. It cannot be "perfect":
the daily rate noise in the data bounds how well any model can call the next 30 days.
"""

from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
import sklearn
import data_source
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, log_loss
from sklearn.preprocessing import StandardScaler

SECURE = 'SECURE TONNAGE'
WAIT = 'WAIT'
MONITOR = 'MONITOR'
LABELS = [MONITOR, SECURE, WAIT]          # sklearn orders classes alphabetically


def _policy_savings_pct(decisions: np.ndarray, now: np.ndarray, future: np.ndarray) -> float:
    """
    Mean % saved versus fixing immediately.
      SECURE  -> pays today's level
      WAIT    -> pays the average rate of the following h days
      MONITOR -> splits the parcel: half fixed now, half later
    """
    cost = np.where(decisions == SECURE, now, np.where(decisions == WAIT, future, 0.5 * now + 0.5 * future))
    return float((1.0 - cost / now).mean() * 100.0)


class CharteringDecisionModel:
    HORIZONS = (7, 15, 30)
    BAND = 0.025
    CV_BLOCKS = 6
    SCHEMA = 'decision_model_v1'
    MIN_HISTORY_ROWS = 91                      # 90-day mean needs 90 rows
    STRONG_MARGIN = 0.40                       # p(top) - p(second) at or above this = STRONG signal
    MODERATE_MARGIN = 0.15                     # below this = WEAK (insufficient signal -> MONITOR)
    PROB_SMOOTHING = 0.03                      # caps any reported probability at ~98%; validation data cannot justify certainty

    FEATURES = [
        'spot_vs_m7',      # latest print relative to its 7-day mean (day noise)
        'm7_vs_m30',       # 7-day level vs 30-day level
        'm7_vs_m90',       # 7-day level vs 90-day level
        'm30_vs_m90',      # 30-day level vs 90-day level
        'cv30',            # 30-day dispersion relative to level
        'mom14',           # 7-day level change over the last 14 days
        'sin_doy',         # calendar phase
        'cos_doy',
        'bdi_mom',         # Baltic Dry Index 7-day vs 30-day
    ]

    # ------------------------------------------------------------------ features
    @classmethod
    def build_features(cls, route_df: pd.DataFrame, horizon: Optional[int] = None) -> pd.DataFrame:
        """Leak-free features for one route. If horizon is given, hindsight outcome columns are added."""
        g = route_df.copy()
        g['date'] = pd.to_datetime(g['date'])
        g = g.sort_values('date').reset_index(drop=True)
        r = g['freight_rate'].astype(float)

        m7 = r.rolling(7).mean()
        m30 = r.rolling(30).mean()
        m90 = r.rolling(90).mean()

        f = pd.DataFrame({'date': g['date']})
        f['route'] = g['route'].values if 'route' in g.columns else ''
        f['spot_vs_m7'] = r / m7 - 1.0
        f['m7_vs_m30'] = m7 / m30 - 1.0
        f['m7_vs_m90'] = m7 / m90 - 1.0
        f['m30_vs_m90'] = m30 / m90 - 1.0
        f['cv30'] = r.rolling(30).std() / m30
        f['mom14'] = m7 / m7.shift(14) - 1.0
        doy = g['date'].dt.dayofyear
        f['sin_doy'] = np.sin(2.0 * np.pi * doy / 365.25)
        f['cos_doy'] = np.cos(2.0 * np.pi * doy / 365.25)
        if 'bdi_index' in g.columns:
            bdi = g['bdi_index'].astype(float)
            f['bdi_mom'] = bdi.rolling(7).mean() / bdi.rolling(30).mean() - 1.0
        else:
            f['bdi_mom'] = 0.0
        f['market_level'] = m7
        f['spot'] = r

        if horizon is not None:
            h = int(horizon)
            future_avg = r.rolling(h).mean().shift(-h)          # mean of t+1 .. t+h
            f['future_avg'] = future_avg
            f['change'] = future_avg / m7 - 1.0
            f['label'] = np.where(f['change'] >= cls.BAND, SECURE,
                                  np.where(f['change'] <= -cls.BAND, WAIT, MONITOR))
            f.loc[f['change'].isna(), 'label'] = np.nan
        return f

    @classmethod
    def _training_frame(cls, data: pd.DataFrame, horizon: int) -> pd.DataFrame:
        frames = [cls.build_features(g, horizon) for _, g in data.groupby('route')]
        F = pd.concat(frames, ignore_index=True)
        F = F.dropna(subset=cls.FEATURES + ['change', 'label', 'market_level'])
        return F.sort_values('date').reset_index(drop=True)

    # ------------------------------------------------------------------ fitting
    @staticmethod
    def _fit(X_scaled: np.ndarray, y: np.ndarray):
        lr = LogisticRegression(C=0.5, max_iter=2000)
        lr.fit(X_scaled, y)
        gb = GradientBoostingClassifier(
            n_estimators=80, max_depth=2, learning_rate=0.05, subsample=0.8, random_state=1
        )
        gb.fit(X_scaled, y)
        return lr, gb

    @classmethod
    def _smooth(cls, P: np.ndarray) -> np.ndarray:
        eps = cls.PROB_SMOOTHING
        return (1.0 - eps) * P + eps / P.shape[1]

    @classmethod
    def _blend(cls, lr, gb, X_scaled: np.ndarray, w_lr: float) -> np.ndarray:
        # Both models are fitted on the same labels, so their class order is identical.
        return cls._smooth(w_lr * lr.predict_proba(X_scaled) + (1.0 - w_lr) * gb.predict_proba(X_scaled))

    @classmethod
    def _decide(cls, probs: np.ndarray, classes: np.ndarray, min_conf: float) -> np.ndarray:
        top = probs.max(axis=1)
        pred = classes[probs.argmax(axis=1)]
        return np.where(top < min_conf, MONITOR, pred)

    @classmethod
    def _score(cls, F: pd.DataFrame, decisions: np.ndarray, probs: np.ndarray, classes: np.ndarray,
               train_majority: str) -> Dict[str, Any]:
        y = F['label'].values
        now = F['market_level'].values
        fut = now * (1.0 + F['change'].values)
        decisive = np.isin(decisions, [WAIT, SECURE])
        wrong_dir = ((decisions == WAIT) & (F['change'].values >= cls.BAND)) | \
                    ((decisions == SECURE) & (F['change'].values <= -cls.BAND))
        n_dec = int(decisive.sum())
        return {
            'samples': int(len(F)),
            'accuracy_pct': round(float(accuracy_score(y, decisions)) * 100.0, 1),
            'macro_f1': round(float(f1_score(y, decisions, average='macro', labels=LABELS)), 3),
            'log_loss': round(float(log_loss(y, probs, labels=list(classes))), 3),
            'majority_class_accuracy_pct': round(float(np.mean(y == train_majority)) * 100.0, 1),
            'decisive_call_share_pct': round(100.0 * n_dec / max(len(F), 1), 1),
            'wrong_direction_rate_pct': round(100.0 * float(wrong_dir[decisive].sum()) / max(n_dec, 1), 1),
            'avg_saving_vs_fix_now_pct': {
                'model': round(_policy_savings_pct(decisions, now, fut), 2),
                'always_wait': round(_policy_savings_pct(np.full(len(F), WAIT), now, fut), 2),
                'always_monitor': round(_policy_savings_pct(np.full(len(F), MONITOR), now, fut), 2),
                'always_secure': 0.0,
                'hindsight_oracle': round(_policy_savings_pct(y, now, fut), 2),
            },
            'hindsight_class_share_pct': {k: round(float(np.mean(y == k)) * 100.0, 1) for k in LABELS},
        }

    def _evaluate_horizon(self, F: pd.DataFrame, h: int) -> Dict[str, Any]:
        """Blocked CV over all seasons -> out-of-fold probabilities -> choose blend + threshold -> metrics."""
        dmin, dmax = F['date'].min(), F['date'].max()
        span = (dmax - dmin).days
        edges = [dmin + pd.Timedelta(days=int(span * i / self.CV_BLOCKS)) for i in range(self.CV_BLOCKS + 1)]
        gap = pd.Timedelta(days=h + 1)

        classes = np.array(sorted(LABELS))
        n = len(F)
        oof_lr = np.full((n, 3), np.nan)
        oof_gb = np.full((n, 3), np.nan)
        for k in range(self.CV_BLOCKS):
            a, b = edges[k], edges[k + 1]
            te_mask = ((F['date'] >= a) & (F['date'] <= b)).values if k == self.CV_BLOCKS - 1 else \
                      ((F['date'] >= a) & (F['date'] < b)).values
            tr_mask = ((F['date'] < a - gap) | (F['date'] > b + gap)).values
            if te_mask.sum() < 30 or tr_mask.sum() < 300:
                continue
            sc = StandardScaler().fit(F.loc[tr_mask, self.FEATURES])
            lr, gb = self._fit(sc.transform(F.loc[tr_mask, self.FEATURES]), F.loc[tr_mask, 'label'].values)
            Z = sc.transform(F.loc[te_mask, self.FEATURES])
            oof_lr[te_mask] = lr.predict_proba(Z)
            oof_gb[te_mask] = gb.predict_proba(Z)

        ok = ~np.isnan(oof_lr).any(axis=1)
        Fo = F.loc[ok].reset_index(drop=True)
        P_lr, P_gb = oof_lr[ok], oof_gb[ok]
        y = Fo['label'].values

        # choose blend weight by out-of-fold log-loss
        best_w, best_ll = 1.0, np.inf
        for w in (1.0, 0.7, 0.5):
            ll = log_loss(y, self._smooth(w * P_lr + (1 - w) * P_gb), labels=list(classes))
            if ll < best_ll - 1e-9:
                best_w, best_ll = w, ll
        P = self._smooth(best_w * P_lr + (1 - best_w) * P_gb)

        # choose minimum confidence (below it the call becomes MONITOR) by out-of-fold saving
        now = Fo['market_level'].values
        fut = now * (1.0 + Fo['change'].values)
        curve = []
        for thr in np.arange(0.34, 0.71, 0.02):
            dec = self._decide(P, classes, float(thr))
            curve.append({
                'min_confidence': round(float(thr), 2),
                'avg_saving_pct': round(_policy_savings_pct(dec, now, fut), 3),
                'decisive_share_pct': round(float(np.isin(dec, [WAIT, SECURE]).mean()) * 100.0, 1),
            })
        best_thr = max(curve, key=lambda c: (c['avg_saving_pct'], -c['min_confidence']))['min_confidence']

        decisions = self._decide(P, classes, best_thr)
        majority = F['label'].mode()[0]
        blocked = self._score(Fo, decisions, P, classes, majority)

        # calibration of the top-class probability (out-of-fold)
        top = P.max(axis=1)
        hit = (classes[P.argmax(axis=1)] == y)
        calib = []
        for lo, hi in ((0.0, 0.45), (0.45, 0.55), (0.55, 0.65), (0.65, 0.75), (0.75, 1.01)):
            m = (top >= lo) & (top < hi)
            if m.sum() >= 20:
                calib.append({'confidence_bin': f"{lo:.2f}-{min(hi, 1.0):.2f}", 'samples': int(m.sum()),
                              'mean_confidence_pct': round(float(top[m].mean()) * 100, 1),
                              'actual_hit_rate_pct': round(float(hit[m].mean()) * 100, 1)})

        # strict forward hold-out: last 20% of dates, purge gap before it
        cut = F['date'].sort_values().iloc[int(len(F) * 0.8)]
        tr = F[F['date'] < cut - gap]
        te = F[F['date'] >= cut]
        fwd = None
        if len(tr) > 300 and len(te) > 50:
            sc = StandardScaler().fit(tr[self.FEATURES])
            lr, gb = self._fit(sc.transform(tr[self.FEATURES]), tr['label'].values)
            Pf = self._blend(lr, gb, sc.transform(te[self.FEATURES]), best_w)
            fwd = self._score(te.reset_index(drop=True), self._decide(Pf, classes, best_thr), Pf, classes,
                              tr['label'].mode()[0])
            fwd['window'] = f"{te['date'].min():%Y-%m-%d} to {te['date'].max():%Y-%m-%d}"

        # ---- signal strength (margin between the top two class probabilities), out-of-fold
        srt = np.sort(P, axis=1)
        margin = srt[:, -1] - srt[:, -2]
        strength = np.where(margin >= self.STRONG_MARGIN, 'STRONG',
                            np.where(margin >= self.MODERATE_MARGIN, 'MODERATE', 'WEAK'))
        raw = classes[P.argmax(axis=1)]
        sig_rows = []
        for sname in ('STRONG', 'MODERATE', 'WEAK'):
            m = strength == sname
            if m.sum() < 20:
                continue
            dec_m = raw[m]
            dec_mask = np.isin(dec_m, [WAIT, SECURE])
            chg = Fo['change'].values[m]
            wrong = ((dec_m == WAIT) & (chg >= self.BAND)) | ((dec_m == SECURE) & (chg <= -self.BAND))
            sig_rows.append({
                'strength': sname,
                'samples': int(m.sum()),
                'share_pct': round(100.0 * float(m.mean()), 1),
                'hit_rate_pct': round(float((dec_m == y[m]).mean()) * 100.0, 1),
                'wrong_direction_pct': round(100.0 * float(wrong[dec_mask].sum()) / max(int(dec_mask.sum()), 1), 1),
                'avg_saving_pct': round(_policy_savings_pct(dec_m, now[m], fut[m]), 2),
            })
        abstain = np.where(strength == 'WEAK', MONITOR, decisions)
        abstain_effect = {
            'saving_without_abstain_pct': round(_policy_savings_pct(decisions, now, fut), 3),
            'saving_with_abstain_on_weak_pct': round(_policy_savings_pct(abstain, now, fut), 3),
        }

        # ---- per-route reliability (out-of-fold, final decisions)
        per_route = {}
        for rt in sorted(Fo['route'].unique()):
            m = (Fo['route'] == rt).values
            if m.sum() < 60:
                continue
            Fr = Fo.loc[m].reset_index(drop=True)
            dr = decisions[m]
            dec_mask = np.isin(dr, [WAIT, SECURE])
            wrong = ((dr == WAIT) & (Fr['change'].values >= self.BAND)) | ((dr == SECURE) & (Fr['change'].values <= -self.BAND))
            wr = 100.0 * float(wrong[dec_mask].sum()) / max(int(dec_mask.sum()), 1)
            sv = _policy_savings_pct(dr, Fr['market_level'].values, Fr['market_level'].values * (1 + Fr['change'].values))
            orc = _policy_savings_pct(Fr['label'].values, Fr['market_level'].values, Fr['market_level'].values * (1 + Fr['change'].values))
            share = sv / orc if orc > 1e-9 else 0.0
            reliability = 'HIGH' if (wr < 10 and share >= 0.70) else ('MEDIUM' if (wr < 20 and share >= 0.45) else 'LOW')
            per_route[rt] = {
                'accuracy_pct': round(float(accuracy_score(Fr['label'], dr)) * 100.0, 1),
                'wrong_direction_rate_pct': round(wr, 1),
                'saving_pct': round(sv, 2),
                'oracle_saving_pct': round(orc, 2),
                'share_of_oracle_pct': round(100.0 * share, 1),
                'reliability': reliability,
            }

        return {
            'horizon_days': h,
            'blend_weight_logistic': best_w,
            'min_confidence': best_thr,
            'blocked_cv': blocked,
            'forward_holdout': fwd,
            'calibration': calib,
            'signal_strength': sig_rows,
            'weak_signal_abstain_effect': abstain_effect,
            'per_route': per_route,
            'confidence_threshold_curve': curve,
            'method': (f"{self.CV_BLOCKS}-block time-series cross-validation over all seasons with a {h + 1}-day purge "
                       f"gap either side of each held-out block; blend weight and confidence threshold chosen on "
                       f"out-of-fold predictions"),
        }

    # ------------------------------------------------------------------ train / persist
    def __init__(self, model_dir: Optional[Path] = None):
        self.model_dir = Path(model_dir) if model_dir else Path(__file__).resolve().parent / 'models'
        self.bundle: Optional[Dict[str, Any]] = None

    @property
    def path(self) -> Path:
        return self.model_dir / 'decision_model.pkl'

    @property
    def is_loaded(self) -> bool:
        return self.bundle is not None

    def train(self, data: pd.DataFrame, verbose: bool = False) -> bool:
        self.model_dir.mkdir(parents=True, exist_ok=True)
        horizons: Dict[int, Dict[str, Any]] = {}
        for h in self.HORIZONS:
            F = self._training_frame(data, h)
            if len(F) < 600:
                continue
            ev = self._evaluate_horizon(F, h)
            sc = StandardScaler().fit(F[self.FEATURES])
            lr, gb = self._fit(sc.transform(F[self.FEATURES]), F['label'].values)
            horizons[h] = {
                'scaler': sc, 'lr': lr, 'gb': gb,
                'classes': list(lr.classes_),
                'blend_weight_logistic': ev['blend_weight_logistic'],
                'min_confidence': ev['min_confidence'],
                'evaluation': ev,
                'class_mean_change': {k: float(v) for k, v in F.groupby('label')['change'].mean().items()},
                'training_rows': int(len(F)),
            }
            if verbose:
                b = ev['blocked_cv']
                print(f"[decision-model] +{h:2d}d  acc {b['accuracy_pct']}% (majority {b['majority_class_accuracy_pct']}%) | "
                      f"saving vs fix-now {b['avg_saving_vs_fix_now_pct']['model']}% "
                      f"(always-WAIT {b['avg_saving_vs_fix_now_pct']['always_wait']}%, "
                      f"oracle {b['avg_saving_vs_fix_now_pct']['hindsight_oracle']}%) | "
                      f"wrong-direction {b['wrong_direction_rate_pct']}% | min-conf {ev['min_confidence']}")
        if not horizons:
            return False
        self.bundle = {
            'schema': self.SCHEMA,
            'sklearn_version': sklearn.__version__,
            'features': list(self.FEATURES),
            'band': self.BAND,
            'trained_through': str(pd.to_datetime(data['date']).max().date()),
            'horizons': horizons,
            'data_source': data_source.provenance(),
        }
        joblib.dump(self.bundle, self.path)
        return True

    @classmethod
    def fit_light(cls, frame: pd.DataFrame, w_lr: float = 0.7) -> Dict[str, Any]:
        """Fit-only path (no cross-validation) used by the walk-forward backtest. Hyper-parameters fixed a priori."""
        sc = StandardScaler().fit(frame[cls.FEATURES])
        lr, gb = cls._fit(sc.transform(frame[cls.FEATURES]), frame['label'].values)
        return {'scaler': sc, 'lr': lr, 'gb': gb, 'w_lr': w_lr, 'classes': list(lr.classes_),
                'class_mean_change': {k: float(v) for k, v in frame.groupby('label')['change'].mean().items()}}

    @classmethod
    def light_predict(cls, light: Dict[str, Any], X: pd.DataFrame):
        """Return (probabilities[n, 3] in light['classes'] order, expected_change_pct[n])."""
        P = cls._blend(light['lr'], light['gb'], light['scaler'].transform(X[cls.FEATURES]), light['w_lr'])
        means = np.array([light['class_mean_change'].get(c, 0.0) for c in light['classes']])
        return P, (P @ means) * 100.0

    def load(self) -> bool:
        if not self.path.exists():
            return False
        try:
            bundle = joblib.load(self.path)
            if bundle.get('schema') != self.SCHEMA:
                raise ValueError(f"stale decision-model schema {bundle.get('schema')}")
            if bundle.get('sklearn_version') != sklearn.__version__:
                raise ValueError(
                    f"scikit-learn version mismatch (saved={bundle.get('sklearn_version')}, runtime={sklearn.__version__})")
            self.bundle = bundle
            return True
        except Exception as e:  # noqa: BLE001
            print(f"Warning: Failed to load {self.path}: {e}")
            self.bundle = None
            return False

    # ------------------------------------------------------------------ inference
    def nearest_horizon(self, requested: int) -> int:
        hs = sorted(self.bundle['horizons'].keys())
        return min(hs, key=lambda x: abs(x - int(requested)))

    @staticmethod
    def _driver_text(name: str, v: float) -> str:
        pct = f"{abs(v) * 100:.1f}%"
        up = 'above' if v >= 0 else 'below'
        return {
            'spot_vs_m7': f"Latest daily print is {pct} {up} its own 7-day average (day-to-day noise tends to revert)",
            'm7_vs_m30': f"7-day market level is {pct} {up} the 30-day average",
            'm7_vs_m90': f"7-day market level is {pct} {up} the 90-day average",
            'm30_vs_m90': f"30-day market level is {pct} {up} the 90-day average",
            'cv30': f"30-day price dispersion is {abs(v) * 100:.0f}% of the market level",
            'mom14': f"7-day market level has moved {'up' if v >= 0 else 'down'} {pct} over the last 14 days",
            'bdi_mom': f"Baltic Dry Index 7-day average is {pct} {up} its 30-day average",
        }.get(name, name)

    def predict(self, data: pd.DataFrame, route: str, horizon: int = 30) -> Optional[Dict[str, Any]]:
        if not self.is_loaded:
            return None
        rd = data[data['route'] == route]
        if len(rd) < self.MIN_HISTORY_ROWS:
            return None
        F = self.build_features(rd)
        last = F.iloc[[-1]]
        if last[self.FEATURES].isna().any(axis=None):
            return None

        h = self.nearest_horizon(horizon)
        hb = self.bundle['horizons'][h]
        x = hb['scaler'].transform(last[self.FEATURES])
        probs = self._blend(hb['lr'], hb['gb'], x, hb['blend_weight_logistic'])[0]
        classes = list(hb['classes'])
        prob_map = {c: float(p) for c, p in zip(classes, probs)}
        top_class = classes[int(np.argmax(probs))]
        confidence = float(np.max(probs))

        # Per-prediction attribution from the logistic component:
        # (coef of predicted class - mean coef of the others) * standardised feature value.
        lr = hb['lr']
        ci = list(lr.classes_).index(top_class)
        others = [i for i in range(len(lr.classes_)) if i != ci]
        coef_diff = lr.coef_[ci] - lr.coef_[others].mean(axis=0)
        contrib = coef_diff * x[0]
        feats = self.FEATURES
        grouped: Dict[str, float] = {}
        for f_name, c in zip(feats, contrib):
            key = 'seasonal_phase' if f_name in ('sin_doy', 'cos_doy') else f_name
            grouped[key] = grouped.get(key, 0.0) + float(c)
        drivers: List[Dict[str, Any]] = []
        for key, c in sorted(grouped.items(), key=lambda kv: -abs(kv[1])):
            if c <= 0 or len(drivers) >= 3:
                continue          # only factors that SUPPORT the call are listed
            if key == 'seasonal_phase':
                text = 'Calendar position in the annual freight cycle favours this call'
            else:
                text = self._driver_text(key, float(last[key].iloc[0]))
            drivers.append({'factor': key, 'description': text, 'weight': round(c, 3)})

        srt = np.sort(probs)
        margin = float(srt[-1] - srt[-2])
        strength = 'STRONG' if margin >= self.STRONG_MARGIN else ('MODERATE' if margin >= self.MODERATE_MARGIN else 'WEAK')
        cm = hb.get('class_mean_change', {})
        exp_chg = float(sum(prob_map.get(k, 0.0) * cm.get(k, 0.0) for k in classes)) * 100.0
        ev = hb['evaluation']
        route_rel = (ev.get('per_route') or {}).get(route)
        return {
            'route': route,
            'as_of_date': str(pd.to_datetime(last['date'].iloc[0]).date()),
            'decision_horizon_days': h,
            'requested_horizon_days': int(horizon),
            'market_level': round(float(last['market_level'].iloc[0]), 2),
            'spot_rate': round(float(last['spot'].iloc[0]), 2),
            'probabilities': {k: round(prob_map.get(k, 0.0), 4) for k in (WAIT, MONITOR, SECURE)},
            'model_call': top_class,
            'confidence': round(confidence, 4),
            'probability_margin': round(margin, 4),
            'signal_strength': strength,
            'route_reliability': route_rel,
            'expected_change_model_pct': round(exp_chg, 2),
            'min_confidence': hb['min_confidence'],
            'drivers': drivers,
            'band_pct': self.BAND * 100.0,
            'evaluation': {
                'method': ev['method'],
                'blocked_cv': ev['blocked_cv'],
                'forward_holdout': ev['forward_holdout'],
                'trained_through': self.bundle.get('trained_through'),
            },
        }

    def evaluation_report(self) -> Dict[str, Any]:
        if not self.is_loaded:
            return {}
        return {
            'schema': self.bundle['schema'],
            'trained_through': self.bundle.get('trained_through'),
            'band_pct': self.BAND * 100.0,
            'data_source': self.bundle.get('data_source'),
            'horizons': {str(h): hb['evaluation'] for h, hb in self.bundle['horizons'].items()},
            'honesty_note': (
                'Trained on simulated benchmark data whose daily noise limits predictability. Accuracy is '
                'out-of-sample (blocked cross-validation over all seasons plus a strict forward hold-out). '
                'A decision aid, not a guarantee of savings.'
            ),
        }
