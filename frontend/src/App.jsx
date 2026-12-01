import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { LayoutGrid, Compass, ClipboardList, Globe2, Radar, MapPinned, ShieldAlert, Bot, MessageSquare } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import AdvisorPage from './pages/AdvisorPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import GlobalViewPage from './pages/GlobalViewPage.jsx';
import VesselTrackingPage from './pages/VesselTrackingPage.jsx';
import PortIntelligencePage from './pages/PortIntelligencePage.jsx';
import DisasterPage from './pages/DisasterPage.jsx';
import ChatbotModal from './components/ChatbotModal.jsx';
import BdiTicker from './components/BdiTicker.jsx';
import Footer from './components/Footer.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { findByName, namesMatch, parseMeasurement } from './utils/normalize.js';
import { API_BASE } from './config.js';
import './App.css';


const ORIGIN_ROUTES = {
  Australia: 'C18',
  US: 'P9',
  Brazil: 'P10',
  Mozambique: 'S11',
  Indonesia: 'P12',
  Russia: 'R15',
};

const ORIGIN_INFO = {
  Australia: { country: 'Australia', vessel: 'Capesize', capacity: '180,000 MT' },
  US: { country: 'United States', vessel: 'Panamax', capacity: '80,000 MT' },
  Brazil: { country: 'Brazil', vessel: 'Panamax', capacity: '80,000 MT' },
  Mozambique: { country: 'Mozambique', vessel: 'Supramax', capacity: '58,000 MT' },
  Indonesia: { country: 'Indonesia', vessel: 'Panamax', capacity: '80,000 MT' },
  Russia: { country: 'Russia', vessel: 'Panamax', capacity: '80,000 MT' },
};

// Fallback only — used when /api/destination-ports hasn't responded yet.
// Kept in sync with backend/ml_model.py PortConstraintEngine.PORT_SPECS,
// including the canonical "Visakhapatnam" naming (not "Vizag") and all 7
// East Coast ports (Sagar-Sandheads was previously missing here, which —
// combined with the same port missing from the backend — meant it could
// never appear anywhere in the app, not even before the API responded).
const PORT_INFO = {
  Paradip: { draft: '10.5m', capacity: '200,000 MT', max_vessels_at_port: 8 },
  Visakhapatnam: { draft: '11.5m', capacity: '250,000 MT', max_vessels_at_port: 10 },
  Gangavaram: { draft: '14.0m', capacity: '280,000 MT', max_vessels_at_port: 7 },
  Gopalpur: { draft: '10.0m', capacity: '180,000 MT', max_vessels_at_port: 4 },
  Dhamra: { draft: '11.0m', capacity: '220,000 MT', max_vessels_at_port: 8 },
  'Sagar-Sandheads': { draft: '15.0m', capacity: '300,000 MT', max_vessels_at_port: 12 },
  Haldia: { draft: '9.5m', capacity: '160,000 MT', max_vessels_at_port: 6 },
};

// Mirrors backend/ml_model.py FreightForecaster.ROUTE_INFO — one row per
// priced route. Vessel class is fixed per route/origin in this dataset
// (there is no separate origin×vessel matrix), so the Market Board's
// "Vessel Class" filter selects by this mapping.
const ROUTE_META = {
  C18: { origin: 'Australia', vessel: 'Capesize' },
  P9: { origin: 'US', vessel: 'Panamax' },
  P10: { origin: 'Brazil', vessel: 'Panamax' },
  S11: { origin: 'Mozambique', vessel: 'Supramax' },
  P12: { origin: 'Indonesia', vessel: 'Panamax' },
  R15: { origin: 'Russia', vessel: 'Panamax' },
};

// Mirrors backend/ml_model.py PortConstraintEngine.VESSEL_SPECS. Used only
// to work out, on the client, which vessel classes can physically call at
// a selected destination port (draft-based), so the Destination Port
// filter narrows the Market Board correctly instead of being cosmetic.
const VESSEL_DRAFT = {
  Handysize: 8.5,
  Supramax: 9.5,
  Panamax: 11.0,
  Capesize: 12.5,
};

const VESSEL_CLASSES = ['Handysize', 'Supramax', 'Panamax', 'Capesize'];

const TIME_RANGES = [
  { key: '7', label: '7 Days' },
  { key: '15', label: '15 Days' },
  { key: '30', label: '30 Days' },
  { key: 'all', label: 'All Available Data' },
];

const ORIGINS = Object.keys(ORIGIN_ROUTES);
const DESTINATIONS = Object.keys(PORT_INFO);
const CONTRACTS = ['short_term', 'multi_voyage', 'medium_term'];

const MOBILE_NAV = [
  { id: 'dashboard', label: 'Market', icon: LayoutGrid },
  { id: 'global', label: 'Global', icon: Globe2 },
  { id: 'tracking', label: 'Tracking', icon: Radar },
  { id: 'ports', label: 'Ports', icon: MapPinned },
  { id: 'advisor', label: 'Advisor', icon: Compass },
  { id: 'disaster', label: 'Disaster', icon: ShieldAlert },
  { id: 'copilot', label: 'Assistant', icon: Bot },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [modelsReady, setModelsReady] = useState(true);
  const [chatbotOpen, setChatbotOpen] = useState(false);

  const [marketData, setMarketData] = useState({});
  const [destinationPorts, setDestinationPorts] = useState({});
  const [originPorts, setOriginPorts] = useState({});

  const [chartOrigin, setChartOrigin] = useState('Australia');
  const [history, setHistory] = useState([]);
  const [forecast, setForecast] = useState(null);

  // Destination-aware market series for the Market Board. The backend
  // generates these from the canonical route benchmark and selected filters.
  const [comparisonSeries, setComparisonSeries] = useState([]);
  const [marketDataLoading, setMarketDataLoading] = useState(true);

  // Real vessel specs (capacity + draft) for the Market Board's "Vessel
  // Classes" card detail panel — fetched once from the same endpoint
  // TopBar already uses, instead of hardcoding capacity numbers a second
  // time anywhere in the dashboard.
  const [vesselSpecs, setVesselSpecs] = useState({});

  const [marketFilters, setMarketFilters] = useState({
    origins: [], // empty = All Origins
    ports: [], // empty = All Ports
    vessels: [], // empty = All Classes
    range: 'all',
  });

  const [recommendation, setRecommendation] = useState(null);

  const [formData, setFormData] = useState({
    origin: 'Australia',
    destination: 'Paradip',
    cargo_qty: 100000,
    contract_duration: 'short_term',
  });

  const [forecastHorizon, setForecastHorizon] = useState(30);

  const loadChartData = useCallback(async (origin, horizon = 30) => {
    const route = ORIGIN_ROUTES[origin];
    try {
      const [histRes, forecastRes] = await Promise.all([
        axios.get(`${API_BASE}/api/historical-rates`, { params: { route, days: 90 } }),
        axios.post(`${API_BASE}/api/forecast`, { route, days_ahead: horizon }),
      ]);
      setHistory(histRes.data.series || []);
      setForecast(forecastRes.data);
    } catch (err) {
      console.error('Error loading chart data:', err);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [marketRes, destRes, originRes] = await Promise.all([
          axios.get(`${API_BASE}/api/market-analysis`),
          axios.get(`${API_BASE}/api/destination-ports`).catch(() => null),
          axios.get(`${API_BASE}/api/origin-ports`).catch(() => null),
        ]);
        setMarketData(marketRes.data);
        if (destRes && destRes.data) setDestinationPorts(destRes.data);
        if (originRes && originRes.data) setOriginPorts(originRes.data);
        setModelsReady(true);
      } catch (err) {
        console.error('Error loading market data:', err);
        setModelsReady(false);
      } finally {
        setLoading(false);
      }
      loadChartData('Australia');
    })();
  }, [loadChartData]);

  useEffect(() => {
    (async () => {
      try {
        const results = await Promise.all(
          VESSEL_CLASSES.map((v) => axios.get(`${API_BASE}/api/vessel-specs`, { params: { vessel: v } })),
        );
        const next = {};
        results.forEach((r, i) => { next[VESSEL_CLASSES[i]] = r.data.specs; });
        setVesselSpecs(next);
      } catch (err) {
        console.error('Error loading vessel specs:', err);
      }
    })();
  }, []);

  // Reset scroll when switching pages so a long page (e.g. the Advisor form)
  // never leaves the next page scrolled past its content.
  useEffect(() => {
    const main = document.querySelector('main');
    if (main) main.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  const handleChartOriginChange = (origin) => {
    setChartOrigin(origin);
    loadChartData(origin, forecastHorizon);
  };

  const handleHorizonChange = useCallback((horizonDays) => {
    setForecastHorizon(horizonDays);
    loadChartData(chartOrigin, horizonDays);
  }, [chartOrigin, loadChartData]);

  const toggleMarketFilter = (category, value) => {
    setMarketFilters((prev) => {
      const current = prev[category];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [category]: next };
    });
  };

  const selectAllMarketFilter = (category) => {
    setMarketFilters((prev) => ({ ...prev, [category]: [] }));
  };

  const setMarketRange = (range) => {
    setMarketFilters((prev) => ({ ...prev, range }));
  };

  const resetMarketFilters = () => {
    setMarketFilters({ origins: [], ports: [], vessels: [], range: 'all' });
  };

  // Market Board data is fetched from the destination-aware endpoint.
  // A destination is a market dimension, not a vessel-feasibility filter:
  // port draft/capacity is handled by the Advisor recommendation.
  useEffect(() => {
    let cancelled = false;

    const loadComparisonSeries = async () => {
      try {
        setMarketDataLoading(true);
        const params = { days: marketFilters.range === 'all' ? 638 : Number(marketFilters.range) };
        if (marketFilters.origins.length) params.origins = marketFilters.origins.join(',');
        if (marketFilters.ports.length) params.destination = marketFilters.ports[0];
        if (marketFilters.vessels.length) params.vessels = marketFilters.vessels.join(',');

        const res = await axios.get(`${API_BASE}/api/market-series`, { params });
        if (!cancelled) setComparisonSeries(res.data?.series || []);
      } catch (err) {
        console.error('Error loading destination-specific market series:', err);
        if (!cancelled) setComparisonSeries([]);
      } finally {
        if (!cancelled) setMarketDataLoading(false);
      }
    };

    loadComparisonSeries();
    return () => { cancelled = true; };
  }, [marketFilters]);

  const isFiltered = marketFilters.origins.length > 0
    || marketFilters.ports.length > 0
    || marketFilters.vessels.length > 0
    || marketFilters.range !== 'all';

  const handleAdvisorOriginChange = (origin) => {
    setFormData((prev) => ({ ...prev, origin }));
  };

  // Buttons often pass the click event as the first argument (onClick={onOpenAdvisor}).
  // Only accept a real origin name, otherwise keep the current one.
  const handleOpenAdvisor = (origin) => {
    if (typeof origin === 'string' && ORIGIN_ROUTES[origin]) {
      setFormData((prev) => ({ ...prev, origin }));
    }
    setActiveTab('advisor');
  };

  const handleGetRecommendation = async () => {
    try {
      setLoading(true);
      const route = ORIGIN_ROUTES[formData.origin] || 'C18';
      const res = await axios.post(`${API_BASE}/api/chartering-recommendation`, {
        route,
        cargo_qty: formData.cargo_qty,
        destination: formData.destination,
        contract_duration: formData.contract_duration,
      });
      setRecommendation(res.data);
      setActiveTab('recommendation');
    } catch (err) {
      console.error('Error getting recommendation:', err);
      alert('Failed to get recommendation. Check the backend console.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-bg min-h-screen w-full flex text-frost font-sans">
      <Sidebar active={activeTab} onChange={setActiveTab} hasReport={!!recommendation} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          page={activeTab}
          originsCount={ORIGINS.length}
          destinationsCount={DESTINATIONS.length}
          modelsReady={modelsReady}
          apiBase={API_BASE}
          origins={ORIGINS}
          originInfo={ORIGIN_INFO}
          originRoutes={ORIGIN_ROUTES}
          destinations={DESTINATIONS}
          portInfo={Object.keys(destinationPorts).length > 0 ? destinationPorts : PORT_INFO}
        />

        <BdiTicker />

        <main className="flex-1 min-w-0 px-4 md:px-8 py-6 pb-24 md:pb-6 overflow-y-auto">
          <ErrorBoundary resetKey={activeTab} onReset={() => setActiveTab('dashboard')}>
          {activeTab === 'dashboard' && (
            <DashboardPage
              marketData={marketData}
              origins={ORIGINS}
              originInfo={ORIGIN_INFO}
              originRoutes={ORIGIN_ROUTES}
              history={history}
              forecast={forecast}
              forecastHorizon={forecastHorizon}
              onHorizonChange={handleHorizonChange}
              chartOrigin={chartOrigin}
              onChartOriginChange={handleChartOriginChange}
              destinationPorts={destinationPorts}
              onOpenAdvisor={handleOpenAdvisor}
              vesselClasses={VESSEL_CLASSES}
              timeRanges={TIME_RANGES}
              marketFilters={marketFilters}
              onToggleFilter={toggleMarketFilter}
              onSelectAllFilter={selectAllMarketFilter}
              onRangeChange={setMarketRange}
              onResetFilters={resetMarketFilters}
              comparisonSeries={comparisonSeries}
              comparisonLoading={marketDataLoading}
              activePortInfo={Object.keys(destinationPorts).length > 0 ? destinationPorts : PORT_INFO}
              vesselSpecs={vesselSpecs}
            />
          )}

          {activeTab === 'global' && (
            <GlobalViewPage
              origins={ORIGINS}
              originInfo={ORIGIN_INFO}
              originRoutes={ORIGIN_ROUTES}
              marketData={marketData}
              destinationPorts={destinationPorts}
            />
          )}

          {activeTab === 'tracking' && (
            <VesselTrackingPage
              apiBase={API_BASE}
              origins={ORIGINS}
              originInfo={ORIGIN_INFO}
              destinations={DESTINATIONS}
            />
          )}

          {activeTab === 'ports' && (
            <PortIntelligencePage
              apiBase={API_BASE}
              originPorts={originPorts}
              destinationPorts={destinationPorts}
            />
          )}

          {activeTab === 'advisor' && (
            <AdvisorPage
              formData={formData}
              setFormData={setFormData}
              origins={ORIGINS}
              destinations={DESTINATIONS}
              contracts={CONTRACTS}
              originInfo={ORIGIN_INFO}
              portInfo={PORT_INFO}
              onOriginChange={handleAdvisorOriginChange}
              onSubmit={handleGetRecommendation}
              loading={loading}
              apiBase={API_BASE}
            />
          )}

          {activeTab === 'recommendation' && (
            <ReportPage
              recommendation={recommendation}
              formData={formData}
              originInfo={ORIGIN_INFO}
              portInfo={PORT_INFO}
              apiBase={API_BASE}
            />
          )}

          {activeTab === 'disaster' && (
            <DisasterPage
              apiBase={API_BASE}
              origins={ORIGINS}
              destinations={DESTINATIONS}
            />
          )}

          {activeTab === 'copilot' && (
            <div className="max-w-3xl mx-auto">
              <ChatbotModal
                apiBase={API_BASE}
                isOpen={true}
                onClose={() => setActiveTab('dashboard')}
                embedded={true}
                currentContext={{ origin: formData.origin, destination: formData.destination, cargo_qty: formData.cargo_qty }}
              />
            </div>
          )}
          </ErrorBoundary>
          {/* Enterprise Footer matching FREIGHTWISE design */}
          <Footer onNavigate={(tab) => setActiveTab(tab)} />
        </main>
      </div>

      {/* Floating AI Chatbot Button (visible on all pages except copilot) */}
      {activeTab !== 'copilot' && (
        <button
          onClick={() => setChatbotOpen(!chatbotOpen)}
          className={`fixed bottom-6 right-6 z-40 w-11 h-11 rounded-lg shadow-panel border border-hairline flex items-center justify-center transition-colors ${
            chatbotOpen
              ? 'bg-[#1b212f] text-frost'
              : 'bg-[#131722] text-sky-400 hover:bg-[#1b212f] hover:text-frost'
          }`}
          title="Maritime Operations Assistant"
        >
          <Bot size={18} />
        </button>
      )}

      {/* Floating Chatbot Popup */}
      {chatbotOpen && activeTab !== 'copilot' && (
        <ChatbotModal
          apiBase={API_BASE}
          isOpen={chatbotOpen}
          onClose={() => setChatbotOpen(false)}
          embedded={false}
          currentContext={{ origin: formData.origin, destination: formData.destination, cargo_qty: formData.cargo_qty }}
        />
      )}

      {/* Mobile bottom nav — sidebar is desktop-only */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#090b10] border-t border-hairline flex items-center justify-around py-2 z-20">
        {MOBILE_NAV.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-lg ${isActive ? 'text-sky-400' : 'text-dim'}`}
            >
              <Icon size={18} />
              <span className="text-[10px] font-medium">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
