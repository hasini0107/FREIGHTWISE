# Bugs found and fixed (the debugging story)

The headline symptom: **the Chartering Advisor said WAIT almost every time.** It looked like a frontend problem. It was not.

| # | Symptom | Root cause | How I found it | Fix |
|---|---|---|---|---|
| 1 | "-16% expected change" for a market that was flat | The forecast was compared with **one noisy daily print** (121 vs an underlying level of ~103) | Ran every route / horizon / destination through the API and printed the inputs, not just the output | Changes are measured against a **7-day market benchmark** |
| 2 | Nearly every route read as "softening" | Tree forecasters trained on **raw price levels cannot extrapolate a trending series**; they under-forecast by 2-6 $/MT | Retrained on a 70% split and measured signed bias on the unseen tail | **Stationary ratio target** (future rate / current 7-day level) |
| 3 | The high-risk -> MONITOR rule never fired | Composite risk topped out near 47; the threshold was 70 | Printed the risk distribution across all inputs | Kept as a guardrail, documented, covered by a test; port risk now enters through delay cost |
| 4 | Urgency and laycan logic unreachable from the UI | Frontend never sent `is_urgent`, `laycan_flexibility_days` or `days_ahead` | Read the request payload in `App.jsx` | Added the three inputs to the Advisor page |
| 5 | The CSV export could disagree with the screen | Report route re-implemented the recommendation with different inputs | Diffed the two code paths | One shared `decision_service` |
| 6 | Models saved by an older release / another scikit-learn version could fail to load or silently mean something different | Pickles carried a library version but no definition of the training target | Load failure in my sandbox | Version **and** schema stamp; automatic retrain on first run |
| 7 | Urgent cargo said "laycan is prompt (30 days flexibility)" - a self-contradiction | Template reused the laycan number | Found by the jsdom render test | Wording depends on *why* it is urgent |
| 8 | A noisy forecaster vetoed a validated STRONG signal (R15 charter-now flipped to MONITOR at short horizons) | Equal-weight veto between a validated classifier and a known-noisy point forecast | Scanned every route x horizon and compared with the simulator's true expected path | Veto applies only to non-STRONG calls; a STRONG call stands and the conflict is displayed |
| 9 | Confidence of 99-100% on noisy data | Logistic extrapolation on an extreme input | Calibration table vs hit rate | Probability smoothing caps at ~98%; per-bin calibration shown |

## Review follow-ups (final release)

| # | Finding | Resolution |
|---|---|---|
| 10 | Monitoring code (live accuracy, drift) was reachable only from code | Exposed as `GET /api/monitoring` (HTTP API, with tests); intentionally not shown in the UI |
| 11 | The in-process rate limiter counted per worker (with 2 gunicorn workers the real limit was double) | Optional shared Redis limiter with fallback, startup warning, `WEB_CONCURRENCY` documented |
| 12 | Single ~985 kB frontend bundle | Lazy-loaded pages and vendor chunks (largest chunk ~430 kB, entry ~30 kB), enforced by `npm run check:bundle` |
| 13 | UI tests only rendered pages | Added interaction tests (submit, horizon, laycan, urgency), App-level lazy-loading test and the not-AIS banner test |
| 14 | Vessel tracking could be mistaken for live AIS | Banner on the page, `is_live_ais: false` in the API |
| 15 | Backtest numbers had not been independently reproduced, and omitted the live guardrails | Regenerated from scratch (tables identical); guardrail what-if added; effect size stated plainly in the docs |

## Lessons

1. Print the intermediate numbers before touching the model: three of the four biggest bugs were visible in the inputs.
2. A single asymmetric error (noisy reference + biased forecaster) produced a one-sided output. Always check the output distribution.
3. Validate on every season, not only the latest window: the last 20% of the data was a seasonal decline, where "always WAIT"
   looks smart.
4. Count costs. "Always WAIT" looked fine until delay costs were included.
5. Test the UI against real API payloads; it caught a contradiction in user-facing wording that unit tests missed.
