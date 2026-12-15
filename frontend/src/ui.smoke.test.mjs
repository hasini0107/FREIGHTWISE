/**
 * UI smoke tests: render the real React pages in jsdom against REAL API payloads captured from the backend
 * (src/test-fixtures/*.json). Catches crashes and missing/renamed fields without needing a browser.
 *   npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'test-fixtures', n), 'utf8'));
const FIXTURES = {
  c18: fx('recommendation-c18.json'),
  p9: fx('recommendation-p9.json'),
  urgent: fx('recommendation-urgent.json'),
  conflict: fx('recommendation-r15-conflict.json'),
  weak: fx('recommendation-s11-weak.json'),
};

const entry = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import ReportPage from './pages/ReportPage.jsx';
import AdvisorPage from './pages/AdvisorPage.jsx';
import ForecastChart from './components/ForecastChart.jsx';
import MarketComparisonChart from './components/MarketComparisonChart.jsx';
import Sparkline from './components/Sparkline.jsx';
import App from './App.jsx';
import VesselTrackingPage from './pages/VesselTrackingPage.jsx';
window.__act = act;
window.__pages = { App, ReportPage, AdvisorPage, ForecastChart, MarketComparisonChart, Sparkline, VesselTrackingPage };
window.__mount = async (name, props) => {
  const el = document.createElement('div'); document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(React.createElement(window.__pages[name], props)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  return el;
};
`;
const axiosStub = `
const F = () => window.__FIXTURES__;
const route = (url) => {
  return {};
};
export default {
  get: (url) => Promise.resolve({ data: route(url) }),
  post: (url) => Promise.resolve({ data: {} }),
  defaults: { headers: { common: {} } },
};
`;

let bundle;
test.before(async () => {
  const r = await build({
    stdin: { contents: entry, resolveDir: path.join(here), loader: 'jsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
    loader: { '.jsx': 'jsx', '.js': 'jsx' },
    define: { 'import.meta.env': '{"PROD":false,"DEV":true}', 'process.env.NODE_ENV': '"test"' },
    plugins: [{
      name: 'css-stub',
      setup(b) {
        b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: 'css-stub' }));
        b.onLoad({ filter: /.*/, namespace: 'css-stub' }, () => ({ contents: '', loader: 'js' }));
      },
    }, {
      name: 'axios-stub',
      setup(b) {
        b.onResolve({ filter: /^axios$/ }, () => ({ path: 'axios-stub', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: axiosStub, loader: 'js' }));
      },
    }],
    logLevel: 'silent',
  });
  bundle = r.outputFiles[0].text;
});

async function mount(name, props, { after = null } = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  window.IS_REACT_ACT_ENVIRONMENT = true;
  // Timer-based shim: Node's real MessageChannel keeps the process alive after the tests finish.
  window.MessageChannel = class {
    constructor() {
      this.port1 = { onmessage: null };
      this.port2 = { postMessage: () => { setTimeout(() => this.port1.onmessage && this.port1.onmessage({ data: null }), 0); } };
    }
  };
  window.Element.prototype.scrollTo = function () {};      // jsdom lacks scrollTo; every browser has it
  window.scrollTo = () => {};
  window.__FIXTURES__ = FIXTURES;
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  window.ResizeObserver = class {
    constructor(cb) { this.cb = cb; }
    observe(target) {
      const box = [{ inlineSize: 600, blockSize: 300 }];
      setTimeout(() => this.cb([{ target, contentRect: { width: 600, height: 300 }, contentBoxSize: box, borderBoxSize: box }], this), 0);
    }
    unobserve() {}
    disconnect() {}
  };
  const proto = window.HTMLElement.prototype;
  for (const [k, v] of [['offsetWidth', 600], ['offsetHeight', 300], ['clientWidth', 600], ['clientHeight', 300]]) {
    // Legend strip stays small so the plot area keeps its height (jsdom does no layout).
    const isLegend = (el) => el.classList && el.classList.contains('recharts-legend-wrapper');
    Object.defineProperty(proto, k, { configurable: true, get() { return k.endsWith('Height') && isLegend(this) ? 24 : v; } });
  }
  window.Element.prototype.getBoundingClientRect = function () {
    // jsdom does no layout: give the chart a size, but keep the legend strip small so the plot area keeps its height.
    const h = this.classList && this.classList.contains('recharts-legend-wrapper') ? 24 : 300;
    return { width: 600, height: h, top: 0, left: 0, right: 600, bottom: h, x: 0, y: 0 };
  };
  window.eval(bundle);
  try {
    const el = await window.__mount(name, props);
    if (after) await after(el, window);
    mount.lastHtml = el.innerHTML;
    return el.textContent.replace(/\s+/g, ' ');
  } finally {
    window.close();
  }
}

test('Report page renders a WAIT decision with probabilities and evidence', async () => {
  const text = await mount('ReportPage', { recommendation: FIXTURES.c18, formData: { origin: 'Australia', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term' }, originInfo: {}, portInfo: {}, apiBase: '' });
  assert.equal(FIXTURES.c18.action, 'WAIT');
  assert.match(text, /Decision model: WAIT/);
  assert.match(text, /Charter now/);
  assert.match(text, /Out-of-sample evidence/);
  assert.match(text, /7-day market benchmark/);
});

test('Report page renders a CHARTER NOW decision', async () => {
  const text = await mount('ReportPage', { recommendation: FIXTURES.p9, formData: { origin: 'US', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term' }, originInfo: {}, portInfo: {}, apiBase: '' });
  assert.equal(FIXTURES.p9.action, 'SECURE TONNAGE');
  assert.match(text, /Decision model: CHARTER NOW/);
});

test('Urgent cargo is rendered as a rule-based secure-tonnage call (no ML probability panel)', async () => {
  const text = await mount('ReportPage', { recommendation: FIXTURES.urgent, formData: { origin: 'Australia', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term' }, originInfo: {}, portInfo: {}, apiBase: '' });
  assert.equal(FIXTURES.urgent.market_entry.decision_source, 'rule_urgent_laycan');
  assert.match(text, /SECURE TONNAGE — Operational Laycan Priority/);
  assert.match(text, /Cargo is flagged urgent/);
  assert.doesNotMatch(text, /Decision model:/);
});

test('A strong call that conflicts with the point forecast shows an explicit note', async () => {
  const text = await mount('ReportPage', { recommendation: FIXTURES.conflict, formData: { origin: 'Russia', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term' }, originInfo: {}, portInfo: {}, apiBase: '' });
  assert.equal(FIXTURES.conflict.market_entry.forecast_conflict, true);
  assert.match(text, /point forecast points the other way/);
});

test('A weak signal is shown as Insufficient Signal, not as a forced call', async () => {
  const text = await mount('ReportPage', { recommendation: FIXTURES.weak, formData: { origin: 'Mozambique', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term' }, originInfo: {}, portInfo: {}, apiBase: '' });
  assert.equal(FIXTURES.weak.market_entry.safety_gate, 'weak_signal');
  assert.match(text, /Insufficient Signal/);
});

test('Advisor page exposes the decision-driving inputs', async () => {
  const props = {
    formData: { origin: 'Australia', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term', is_urgent: false, laycan_flexibility_days: 30, days_ahead: 30 },
    setFormData() {}, origins: ['Australia'], destinations: ['Visakhapatnam'], contracts: ['short_term'],
    originInfo: { Australia: { country: 'Australia', vessel: 'Capesize', capacity: '180,000 MT' } },
    portInfo: { Visakhapatnam: { draft: 14.5, state: 'AP' } }, onOriginChange() {}, onSubmit() {}, loading: false, apiBase: '', recommendation: null,
  };
  const text = await mount('AdvisorPage', props);
  assert.match(text, /Decision horizon/);
  assert.match(text, /Laycan flexibility/);
  assert.match(text, /Cargo urgency/);
});

// Charts (Recharts 3): render real components with sample data and check that SVG chart layers are actually drawn.
const day = (i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

test('Forecast chart draws history, forecast line and uncertainty band', async () => {
  const history = Array.from({ length: 30 }, (_, i) => ({ date: day(i), rate: 20 + Math.sin(i / 4) * 2 }));
  const forecast = { forecast_series: Array.from({ length: 7 }, (_, i) => ({ date: day(30 + i), rate: 21 + i * 0.1, lower: 19 + i * 0.1, upper: 23 + i * 0.1 })) };
  await mount('ForecastChart', { history, forecast, daysAhead: 7 });
  assert.match(mount.lastHtml, /recharts-surface/);
  assert.match(mount.lastHtml, /recharts-line/);
  assert.match(mount.lastHtml, /recharts-area/);
});

test('Market comparison chart draws one line per route', async () => {
  const mk = (code, base) => ({ code, origin: 'X', destination: 'Y', vessel: 'Panamax', data: Array.from({ length: 20 }, (_, i) => ({ date: day(i), rate: base + i * 0.2 })) });
  await mount('MarketComparisonChart', { series: [mk('C18', 20), mk('P9', 30)], loading: false });
  assert.match(mount.lastHtml, /recharts-surface/);
  assert.equal((mount.lastHtml.match(/recharts-line-curve/g) || []).length, 2);
});

test('Sparkline draws an area', async () => {
  await mount('Sparkline', { data: [1, 2, 3, 2.5, 4, 5], positive: true, height: 40 });
  assert.match(mount.lastHtml, /recharts-area/);
});


// ---- Interaction and prototype-data labelling -----------------------------------------
const advisorProps = (over = {}) => ({
  formData: { origin: 'Australia', destination: 'Visakhapatnam', cargo_qty: 100000, contract_duration: 'short_term', is_urgent: false, laycan_flexibility_days: 30, days_ahead: 30 },
  setFormData() {}, origins: ['Australia'], destinations: ['Visakhapatnam'], contracts: ['short_term'],
  originInfo: { Australia: { country: 'Australia', vessel: 'Capesize', capacity: '180,000 MT' } },
  portInfo: { Visakhapatnam: { draft: 14.5, state: 'AP' } }, onOriginChange() {}, onSubmit() {}, loading: false, apiBase: '', recommendation: null,
  ...over,
});

const choose = async (window, el, label, value) => {
  const sel = el.querySelector(`select[aria-label="${label}"]`);
  assert.ok(sel, `select "${label}" present`);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await window.__act(async () => { setter.call(sel, value); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
};

test('Advisor: submit button calls onSubmit and is disabled while loading', async () => {
  let submits = 0;
  await mount('AdvisorPage', advisorProps({ onSubmit: () => { submits += 1; } }), {
    after: async (el, w) => {
      const btn = [...el.querySelectorAll('button')].find((b) => /Generate full chartering recommendation/.test(b.textContent));
      assert.ok(btn && !btn.disabled);
      await w.__act(async () => { btn.click(); });
    },
  });
  assert.equal(submits, 1);
  await mount('AdvisorPage', advisorProps({ loading: true }), {
    after: async (el) => {
      const btn = [...el.querySelectorAll('button')].find((b) => /Evaluating forecast/.test(b.textContent));
      assert.ok(btn && btn.disabled);
    },
  });
});

test('Advisor: horizon, laycan and urgency controls write the right values into the form state', async () => {
  const calls = [];
  await mount('AdvisorPage', advisorProps({ setFormData: (v) => calls.push(v) }), {
    after: async (el, w) => {
      await choose(w, el, 'Decision horizon', '15');
      await choose(w, el, 'Laycan flexibility', '7');
      await choose(w, el, 'Cargo urgency', 'urgent');
    },
  });
  assert.equal(calls.length, 3);
  assert.equal(calls[0].days_ahead, 15);
  assert.equal(calls[1].laycan_flexibility_days, 7);
  assert.equal(calls[2].is_urgent, true);
  assert.equal(calls[2].origin, 'Australia');          // untouched fields are preserved
});

test('Vessel tracking page states that its data is not live AIS', async () => {
  const text = await mount('VesselTrackingPage', { apiBase: '', origins: ['Australia'], originInfo: { Australia: { country: 'Australia', vessel: 'Capesize', capacity: '180,000 MT' } }, destinations: ['Paradip'] });
  assert.match(text, /Prototype data, not live AIS/);
  assert.match(mount.lastHtml, /data-testid="not-ais-banner"/);
});


test('App shell lazy-loads pages and navigates between them', async () => {
  let navText = '';
  await mount('App', {}, {
    after: async (el, w) => {
      const settle = () => w.__act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      await settle();
      assert.doesNotMatch(el.textContent, /Something went wrong/i);          // lazy Dashboard chunk resolved without hitting the error boundary
      const nav = [...el.querySelectorAll('nav button')].find((b) => /Advisor/.test(b.textContent));
      assert.ok(nav, 'mobile nav has an Advisor button');
      await w.__act(async () => { nav.click(); });
      await settle();
      navText = el.textContent.replace(/\s+/g, ' ');
    },
  });
  assert.match(navText, /Decision horizon/);                                   // Advisor page chunk loaded after navigation
  assert.match(navText, /Cargo urgency/);
});
