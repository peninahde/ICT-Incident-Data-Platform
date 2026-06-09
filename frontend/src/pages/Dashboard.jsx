import { useEffect, useRef, useState } from 'react';
import { embedDashboard } from '@superset-ui/embedded-sdk';
import { RotateCcw, ExternalLink } from 'lucide-react';

// Get the dashboard UUID from Superset: Dashboards → ⋯ → Embed dashboard
const DASHBOARD_ID = '76b99acf-0641-458d-834a-641325dfb359';
const SUPERSET_URL = 'http://localhost:8088';
const BACKEND_URL = 'http://localhost:5001';

export default function DashboardWorkspace() {
  const containerRef = useRef(null);
  const [embedKey, setEmbedKey] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    async function mount() {
      try {
        await embedDashboard({
          id: DASHBOARD_ID,
          supersetDomain: SUPERSET_URL,
          mountPoint: containerRef.current,
          fetchGuestToken: async () => {
            const res = await fetch(
              `${BACKEND_URL}/api/superset/guest-token?dashboardId=${DASHBOARD_ID}`
            );
            const data = await res.json();
            if (!data.token) throw new Error('No token returned');
            return data.token;
          },
          dashboardUiConfig: {
            hideTitle: true,
            hideChartControls: false,
            hideTab: false,
          },
        });
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    mount();
    return () => { cancelled = true; };
  }, [embedKey]);

  return (
    <div style={{ fontFamily: '"Inter", sans-serif', color: '#0f172a', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', marginTop: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>IATED Dashboard</h1>
          <p style={{ margin: '0.2rem 0 0 0', color: '#64748b', fontSize: '0.85rem' }}>
            Live data visualizations
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setEmbedKey(k => k + 1)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#fff', border: '1px solid #e2e8f0', padding: '0.55rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <RotateCcw size={14} /> Reset
          </button>
          <a
            href={`${SUPERSET_URL}/superset/dashboard/${DASHBOARD_ID}/`}
            target="_blank" rel="noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#112a5c', color: '#fff', textDecoration: 'none', padding: '0.55rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600 }}
          >
            Open in Superset <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem', color: '#991b1b', fontSize: '0.85rem' }}>
          ⚠️ Could not load dashboard: {error}
        </div>
      )}

      <div
        ref={containerRef}
        style={{ flex: 1, borderRadius: '16px', overflow: 'hidden', border: '1px solid #e2e8f0', minHeight: '650px' }}
      />
    </div>
  );
}