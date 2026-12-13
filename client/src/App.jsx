import { useState } from 'react';
import SimulatorPage from './pages/SimulatorPage';
import ServerStatus from './components/ServerStatus';
import BenchmarkPage from './pages/BenchmarkPage';

const TABS = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'benchmark', label: 'Benchmark' },
];

function App() {
  const [activeTab, setActiveTab] = useState('simulator');

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>CachePolicyAnalyzer</h1>
          <p className="subtitle">
            Compare FIFO, LRU and LFU eviction on a CDN thumbnail cache
          </p>
        </div>
        <ServerStatus />
      </header>

      <nav className="tabs" role="tablist" aria-label="Pages">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? 'tab active' : 'tab'}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="panel">
        <div hidden={activeTab !== 'simulator'}>
          <SimulatorPage />
        </div>
        <div hidden={activeTab !== 'benchmark'}>
          <BenchmarkPage />
        </div>
      </main>
    </div>
  );
}

export default App;