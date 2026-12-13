import { useRef, useState } from 'react';
import SimulatorPage from './pages/SimulatorPage';
import ServerStatus from './components/ServerStatus';
import BenchmarkPage from './pages/BenchmarkPage';

const TABS = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'benchmark', label: 'Benchmark' },
];

function App() {
  const [activeTab, setActiveTab] = useState('simulator');
  const tabRefs = useRef({});

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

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
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={isSelected ? 'tab active' : 'tab'}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <main className="panel">
        <div
          id="panel-simulator"
          role="tabpanel"
          aria-labelledby="tab-simulator"
          hidden={activeTab !== 'simulator'}
        >
          <SimulatorPage isActive={activeTab === 'simulator'} />
        </div>
        <div
          id="panel-benchmark"
          role="tabpanel"
          aria-labelledby="tab-benchmark"
          hidden={activeTab !== 'benchmark'}
        >
          <BenchmarkPage />
        </div>
      </main>
    </div>
  );
}

export default App;
