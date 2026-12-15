# Interview Q&A cheat-sheet

**Q: What does the project do?**
A: Forecasts bulk-freight rates and recommends WAIT / CHARTER NOW / MONITOR for a charterer, with port feasibility, cost and
risk analysis. The recommendation comes from a classifier trained on hindsight outcomes and is validated with a walk-forward
backtest that includes commission and delay costs.

**Q: How do you know the ML adds value?**
A: Walk-forward backtest, refitting every 30 days on past-only data: +2.2% saving vs fixing immediately at 30 days
(95% interval 0.7 to 4.1%) on the shipped simulation and a similar result on a harder regime-switching market. Baselines
(always-wait, random, mean-reversion, momentum) are shown beside it, with a hindsight oracle as ceiling.

**Q: How did you avoid data leakage?**
A: Features use only data up to time t (a test mutates the future and asserts features do not change); labels need data to t+h,
so training rows stop at T-h; blocked CV uses a purge gap either side of each fold; backtest hyper-parameters are fixed in advance.

**Q: Your data is simulated. Why should anyone care?**
A: It is stated everywhere. What I can show is that the pipeline is leak-free, honestly validated, and robust on a harder
simulator. `import_real_data.py` validates a real CSV and reruns everything; `feedback.monitoring_summary()` then reports live accuracy
as outcomes resolve.

**Q: Why logistic regression and not deep learning?**
A: 21 months of daily data across six routes is a few thousand correlated rows. On this size, regularized logistic regression
beat tree ensembles on out-of-fold log-loss, is calibrated, and gives per-prediction explanations. Boosting is blended in
only if it improves out-of-fold log-loss.

**Q: What was the hardest bug?**
A: The advisor always said WAIT. Root causes were a noisy reference price and a tree forecaster that cannot extrapolate a
trending level. See `docs/BUGS_FIXED.md`.

**Q: What happens when the model is unsure?**
A: It abstains ("Insufficient signal" -> MONITOR). Out-of-sample, weak-margin calls were right about half the time.

**Q: How does the destination port affect the decision?**
A: Deferral is costlier at congested ports (Erlang-C queue probability scales the daily delay cost). A WAIT call is kept
only if the expected saving exceeds that cost.

**Q: What would you do with another month?**
A: Run it on a licensed real series, add quantile / conformal forecast intervals, run the Redis-backed limiter against a live Redis, and
add browser end-to-end tests in CI.

**Q: Is a 1.5-2.2% saving worth anything?**
A: It is small, it is on simulated data, and the backtest excludes the live guardrails (see the what-if in `docs/EVIDENCE.md` 1d). The claim is that the method is validated without leakage and beats the baselines after costs, not that it earns that money in a real market.

**Q: Is the vessel tracking real?**
A: No. It is a prototype registry with deterministic demo positions; the page carries a banner and the API returns `is_live_ais: false`.

**Q: What are the limits?**
A: See `docs/EVIDENCE.md` section 4: simulated data, near-flat routes, a noisy forecaster, assumed cost parameters.

## Numbers to remember

* 6 routes x 3 horizons, ~3,800 daily rows, pooled decision model on ratio features
* 30-day blocked-CV accuracy ~76% vs ~47% for always guessing the majority; ~3% wrong-direction calls
* Walk-forward (with costs) at 30 days: 2.16% saving (CI 0.73 to 4.11); always-WAIT -1.55%
* 115 backend tests, 19 frontend tests, bundle-budget check, CI on every push
